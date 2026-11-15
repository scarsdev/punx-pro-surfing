import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARC_SCALE,rideArcScale,waveArcScale} from './surf-arc-scale';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {localWaveSettings,peelPosition,ridingDefaults,waveLifecycle,type WaveSettings} from './wave';
import {setRidePace} from './ride-pace';
import {createBreakProfile} from './break-profile';
import {CUTBACK,CUTBACK_HELD_TOO_LONG,CUTBACK_HOLD,cutbackClip,cutbackCurlGap,cutbackFrameWeight,cutbackHoldGauge,cutbackRail,cutbackRoom,cutbackShare,cutbackShareU} from './surf-cutback';
import type {TailFlairState} from './surf-tail-flair';

// The player, Nov 11 2026: "when done on a 1m its a tight arc at lowers and when done on a 5m wave at Sunset it's a
// more drawn out arc same turn same style just tighten or drawn out more".
const dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
const wave=(id:'lowers'|'sunset',height:number):WaveSettings=>({...ridingDefaults,height,profile:createBreakProfile(id,1)});
/** ~1 m at Lowers (the break's sections run .75-.98 of the swell) and 5 m at Sunset. */
const lowers=wave('lowers',1.25),sunset=wave('sunset',5);
const at=(s:WaveSettings)=>40/(s.waveSpeed/3.6)+29/s.speed+4;

test('the arc scale: the game\'s own wave unchanged, tighter on small waves, drawn out on big ones, smooth and bounded',()=>{
 assert.equal(waveArcScale(ridingDefaults.height),1,'the 4.2 m wave the moves were tuned on is exactly as it was');
 assert.equal(rideArcScale(ridingDefaults,0),1);
 let last=0;
 for(let h=.3;h<=20;h+=.01){
  const k=waveArcScale(h);
  assert.ok(k>ARC_SCALE.low&&k<ARC_SCALE.high,`bounded at ${h.toFixed(2)} m (${k})`);
  assert.ok(k>=last,`never shrinks as the wave grows (${h.toFixed(2)} m)`);
  // Smooth: no corner anywhere (the slope just under and just over each height agree), through the reference, its
  // band and into the bounds.
  const d=1e-3,under=(k-waveArcScale(h-d))/d,over=(waveArcScale(h+d)-k)/d;
  assert.ok(Math.abs(over-under)<.01,`no kink at ${h.toFixed(2)} m`);
  last=k;
 }
 assert.ok(waveArcScale(3)<waveArcScale(3.5)&&waveArcScale(5)<waveArcScale(5.5),'and grows outside the band');
 // Within ~6% of it, exactly as tuned (a wave of 4 m at Beran rides as it did); beyond ~20% the turn's time goes as the
 // root of the size, as a turn keeping its shape does.
 for(let h=3.97;h<=4.44;h+=.01)assert.equal(waveArcScale(h),1,`${h.toFixed(2)} m`);
 for(const h of [3.2,5.5])assert.ok(Math.abs(waveArcScale(h)-Math.sqrt(h/4.2))<.02,`${h} m`);
 assert.ok(waveArcScale(1)<.66&&waveArcScale(5)>1.07&&waveArcScale(6.3)>1.18);
 // The waves the tests ride: ~1 m at Lowers, 5 m and more at Sunset.
 const h=(s:WaveSettings)=>localWaveSettings(s,peelPosition(waveLifecycle(at(s),s).peelTime,s)+40).height;
 assert.ok(h(lowers)>.85&&h(lowers)<1.3,`Lowers ~1 m (${h(lowers).toFixed(2)})`);
 assert.ok(h(sunset)>4.5,`Sunset 5 m (${h(sunset).toFixed(2)})`);
});

/** A Circle cutback (or, `double`, the speed carve) from up the face, Circle let go at the gauge's 100 (or held
 * `hold` s), then the turn back down the line; the move's path on the face (its own across/along metres). */
