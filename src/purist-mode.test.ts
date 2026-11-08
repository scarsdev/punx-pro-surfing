import test from 'node:test';
import assert from 'node:assert/strict';
import {PURIST_TUNING,setPuristMode,readPuristMode,createPuristBudget,puristMoveAllowed,puristSpendMove,puristSectionLength,createPuristMoment,puristMomentTarget,puristSoundAllowed,puristAirSpin,puristTrimSpeed,puristWaveDrive,puristFaceShare} from './purist-mode';
import {puristBody,puristPadRead} from './purist-controls';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createBreakProfile,breakPeelTime} from './break-profile';
import {puristPoseView} from './purist-cutback-pose';
import {puristRumble} from './purist-haptics';
import {puristFinHoldTarget} from './purist-mode';
import {cutbackClip} from './surf-cutback';
import {tailFlairActive} from './surf-tail-flair';
import {ridingDefaults,sampleTravellingWave,type WaveSettings} from './wave';
import {setRidePace,setRideSpeed} from './ride-pace';

test('purist is asked for in the URL only',()=>{
 assert.equal(readPuristMode(new URLSearchParams('purist=1')),true);
 assert.equal(readPuristMode(new URLSearchParams('purist=0')),false);
 assert.equal(readPuristMode(new URLSearchParams('')),false);
});

test('one air a wave, one big move a section',()=>{
 const b=createPuristBudget(),reach=puristSectionLength(3);
 assert.ok(puristMoveAllowed(b,'air',0)&&puristMoveAllowed(b,'turn',0));
 puristSpendMove(b,'turn',10,3);
 assert.equal(puristMoveAllowed(b,'turn',10+reach*.5),false,'the same section has had its move');
 // (The wave's one air goes wherever it comes, a turned-on section or not: under the dynamic control every lip turn
 // used the section and no air would go, the user, Nov 8.)
 assert.ok(puristMoveAllowed(b,'air',10+reach*.5),'the air is the wave\'s, not the section\'s');
 assert.ok(puristMoveAllowed(b,'turn',10+reach+1),'a section further on is fresh');
 puristSpendMove(b,'air',10+reach+1,3);
 assert.equal(puristMoveAllowed(b,'air',10+3*reach),false,'the wave\'s air is used');
 assert.ok(puristMoveAllowed(b,'turn',10+3*reach),'turns are still there further down the line');
 assert.ok(puristSectionLength(8)>puristSectionLength(2),'bigger waves have longer sections');
});

test('the moments slow the clock, deepest at the top of an air, and it eases back',()=>{
 assert.ok(puristMomentTarget('air',0)<puristMomentTarget('air',8),'floating at the top is the slowest');
 assert.ok(puristMomentTarget('air',0)<1&&puristMomentTarget('lip')<1&&puristMomentTarget('blast')<1&&puristMomentTarget('carve')<1);
 assert.equal(puristMomentTarget('none'),1);
 const clock=createPuristMoment(),air={airPhase:'flight',airVy:0,flairMode:'',flairActive:false,power:0,bank:0,u:.25};
 for(let i=0;i<60;i++)clock.advance(1/60,air);
 assert.ok(Math.abs(clock.scale-PURIST_TUNING.slowAir)<.02,`${clock.scale}`);
 for(let i=0;i<120;i++)clock.advance(1/60,null);
 assert.ok(clock.scale>.98,'back to real time once it is over');
 // Frame-rate independent.
 const a=createPuristMoment(),b=createPuristMoment();
 for(let i=0;i<30;i++)a.advance(1/30,air);for(let i=0;i<120;i++)b.advance(1/120,air);
 assert.ok(Math.abs(a.scale-b.scale)<1e-3);
});

test('just the sea: nature, weather and wildlife sounds stay, the game\'s go',()=>{
 for(const id of ['nature:wind','nature:surf','nature:crash','sfx:thunder','sfx:dolphin-calls'])assert.ok(puristSoundAllowed(id),id);
 for(const id of ['score:smash','sfx:new-high-score','spin:360','ui:back','sfx:hazard-beep','screen:pause','trick:super-air','sfx:orb-filling'])assert.equal(puristSoundAllowed(id),false,id);
});

