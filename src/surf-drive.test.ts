import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfDrive,stepSurfDrive} from './surf-drive';
import {createV4ClipController} from './surf-v4-animation';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';

test('a loaded extension supplies bounded rider work, holding supplies none',()=>{
 const d=createSurfDrive(),dt=1/120;
 for(let i=0;i<90;i++)stepSurfDrive(d,.25+.65*Math.min(1,i/45),9,0,.5,.2,true,dt);
 assert.ok(d.charge>8);assert.equal(d.work,0);assert.equal(d.push,0);
 for(let i=0;i<60;i++)stepSurfDrive(d,.9-.65*Math.min(1,(i+1)/45),9,0,.2,.2,true,dt);
 assert.ok(d.work>6&&d.work<=12);assert.equal(d.charge,0);
 const work=d.work;for(let i=0;i<600;i++)stepSurfDrive(d,.25,9,0,0,.2,true,dt);
 assert.equal(d.work,work);assert.equal(d.push,0);
});
test('air, stalled/backward contact, flats and button chatter cannot farm drive',()=>{
 for(const [forward,u,grounded] of [[0,.2,true],[-8,.2,true],[9,.08,true],[9,.2,false]] as const){
  const d=createSurfDrive();for(let i=0;i<240;i++)stepSurfDrive(d,i<120?.8:.25,forward,0,.5,u,grounded,1/120);
  assert.equal(d.work,0);
 }
 const d=createSurfDrive();for(let i=0;i<1200;i++)stepSurfDrive(d,i%12<6?.8:.25,9,0,.5,.2,true,1/120);
 assert.equal(d.work,0,'Short taps never complete the loaded stroke');
 const loaded=createSurfDrive();for(let i=0;i<120;i++)stepSurfDrive(loaded,.8,9,0,.5,.2,true,1/120);
 stepSurfDrive(loaded,.8,9,0,.5,.2,false,1/120);
 for(let i=0;i<120;i++)stepSurfDrive(loaded,.25,9,0,.5,.2,true,1/120);
 assert.equal(loaded.work,0,'Takeoff clears stored water drive');
});
test('crouch release accelerates the live board without teleporting position or resetting velocity',()=>{
 const s=ridingDefaults,time=40/(s.waveSpeed/3.6)+29/s.speed,m=startDynamicRide(time,s),dt=1/120;
 m.velocityAlong*=6.5/m.speed;m.velocityAcross*=6.5/m.speed;m.speed=6.5;
 for(let i=0;i<60;i++)stepDynamicRide(m,.45,dt,time+m.age,s,.7,0);
 const control=structuredClone(m);let maxPush=0;
 for(let i=0;i<45;i++){
  stepDynamicRide(m,0,dt,time+m.age,s);
  control.drive.charge=0;stepDynamicRide(control,0,dt,time+control.age,s);
  maxPush=Math.max(maxPush,m.drive.push);
 }
 assert.ok(maxPush>.5);assert.ok(m.speed>control.speed+.25,`exit ${m.speed} versus ${control.speed}`);
 assert.ok(m.speed-control.speed<1.8);assert.equal(m.reason,'');
});
const input={dt:1/120,age:0,lean:.7,compression:.65,power:0,grab:0,u:.2,yawRate:1,stanceSign:1 as const};
test('live effort distinguishes light and strong rails instead of full pose at either input',()=>{
 const sample=(bank:number)=>{const c=createV4ClipController();for(let i=0;i<120;i++)c.update({...input,age:i/120,compression:.35,flow:{bank,releasing:false,extension:0,push:0}});return c.frame;};
 const light=sample(.15),hard=sample(.65);
 assert.ok(light.layers.find(l=>l.name==='Trim')!.weight>.65);
 assert.ok(hard.layers.find(l=>l.name==='TopCarve')!.weight>.99);
});
test('release extends the loaded body without advancing it into a deeper apex',()=>{
 const c=createV4ClipController();for(let i=0;i<120;i++)c.update({...input,lean:-.8,age:i/120,flow:{bank:-.6,releasing:false,extension:0,push:0}});
 const time=c.frame.clipTime;let previous=1;
 for(let i=1;i<60;i++){
  const frame=c.update({...input,lean:0,compression:.65-i/150,age:1+i/120,flow:{bank:0,releasing:true,extension:i/60,push:2}});
  const layer=frame.layers.find(l=>l.name==='BottomTurn')!;
  assert.equal(layer.time,time);assert.ok(layer.weight<=previous);previous=layer.weight;
  assert.ok(Math.abs(frame.layers.reduce((sum,l)=>sum+l.weight,0)-1)<1e-8);
 }
 assert.ok(previous<.2);
});

