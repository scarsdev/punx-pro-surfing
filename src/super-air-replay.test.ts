import test from 'node:test';
import assert from 'node:assert/strict';
import {createSuperAirTape,readSuperAirReplays,saveSuperAirReplays} from './super-air-replay';
import {createReplayPose} from './super-air-replay-pose';
import {Group,Bone,PerspectiveCamera,Vector3} from 'three';
const waitForCut=(tape:{wait:(dt:number)=>void})=>{for(let i=0;i<20;i++)tape.wait(.1);};
const landed={outcome:'landed' as const,name:'Super air · Superman',points:4200,reason:''};
test('the replay retains its own lip impact if another air starts during the cut delay',()=>{
 const tape=createSuperAirTape<number>();tape.begin();
 const hit={position:[4,3,2] as [number,number,number],normal:[0,1,0] as [number,number,number],u:.70,flightTime:2,touchdownTime:18};
 tape.contact(hit);hit.position[0]=400;tape.begin();tape.contact();
 assert.equal(tape.lipCrossing?.position[0],4);assert.equal(tape.lipCrossing?.touchdownTime,18);
 tape.reset();assert.equal(tape.lipCrossing,undefined);
 tape.begin();tape.contact({...hit,touchdownTime:undefined});assert.equal(tape.lipCrossing,undefined,'an unlanded crossing does not deform replay water');
});
function recorded(){const tape=createSuperAirTape<number>();for(let i=0;i<10;i++)tape.capture({time:i/30,height:0,pose:i});tape.begin();for(let i=10;i<100;i++)tape.capture({time:i/30,height:4-Math.abs(i-50)/15,pose:i});return tape;}
test('ordinary airs cannot start replay; successful Super Air result starts only once',()=>{
 const normal=createSuperAirTape<number>();normal.capture({time:0,height:0,pose:1});normal.capture({time:1,height:2,pose:2});normal.finish(landed);assert.equal(normal.start(),false);
 const tape=recorded();tape.finish(landed);waitForCut(tape);assert.equal(tape.start(),true);assert.equal(tape.start(),false);assert.deepEqual(tape.result,landed);assert.ok(tape.duration<8);
});
test('wipeout retains the actual reason and is eligible without banked points',()=>{const tape=recorded();tape.finish({...landed,outcome:'wipeout',points:0,reason:'Sideways landing — release rotation earlier.'});waitForCut(tape);assert.ok(tape.start());assert.match(tape.result!.reason,/Sideways/);assert.equal(tape.result!.points,0);});
test('replay samples are monotonic, slow around apex, freeze in background, and finish',()=>{
 const tape=recorded();tape.finish(landed);waitForCut(tape);tape.start();tape.advance(.1,true);assert.equal(tape.elapsed,0);
 let last=0,slow=0;for(let i=0;i<200;i++){const done=tape.advance(.05);const sample=tape.sample()!;assert.ok(sample.time>=last);if(sample.slow)slow++;last=sample.time;if(done)break;}
 assert.ok(slow>20);assert.equal(tape.sample()!.hold,true);assert.ok(tape.elapsed>=tape.duration);
});
test('replay audio events are ordered by recorded source time and emitted once per sampled interval',()=>{
 const tape=createSuperAirTape<number>();
 tape.capture({time:0,height:0,pose:0});
 tape.capture({time:1,height:1,pose:1,audioEvents:[
  {time:.25,target:'cue',id:'fire'},
  {time:.5,target:'assigned',group:'superAirSfx',id:'sfx:super-air'},
  {time:.75,target:'fire-stop'},
 ]});
 tape.begin();tape.capture({time:2,height:0,pose:2});
 assert.deepEqual(tape.audioEventsBetween(0,.5).map(event=>event.time),[.25,.5]);
 assert.deepEqual(tape.audioEventsBetween(.5,2).map(event=>event.time),[.75]);
 assert.deepEqual(tape.audioEventsBetween(2,1),[]);
});
test('disabled, cancelled and reset attempts never leak into the next ride',()=>{
 const tape=recorded();tape.enabled=false;tape.finish(landed);assert.equal(tape.start(),false);assert.equal(tape.count,0);
 tape.enabled=true;tape.begin();tape.capture({time:1,height:1,pose:1});tape.finish(landed);tape.reset();assert.equal(tape.start(),false);
});
test('recording and idle history have strict bounds',()=>{const tape=createSuperAirTape<number>();for(let i=0;i<500;i++)tape.capture({time:i,height:0,pose:i});assert.equal(tape.count,10);tape.begin();for(let i=500;i<540;i++)tape.capture({time:i,height:0,pose:i});assert.equal(tape.recording,false);assert.ok(tape.count<=10);});
test('on/off persists and blocked storage has a usable default',()=>{
 const data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
 assert.equal(readSuperAirReplays(storage),true);saveSuperAirReplays(false,storage);assert.equal(readSuperAirReplays(storage),false);saveSuperAirReplays(true,storage);assert.equal(readSuperAirReplays(storage),true);
 assert.equal(readSuperAirReplays({getItem(){throw Error('blocked');}}),true);
});
test('render pose interpolation and restore leave the saved pose intact',()=>{
 const board=new Group(),bone=new Bone();board.add(bone);const poses=createReplayPose([board]);board.position.set(20,3,7);bone.position.set(0,2,0);const a=poses.capture();
 board.position.x=30;bone.rotation.z=Math.PI;const b=poses.capture();poses.apply(a,b,.5);assert.equal(board.position.x,25);assert.ok(Math.abs(bone.rotation.z-Math.PI/2)<1e-6);
 poses.apply(a);assert.equal(board.position.x,20);assert.ok(Math.abs(bone.rotation.z)<1e-8);assert.deepEqual(poses.capture(),a);
});
test('broadcast framing fits rider at both handednesses and narrow aspect ratios',()=>{
 for(const aspect of [.55,1.6,2.4])for(const hand of [-1,1])for(const progress of [.1,.5,.9]){
  const world=new Group(),board=new Group(),head=new Bone();world.scale.x=hand;world.add(board);board.position.set(140,12,-55);board.add(head);head.position.set(2,2,0);world.updateMatrixWorld(true);
  const poses=createReplayPose([board]),camera=new PerspectiveCamera(48,aspect,.1,2000);poses.camera(camera,hand);
  for(const node of [board,head]){const p=node.getWorldPosition(new Vector3()).project(camera);assert.ok(Math.abs(p.x)<.8&&Math.abs(p.y)<.65&&p.z<1);}
 }
});