test('an air turns no further than the purist maximum',()=>{
 const max=PURIST_TUNING.maxSpinDegrees*Math.PI/180;
 assert.equal(puristAirSpin(1,max*.5),1);
 assert.equal(puristAirSpin(1,max+.01),0,'no more rotation the same way');
 assert.equal(puristAirSpin(-1,max+.01),-1,'he can still turn back to land it');
});

test('the wave pushes only on its face, and bigger faces carry him faster',()=>{
 assert.equal(puristFaceShare(.06),0,'none out on the flats');
 assert.ok(puristFaceShare(.2)>.99);
 assert.equal(puristWaveDrive(10,0,0,.8,.06,13),0);
 assert.ok(puristWaveDrive(10,0,0,.8,.2,13)>0);
 assert.equal(puristWaveDrive(13.5,0,0,.8,.2,13),0,'no push past trim speed: pumping takes him further');
 assert.ok(puristTrimSpeed(5)>puristTrimSpeed(2));
});

// Ride the face, then a bottom turn out to depth `deep` (u) and back up: the speed reaching the lip.
function bottomTurn(s:WaveSettings,deep:number){
 const t=40/(s.waveSpeed/3.6)+29/s.speed+4,m=startDynamicRide(t,s);
 const clamp=(v:number)=>Math.max(-1,Math.min(1,v)),pilot=(target:number)=>clamp((target-m.heading)*3-m.yawRate*.6);
 for(let i=0;i<180;i++)stepDynamicRide(m,pilot(Math.max(-.5,Math.min(.5,(.21-m.u)*10))),1/120,t+m.age,s,.3,0);
 const start=m.speed;let phase=0,out=0,minU=1,bottom=0;
 for(let i=0;i<1440&&!m.reason;i++){
  let target=-1,crouch=.3,foreAft=0;
  if(phase===0&&m.u<=deep)phase=1;
  if(phase>=1){target=1.05;crouch=.7;foreAft=.8;if(m.velocityAcross>0&&m.u>.18)phase=2;}
  if(phase===2&&m.u>=.235)return {start,lip:m.speed,out,bottom};
  bottom=Math.max(bottom,m.speed);
  stepDynamicRide(m,pilot(target),1/120,t+m.age,s,crouch,foreAft);
  if(m.u<minU){minU=m.u;const a=sampleTravellingWave(m.x,m.u,t+m.age,s),b=sampleTravellingWave(m.x,1/7,t+m.age,s);out=Math.hypot(a[0]-b[0],a[2]-b[2]);}
 }
 return {start,lip:0,out,bottom};
}

