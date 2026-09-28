import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {airTrickRotation,airTrickPivotOffset,airTrickVisualAngle,airTrickExitYaw,airTrickBoardRotation} from './surf-air-trick-transform';
import {createAirTrick,stepAirTrick} from './surf-air-tricks';
const full=2*Math.PI;
const at=(p:number)=>airTrickRotation({id:'rodeo',rotation:p*full});
test('rodeo goes inverted, unwinds to neutral, and keeps over-rotating on a missed release',()=>{
 assert.ok(at(0).angleTo(new Quaternion())<1e-7);
 assert.ok(new Vector3(0,1,0).applyQuaternion(at(.5)).y<-.7);
 assert.ok(at(1).angleTo(new Quaternion())<1e-7);
 assert.ok(at(1.2).angleTo(new Quaternion())>.5);
 for(let p=0;p<1.3;p+=1/120)assert.ok(at(p).angleTo(at(p+1/120))<.15,'no rotational step/pop');
 // Position and angular velocity stay continuous across the cycle boundary.
 const eps=1e-4,a=at(1-eps),b=at(1),c=at(1+eps);
 assert.ok(Math.abs(a.angleTo(b)-b.angleTo(c))<1e-6);
});
test('rodeo centre remains fixed under the pivot compensation',()=>{
 const base=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.8),pivot=new Vector3(-.12,.58,0);
 for(let p=0;p<=1;p+=.02){
  const rotated=base.clone().multiply(at(p));
  const actual=pivot.clone().applyQuaternion(rotated).add(airTrickPivotOffset(base,rotated));
  assert.ok(actual.distanceTo(pivot.clone().applyQuaternion(base))<1e-8);
 }
});

test('double/triple backflips and rodeos repeat full cycles with continuous position and velocity at 360/720/1080',()=>{
 const identity=new Quaternion(),up=new Vector3(0,1,0),eps=1e-4;
 for(const id of ['backflip','rodeo'] as const){
  const sample=(rotation:number)=>airTrickRotation({id,rotation,phase:'executing',weight:1});
  for(const turn of [1,2,3]){
   const boundary=turn*full;
   assert.deepEqual(sample(boundary).toArray(),identity.toArray(),'completed render cycles normalize exactly');
   assert.ok(up.clone().applyQuaternion(sample(boundary-full/2)).y<-.7,'each cycle inverts');
   for(const axis of [up,new Vector3(1,0,0),new Vector3(0,0,1)]){
    const before=axis.clone().applyQuaternion(sample(boundary-eps)),at=axis.clone().applyQuaternion(sample(boundary)),after=axis.clone().applyQuaternion(sample(boundary+eps));
    assert.ok(before.distanceTo(after)<.001,'no visual seam');
    const incoming=at.clone().sub(before).divideScalar(eps),outgoing=after.sub(at).divideScalar(eps);
    assert.ok(incoming.distanceTo(outgoing)<.001,'no velocity seam');
   }
   for(let frame=1;frame<60;frame++){
    const angle=frame/60*full,q=sample((turn-1)*full+angle);
    assert.ok(q.toArray().every(Number.isFinite));
    assert.ok(Math.abs(q.length()-1)<1e-12);
    assert.ok(q.angleTo(sample(angle))<1e-7,'same cork/inversion on all three turns');
   }
  }
 }
});

test('multi-turn recovery follows its supplied catch angle without scaling the spin by fading pose weight',()=>{
 for(const id of ['backflip','rodeo'] as const)for(const catchTurns of [1,2,3])for(const error of [-35,35]){
  const target=catchTurns*full,release=target+error*Math.PI/180;
  let previous=airTrickRotation({id,rotation:release,phase:'executing',weight:1}),distance=0;
  for(let frame=0;frame<=30;frame++){
   const p=frame/30,e=p*p*(3-2*p),rotation=release+(target-release)*e;
   const state=Object.freeze({id,rotation,phase:'recovering' as const,weight:1-e,catchTurns});
   const q=airTrickRotation(state),step=q.angleTo(previous);distance+=step;
   assert.ok(step<.12,'recovery must not unwind through earlier completed turns');
   assert.equal(state.rotation,rotation,'render never rewrites cumulative state');previous=q;
  }
  assert.ok(distance<1.5,'recovery takes only the remaining catch arc');
  assert.deepEqual(previous.toArray(),new Quaternion().toArray());
 }
});

test('shove-it keeps all three spins on the board and normalizes residual specials before a grab',()=>{
 const identity=new Quaternion(),up=new Vector3(0,1,0),spinAxis=new Vector3(0,1,0);
 for(const stance of [1,-1] as const)for(const turn of [1,2,3]){
  for(const fraction of [.25,.5,.75,1]){
   const t={id:'shoveit' as const,rotation:(turn-1+fraction)*full,phase:'executing' as const,weight:1};
   const board=new Quaternion().setFromAxisAngle(spinAxis,airTrickVisualAngle(t)*stance);
   assert.deepEqual(airTrickRotation(t).toArray(),identity.toArray(),'rider never inherits shove-it');
   assert.ok(up.clone().applyQuaternion(board).distanceTo(up)<1e-12,'board spin is yaw only');
   assert.ok(board.angleTo(new Quaternion().setFromAxisAngle(spinAxis,fraction*full*stance))<1e-7);
  }
  for(const id of ['backflip','rodeo','shoveit'] as const)for(const inactive of [{phase:'caught' as const,weight:1},{phase:'recovering' as const,weight:0}]){
   // A stale/nonexact residual is harmless too; zero-weight specials cannot
   // perturb the orientation/tweak belonging to the newly acquired grab.
   const t={id,rotation:turn*full+.08,...inactive},grab=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),.7);
   assert.equal(airTrickVisualAngle(t),0);
   assert.deepEqual(airTrickRotation(t).toArray(),identity.toArray());
   assert.deepEqual(grab.clone().multiply(airTrickRotation(t)).toArray(),grab.toArray());
   const board=new Quaternion().setFromAxisAngle(spinAxis,airTrickVisualAngle(t)*stance);
   assert.deepEqual(grab.clone().multiply(board).toArray(),grab.toArray());
  }
 }
});

