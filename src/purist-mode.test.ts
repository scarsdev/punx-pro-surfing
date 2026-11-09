import test from 'node:test';
import assert from 'node:assert/strict';
import {PURIST,createPuristLoad,stepPuristLoad,PURIST_TUNING,setPuristMode,readPuristMode,createPuristBudget,puristMoveAllowed,puristSpendMove,puristSectionLength,createPuristMoment,puristMomentTarget,puristSoundAllowed,puristAirSpin,puristTrimSpeed,puristWaveDrive,puristFaceShare,puristOpenStall} from './purist-mode';
import {puristBody,puristPadRead} from './purist-controls';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createBreakProfile,breakPeelTime} from './break-profile';
import {puristPoseView} from './purist-cutback-pose';
import {cutbackClip} from './surf-cutback';
import {tailFlairActive} from './surf-tail-flair';
import {ridingDefaults,sampleTravellingWave,type WaveSettings} from './wave';
import {setRidePace,setRideSpeed} from './ride-pace';

test('purist is asked for in the URL only',()=>{
 assert.equal(readPuristMode(new URLSearchParams('purist=1')),true);
 assert.equal(readPuristMode(new URLSearchParams('purist=0')),false);
 assert.equal(readPuristMode(new URLSearchParams('')),false);
});

test('a few airs a wave, a section apart; one big move a section',()=>{
 const b=createPuristBudget(),reach=puristSectionLength(3),max=PURIST_TUNING.airsPerWave;
 assert.ok(max>1&&max<6,'more than one air a wave, never a run of them');
 assert.ok(puristMoveAllowed(b,'air',0)&&puristMoveAllowed(b,'turn',0));
 puristSpendMove(b,'turn',10,3);
 assert.equal(puristMoveAllowed(b,'turn',10+reach*.5),false,'the same section has had its move');
 // (A turn doesn't take an air away: the user, Nov 8, airs were refused after a turn on the same section.)
 assert.ok(puristMoveAllowed(b,'air',10+reach*.5),'an air after a turn on the section');
 puristSpendMove(b,'air',10+reach*.5,3);
 assert.equal(puristMoveAllowed(b,'air',10+reach*.9),false,'no second air straight after the first');
 assert.ok(puristMoveAllowed(b,'air',10+reach*1.6),'another air a section on');
 // (Not one strict air a wave, but not 16 either: the user, Nov 8.)
 let x=10+reach*1.6;for(let i=b.airs;i<max;i++){assert.ok(puristMoveAllowed(b,'air',x));puristSpendMove(b,'air',x,3);x+=reach*1.1;}
 assert.equal(puristMoveAllowed(b,'air',x+reach*5),false,`${max} airs and the wave's airs are used`);
 assert.ok(puristMoveAllowed(b,'turn',x+reach*5),'turns are still there further down the line');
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
 const start=m.speed;let phase=0,out=0,minU=1;
 for(let i=0;i<1440&&!m.reason;i++){
  let target=-1,crouch=.3,foreAft=0;
  if(phase===0&&m.u<=deep)phase=1;
  if(phase>=1){target=1.05;crouch=.7;foreAft=.8;if(m.velocityAcross>0&&m.u>.18)phase=2;}
  if(phase===2&&m.u>=.235)return {start,lip:m.speed,out};
  stepDynamicRide(m,pilot(target),1/120,t+m.age,s,crouch,foreAft);
  if(m.u<minU){minU=m.u;const a=sampleTravellingWave(m.x,m.u,t+m.age,s),b=sampleTravellingWave(m.x,1/7,t+m.age,s);out=Math.hypot(a[0]-b[0],a[2]-b[2]);}
 }
 return {start,lip:0,out};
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
  assert.ok(foot.lip<foot.start,'climbing to the lip costs speed');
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
 assert.equal(puristPadRead(pad([1,0,0,0],[7]),false,0,true).grab,1,'R2 grabs the rail in the tube');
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

test('load and release: compress through the bottom turn, let it go climbing out: speed up the face',()=>{
 // The rule on its own: loaded only while a turn loads him; the whole load released climbing out, a share early or late.
 const L=createPuristLoad(),step=(crouch:number,heading:number,u=.15,yaw=2.5)=>stepPuristLoad(L,1/120,{crouch,u,speed:11,yawRate:yaw,heading,ceiling:20});
 for(let i=0;i<60;i++)step(.9,-.3);
 assert.ok(L.load>.5,`a turn compressed into loads it (${L.load.toFixed(2)})`);
 let pushed=0;for(let i=0;i<60;i++)pushed+=step(.1,.6,.2,0)/120;
 assert.ok(pushed>1.2&&L.quality===1,`let go climbing out: ${pushed.toFixed(2)} m/s up the face`);
 const late=createPuristLoad();for(let i=0;i<60;i++)stepPuristLoad(late,1/120,{crouch:.9,u:.15,speed:11,yawRate:2.5,heading:-.3,ceiling:20});
 stepPuristLoad(late,1/120,{crouch:.1,u:.25,speed:11,yawRate:0,heading:1,ceiling:20});
 assert.equal(late.quality,PURIST_TUNING.releaseMiss,'let go at the lip: only a share');
 const flat=createPuristLoad();for(let i=0;i<60;i++)stepPuristLoad(flat,1/120,{crouch:.9,u:.15,speed:11,yawRate:0,heading:-.3,ceiling:20});
 assert.ok(flat.load<.05,'compressed without turning, nothing to load');
 // In the ride: the same bottom turn, compressed and released, with Load & Release on and off.
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const s={...ridingDefaults,profile:createBreakProfile('lowers')},x=20+s.profile.length*.38;
  const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-14,s.speed);
  const lip=(load:boolean,compress:boolean)=>{PURIST.load=load;
   const m=startDynamicRide(time,s),h=-1,v=10;Object.assign(m,{x,u:.2,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
   let turning=false;
   for(let i=0;i<5*120&&!m.reason;i++){
    if(!turning&&m.u<=.165)turning=true;
    if(turning&&m.heading>.9&&m.u>=.235)return m.speed;
    const c=compress&&(turning?m.heading<.35:m.u<.18)?.9:.15;
    stepDynamicRide(m,turning?(m.heading<.9?1:0):Math.max(-1,Math.min(1,(-1-m.heading)*3-m.yawRate*.6)),1/120,time+m.age,s,c,0,0);
   }
   return 0;};
  const off=lip(false,true),plain=lip(true,false),released=lip(true,true);
  assert.ok(released>off+1.5,`released climbing out: ${released.toFixed(1)} m/s at the lip, ${off.toFixed(1)} with it off`);
  assert.ok(Math.abs(plain-lip(false,false))<.05,'never compressed, the same turn as with it off');
 }finally{PURIST.load=true;setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});

test('stall guard: a thumb drifting down the face on the drop or through the bottom turn never brakes him; a stall meant still stalls',()=>{
 // The rule: a firm pull straight back, up on the face, level or climbing, stalls; diagonal, half-hearted, pointing
 // down the face or down at the bottom of the wave, it does not.
 assert.ok(puristOpenStall(1,0,.22,0)>.9,'pulled straight back trimming up on the face: the stall');
 assert.ok(puristOpenStall(.8,.1,.22,.2)>.6,'nearly straight back, climbing a little: the stall');
 assert.equal(puristOpenStall(.6,.6,.22,0),0,'pushed diagonally: steering, not a stall');
 assert.equal(puristOpenStall(.4,0,.22,0),0,'half-hearted: the back foot\'s weight, not a stall');
 assert.equal(puristOpenStall(1,0,.22,-1),0,'pointed down the face (the drop): no stall');
 assert.equal(puristOpenStall(1,0,.14,.5),0,'down at the bottom of the wave (the bottom turn): no stall');
 // In the ride: the drop and bottom turn with 60% of the stick pulled back the whole way, guarded and not.
 setRidePace('tight');setRideSpeed(.9);setPuristMode(true);
 try{
  const s={...ridingDefaults,profile:createBreakProfile('lowers')},x=20+s.profile.length*.38;
  const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-14,s.speed);
  const ride=(back:number,guard:boolean)=>{
   const m=startDynamicRide(time,s),h=-1,v=11.5;Object.assign(m,{x,u:.2,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
   let turning=false,slowest=99;
   for(let i=0;i<5*120&&!m.reason;i++){
    if(!turning&&m.u<=.16)turning=true;
    if(turning)slowest=Math.min(slowest,m.speed);
    if(turning&&m.heading>.9&&m.u>=.235)return {lip:m.speed,slowest};
    const rail=turning?(m.heading<.9?1:0):Math.max(-1,Math.min(1,(-1-m.heading)*3-m.yawRate*.6));
    const stall=guard?puristOpenStall(back,rail,m.u,m.heading):back;
    stepDynamicRide(m,rail,1/120,time+m.age,s,0,back,0,0,0,undefined,{stall,armDrag:0});
   }
   return {lip:0,slowest};};
  const clean=ride(0,true),guarded=ride(.44,true),raw=ride(.44,false);
  assert.ok(raw.lip===0||raw.lip<clean.lip-1,`unguarded, it brakes (${raw.slowest.toFixed(1)} m/s at the slowest)`);
  assert.ok(guarded.lip>clean.lip-.4&&guarded.slowest>clean.slowest-.5,`guarded: ${guarded.lip.toFixed(1)} m/s at the lip, ${clean.lip.toFixed(1)} with the stick level`);
 }finally{setPuristMode(false);setRidePace('classic');setRideSpeed(1);}
});