test('purist momentum: a bottom turn drawn out onto the flats bogs; the arcade\'s carries him back regardless',()=>{
 setRidePace('tight');setRideSpeed(.9);
 try{
  const s={...ridingDefaults};
  setPuristMode(false);const arcadeFoot=bottomTurn(s,.15),arcadeFlats=bottomTurn(s,.09);
  setPuristMode(true);const foot=bottomTurn(s,.15),flats=bottomTurn(s,.09);
  assert.ok(flats.out>foot.out+3,`the deep turn really is out on the flats (${foot.out.toFixed(1)} vs ${flats.out.toFixed(1)} m)`);
  assert.ok(foot.lip>foot.start*.8,`a bottom turn at the foot keeps most of its speed (${foot.start.toFixed(1)} → ${foot.lip.toFixed(1)})`);
  // (Driving back through the wave's base now adds a little on the way in (puristTurnDrive), so the rule, not v1's .6.)
  assert.ok(flats.lip<foot.lip*.7&&flats.lip<flats.start*.7,`out on the flats it bogs (${flats.lip.toFixed(1)} vs ${foot.lip.toFixed(1)} m/s at the lip, ${flats.start.toFixed(1)} in)`);
  // (The bottom turn's projection now sends him up faster than he set off (the user, Nov 8: 'a touch more projection'),
  // but the climb itself still costs what the drop gave.)
  assert.ok(foot.lip<foot.bottom,`climbing to the lip costs speed (${foot.bottom.toFixed(1)} at the bottom, ${foot.lip.toFixed(1)} at the lip)`);
  // (The arcade's wave engine: the same climb from the flats arrives as fast as from the foot.)
  assert.ok(arcadeFlats.lip>arcadeFoot.lip*.9,`arcade ${arcadeFlats.lip.toFixed(1)} vs ${arcadeFoot.lip.toFixed(1)}`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

test('purist trim speed grows with the wave',()=>{
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const trim=(height:number)=>{const s={...ridingDefaults,height},t=40/(s.waveSpeed/3.6)+29/s.speed+4,m=startDynamicRide(t,s);
   for(let i=0;i<1200&&!m.reason;i++)stepDynamicRide(m,Math.max(-1,Math.min(1,(Math.max(-.5,Math.min(.5,(.2-m.u)*10))-m.heading)*3-m.yawRate*.6)),1/120,t+m.age,s,.3,0);return m.speed;};
  const small=trim(2),big=trim(5.5);
  assert.ok(big>small+2,`${small.toFixed(1)} vs ${big.toFixed(1)} m/s`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

test('Control B: the right stick into the turn drives it, against it snaps, down compresses',()=>{
 assert.ok(puristBody(.8,.9,0).power>.9,'into the turn: full power');
 assert.equal(puristBody(.8,-.9,0).power,0);
 assert.ok(puristBody(.8,-.9,0).snap,'against the turn: the snap');
 assert.equal(puristBody(0,-.9,0).snap,false,'no snap without a turn');
 assert.ok(puristBody(0,0,1).compress>.99);
 assert.ok(puristBody(0,0,-1).unweight);
 const pad=(axes:number[],pressed:number[]=[])=>({axes,buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i),value:pressed.includes(i)?1:0}))});
 const ride=puristPadRead(pad([1,0,1,0]),false);
 assert.ok(ride.rail<-.9&&ride.power>.9,'left stick steers, right stick into it powers');
 assert.equal(ride.trick.held,false,'no flips or specials');
 // (Out on the face the cutback is the sticks' own: R2 / Circle grab the rail only in the tube.)
 assert.equal(puristPadRead(pad([1,0,0,0],[7]),false).grab,0,'no canned cutback on a button');
 assert.equal(puristPadRead(pad([1,0,0,0],[6]),false,0,true).grab,1,'L2 grabs the rail in the tube');
 // (Control B v2: R2 is the back foot's stamp, the right stick across the twist, up going light.)
 const body=puristPadRead(pad([1,0,.8,-1],[7]),false,0,false,-1);
 assert.ok(body.stamp>.99&&body.unweight>.9&&body.twist<-.5&&body.armThrow===-1,'R2 stamps, the right stick twists and goes light, R1 throws');
 assert.equal(puristPadRead(pad([0,0,0,0],[]),false,0,true,-1).armThrow,0,'in the tube the bumpers are the hand drags');
 const air=puristPadRead(pad([1,0,0,1],[0]),true);
 assert.ok(air.airSpin>0&&!!air.aerialGrab&&air.aerial,'in the air: left stick turns, right stick grabs');
});

// A cutback drawn with the sticks from high on the face: the left stick held `rail` round, the right stick's exertion
// `power` (as the game sends it: the power carve and its Square press).
function stickCutback(rail:number,power:number){
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},x=20+s.profile.length*.38;
 const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-14,s.speed);
 const m=startDynamicRide(time,s),h=.15,v=11;Object.assign(m,{x,u:.23,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
 let turned=0,prev=m.heading,minU=1,canned=false;
 for(let i=0;i<6*120&&!m.reason&&Math.abs(turned)<2*Math.PI;i++){
  m.square=power>.35;m.squareBuffer=m.square&&i===0?.25:Math.max(0,(m.squareBuffer??0)-1/120);
  stepDynamicRide(m,-rail,1/120,time+m.age,s,.5,0,power);
  const d=m.heading-prev;turned+=Math.atan2(Math.sin(d),Math.cos(d));prev=m.heading;minU=Math.min(minU,m.u);
  if(m.tailFlair.phase!=='idle')canned=true;
 }
 return {turned:Math.abs(turned),minU,canned,arc:m.puristArc};
}

test('purist cutback: the sticks carve it right round, the arc is his, and the right stick\'s exertion tightens it',()=>{
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const driven=stickCutback(.5,1),lazy=stickCutback(.5,0),full=stickCutback(1,.6);
  for(const c of [driven,full]){
   assert.ok(c.turned>=2*Math.PI-.05,`right round (${(c.turned*180/Math.PI).toFixed(0)}°)`);
   assert.equal(c.canned,false,'no canned lip move takes the arc over');
   assert.ok(c.arc?.latched&&c.arc.count===1,'it is a cutback');
   assert.ok(c.minU>.13,`it stays on the face (u ${c.minU.toFixed(3)})`);
  }
  assert.ok(lazy.minU<driven.minU-.04,`half a left stick without the right stick's drive runs wide out toward the flats (${lazy.minU.toFixed(3)} vs ${driven.minU.toFixed(3)})`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

test('purist cutback styling: a stick cutback wears the Circle cutback\'s pose, timed by its own arc, once an arc',()=>{
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const s={...ridingDefaults,profile:createBreakProfile('snapper')},x=20+s.profile.length*.38;
  const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-14,s.speed);
  const ride=(releaseAt:number)=>{
   const m=startDynamicRide(time,s),h=.15,v=11;Object.assign(m,{x,u:.23,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
   let clip=-1,poses=0,was=false,released=false,speedCarve=false,viewed=false;
   for(let i=0;i<3*120;i++){
    const f=m.puristCutbackPose as (typeof m.puristCutbackPose&{unwrapped?:number})|undefined;
    if(!released&&f&&(f.unwrapped??0)<releaseAt)released=true;
    stepDynamicRide(m,released?0:-1,1/120,time+m.age,s,.5,0,released?0:1);
    const g=m.puristCutbackPose;
    if(g&&!was)poses++;was=!!g;
    if(g){
     assert.equal(tailFlairActive(m.tailFlair),false,'pose only: the canned move never runs');
     const v=puristPoseView(m);viewed||=v.tailFlair===g&&v.x===m.x&&v!==m;
     if(g.phase==='pivot'){const t=cutbackClip(g).time;assert.ok(t>=clip-1e-9,'the clip goes forward with the arc');clip=t;}
     speedCarve||=!!g.speedCarve;
    }
   }
   assert.equal(puristPoseView(m),m,'no pose: the ride as it is');
   return {poses,clip,speedCarve,viewed};
  };
  const full=ride(-99),early=ride(-1.6);
  assert.equal(full.poses,1,'one pose for the arc, though it carves on round');
  assert.ok(full.viewed,'the look sees the cutback');
  assert.ok(full.clip>.8,`the body comes round the Circle cutback's clip (${full.clip.toFixed(2)})`);
  assert.equal(full.speedCarve,false);
  assert.ok(early.speedCarve,'let go early: the Circle cutback\'s early exit');
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

// A bottom turn from a drop down the face back up it: the left stick `rail`, the right stick's drive `power` and its
// compression `crouch` as Control B sends them. The speed out of it (climbing past 50 deg) and how long it takes.
function bottomTurnDriven(rail:number,power:number,crouch:number){
 const s={...ridingDefaults,profile:createBreakProfile('lowers')},x=20+s.profile.length*.38;
 const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-14,s.speed);
 const m=startDynamicRide(time,s),h=-1,v=10;Object.assign(m,{x,u:.2,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
 let turning=false,entry=0,start=0;
 for(let i=0;i<5*120&&!m.reason;i++){
  if(!turning&&m.u<=.165){turning=true;entry=m.speed;start=m.age;}
  if(turning&&m.heading>=.9)return {entry,exit:m.speed,time:m.age-start};
  m.square=turning&&power>.35;
  stepDynamicRide(m,turning?rail:Math.max(-1,Math.min(1,(-1-m.heading)*3-m.yawRate*.6)),1/120,time+m.age,s,turning?crouch:.3,0,turning?power:0);
 }
 return {entry,exit:0,time:9};
}

test('purist bottom turn: driving hard through it gains speed and tightens it; the left stick alone holds it',()=>{
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const lazy=bottomTurnDriven(1,0,.3),driven=bottomTurnDriven(1,1,.8),half=bottomTurnDriven(.6,1,.8);
  assert.ok(driven.exit>driven.entry+.6,`driven: ${driven.entry.toFixed(1)} → ${driven.exit.toFixed(1)} m/s`);
  assert.ok(half.exit>half.entry+.6,`half a left stick, driven: ${half.entry.toFixed(1)} → ${half.exit.toFixed(1)} m/s`);
  assert.ok(lazy.exit>lazy.entry-1,`left stick alone keeps most of it: ${lazy.entry.toFixed(1)} → ${lazy.exit.toFixed(1)}`);
  assert.ok(driven.exit>lazy.exit+.8,'the drive is worth having');
  assert.ok(driven.time<lazy.time*.85,`and it tightens the turn (${driven.time.toFixed(2)} vs ${lazy.time.toFixed(2)} s)`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

// The dynamic control's top turn from a climb at the lip: the left stick's rail, the body (purist-mode.ts PuristBodyInput)
// against time from when he reaches `at` (u). Rotation, slide, speed out, canned move, wipeout.
type TopTurn={at:number;rail:number;railFor:number;twist:number;twistFor:number;light:number;lightAt:number;stamp:number;throwAt:number};
function dynamicTopTurn(p:TopTurn,v=11.5,h=1.1){
 const s={...ridingDefaults,profile:createBreakProfile('lowers')},x=20+s.profile.length*.38;
 const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-14,s.speed);
 const m=startDynamicRide(time,s);Object.assign(m,{x,u:.16,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
 let st=-1,turned=0,prev=m.heading,slide=0,out=0,canned=false;const DT=1/120;
 for(let i=0;i<4/DT&&!m.reason;i++){
  const t=i*DT;if(st<0&&m.u>=p.at)st=t;const k=st<0?-1:t-st,on=k>=0;
  stepDynamicRide(m,on&&k<p.railFor?-p.rail:0,DT,time+m.age,s,.3,0,on&&k<p.twistFor?Math.max(0,p.twist):0,0,0,undefined,undefined,false,undefined,undefined,
   {twist:on&&k<p.twistFor?-p.twist:0,stamp:on?p.stamp:0,unweight:on&&k>=p.lightAt&&k<p.lightAt+p.light?1:0,armThrow:on&&p.throwAt>=0&&k>=p.throwAt&&k<p.throwAt+DT*1.5?-1:0});
  if(on){const d=m.heading-prev;turned+=Math.atan2(Math.sin(d),Math.cos(d));slide=Math.max(slide,Math.abs(m.slip??0));if(k>=1.5&&!out)out=m.speed;canned||=m.tailFlair.phase!=='idle';}
  prev=m.heading;
 }
 return {turned:Math.abs(turned),slide,out,canned,reason:m.reason};
}

test('dynamic control: no set lip moves, and no two top turns alike',()=>{
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const rows=[];
  for(let n=0;n<30;n++){
   const r=dynamicTopTurn({at:.19+rnd()*.07,rail:rnd(),railFor:.3+rnd(),twist:rnd()*2-.3,twistFor:.15+rnd()*.6,lightAt:rnd()*.4,light:rnd()<.7?rnd()*.6:0,stamp:rnd()<.4?rnd():0,throwAt:rnd()<.35?rnd()*.4:-1},10+rnd()*3,.9+rnd()*.4);
   assert.equal(r.canned,false,'no canned lip move starts under the dynamic control');
   if(!r.reason)rows.push(r);
  }
  // (Different by their shape, how far round and how far the tail went: with the fins holding (Nov 8, 'not like I have 3 big
  // fins') a clean turn keeps its speed, so the exit speed no longer tells them apart.)
  const buckets=new Set(rows.map(r=>`${Math.round(r.turned*180/Math.PI/15)}|${Math.round(r.slide*180/Math.PI/5)}`));
  assert.ok(buckets.size>=rows.length*.6,`${buckets.size} different shapes from ${rows.length} ridden top turns`);
  const turned=rows.map(r=>r.turned*180/Math.PI).sort((a,b)=>a-b),slides=rows.map(r=>r.slide*180/Math.PI).sort((a,b)=>a-b);
  assert.ok(turned[0]<100&&turned.at(-1)!>200,`top turns from gentle to full snaps (${turned[0].toFixed(0)}-${turned.at(-1)!.toFixed(0)}°)`);
  assert.ok(slides[0]<15&&slides.at(-1)!>40,`the tail held in to slid well out (${slides[0].toFixed(0)}-${slides.at(-1)!.toFixed(0)}°)`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

test('dynamic control: the fins hold as he stands on them; a slide scrubs speed the longer it is held; over-cooked, he loses it',()=>{
 assert.ok(puristFinHoldTarget(1,0,.2,true)>puristFinHoldTarget(0,0,.2,true),'the stamp bites');
 assert.ok(puristFinHoldTarget(0,1,.2,true)<.3,'going light lets go');
 assert.ok(puristFinHoldTarget(0,0,.28,true)<puristFinHoldTarget(0,0,.2,true),'the tail out over the lip lets go');
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const base={at:.245,rail:1,railFor:.6,twist:1,twistFor:.5,lightAt:0,stamp:0,throwAt:-1};
  const short=dynamicTopTurn({...base,light:.1}),long=dynamicTopTurn({...base,rail:0,light:.6,throwAt:0});
  assert.ok(long.slide>short.slide,`thrown and held light, the tail goes further out (${(long.slide*57.3).toFixed(0)} vs ${(short.slide*57.3).toFixed(0)}°)`);
  assert.ok(long.out<short.out,`and scrubs more speed (${long.out.toFixed(1)} vs ${short.out.toFixed(1)} m/s)`);
  const cooked=dynamicTopTurn({...base,rail:0,twistFor:1.6,light:1.6,throwAt:0});
  assert.ok(/Spun out|Lost the tail/.test(cooked.reason),`spun round and round: ${cooked.reason||'still riding'}`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

test('purist rumble: still when the board runs true, the fins chatter near their grip, a slide buzzes',()=>{
 const calm={gripUsage:.3,finHold:1,slideSpray:0,slip:0,airPhase:'grounded',grounded:true,reason:''};
 assert.equal(puristRumble(calm).weak,0);
 assert.ok(puristRumble({...calm,gripUsage:1.2}).weak>.2,'near the grip');
 assert.ok(puristRumble({...calm,slideSpray:1}).weak>=.5,'sliding');
 assert.equal(puristRumble({...calm,gripUsage:1.5,grounded:false}).weak,0,'in the air the fins are quiet');
});

test('dynamic control: a top turn made with the body wears a lip move\'s styling, timed by its own rotation',()=>{
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const s={...ridingDefaults,profile:createBreakProfile('lowers')},x=20+s.profile.length*.38;
  const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-14,s.speed);
  const ride=(light:number)=>{
   const m=startDynamicRide(time,s),h=1.1,v=11.5;Object.assign(m,{x,u:.16,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
   let st=-1;const phases:string[]=[],kinds=new Set<string>();let viewed=false;
   for(let i=0;i<3*120&&!m.reason;i++){
    const t=i/120;if(st<0&&m.u>=.235)st=t;const k=st<0?-1:t-st,on=k>=0&&k<.6;
    stepDynamicRide(m,on?-1:0,1/120,time+m.age,s,.3,0,on?1:0,0,0,undefined,undefined,false,undefined,undefined,{twist:on?-1:0,stamp:0,unweight:k>=0&&k<light?1:0,armThrow:0});
    const f=m.puristLipPose;
    if(f){kinds.add(`${f.mode}/${f.release?'tail':'reentry'}`);if(phases.at(-1)!==f.phase)phases.push(f.phase);viewed||=puristPoseView(m).tailFlair===f;assert.equal(m.tailFlair.phase,'idle','pose only');}
   }
   return {phases,kinds,viewed};
  };
  const reentry=ride(0),tail=ride(.3);
  assert.deepEqual(reentry.phases,['pivot','slide','reentry'],'the hit, the drop, the regrab');
  assert.ok(reentry.viewed,'the look sees it');
  assert.ok(reentry.kinds.has('release/reentry'),`fins holding: the re-entry (${[...reentry.kinds]})`);
  assert.ok(tail.kinds.has('release/tail'),`light on the tail: the snap to tail release (${[...tail.kinds]})`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});