test('live turns traverse wind-up, hold without looping, then play a separate extension gesture',()=>{
 const c=createV4ClipController();const flow={bank:-.6,releasing:false,extension:0,push:0};
 const step=(age:number)=>c.update({...input,age,lean:-.85,compression:.9,flow});
 let early=0;
 for(let i=0;i<480;i++){const f=step(i/120);if(i===12)early=f.clipTime;}
 assert.ok(early<.3,'wind-up is visible before full compression');
 const held=c.frame.clipTime;for(let i=480;i<960;i++)step(i/120);assert.ok(Math.abs(c.frame.clipTime-held)<.001,'held arc does not loop or reset');
 const loaded=c.frame.layers.find(l=>l.name==='BottomTurn')!.time;let maxExit=0;
 for(let i=0;i<90;i++){
  const f=c.update({...input,age:8+i/120,lean:0,compression:.25,flow:{bank:0,releasing:true,extension:Math.min(1,i/60),push:2}});
  const outgoing=f.layers.find(l=>l.name==='BottomTurn');if(outgoing)assert.equal(outgoing.time,loaded,'release must not first deepen the outgoing pose');
  maxExit=Math.max(maxExit,f.layers.find(l=>l.name==='BottomTurnExit')?.weight??0);
  assert.ok(Math.abs(f.layers.reduce((n,l)=>n+l.weight,0)-1)<1e-6);
 }
 assert.ok(maxExit>.5,'authored extension contributes visibly');
});

test('small steering corrections on the climb do not suppress extension after a loaded turn',()=>{
 const c=createV4ClipController();
 for(let i=0;i<100;i++)c.update({...input,age:i/120,lean:-.8,compression:.9,flow:{bank:-.6,releasing:false,extension:0,push:0}});
 let exit=false;
 for(let i=0;i<55;i++){
  const f=c.update({...input,age:1+i/120,lean:-.24,compression:.45,flow:{bank:-.17,releasing:true,extension:.65,push:2}});
  if(f.clipName==='BottomTurnExit')exit=true;
 }
 assert.ok(exit);
});

test('counter-steering keeps the loaded rail gesture until the board changes rails',()=>{
 const c=createV4ClipController();
 const step=(lean:number,bank:number)=>c.update({...input,lean,compression:.9,flow:{bank,releasing:false,extension:0,push:0}});
 for(let i=0;i<100;i++)step(-.8,-.55);
 const loaded=c.frame.clipTime;
 for(let i=0;i<15;i++)assert.equal(step(.5,-.3).clipName,'BottomTurn');
 assert.ok(c.frame.clipTime>=loaded,'unloading must not restart the wind-up');
 assert.equal(step(.5,.2).clipName,'TopCarve');
});

test('an earned exit completes through small pressure fluctuations but a new loaded turn interrupts it',()=>{
 const c=createV4ClipController();
 for(let i=0;i<100;i++)c.update({...input,lean:-.8,compression:.9,flow:{bank:-.6,releasing:false,extension:0,push:0}});
 c.update({...input,lean:-.2,compression:.45,flow:{bank:-.1,releasing:true,extension:.7,push:1}});
 for(let i=0;i<25;i++)assert.equal(c.update({...input,lean:.3,compression:.6,flow:{bank:.13,releasing:false,extension:0,push:0}}).clipName,'BottomTurnExit');
 assert.equal(c.update({...input,lean:.8,compression:.9,power:1,flow:{bank:.6,releasing:false,extension:0,push:0}}).clipName,'PowerCarve');
});

test('held power reaches the arm follow-through at moderate stick pressure and stays loaded',()=>{
 const c=createV4ClipController(),flow={bank:.21,releasing:false,extension:0,push:0};
 const step=(age:number)=>c.update({...input,age,lean:.30,compression:.80,power:1,flow});
 for(let i=0;i<72;i++)step(i/120);
 assert.ok(c.frame.clipTime>1.18,'shoulder sweep must complete before settling into pressure');
 for(let i=72;i<480;i++)step(i/120);
 const held=c.frame.clipTime;assert.ok(held>1.29&&held<=1.3);
 for(let i=480;i<960;i++)step(i/120);
 assert.ok(Math.abs(c.frame.clipTime-held)<1e-6,'extended carves retain the pose without looping');
});