import {ridingDefaults} from './wave';
import {createBreakProfile} from './break-profile';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {createSurfScoring} from './surf-scoring';
test('real launch / landing / bank on three breaks can replay without changing simulation or scoring',()=>{
 for(const id of ['jbay','cloudbreak','teahupoo'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
  const m=startDynamicRide(setup.time,s),score=createSurfScoring(),tape=createSuperAirTape<number>();Object.assign(m,setup);m.aerial.superAirReady=true;
  for(let i=0;i<1000&&!m.reason&&!score.last;i++){
   const grounded=m.aerial.phase==='grounded';
   stepDynamicRide(m,0,1/120,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),catchMode:'auto',carryAssist:true},{stall:0,armDrag:0});
   if(grounded&&m.aerial.superAir&&m.aerial.phase!=='grounded')tape.begin();
   const result=score.step(m,1/120).find(move=>move.kind==='air');
   tape.capture({time:m.age,height:m.aerial.height,pose:m.x});
   if(result)tape.finish({outcome:result.status==='banked'?'landed':'wipeout',name:result.name,points:result.points,reason:result.detail});
  }
  assert.equal(score.last?.status,'banked',id);waitForCut(tape);assert.ok(tape.start(),id);const snapshot=JSON.stringify(m),total=score.total;
  for(let i=0;i<400&&!tape.advance(.05);i++)tape.sample();
  assert.equal(JSON.stringify(m),snapshot);assert.equal(score.total,total);tape.reset();assert.equal(tape.start(),false);
 }
});
test('replay chase rises with the surfer and holds its rear angle through ascent and descent',()=>{
 for(const hand of [-1,1]){
  const board=new Group(),head=new Bone();board.add(head);head.position.y=2;
  const poses=createReplayPose([board]),camera=new PerspectiveCamera(45,16/9,.1,2000);
  let offset:Vector3|undefined;
  for(const height of [0,5,18,24,18,5,0]){
   board.position.set(150*hand,4+height,50);board.updateMatrixWorld(true);poses.camera(camera,hand);
   const relative=camera.position.clone().sub(board.position);
   if(offset)assert.ok(relative.distanceTo(offset)<1e-8);else offset=relative;
   assert.ok(relative.x*hand<0);assert.ok(relative.z>0);
   for(const node of [board,head]){const p=node.getWorldPosition(new Vector3()).project(camera);assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.9&&p.z<1);}
  }
 }
});

test('an attempt too short to record cannot leave a pending replay blocking gameplay',()=>{
 const tape=createSuperAirTape<number>();tape.begin();tape.finish({...landed,outcome:'wipeout',points:0});waitForCut(tape);assert.equal(tape.start(),false);assert.equal(tape.pending,undefined);assert.equal(tape.recording,false);
});

test('both outcomes wait two active seconds; pausing does not consume the delay',()=>{
 for(const outcome of ['landed','wipeout'] as const){
  const tape=recorded();tape.contact();tape.finish({...landed,outcome});tape.seal();
  assert.equal(tape.start(),false);const count=tape.count;
  for(let i=0;i<30;i++)tape.wait(.1,true);assert.equal(tape.delay,0);
  for(let i=0;i<19;i++){tape.wait(.1);assert.equal(tape.start(),false);}
  tape.capture({time:10,height:0,pose:1000});assert.equal(tape.count,count);
  tape.wait(.1);assert.equal(tape.ready,true);assert.ok(tape.start());
 }
});
test('manual ride-out result does not restart the physical contact countdown',()=>{
 const tape=recorded();tape.contact();for(let i=0;i<10;i++)tape.wait(.1);
 tape.finish(landed);assert.ok(Math.abs(tape.delay-1)<1e-8);for(let i=0;i<10;i++)tape.wait(.1);assert.ok(tape.start());
});
test('disabling or restarting during the delay cancels the queued highlight',()=>{
 const tape=recorded();tape.finish(landed);tape.wait(.25);tape.enabled=false;waitForCut(tape);assert.equal(tape.ready,false);assert.equal(tape.waiting,false);
 tape.enabled=true;tape.begin();tape.finish(landed);tape.reset();waitForCut(tape);assert.equal(tape.start(),false);
});
test('the replay spans its recorded world times, so PAUSE · EDIT can save a clip that holds the whole air',()=>{
 assert.equal(createSuperAirTape<number>().span,undefined);
 const tape=recorded();tape.finish(landed);waitForCut(tape);tape.start();
 assert.deepEqual(tape.span,[0,99/30],'from the frames kept before the launch to the landing');
 tape.advance(1);const at=tape.sample()!.time;assert.ok(at>=tape.span![0]&&at<=tape.span![1],'the moment it has reached is inside it');
});
