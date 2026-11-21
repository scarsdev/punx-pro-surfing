import {createBreakProfile,breakPeelTime,breakPosition} from './break-profile';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBarrelState,stepBarrelStall,barrelExitAcceleration,barrelBrake,stepBarrel,tryFoamballPush,foamballAcceleration,stepBarrelPump,barrelPumpAcceleration,barrelDisciplinePoints} from './surf-barrel';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {defaults,ridingDefaults,peelPosition,waveLifecycle,barrelDimensions} from './wave';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
const step=1/120,time=26;
test('foamball burst requires earned ability and a timed pump, not a random seed',()=>{
 for(const seed of [1,2,7,99]){
  const b=createBarrelState(seed);b.inside=true;
  assert.equal(tryFoamballPush(b,14,16),false);
  b.skillLevel=2;assert.equal(tryFoamballPush(b,14,16),false,'ability alone is not rescue');
  for(let n=0;n<48;n++)stepBarrelPump(b,.9,step);
  stepBarrelPump(b,.3,step);assert.equal(b.pumpCycles,1);
  assert.equal(tryFoamballPush(b,3,16),false,'no early rescue');
  assert.equal(tryFoamballPush(b,14,16),true);assert.equal(b.foamPushes,1);assert.equal(b.seed,seed);
  assert.ok(foamballAcceleration(b,8)>0);assert.equal(foamballAcceleration(b,18),0);
  for(let n=0;n<240;n++)assert.equal(tryFoamballPush(b,14,16),false,'one burst per tube');
 }
});
test('compression-release pumps give finite strokes; held tuck, short taps and pause cannot farm',()=>{
 const b=createBarrelState();b.inside=true;
 for(let n=0;n<360;n++)stepBarrelPump(b,.9,step);
 assert.equal(b.pumpCycles,0);assert.equal(barrelPumpAcceleration(b,6,8),0);
 stepBarrelPump(b,.3,step);assert.equal(b.pumpCycles,1);assert.ok(barrelPumpAcceleration(b,6,8)>0);
 for(let n=0;n<180;n++)stepBarrelPump(b,.3,step);
 assert.equal(b.pumpCycles,1);assert.equal(barrelPumpAcceleration(b,6,8),0);
 for(let n=0;n<100;n++){stepBarrelPump(b,.9,step);stepBarrelPump(b,.3,step);}
 assert.equal(b.pumpCycles,1,'short taps cannot charge');
 const before=structuredClone(b);stepBarrelPump(b,.9,0);assert.deepEqual(b,before);
});
test('depth, precision stalls and pumps raise clean-exit points without multiplying indefinitely',()=>{
 const shallow=barrelDisciplinePoints(5,.2,0,0),deep=barrelDisciplinePoints(5,.8,0,0);
 assert.ok(deep>shallow);assert.ok(barrelDisciplinePoints(5,.8,1,2)>deep);
 assert.equal(barrelDisciplinePoints(30,1,6,8),barrelDisciplinePoints(300,2,60,80));
});
test('Down is analog stall; L1 drag is independent and released on blur/disconnect',()=>{
 const pad:SurfPad={index:0,id:'DualSense',mapping:'standard',connected:true,axes:[0,.6],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 pad.buttons[4].pressed=true;
 const read=createSurfGamepad(),a=read.read([pad]);assert.ok(a.stall>0&&a.stall<1);assert.equal(a.armDrag,1);assert.equal(a.grab,0);assert.equal(a.boost,false);assert.ok(a.active);
 for(const a of [read.read([pad],false),read.read([])]){assert.equal(a.armDrag,0);assert.equal(a.stall,0);}
 pad.axes=[0,-1];pad.buttons[4].pressed=false;assert.equal(read.read([pad]).stall,0);
});
test('brake dissipates energy, drag never accelerates a slow board and steering overrides line damping',()=>{
 for(const along of [-12,0,1,15])for(const across of [-4,0,4]){
  const a=barrelBrake(along,across,1,1,0,8.5,.1);assert.ok(Math.hypot(a.along,a.across)<=Math.hypot(along,across));
 }
 assert.equal(barrelBrake(.2,0,0,1,0,8.5,.1).along,.2);
 assert.ok(barrelBrake(9,3,0,1,1,8.5,.1).across>barrelBrake(9,3,0,1,0,8.5,.1).across);
});
test('full stall reduces live pace more than partial stall and release restores planing',()=>{
 const runs=[0,.5,1].map(stall=>{
  const m=startDynamicRide(time,defaults);m.heading=m.course=0;m.velocityAcross=0;
  for(let n=0;n<120;n++)stepDynamicRide(m,0,step,time+n*step,defaults,0,0,0,0,0,undefined,{stall,armDrag:0});
  return m;
 });
 assert.ok(runs[2].speed<runs[1].speed&&runs[1].speed<runs[0].speed);assert.ok(runs[2].speed<2,'full tail pressure should decisively stall within the first second');
 const m=runs[2],stalled=m.speed;
 for(let n=0;n<180;n++)stepDynamicRide(m,0,step,time+1+n*step,defaults,0,0,0,0,0,undefined,{stall:0,armDrag:0});
 assert.ok(m.speed>stalled+2,'release must recover from below planing threshold');
});
test('tube scoring requires cover and a clean exit, with recoverable warning before failure',()=>{
 const b=createBarrelState(),p=peelPosition(waveLifecycle(time,defaults).peelTime,defaults),m={x:p-5,u:.189,course:0,reason:''};
 for(let n=0;n<240;n++)stepBarrel(b,m,step,time,defaults);
 assert.ok(b.inside);assert.equal(b.score,0);assert.ok(b.time>1.9);
 // A near miss warns; actual overlap has its own sustained-contact tests.
 m.u=.205;for(let n=0;n<30;n++)stepBarrel(b,m,step,time,{...defaults,height:2});assert.ok(b.danger>0&&b.danger<1);assert.equal(m.reason,'');
 m.u=.189;for(let n=0;n<100;n++)stepBarrel(b,m,step,time,defaults);assert.equal(b.danger,0);
 m.x=p+2;stepBarrel(b,m,step,time,defaults);assert.equal(b.completed,1);assert.ok(b.score>200);
 const score=b.score;for(let n=0;n<120;n++)stepBarrel(b,m,step,time,defaults);assert.equal(b.score,score,'no repeat award while outside');
});
test('foamball and bad lines have consequences; unformed waves cannot award tubes',()=>{
 const p=peelPosition(waveLifecycle(time,defaults).peelTime,defaults),b=createBarrelState(),m={x:p-5,u:.189,course:0,reason:''};
 stepBarrel(b,m,step,time,defaults);m.x=p-barrelDimensions(defaults).closure-4;
 for(let n=0;n<130;n++)stepBarrel(b,m,step,time,defaults);
 assert.match(m.reason,/foamball/);assert.equal(b.score,0);
 const none=createBarrelState();m.reason='';for(let n=0;n<500;n++)stepBarrel(none,m,step,0,defaults);assert.equal(none.inside,false);assert.equal(none.score,0);
});
test('wet hand drag reduces speed and releases without overwriting forward drive',()=>{
 const run=(armDrag:number)=>{const m=startDynamicRide(time,defaults);m.x=peelPosition(waveLifecycle(time,defaults).peelTime,defaults)-5;m.u=.189;m.heading=m.course=0;m.velocityAlong=10;m.velocityAcross=0;
  for(let n=0;n<60;n++)stepDynamicRide(m,0,step,time+n*step,defaults,0,0,0,0,0,undefined,{stall:0,drive:1,armDrag,handContact:1});return m;};
 const dry=run(0),wet=run(1);assert.ok(wet.speed<dry.speed);assert.ok(wet.barrel.drag>.9);assert.ok(wet.barrel.drive>.9);
 for(let n=0;n<60;n++)stepDynamicRide(wet,0,step,time+.5+n*step,defaults,0,0,0,0,0,undefined,{stall:0,drive:1,armDrag:0,handContact:1});
 assert.ok(wet.barrel.drag<.02);assert.equal(wet.reason,'');
});

test('stall bites immediately, remains analog, releases quickly and does not wind up while paused or airborne',()=>{
 const b=createBarrelState(),levels:number[]=[];
 for(let n=0;n<360;n++){stepBarrelStall(b,1,step);if([11,59,119,239,359].includes(n))levels.push(b.stall);}
 assert.ok(levels[0]>.55&&levels[1]>.79);for(let i=1;i<levels.length;i++)assert.ok(levels[i]>=levels[i-1]);assert.ok(levels[4]>.79&&levels[4]<=.8);
 const before={...b};stepBarrelStall(b,0,0);assert.deepEqual(b,before);
 for(let n=0;n<36;n++)stepBarrelStall(b,0,step);assert.ok(b.stall<.01);assert.equal(b.stallHold,0);
 for(let n=0;n<12;n++)stepBarrelStall(b,1,step);assert.ok(b.stall>.55,'every new press bites immediately');stepBarrelStall(b,1,step,false);assert.equal(b.stall,0);assert.equal(b.stallHold,0);
 const partial=createBarrelState();for(let n=0;n<360;n++)stepBarrelStall(partial,.5,step);assert.ok(Math.abs(partial.stall-levels[4]/2)<1e-6);
 const at=(hz:number)=>{const state=createBarrelState();for(let n=0;n<hz*1.2;n++)stepBarrelStall(state,1,1/hz);return state.stall;};assert.ok(Math.abs(at(30)-at(120))<.015);
});
test('forward drive helps project through cover and cannot boost outside it or beyond its ceiling',()=>{
 const run=(inside:boolean,drive:number)=>{const m=startDynamicRide(time,ridingDefaults);m.heading=m.course=0;m.velocityAlong=Math.min(7,ridingDefaults.speed*.8);m.velocityAcross=0;m.u=.189;m.x=peelPosition(waveLifecycle(time,ridingDefaults).peelTime,ridingDefaults)-(inside?4:-8);
  for(let n=0;n<60;n++)stepDynamicRide(m,0,step,time+n*step,ridingDefaults,0,0,0,0,0,undefined,{stall:0,drive,armDrag:0});return m;};
 const coast=run(true,0),drive=run(true,1);assert.ok(drive.barrel.inside);assert.ok(drive.velocityAlong>coast.velocityAlong+.3,'forward input must accelerate toward the exit');
 const dryCoast=run(false,0),dryDrive=run(false,1);assert.equal(dryDrive.velocityAlong,dryCoast.velocityAlong);assert.equal(dryDrive.barrel.drive,0);
 assert.equal(barrelExitAcceleration(30,1,8.5),0);assert.equal(barrelExitAcceleration(5,0,8.5),0);assert.ok(barrelExitAcceleration(5,.5,8.5)<barrelExitAcceleration(5,1,8.5));
});

test('Teahupoo seed 2: forward drive projects through the barrel while feathering pigdog hand drag',()=>{
 const settings={...ridingDefaults,profile:createBreakProfile('teahupoo',2,120,0)},x=breakPosition(settings.profile,.3);
 const start=40/(settings.waveSpeed/3.6)+29/settings.speed+breakPeelTime(settings.profile,x+4,settings.speed);
 const run=(drive:number)=>{const m=startDynamicRide(start,settings);m.x=x;m.u=.189;m.heading=m.course=0;m.velocityAlong=8;m.velocityAcross=0;m.pigdog=true;
  for(let n=0;n<72;n++)stepDynamicRide(m,0,step,start+n*step,settings,0,0,0,1,0,undefined,{stall:0,drive,armDrag:0,handContact:1});return m;};
 const coast=run(0),forward=run(1);
 assert.equal(forward.reason,'');assert.ok(forward.barrel.inside||forward.barrel.completed>0);
 assert.ok(forward.velocityAlong>coast.velocityAlong+1,'forward input should clearly project faster than the held pigdog');
 assert.ok(forward.barrel.drag<coast.barrel.drag*.1,'forward pressure feathers the automatic front-hand brake');
 assert.ok(forward.grab>.9,'rear rail grip remains held');
});

test('the tube rhythm holds him in the pocket while he keeps the beat; misses sink him; the stick still wins',async()=>{
 const {RHYTHM_POCKET,stepBarrelPocket}=await import('./surf-barrel');
 const tube=(depth:number,sink:number,grip=1,slip=0)=>{const b=createBarrelState(1);b.inside=true;b.depth=depth;b.sink=sink;b.closure=10;b.pocket={grip,slip};return b;};
 // No rhythm (or out of the tube): nothing, as before.
 const off=createBarrelState(1);off.inside=true;off.depth=.9;off.sink=3;assert.equal(stepBarrelPocket(off,1/60),0);
 const out=tube(.9,3);out.inside=false;assert.equal(stepBarrelPocket(out,1/60),0);
 // Sinking past the pocket: eased forward, harder the deeper and the faster he sinks, never past its most.
 const deep=stepBarrelPocket(tube(.8,2),1/60),deeper=stepBarrelPocket(tube(.95,3),1/60);
 assert.ok(deep>0&&deeper>=deep&&deeper<=RHYTHM_POCKET.forward,`${deep} ${deeper}`);
 // Drifting out toward the exit: held back under cover, gently.
 const shallow=stepBarrelPocket(tube(.2,-1),1/60);assert.ok(shallow<0&&shallow>=-RHYTHM_POCKET.back,String(shallow));
 // Sitting in the pocket, steady: left alone.
 assert.ok(Math.abs(stepBarrelPocket(tube(RHYTHM_POCKET.depth,0),1/60))<1e-9);
 // Half a grip, half the hold; none, none.
 assert.ok(Math.abs(stepBarrelPocket(tube(.8,2,.5),1/60)-deep/2)<1e-9);assert.equal(stepBarrelPocket(tube(.8,2,0),1/60)+0,0);
 // Stalling or driving takes the hold off: he chooses to go deeper or come out.
 const stall=tube(.8,2);stall.stall=.5;assert.equal(stepBarrelPocket(stall,1/60)+0,0);
 const drive=tube(.2,-1);drive.drive=1;assert.equal(stepBarrelPocket(drive,1/60)+0,0);
 // A miss's slip drags him back (deeper) and eases off; its speed lost adds up to what RHYTHM_POCKET.slip says.
 const b=tube(RHYTHM_POCKET.depth,0,0,RHYTHM_POCKET.slip.miss/RHYTHM_POCKET.slipTime);let lost=0;
 for(let i=0;i<600;i++)lost-=stepBarrelPocket(b,1/240)/240;
 assert.ok(Math.abs(lost-RHYTHM_POCKET.slip.miss)<.02,String(lost));assert.ok(b.pocket!.slip<.01);
 assert.ok(RHYTHM_POCKET.slip.sloppy<RHYTHM_POCKET.slip.miss&&RHYTHM_POCKET.depth>.3&&RHYTHM_POCKET.depth<.8);
});
