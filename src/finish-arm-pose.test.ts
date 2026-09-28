import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Bone,Group,Quaternion,Vector3} from 'three';
import {orientCrowdBone,solveCrowdArm} from './finish-arm-pose';
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
test('crowd elbows preserve limb lengths and stay within 12–120 degrees of flexion',()=>{
 for(const target of [V(),V(0,-10,0),V(.02,-.1,.02),V(.1,-.4,.25),V(0,.4,.3)]){
  const s=V(),p=solveCrowdArm(s,target,.24,.25,V(.2,-.65,-.6));
  assert.ok(Math.abs(s.distanceTo(p.elbow)-.24)<1e-8);
  assert.ok(Math.abs(p.elbow.distanceTo(p.wrist)-.25)<1e-8);
  const bend=p.elbow.clone().sub(s).angleTo(p.wrist.clone().sub(p.elbow))*180/Math.PI;
  assert.ok(bend>=12-1e-6&&bend<=120+1e-6,`flexion ${bend}`);
  assert.ok(Number.isFinite(p.normal.length())&&p.normal.length()>.99);
 }
});
test('actual male/female skeletons reach consistent elbows and wrists under venue rotation',()=>{
 for(const file of ['crowd-male.glb','crowd-female.glb']){
  const data=readFileSync(new URL(`../public/assets/tavarua-cc/${file}`,import.meta.url));
  const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
  const nodes:Bone[]=gltf.nodes.map((n:{name?:string;translation?:number[];rotation?:number[];scale?:number[]})=>{const b=new Bone();b.name=n.name??'';if(n.translation)b.position.fromArray(n.translation);if(n.rotation)b.quaternion.fromArray(n.rotation);if(n.scale)b.scale.fromArray(n.scale);return b;});
  gltf.nodes.forEach((n:{children?:number[]},i:number)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
  const actor=new Group();nodes.filter(n=>!n.parent).forEach(n=>actor.add(n));actor.scale.setScalar(.97);actor.updateMatrixWorld(true);
  const rest=new Map(nodes.map(b=>[b.name,{bone:b,q:b.quaternion.clone(),world:b.getWorldQuaternion(new Quaternion()),p:b.getWorldPosition(V())}]));
  const venue=new Group();venue.rotation.set(.04,.73,-.03);venue.position.set(12,4,-18);venue.add(actor);actor.position.set(2,1,3);actor.rotation.y=-1.3;
  for(let sample=0;sample<120;sample++){
   for(const b of rest.values())b.bone.quaternion.copy(b.q);venue.updateMatrixWorld(true);const world=actor.getWorldQuaternion(new Quaternion());
   for(const [side,sign] of [['l',1],['r',-1]] as const){
    const upper=rest.get(`upperarm_${side}`)!,lower=rest.get(`lowerarm_${side}`)!,hand=rest.get(`hand_${side}`)!;
    const s=upper.bone.getWorldPosition(V()),e=lower.bone.getWorldPosition(V()),w=hand.bone.getWorldPosition(V());
    const requested=s.clone().add(V(sign*.08,-.45+.10*Math.sin(sample*.07),.13+.08*Math.cos(sample*.09)).applyQuaternion(world));
    const pose=solveCrowdArm(s,requested,s.distanceTo(e),e.distanceTo(w),V(sign*.2,-.65,-.6).applyQuaternion(world));
    orientCrowdBone(upper.bone,lower.p.clone().sub(upper.p),upper.world,world,pose.elbow,pose.normal);
    orientCrowdBone(lower.bone,hand.p.clone().sub(lower.p),lower.world,world,pose.wrist,pose.normal);
    assert.ok(lower.bone.getWorldPosition(V()).distanceTo(pose.elbow)<1e-5,`${file} ${side} elbow`);
    assert.ok(hand.bone.getWorldPosition(V()).distanceTo(pose.wrist)<1e-5,`${file} ${side} wrist`);
   }
  }
 }
});
