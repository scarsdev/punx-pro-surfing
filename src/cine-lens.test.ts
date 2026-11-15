import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CINE_LENS,CINE_LENS_GLSL,FLY_LOOK,LENS_EFFECT_STORAGE,advanceCineLens,cineBackgroundShare,createCineLens,filmedView,flyAroundLens,readFlyLook,readLensEffect} from './cine-lens';
import {GAME_CAMERA_PRESETS,filmsFromWater} from './game-camera';

test('the jetski and filmer views get the cinematic lens; the follow cameras the game is played from do not',()=>{
 // The player (Oct 13): "add anamorphic flares and vignette to the jetski and filmer views" (the flares then removed).
 for(const {value} of GAME_CAMERA_PRESETS){
  // (The broadcast's judges' tower and beach zoom are filmed from the beach too.)
  // (Jetski angled is filmed too, though it hands a tube to the barrel camera, as the beach filmer it copies.)
  // (And Angourie's Carpark, a filmer up on the land.)
  // (The extreme trick cam is Jetski angled with a crash zoom.)
  const filmed=filmsFromWater(value)||value==='jetski-angled'||value==='trick-cam'||value==='drone-angled'||value==='beach-filmer'||value==='beach-follow'||value==='judges-tower'||value==='beach-zoom'||value==='carpark';
  assert.equal(filmedView(value),filmed,value);
 }
 assert.equal(filmedView('surf'),false,'the automatic camera');assert.equal(filmedView(undefined),false);
 for(const view of CINE_LENS.views)assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value===view),`${view} is a real view`);
});

test('the lens eases in on a filmed view and back out, and holds still while paused',()=>{
 const lens=createCineLens();
 for(let n=0;n<120;n++)advanceCineLens(lens,true,1/60);
 assert.ok(Math.abs(lens.grain-CINE_LENS.grain)<.01&&Math.abs(lens.vignette-CINE_LENS.vignette)<.01,'eased all the way in');
 const before={...lens};advanceCineLens(lens,false,0);assert.deepEqual(lens,before,'paused: no change');
 advanceCineLens(lens,false,1/60);assert.ok(lens.grain<before.grain&&lens.grain>0,'eases out, no pop');
 for(let n=0;n<240;n++)advanceCineLens(lens,false,1/60);assert.deepEqual({vignette:lens.vignette,grain:lens.grain,soften:lens.soften},{vignette:0,grain:0,soften:0},'all the way off: the pass can stand down');
});

test('no flares (the player, Oct 13: they looked fake); the vignette darkens toward the corners; the grain is new every frame and gentlest in the blacks and whites',()=>{
 assert.ok(!('flare' in CINE_LENS)&&!/cineFlare/.test(CINE_LENS_GLSL),'no flares');
 assert.match(CINE_LENS_GLSL,/c\*=1\.-cineVignette\*smoothstep/);
 assert.match(CINE_LENS_GLSL,/cineFrame\*/,'reseeded each frame');
 assert.ok(CINE_LENS.shadows<1&&CINE_LENS.highlights<1,'strongest in the mid-tones, as film shows it');
});

test('the grain and the softening sit on the background only: none on the rider, his wave or the water in front, full on the far coast and sky',()=>{
 // The player (Oct 14): "add grain to the background only as adding to the foreground isnt needed".
 for(const focus of [40,250]){
  for(const depth of [5,focus*.5,focus,focus+10])assert.equal(cineBackgroundShare(depth,focus),0,`clean at ${depth} m with the rider at ${focus} m`);
  assert.ok(cineBackgroundShare(focus+300,focus)===1&&cineBackgroundShare(20000,focus)===1,'the far coast and the sky');
  let last=0;for(let d=focus;d<focus+400;d+=5){const g=cineBackgroundShare(d,focus);assert.ok(g>=last);last=g;}
 }
 assert.match(CINE_LENS_GLSL,/cineGrainAt\(vec3 c,vec2 fragCoord,float depth\)/,'the shader weighs it by depth');
});

test('the background is softened slightly, never taking colour from the rider or his wave',()=>{
 // The player (Oct 14): "soften the background slightly too".
 assert.ok(CINE_LENS.soften>0&&CINE_LENS.soften<3,'slightly: a couple of screen points at most');
 assert.match(CINE_LENS_GLSL,/float w=step\(from,viewDepth/,'foreground samples left out of the blur');
 const lens=createCineLens();for(let n=0;n<120;n++)advanceCineLens(lens,true,1/60);
 assert.ok(Math.abs(lens.soften-CINE_LENS.soften)<.02,'eased in with the view');
});

test("the pause menu's Film Grain and Depth Of Field: on unless switched off, and off they keep the grain or the softening away",()=>{
 const stored=(v:Record<string,string>)=>({getItem:(k:string)=>v[k]??null});
 assert.equal(readLensEffect(stored({}),'grain'),true);assert.equal(readLensEffect(undefined,'dof'),true);
 assert.equal(readLensEffect(stored({[LENS_EFFECT_STORAGE.grain]:'off'}),'grain'),false);
 assert.equal(readLensEffect(stored({[LENS_EFFECT_STORAGE.grain]:'off'}),'dof'),true);
 assert.equal(readLensEffect({getItem:()=>{throw new Error('blocked');}},'dof'),true);
 const noGrain=createCineLens(),noSoften=createCineLens();
 for(let n=0;n<120;n++){advanceCineLens(noGrain,true,1/60,false,true);advanceCineLens(noSoften,true,1/60,true,false);}
 assert.equal(noGrain.grain,0);assert.ok(noGrain.soften>CINE_LENS.soften*.95&&noGrain.vignette>CINE_LENS.vignette*.95,'the rest of the lens stays');
 assert.equal(noSoften.soften,0);assert.ok(noSoften.grain>CINE_LENS.grain*.95,'the grain stays');
 // Switched off mid-shot, it eases out with the view's own ease.
 for(let n=0;n<240;n++)advanceCineLens(noSoften,true,1/60,false,false);
 assert.equal(noSoften.grain,0);
});

test('Fly Around films through its own lens, FILM or CLEAR, whatever the view and the switches left it at',()=>{
 // The user (Oct 28): "just for fly around i want ability to have blurred and grainy feel for screengrabs or crystal clear".
 const stored=(v:Record<string,string>)=>({getItem:(k:string)=>v[k]??null});
 assert.equal(readFlyLook(stored({})),'clear');assert.equal(readFlyLook(stored({[FLY_LOOK.storage]:'film'})),'film');
 assert.equal(readFlyLook({getItem:()=>{throw new Error('blocked');}}),'clear');
 const lens=createCineLens();
 // (The wave pool's long lens rides on the same lens, pool-lens.ts, and V6 · Reef's grade, reef-look.ts; Fly Around
 // leaves them to main.ts: off here.)
 const pool={dof:0,dofFrom:0,grainAll:0,grade:0};
 assert.deepEqual(flyAroundLens(lens,'film',40),{vignette:CINE_LENS.vignette,grain:CINE_LENS.grain,soften:CINE_LENS.soften,focus:40,...pool});
 assert.deepEqual(flyAroundLens(lens,'clear',12),{vignette:0,grain:0,soften:0,focus:12,...pool});
 assert.ok(FLY_LOOK.blur>0&&FLY_LOOK.blur<=1,'a long lens, not a big air at its height');
});
