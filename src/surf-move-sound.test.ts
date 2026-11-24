import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {breakDistance,peelPosition,ridingDefaults,sectionAhead,waveLifecycle,waveLineSections,type WaveSettings} from './wave';
import {createBreakProfile,setBreakVariant} from './break-profile';
import type {LineSection} from './line-sections';
import {FLOATER} from './surf-floater';
import {CLOSEOUT_TURN} from './surf-closeout-turn';
import {setRidePace} from './ride-pace';
import {cutbackHoldGauge} from './surf-cutback';
import {createTailFlair,type TailFlairState} from './surf-tail-flair';
import {followsOnMoveSound,moveSoundEvents,moveSoundSnapshot,type MoveSound} from './surf-action-audio';
import {AUDIO_EVENTS} from './audio-allocations';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
/** A cutback out on the shoulder (as surf-cutback.test.ts rides one): Circle pressed on the first step and let go at
 * `gauge` (CUTBACK_HOLD %; Infinity: never), `double` a second press a tenth of a second in. The SFX each step plays. */
function cutbackSounds(o:{gauge:number;double?:boolean;letGoOnSpin?:boolean}){
 setRidePace('tight');
 try{
  const m:DynamicRide=startDynamicRide(t,s),h=.25,sounds:MoveSound[]=[];
  m.x=peelPosition(waveLifecycle(t,s).peelTime,s)+20;
  Object.assign(m,{u:.222,heading:h,course:h,speed:11,velocityAlong:11*Math.cos(h),velocityAcross:11*Math.sin(h),backside:false});
  let released=false;
  for(let i=0;i<4*120;i++){
   m.circleBuffer=i===0?.3:Math.max(0,(m.circleBuffer??0)-dt);
   const f=m.tailFlair;
   if(f.mode==='cutback'&&f.phase!=='idle'&&(cutbackHoldGauge(f)>=o.gauge||o.letGoOnSpin&&f.timing==='spun'))released=true;
   m.circle=!released;m.circleDouble=o.double&&i===12?.3:Math.max(0,(m.circleDouble??0)-dt);
   const before=moveSoundSnapshot(m);
   stepDynamicRide(m,0,dt,t+m.age,s);m.backside=false;
   sounds.push(...moveSoundEvents(before,moveSoundSnapshot(m)));
   if(m.reason)break;
  }
  return sounds;
 }finally{setRidePace('classic');}
}

test('Circle on the face: each outcome of the cutback has its own SFX, each once, the moment it happens',()=>{
 assert.deepEqual(cutbackSounds({gauge:100}),['sfx:cutback'],'a cutback let go on time');
 assert.deepEqual(cutbackSounds({gauge:100,double:true}),['sfx:cutback','sfx:speed-carve'],'a double tap: the speed carve');
 assert.deepEqual(cutbackSounds({gauge:Infinity,letGoOnSpin:true}),['sfx:cutback','sfx:cutback-spin-out'],'held on: the tail slides out, he rides on');
 assert.deepEqual(cutbackSounds({gauge:Infinity}),['sfx:cutback','sfx:cutback-spin-out','sfx:cutback-wipeout'],'held through the slide-out: he loses it');
});

test('Square at the lip: the re-entry\'s SFX at the hit, not on the climb to it, and once',()=>{
 const flair=(o:Partial<TailFlairState>):{tailFlair:TailFlairState}=>({tailFlair:{...createTailFlair(),mode:'release',release:false,id:4,...o}});
 const climbing=moveSoundSnapshot(flair({phase:'pivot',time:0})),hit=moveSoundSnapshot(flair({phase:'slide',slideTime:.01})),on=moveSoundSnapshot(flair({phase:'slide',slideTime:.2}));
 assert.deepEqual(moveSoundEvents(climbing,climbing),[]);
 assert.deepEqual(moveSoundEvents(climbing,hit),['sfx:reentry']);
 assert.deepEqual(moveSoundEvents(hit,on),[]);
 // (The frontside snap is Triangle's move, not a re-entry: its own SFX.)
 const snap=(phase:TailFlairState['phase'])=>moveSoundSnapshot({tailFlair:{...createTailFlair(),mode:'release',release:true,id:4,phase,slideTime:.01}});
 assert.deepEqual(moveSoundEvents(snap('pivot'),snap('slide')),['sfx:snap']);
});

