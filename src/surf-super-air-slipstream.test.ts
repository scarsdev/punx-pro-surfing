import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Group} from 'three';
import {createAerialState} from './surf-aerial';
import {createSuperAirSlipstream,NORMAL_AIR_SLIPSTREAM_LAUNCH} from './surf-super-air-slipstream';

const air=()=>{const a=createAerialState();a.phase='flight';a.superAir={wedge:'test',multiplier:2,liftScale:1.22};a.velocity=[6,18,2];return a;};
const origin=new Vector3();
test('ascent and descent stream behind flight, soften at the apex and remain bounded',t=>{
 const f=createSuperAirSlipstream();t.after(()=>f.dispose());const a=air();
 const strengths=[];
 for(const vy of [18,0,-18]){
  a.velocity=[6,vy,2];f.update(a,origin,30+vy);
  assert.equal(f.metrics.phase,vy>2?'rising':vy< -2?'falling':'apex');strengths.push(f.metrics.strength);
  const p=f.mesh.geometry.attributes.position,back=new Vector3(...a.velocity).normalize().negate();
  for(let line=0;line<20;line++){
   const first=new Vector3().fromBufferAttribute(p,line*26),last=new Vector3().fromBufferAttribute(p,line*26+24);
   assert.ok(last.sub(first).normalize().dot(back)>(line<6?.5:.9),'streaks follow actual velocity, including up/down');
  }
  assert.ok(Array.from(p.array).every(Number.isFinite));
  assert.ok(Array.from(p.array).every(n=>Math.abs(n)<10));
 }
 assert.ok(strengths[1]<strengths[0]*.25&&strengths[2]>strengths[1]*3);
 assert.equal(f.mesh.geometry.attributes.position.count,520);assert.equal(f.mesh.geometry.index!.count/3,480);
 assert.equal(f.mesh.material.allowOverride,false);assert.equal(f.mesh.material.depthWrite,false);
});
test('airflow advances in simulation time, holds while paused, and rewinds deterministically',t=>{
 const f=createSuperAirSlipstream(),g=createSuperAirSlipstream();t.after(()=>{f.dispose();g.dispose();});const a=air();
 const snapshot=()=>Array.from(f.mesh.geometry.attributes.position.array);
 f.update(a,origin,1);const p=snapshot();f.update(a,origin,1);assert.deepEqual(snapshot(),p);
 f.update(a,origin,1.1);assert.notDeepEqual(snapshot(),p);
 f.update(a,origin,.4);g.update(a,origin,.4);assert.deepEqual(snapshot(),Array.from(g.mesh.geometry.attributes.position.array));
});
test('normal airs, landing, wipeout, reset and invalid data clear immediately; disposal is idempotent',()=>{
 const f=createSuperAirSlipstream(),a=air(),parent=new Group();parent.add(f.mesh);
 for(const phase of ['grounded','landing','wipeout'] as const){
  a.phase='flight';f.update(a,origin,1);assert.equal(f.mesh.visible,true);
  a.phase=phase;f.update(a,origin,1);assert.equal(f.mesh.visible,false);assert.equal(f.mesh.geometry.drawRange.count,0);
 }
 a.phase='flight';a.superAir=null;f.update(a,origin,2);assert.equal(f.mesh.visible,false);
 f.update(air(),origin,2);f.update(air(),origin,NaN);assert.equal(f.mesh.visible,false);
 const invalid=air();invalid.velocity[1]=Infinity;f.update(invalid,origin,3);assert.equal(f.mesh.visible,false);
 let geometry=0,material=0;f.mesh.geometry.addEventListener('dispose',()=>geometry++);f.mesh.material.addEventListener('dispose',()=>material++);
 f.dispose();f.dispose();f.update(air(),origin,4);assert.equal(f.mesh.visible,false);assert.equal(f.mesh.parent,null);assert.equal(geometry,1);assert.equal(material,1);
});
test('decent ordinary airs get a lighter, cool-only slipstream on the rocket out and the fall',t=>{
 const f=createSuperAirSlipstream(),sup=createSuperAirSlipstream();t.after(()=>{f.dispose();sup.dispose();});
 const normal=air();normal.superAir=null;normal.launchVy=NORMAL_AIR_SLIPSTREAM_LAUNCH+4;
 const strength:number[]=[];
 for(const vy of [16,0,-16]){normal.velocity=[6,vy,2];f.update(normal,origin,10+vy);strength.push(f.metrics.strength);}
 assert.ok(strength[0]>.3&&strength[2]>.3,'visible while rocketing up and falling');
 assert.ok(strength[1]<.05,'the hang is still air');
 normal.velocity=[6,16,2];f.update(normal,origin,40);const s=air();s.velocity=[6,16,2];sup.update(s,origin,40);
 assert.ok(f.metrics.strength<sup.metrics.strength,'lighter than a super air');
 assert.ok(f.mesh.geometry.drawRange.count<sup.mesh.geometry.drawRange.count,'fewer streaks');
 assert.equal(f.mesh.material.uniforms.uFall.value,0,'no board-fire colours');
 const small=air();small.superAir=null;small.launchVy=NORMAL_AIR_SLIPSTREAM_LAUNCH-3;f.update(small,origin,50);
 assert.equal(f.mesh.visible,false,'held half-height airs stay clean');
});