test('transform outputs can be reused and stay finite for idle/invalid rotation samples',()=>{
 const out=new Quaternion(),identity=new Quaternion();
 for(const rotation of [NaN,Infinity,-Infinity]){
  out.setFromAxisAngle(new Vector3(1,0,0),1);
  assert.equal(airTrickRotation({id:'rodeo',rotation},out),out);
  assert.deepEqual(out.toArray(),identity.toArray());
 }
 for(const turns of [1,2,3]){
  const base=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.8),pivot=new Vector3(-.12,.58,0);
  for(let frame=0;frame<=24;frame++){
   const rotated=base.clone().multiply(at(turns-1+frame/24));
   assert.ok(pivot.clone().applyQuaternion(rotated).add(airTrickPivotOffset(base,rotated)).distanceTo(pivot.clone().applyQuaternion(base))<1e-8);
  }
 }
});

test('parent hold/release catches 1/2/3 cumulative turns and a fresh special has no previous render rotation',()=>{
 for(const id of ['backflip','rodeo','shoveit'] as const)for(const turns of [1,2,3]){
  const state=createAirTrick(false,'manual');state.multi=true;
  const target=(turns*360-20)*Math.PI/180;
  for(let frame=0;frame<500&&state.rotation<target;frame++)stepAirTrick(state,{id,held:true},1/120,.5,4);
  assert.equal(state.phase,'executing');assert.ok(state.rotation>=target);
  stepAirTrick(state,{id,held:false},1/120,.5,4);
  assert.equal(state.phase,'recovering');assert.equal(state.catchTurns,turns);
  for(let frame=0;frame<30;frame++){
   stepAirTrick(state,{id,held:false},1/120,.5,4);
   assert.ok(airTrickRotation(state).toArray().every(Number.isFinite));
  }
  assert.equal(state.phase,'caught');assert.equal(state.rotation,turns*full);
  assert.equal(airTrickVisualAngle(state),0);
  assert.deepEqual(airTrickRotation(state).toArray(),new Quaternion().toArray());
  const completed=state.completed?.map(result=>({...result}));
  stepAirTrick(state,{id:'backflip',held:true},1/120,.5,4);
  assert.equal(state.phase,'executing');assert.ok(state.rotation>0&&state.rotation<.1);
  assert.deepEqual(state.completed,completed,'render does not consume previous catches');
  assert.ok(airTrickRotation(state).angleTo(new Quaternion())<.1,'fresh attempt starts near neutral');
 }
});


test('new half-turn airs transfer a continuous orientation into the caught carrier',()=>{
 for(const id of ['alley-oop','mctwist','madonna','sean-penn','varial-sexchange'] as const)for(const turns of [1,2,3]){
  const before=airTrickRotation({id,rotation:turns*full-1e-5,phase:'recovering',weight:1e-6});
  const carrier=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),airTrickExitYaw(id,turns));
  const caught=carrier.clone().multiply(airTrickRotation({id,rotation:turns*full,phase:'caught',weight:0}));
  assert.ok(before.angleTo(caught)<.0001,`${id}/${turns}: catch orientation seam`);
 }
});

test('Kickflip Indy completes its board roll before the Indy grip phase',()=>{
 for(const stance of [1,-1] as const){
  const sample=(p:number)=>airTrickBoardRotation({id:'kickflip-indy',rotation:full*p,phase:'executing',weight:1},stance);
  assert.ok(new Vector3(0,1,0).applyQuaternion(sample(.33)).y<-.99);
  for(const p of [.66,.8,.999])assert.ok(sample(p).angleTo(new Quaternion())<1e-6);
 }
});


test('Varial Sexchange opposes a body half-turn with a flipping board and catches together',()=>{
 for(const stance of [1,-1] as const){
  const mid={id:'varial-sexchange' as const,rotation:Math.PI,phase:'executing' as const,weight:1};
  const body=airTrickRotation(mid),board=body.clone().multiply(airTrickBoardRotation(mid,stance));
  assert.ok(new Vector3(0,1,0).applyQuaternion(board).y<-.99,'board kickflip inverts');
  const nose=new Vector3(1,0,0);assert.ok(nose.clone().applyQuaternion(body).dot(nose.clone().applyQuaternion(board))<-.99,'body and board turn oppositely');
  const end={...mid,rotation:full};assert.ok(airTrickBoardRotation(end,stance).angleTo(new Quaternion())<1e-6,'board meets rider at catch');
 }
});
