import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCrew} from './surf-crew';
import {createChannelBoats} from './channel-boats';
import {createBreakProfile} from './break-profile';
import {applyPropPose,propPose,propsFrame,readPropsFrame,type PropsFrame} from './prop-replay';
import {createSessionReplay,sampleSessionReplay,type SessionReplayFrame} from './session-replay';
import {makeStoredClip,prepareLibrary} from './clip-store';

// The pickups' twinkles are drawn on a canvas: enough of one for node. (Their models can't load here; they're drawn
// where they'd be all the same.)
const context={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},ellipse(){},fill(){},fillStyle:'',globalCompositeOperation:''};
(globalThis as {document?:unknown}).document??={createElement:()=>({width:0,height:0,getContext:()=>context})};
const quiet=console.warn;console.warn=()=>{};
const {createComboLettersView}=await import('./combo-letters-view');

/** A face that moves with the wave's clock. */
const surfaceAt=(t:number)=>(x:number,u:number)=>[x,4*u+.05*Math.sin(t+x*.1),-6*u+.4*t] as const;
/** Recorded as the game does (main.ts: the tape's `world.props`), saved as a clip and loaded back as the studio does. */
function tape(seconds:number,step:(t:number,i:number)=>PropsFrame|undefined){
 const replay=createSessionReplay({seconds:60,fps:60});
 for(let i=0;i<=seconds*60;i++){
  const t=i/60,frame:SessionReplayFrame={time:t,worldTime:t,pose:new Float32Array([t]),target:[0,0,0],heading:0,waterLevel:0,world:{props:step(t,i)}};
  assert.ok(replay.record(frame));
 }
 return prepareLibrary({clips:[makeStoredClip(replay.captureRecent('Props',seconds)!.frames,'Props','manual')],projects:[]}).clips[0];
}
const near=(a:T.Object3D,b:{position:T.Vector3;quaternion:T.Quaternion},within=.002)=>a.position.distanceTo(b.position)<=within&&a.quaternion.angleTo(b.quaternion)<.002;
const snap=(o:T.Object3D)=>({position:o.position.clone(),quaternion:o.quaternion.clone(),visible:o.visible});

test('a saved replay flies the drone and runs the safety ski where they were: out the back, then in for him',()=>{
 const live=createCrew(new T.Group()),drawn=new Map<number,{drone:ReturnType<typeof snap>;ski:ReturnType<typeof snap>}>();
 const clip=tape(10,(t,i)=>{
  // (Down at 4 s, where he stops.)
  live.update({dt:1/60,riding:true,ski:true,riderX:12*Math.min(t,4),riderU:.2,down:t>=4},surfaceAt(t));
  drawn.set(i,{drone:snap(live.drone),ski:snap(live.ski)});
  return propsFrame(live.frame(),undefined,{});
 });
 const replay=createCrew(new T.Group());let checked=0,rescue=0;
 for(const [i,was] of drawn){
  if(i%5||i===600)continue;
  const s=sampleSessionReplay(clip.frames,i/60)!;replay.replay(readPropsFrame(s.a.world)?.crew,readPropsFrame(s.b.world)?.crew,s.mix);
  assert.equal(replay.group.visible,true);assert.equal(replay.ski.visible,true);
  assert.ok(near(replay.drone,was.drone),`frame ${i}: drone at ${replay.drone.position.toArray()} live ${was.drone.position.toArray()}`);
  assert.ok(near(replay.ski,was.ski),`frame ${i}: ski at ${replay.ski.position.toArray()} live ${was.ski.position.toArray()}`);
  if(i>=4*60&&Math.abs(was.ski.position.x-48)<2)rescue++;
  checked++;
 }
 assert.ok(checked>100&&rescue>10,`checked ${checked} frames, ${rescue} with the ski in beside him`);
 // Between two frames: eased.
 const s=sampleSessionReplay(clip.frames,(300+.5)/60)!;replay.replay(readPropsFrame(s.a.world)?.crew,readPropsFrame(s.b.world)?.crew,s.mix);
 const mid=drawn.get(300)!.drone.position.clone().lerp(drawn.get(301)!.drone.position,.5);
 assert.ok(replay.drone.position.distanceTo(mid)<.002,'halfway between');
});

test('no ride, no crew; the pool, no ski; a clip saved before them, none',()=>{
 const live=createCrew(new T.Group()),replay=createCrew(new T.Group());
 live.update({dt:.05,riding:false,ski:true,riderX:0,riderU:.2,down:false},surfaceAt(0));assert.equal(live.frame(),undefined);
 live.update({dt:.05,riding:true,ski:false,riderX:0,riderU:.2,down:false},surfaceAt(0));
 const pool=live.frame()!;assert.equal(pool.ski,undefined);
 replay.replay(pool,undefined,0);assert.equal(replay.group.visible,true);assert.equal(replay.ski.visible,false);
 replay.replay(readPropsFrame({settings:{height:3}})?.crew,undefined,0);assert.equal(replay.group.visible,false);
});