/** J-Bay's first waves with a fast section down the line (as surf-floater.test.ts and surf-closeout-turn.test.ts find them). */
function sectionWaves(w:WaveSettings,n:number){
 const out:{v:number;o:LineSection}[]=[];
 for(let v=1;v<600&&out.length<n;v++){setBreakVariant(w.profile!,v);const o=waveLineSections(w).find(q=>q.kind==='section');if(o)out.push({v,o});}
 return out;
}
type Run={sounds:{id:MoveSound;age:number}[];start:number;reason:string};
/** Each step's move SFX while `step` rides (it returns false to stop), and when the move started (m.age). */
function listen(m:DynamicRide,mode:TailFlairState['mode'],step:(n:number)=>boolean):Run{
 const r:Run={sounds:[],start:NaN,reason:''};
 for(let n=0;n<60*10&&!m.reason;n++){
  const before=moveSoundSnapshot(m);if(!step(n))break;
  for(const id of moveSoundEvents(before,moveSoundSnapshot(m)))r.sounds.push({id,age:m.age});
  if(Number.isNaN(r.start)&&m.tailFlair.mode===mode&&m.tailFlair.phase!=='idle')r.start=m.age;
 }
 r.reason=m.reason;return r;
}
const fsec=1/60;
/** Climbing at a section with Square pressed as its lip `ahead` m down the line has pitched `d` m (surf-closeout-turn.test.ts hit). */
function closeoutTurn(w:WaveSettings,o:LineSection,d:number,ahead=4){
 let pt=o.onset-6;while(pt<o.onset+8&&breakDistance(o.peak+ahead,pt,w)<d)pt+=.01;
 const t0=pt+40/(w.waveSpeed/3.6)+29/w.speed,m=Object.assign(startDynamicRide(t0,w),{x:o.peak+ahead,u:.25,heading:1.15,course:1.15,speed:12,velocityAlong:12*Math.cos(1.15),velocityAcross:12*Math.sin(1.15),backside:false});
 return listen(m,'closeout',n=>{
  const f=m.tailFlair;m.square=n<8;m.squareBuffer=n<8?.3:0;
  stepDynamicRide(m,f.mode==='closeout'&&f.phase!=='landed'?0:Math.max(-1,Math.min(1,(.1-m.heading)*2)),fsec,t0+m.age,w,0,0,0,0,0,undefined,{stall:0,drive:0,armDrag:0});
  return !(f.mode==='closeout'&&f.phase==='landed');
 });
}
/** Driving down the line low on the face, climbing at the section with Triangle held and on along its lip (surf-floater.test.ts attempt). */
function floater(w:WaveSettings,o:LineSection,start:number,gap:number,v0:number){
 const game=start+40/(w.waveSpeed/3.6)+29/w.speed,m=startDynamicRide(game,w);
 Object.assign(m,{x:peelPosition(start,w)+gap,u:.2,heading:0,course:0,velocityAlong:v0,velocityAcross:0,speed:v0,floaterSkill:1});
 return listen(m,'floater',()=>{
  const time=game+m.age,near=!!sectionAhead(m.x,waveLifecycle(time,w).peelTime,w,FLOATER.ahead,FLOATER.soon),f=m.tailFlair,on=f.mode==='floater'&&f.phase!=='idle';
  m.triangle=on?f.phase==='pivot'||f.phase==='slide':near;
  stepDynamicRide(m,Math.max(-1,Math.min(1,near||on?(.6-m.heading)*3:(.2-m.u)*30-m.heading*1.5)),fsec,time,w,0,-1,1,0,0,undefined,{stall:0,drive:1,armDrag:0});
  return !(f.mode==='floater'&&f.phase==='landed');
 });
}

test('the closeout turn: its lip hit at the apex (not as it carves up to it), then its landing; a wipeout, no landing',()=>{
 setRidePace('tight');
 const w:WaveSettings={...ridingDefaults,height:3,profile:createBreakProfile('jbay',1)},runs:Run[]=[];
 try{for(const {v,o} of sectionWaves(w,2)){setBreakVariant(w.profile!,v);for(const d of [-9,-6,-4,-2])runs.push(closeoutTurn(w,o,d));}}
 finally{setBreakVariant(w.profile!,0);setRidePace('classic');}
 const made=runs.filter(r=>!r.reason&&!Number.isNaN(r.start)),failed=runs.filter(r=>r.reason&&!Number.isNaN(r.start));
 assert.ok(made.length>=3,`${made.length} made`);
 for(const r of made){
  assert.deepEqual(r.sounds.map(s=>s.id),['sfx:closeout-hit','sfx:closeout-landing']);
  assert.ok(r.sounds[0].age-r.start>=CLOSEOUT_TURN.hit*CLOSEOUT_TURN.apexAt-fsec,'at the apex, not the press');
 }
 for(const r of failed)assert.ok(!r.sounds.some(s=>s.id==='sfx:closeout-landing'),r.reason);
});

