import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CINE_LENS,CINE_LENS_GLSL,advanceCineLens,cineGrainShare,createCineLens,filmedView} from './cine-lens';
import {GAME_CAMERA_PRESETS,filmsFromWater} from './game-camera';

test('the jetski and filmer views get the cinematic lens; the follow cameras the game is played from do not',()=>{
 // The player (Oct 13): "add anamorphic flares and vignette to the jetski and filmer views" (the flares then removed).
 for(const {value} of GAME_CAMERA_PRESETS){
  const filmed=filmsFromWater(value)||value==='beach-filmer'||value==='beach-follow';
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
 for(let n=0;n<240;n++)advanceCineLens(lens,false,1/60);assert.deepEqual({vignette:lens.vignette,grain:lens.grain},{vignette:0,grain:0},'all the way off: the pass can stand down');
});

test('no flares (the player, Oct 13: they looked fake); the vignette darkens toward the corners; the grain is new every frame and gentlest in the blacks and whites',()=>{
 assert.ok(!('flare' in CINE_LENS)&&!/cineFlare/.test(CINE_LENS_GLSL),'no flares');
 assert.match(CINE_LENS_GLSL,/c\*=1\.-cineVignette\*smoothstep/);
 assert.match(CINE_LENS_GLSL,/cineFrame\*/,'reseeded each frame');
 assert.ok(CINE_LENS.shadows<1&&CINE_LENS.highlights<1,'strongest in the mid-tones, as film shows it');
});

test('the grain sits on the background only: none on the rider, his wave or the water in front, full on the far coast and sky',()=>{
 // The player (Oct 14): "add grain to the background only as adding to the foreground isnt needed".
 for(const focus of [40,250]){
  for(const depth of [5,focus*.5,focus,focus+10])assert.equal(cineGrainShare(depth,focus),0,`clean at ${depth} m with the rider at ${focus} m`);
  assert.ok(cineGrainShare(focus+300,focus)===1&&cineGrainShare(20000,focus)===1,'the far coast and the sky');
  let last=0;for(let d=focus;d<focus+400;d+=5){const g=cineGrainShare(d,focus);assert.ok(g>=last);last=g;}
 }
 assert.match(CINE_LENS_GLSL,/cineGrainAt\(vec3 c,vec2 fragCoord,float depth\)/,'the shader weighs it by depth');
});