function cutback(s:WaveSettings,o:{backside?:boolean;double?:boolean;hold?:number;speed?:number}={}){
 setRidePace('tight');
 try{
  const t=at(s),m:DynamicRide=startDynamicRide(t,s),h=.25,v=o.speed??11,backside=!!o.backside;
  const x0=peelPosition(waveLifecycle(t,s).peelTime,s);let room=cutbackRoom(t,s);for(let i=0;i<3;i++)room=cutbackRoom(t,s,x0+room+8);
  m.x=x0+room+8;
  Object.assign(m,{u:cutbackShareU(m.x,t,s,.85),heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h),backside});
  const r={m,start:NaN,arcTime:0,scale:0,turn:0,arcLength:0,arcEnd:NaN,lowShare:9,minU:9,handedAt:NaN,handHeading:NaN,backDown:NaN,spinAt:NaN,minGap:99,timing:undefined as TailFlairState['timing']};
  let released=false,prev=m.heading;
  for(let i=0;i<5*120&&!m.reason;i++){
   m.circleBuffer=i===0?.3:Math.max(0,(m.circleBuffer??0)-dt);
   const f=m.tailFlair;
   if(o.hold===undefined){if(f.mode==='cutback'&&f.phase!=='idle'&&cutbackHoldGauge(f)>=100)released=true;m.circle=!released;}
   else m.circle=i*dt<o.hold;
   m.circleDouble=o.double&&i===12?.3:Math.max(0,(m.circleDouble??0)-dt);
   const handed=f.mode==='cutback'&&f.phase==='landed';
   stepDynamicRide(m,handed?1:0,dt,t+m.age,s);m.backside=backside;
   if(f.mode!=='cutback'||f.phase==='idle'){prev=m.heading;continue;}
   if(Number.isNaN(r.start)){r.start=m.age;r.arcTime=f.arcTime??0;r.scale=f.arcScale??1;}
   if(f.phase==='pivot'){r.turn+=wrap(m.heading-prev);r.arcLength+=m.speed*dt;r.lowShare=Math.min(r.lowShare,cutbackShare(m.x,t+m.age,s,m.u));}
   else if(Number.isNaN(r.arcEnd))r.arcEnd=prev;
   if(f.phase==='pivot'||f.phase==='slide')r.minU=Math.min(r.minU,m.u);
   if(f.spinAt!==undefined&&Number.isNaN(r.spinAt))r.spinAt=m.age-r.start;
   if(handed&&Number.isNaN(r.handedAt)){r.handedAt=m.age-r.start;r.handHeading=m.heading;}
   if(handed&&Number.isNaN(r.backDown)&&Math.cos(m.heading)>.8)r.backDown=m.age-r.start;
   r.minGap=Math.min(r.minGap,cutbackCurlGap(m,t+m.age,s));r.timing=f.timing;
   prev=m.heading;
  }
  return {...r,radius:r.arcLength/Math.abs(r.turn)};
 }finally{setRidePace('classic');}
}