test('the floater: onto the lip as it starts, its landing as he comes down',()=>{
 setRidePace('tight');
 const w:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile('jbay',1)},runs:Run[]=[];
 try{for(const {v,o} of sectionWaves(w,2)){setBreakVariant(w.profile!,v);for(const after of [0,.6,1.2])for(const gap of [4,10])runs.push(floater(w,o,o.onset-1.5+after,gap,12));}}
 finally{setBreakVariant(w.profile!,0);setRidePace('classic');}
 const made=runs.filter(r=>!r.reason&&!Number.isNaN(r.start));
 assert.ok(made.length>=4,`${made.length} made`);
 // (Riding up to it with Triangle held, he may snap off the lip first: that is the snap's SFX.)
 for(const r of made){const own=r.sounds.filter(s=>s.id.startsWith('sfx:floater'));assert.deepEqual(own.map(s=>s.id),['sfx:floater','sfx:floater-landing']);assert.ok(Math.abs(own[0].age-r.start)<1e-9,'as he rides up onto it');}
});

test('Triangle at the lip: the snap\'s hit frontside, the fin blast\'s backside, on into its tailslide past 180',()=>{
 const at=(o:Partial<TailFlairState>)=>moveSoundSnapshot({tailFlair:{...createTailFlair(),id:7,...o}});
 // The frontside snap: at the hit (the freeze-frame), with or without the tail release; never as a re-entry too.
 assert.deepEqual(moveSoundEvents(at({mode:'release',release:true,phase:'pivot',time:0}),at({mode:'release',release:true,phase:'slide',slideTime:.01})),['sfx:snap']);
 // The vertical snap (a hard top turn at the lip, no button): as it starts.
 assert.deepEqual(moveSoundEvents(at({id:6}),at({mode:'snap',phase:'pivot'})),['sfx:snap']);
 // The fin blast as it stabs into the lip; the tailslide once the tail is pushed past 180, once.
 const blast=at({mode:'reo',phase:'pivot',extra:0}),hung=at({mode:'reo',phase:'slide',extra:.2}),slid=at({mode:'reo',phase:'slide',extra:.35}),further=at({mode:'reo',phase:'slide',extra:.9});
 assert.deepEqual(moveSoundEvents(at({id:6}),blast),['sfx:fin-blast']);
 assert.deepEqual(moveSoundEvents(blast,hung),[]);
 assert.deepEqual(moveSoundEvents(hung,slid),['sfx:tailslide']);
 assert.deepEqual(moveSoundEvents(slid,further),[]);
 // (What follows on from a move's first sound plays on its own voice, never cutting that one short.)
 assert.deepEqual((['sfx:cutback-spin-out','sfx:tailslide','sfx:floater-landing','sfx:closeout-landing'] satisfies MoveSound[]).map(followsOnMoveSound),[true,true,true,true]);
 assert.deepEqual((['sfx:cutback','sfx:snap','sfx:fin-blast','sfx:floater','sfx:closeout-hit','sfx:reentry'] satisfies MoveSound[]).map(followsOnMoveSound),[false,false,false,false,false,false]);
});

test('every basic move SFX has its slot in the audio editor',()=>{
 for(const id of ['sfx:cutback','sfx:speed-carve','sfx:cutback-spin-out','sfx:cutback-wipeout','sfx:reentry','sfx:snap','sfx:fin-blast','sfx:tailslide','sfx:floater','sfx:floater-landing','sfx:closeout-hit','sfx:closeout-landing'] satisfies MoveSound[]){
  const e=AUDIO_EVENTS.find(e=>e.id===id);assert.ok(e,id);assert.equal(e!.category,'Surf moves');assert.match(e!.note??'',/Silent until|built-in spray sound plays until/);
 }
});