test('a saved replay draws the pickups where they were, the one taken popping, the one passed gone',()=>{
 const camera=new T.PerspectiveCamera();camera.position.set(30,8,25);
 const markers=[{char:'+',spot:'face',x:40,u:.3,collected:false},{char:'+',spot:'air',x:70,u:.2,collected:false}];
 const live=createComboLettersView(new T.Scene(),{count:2,palette:'stat',name:'stat-pickups',camera}),toWorld=(v:T.Vector3)=>v;
 const drawn=new Map<number,{root:ReturnType<typeof snap>;spin:T.Euler;scale:number}[]>();
 // He rides through the first (taken) and over the second's spot below it, on till it's well behind him (passed).
 const clip=tape(10,(t,i)=>{
  const x=12*t;if(x>=40)markers[0].collected=true;
  live.update(markers,true,x,1/60,surfaceAt(t),toWorld);
  drawn.set(i,live.group.children.map(c=>{const spin=c.children[0];return {root:snap(c),spin:spin.rotation.clone(),scale:spin.scale.x};}));
  return propsFrame(undefined,undefined,{stats:live.frame()});
 });
 const replay=createComboLettersView(new T.Scene(),{count:2,palette:'stat',name:'stat-pickups',camera});
 let checked=0,popping=0,gone=0;
 for(const [i,was] of drawn){
  if(i%3||i===600)continue;
  const s=sampleSessionReplay(clip.frames,i/60)!;
  replay.replay(readPropsFrame(s.a.world)?.markers?.stats,readPropsFrame(s.b.world)?.markers?.stats,s.mix,surfaceAt(s.worldTime),toWorld);
  replay.group.children.forEach((c,k)=>{
   const w=was[k];assert.equal(c.visible&&replay.group.visible,w.root.visible,`frame ${i}: pickup ${k} shown as live`);
   if(!w.root.visible)return;
   assert.ok(c.position.distanceTo(w.root.position)<.002,`frame ${i}: pickup ${k} at ${c.position.toArray()} live ${w.root.position.toArray()}`);
   const spin=c.children[0];assert.ok(Math.abs(spin.rotation.y-w.spin.y)<.003&&Math.abs(spin.scale.x-w.scale)<.003,`frame ${i}: pickup ${k} turned and swelled as live`);
   if(k===0&&w.scale>1.05)popping++;
  });
  if(!was[1].root.visible&&i>9*60)gone++;
  checked++;
 }
 assert.ok(checked>100&&popping>3&&gone>10,`checked ${checked} frames, ${popping} popping, ${gone} with the second passed`);
});

test('the channel boats come out for a replay only when its frames had them',()=>{
 const profile=createBreakProfile('teahupoo'),boats=createChannelBoats(new T.Group());
 assert.equal(boats.frame(),undefined,'none out (none loaded here)');
 boats.replay(undefined,profile,3);assert.equal(boats.group.visible,false);
 boats.replay(`teahupoo:${profile.length}`,profile,3);assert.equal(boats.group.visible,true);
});

test('frames are small, JSON-safe and read back whole; anything else reads as none',()=>{
 const o=new T.Object3D();o.position.set(123.45678,2.5,-40.25);o.rotation.set(.1,1.2,-.05);
 const f=propsFrame({drone:propPose(o),ski:propPose(o)},'teahupoo:620',{tape:{time:1.5,list:[{i:0,char:'tape',spot:'barrel',x:300,u:.2}]},ig:undefined})!;
 const back=JSON.parse(JSON.stringify(f));assert.deepEqual(readPropsFrame({props:back}),f);
 assert.deepEqual(Object.keys(f.markers!),['tape'],'only what showed');
 assert.ok(JSON.stringify(propsFrame({drone:propPose(o),ski:propPose(o)},undefined,{})).length<140);
 const p=new T.Object3D();applyPropPose(p,f.crew!.drone,undefined,.5);
 assert.ok(p.position.distanceTo(o.position)<1e-3&&p.quaternion.angleTo(o.quaternion)<1e-4);
 assert.equal(propsFrame(undefined,undefined,{stats:undefined}),undefined,'nothing out: no props');
 for(const world of [undefined,{},{props:null},{props:{crew:{drone:[1,2]}}},{props:{markers:{stats:{list:[]}}}},{props:{boats:''}}])
  assert.equal(readPropsFrame(world),undefined,JSON.stringify(world));
 assert.deepEqual(readPropsFrame({props:{crew:{drone:back.crew.drone,ski:[0]}}}),{crew:{drone:back.crew.drone}},'a broken ski: the drone alone');
});

test.after(()=>{console.warn=quiet;});