test('the cutback: a tight arc on 1 m at Lowers, drawn out on 5 m at Sunset, the same turn; it completes and stays on the face at both, frontside and backside',()=>{
 for(const backside of [false,true]){
  // (The same entry speed on both, so only the wave's size draws it out.)
  const small=cutback(lowers,{backside}),big=cutback(sunset,{backside}),mid=cutback(ridingDefaults,{backside});
  for(const [name,r] of [['Lowers',small],['Sunset',big],['4.2 m',mid]] as const){
   assert.equal(r.m.reason,'',`${name}: not caught, no wipeout`);
   assert.ok(Math.abs(r.turn+(Math.PI+.25))<.05,`${name}: carved all the way round to the curl (${(r.turn*180/Math.PI).toFixed(0)} deg)`);
   assert.ok(Math.cos(r.arcEnd)<-.97,`${name}: pointing back at the curl as the arc comes round`);
   assert.equal(r.timing,'perfect',`${name}: let go at 100 on the gauge, the same perfect hold`);
   assert.ok(Math.abs(wrap(r.handHeading-CUTBACK.exit))<.12,`${name}: swung back down the face, handed back`);
   assert.ok(!Number.isNaN(r.backDown),`${name}: and turns back down the line`);
   assert.ok(r.minU>=1/7,`${name}: on the face all through the move (u ${r.minU.toFixed(3)})`);
   assert.ok(r.lowShare>CUTBACK.arcBottom-.02,`${name}: the arc carved on the face, never in the flats (${r.lowShare.toFixed(2)})`);
   assert.ok(r.minGap>0,`${name}: clear of the curl (${r.minGap.toFixed(1)} m)`);
  }
  assert.equal(mid.scale,1);assert.ok(Math.abs(mid.arcTime-CUTBACK.arc)<.15);
  assert.ok(small.radius<.6*big.radius,`clearly tighter at Lowers: ${small.radius.toFixed(2)} m against ${big.radius.toFixed(2)} m at Sunset`);
  assert.ok(small.radius<.8*mid.radius&&big.radius>1.1*mid.radius,`either side of the 4.2 m wave's (${mid.radius.toFixed(2)} m)`);
  assert.ok(small.arcTime<.85&&big.arcTime>1.25,`quick at Lowers (${small.arcTime.toFixed(2)} s), drawn out at Sunset (${big.arcTime.toFixed(2)} s)`);
  // The whole turn on the turn's own clock: the arc and its swing down, handed back that much sooner or later.
  assert.ok(Math.abs(small.handedAt/small.scale-big.handedAt/big.scale)<.12,`the same turn on its own clock (${small.handedAt.toFixed(2)} s, ${big.handedAt.toFixed(2)} s)`);
 }
});

test('the speed carve (Circle double-tapped): the same arc cut short, tight at Lowers and drawn out at Sunset',()=>{
 const small=cutback(lowers,{double:true}),big=cutback(sunset,{double:true});
 for(const [name,r] of [['Lowers',small],['Sunset',big]] as const){
  assert.equal(r.m.reason,'',name);assert.ok(r.m.tailFlair.speedCarve,`${name}: a speed carve`);
  assert.ok(r.turn<-1.6&&r.turn>-2.3,`${name}: cut short as it comes round toward the beach (${(r.turn*180/Math.PI).toFixed(0)} deg)`);
  assert.ok(Math.abs(wrap(r.handHeading-CUTBACK.exit))<.12,`${name}: settled onto the swing down and handed back`);
  assert.ok(r.minU>=1/7,`${name}: on the face`);
 }
 assert.ok(small.radius<.6*big.radius,`tighter at Lowers (${small.radius.toFixed(2)} against ${big.radius.toFixed(2)} m)`);
 assert.ok(small.handedAt<.85*big.handedAt,`and quicker (${small.handedAt.toFixed(2)} s against ${big.handedAt.toFixed(2)} s)`);
});

test('everything tied to the cutback\'s arc stretches with it: its clip, rail, board frame and hold-gauge windows',()=>{
 // Held on past the power end: the warning window (and the wipeout at its end) drawn out with the turn.
 for(const s of [lowers,sunset]){
  const r=cutback(s,{hold:9});
  assert.equal(r.m.reason,CUTBACK_HELD_TOO_LONG);
  const spin=CUTBACK_HOLD.spin/100*r.arcTime;
  assert.ok(Math.abs(r.spinAt-spin)<.03,`held too long at ${CUTBACK_HOLD.spin}% of its own arc (${r.spinAt.toFixed(2)} s against ${spin.toFixed(2)})`);
 }
 // The same moment of the turn reads the same at any size: clip time, rail and board frame.
 for(const k of [.6,1.3]){
  const base={phase:'slide',time:0,slideTime:0,entryHeading:.25,arcTime:CUTBACK.arc,letGo:true,held:CUTBACK.arc,driveLeft:9} as TailFlairState;
  const drawn={...base,arcTime:CUTBACK.arc*k,held:CUTBACK.arc*k,arcScale:k} as TailFlairState;
  for(const share of [.1,.3,.6,.9]){
   const a={...base,slideTime:share*CUTBACK.exitTime},b={...drawn,slideTime:share*CUTBACK.exitTime*k};
   assert.ok(Math.abs(cutbackClip(a).time-cutbackClip(b).time)<1e-9,'the clip after the arc');
   assert.ok(Math.abs(cutbackRail(a)-cutbackRail(b))<1e-9,'the rail coming off');
   assert.ok(Math.abs(cutbackFrameWeight(a)-cutbackFrameWeight(b))<1e-9,'the board frame easing off');
   const p={...base,phase:'pivot',time:share*CUTBACK.arc} as TailFlairState,q={...drawn,phase:'pivot',time:share*CUTBACK.arc*k} as TailFlairState;
   assert.ok(Math.abs(cutbackClip(p).time-cutbackClip(q).time)<1e-9&&Math.abs(cutbackRail(p)-cutbackRail(q))<1e-9&&Math.abs(cutbackFrameWeight(p)-cutbackFrameWeight(q))<1e-9,'through the arc');
   assert.ok(Math.abs(cutbackHoldGauge({...p,held:p.time})-cutbackHoldGauge({...q,held:q.time}))<1e-9,'the hold gauge reads the same share of its own arc');
  }
 }
});

/** A Square face carve: Square held on the top-turn rail from up the face, until its line has come 90 deg round. */
function faceCarve(s:WaveSettings,speed=11,rail=-1){
 const t=at(s),m=startDynamicRide(t,s),initial=rail<0?.9:-.65;
 m.x=peelPosition(waveLifecycle(t,s).peelTime,s)+30;m.u=rail<0?.232:.14;m.heading=m.course=initial;m.speed=speed;m.velocityAlong=speed*Math.cos(initial);m.velocityAcross=speed*Math.sin(initial);
 let course=initial,prev=m.course,length=0;const line:number[][]=[];
 while(m.age<3&&Math.abs(course-initial)<Math.PI/2&&!m.reason){
  stepDynamicRide(m,rail,dt,t+m.age,s,.8,.55,1);
  course+=wrap(m.course-prev);prev=m.course;length+=Math.hypot(m.velocityAlong,m.velocityAcross)*dt;line.push([m.age,m.heading,m.u,m.speed]);
 }
 return {m,duration:m.age,radius:length/Math.abs(course-initial),line};
}

test('the Square face carve: tighter and quicker on 1 m at Lowers, drawn out on 5 m at Sunset; the 4.2 m wave and the Square bottom turn untouched',()=>{
 const small=faceCarve(lowers),big=faceCarve(sunset),mid=faceCarve(ridingDefaults);
 for(const [name,r] of [['Lowers',small],['Sunset',big],['4.2 m',mid]] as const){assert.equal(r.m.reason,'',name);assert.ok(r.duration<1.5,`${name}: comes round`);}
 assert.ok(small.radius<.7*big.radius,`tighter at Lowers (${small.radius.toFixed(2)} m against ${big.radius.toFixed(2)} m)`);
 assert.ok(small.duration<.92*mid.duration&&big.duration>1.06*mid.duration,`quicker at Lowers, longer at Sunset (${small.duration.toFixed(2)}, ${mid.duration.toFixed(2)}, ${big.duration.toFixed(2)} s)`);
 // Whatever the scale, the Square bottom turn rides exactly as it did: only the face carve is drawn to the wave.
 const reference=ARC_SCALE.reference;
 try{
  for(const s of [lowers,sunset]){
   const scaled=faceCarve(s,11,1).line;ARC_SCALE.reference=1;
   const other=faceCarve(s,11,1).line;ARC_SCALE.reference=reference;
   assert.deepEqual(scaled,other,'the Square bottom turn is not drawn to the wave');
  }
  ARC_SCALE.reference=1;
  assert.notDeepEqual(faceCarve(lowers).line,small.line,'(the face carve is)');
 }finally{ARC_SCALE.reference=reference;}
});
