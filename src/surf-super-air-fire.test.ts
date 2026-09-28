import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferAttribute,BufferGeometry,DoubleSide,Euler,Group,Mesh,NormalBlending,Quaternion,Vector3} from 'three';
import {createAerialState} from './surf-aerial';
import {BOARD,boardDeck,boardWidth} from './surf-board';
import {createSuperAirFlames} from './surf-super-air-effects';

type Fire=ReturnType<typeof createSuperAirFlames>;
const origin=new Vector3(),identity=new Quaternion();
function airborne(){
 const a=createAerialState();a.phase='flight';a.velocity=[12,2,1];
 a.superAir={wedge:'test-air',multiplier:2,liftScale:1.22};return a;
}
function vertices(f:Fire,kind=0,v?:number){
 const g=f.mesh.geometry;
 return Array.from({length:g.attributes.position.count},(_,i)=>i)
  .filter(i=>g.attributes.aKind.getX(i)===kind&&(v===undefined||g.attributes.uv.getY(i)===v));
}
function point(f:Fire,i:number){return new Vector3().fromBufferAttribute(f.mesh.geometry.attributes.position,i);}
function snapshot(f:Fire){return {
 position:Array.from(f.mesh.geometry.attributes.position.array),life:Array.from(f.mesh.geometry.attributes.aLife.array),
 translation:f.mesh.position.toArray(),orientation:f.mesh.quaternion.toArray(),time:f.mesh.material.uniforms.uTime.value,
};}
function cleared(f:Fire){
 assert.equal(f.mesh.visible,false);assert.equal(f.mesh.geometry.drawRange.count,0);
 assert.ok(Array.from(f.mesh.geometry.attributes.aLife.array).every(n=>n===0));
 assert.ok(Array.from(f.mesh.geometry.attributes.position.array).every(n=>n===0));
 assert.equal(f.mesh.material.uniforms.uTime.value,0);
}

test('rail fire and tail wake share one indexed mesh with a small fixed budget',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());cleared(f);
 assert.ok(f.mesh instanceof Mesh);assert.ok(f.mesh.geometry instanceof BufferGeometry);
 const g=f.mesh.geometry,m=f.mesh.material;
 assert.equal(f.mesh.children.length,0);assert.equal(g.groups.length,0);
 assert.equal(m.side,DoubleSide);assert.equal(m.forceSinglePass,true);
 assert.equal(m.blending,NormalBlending);assert.equal(m.depthTest,true);assert.equal(m.depthWrite,false);
 assert.equal(m.allowOverride,false,'transparent wake must not become solid triangles in the water depth prepass');
 f.update(airborne(),origin,identity,.4);
 const ids=vertices(f),sheet=new Set(ids),neighbors=new Map(ids.map(i=>[i,new Set<number>()]));
 const index=g.index!;
 for(let i=0;i<index.count;i+=3){
  const tri=[index.getX(i),index.getX(i+1),index.getX(i+2)];
  assert.ok(tri.every(v=>v>=0&&v<g.attributes.position.count));
  if(!sheet.has(tri[0]))continue;
  assert.ok(tri.every(v=>sheet.has(v)));
  for(const a of tri)for(const b of tri)neighbors.get(a)!.add(b);
 }
 let components=0;
 while(sheet.size){
  components++;const queue=[sheet.values().next().value!];
  while(queue.length){const id=queue.pop()!;if(!sheet.delete(id))continue;queue.push(...neighbors.get(id)!);}
 }
 assert.equal(components,2,'connected rail sheets, not detached candle cards');
 assert.ok(g.attributes.position.count<1300);assert.ok(index.count/3<2200);
 assert.ok(vertices(f,2).length>0,'tail wake shares the same draw call');
 const bytes=Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,0)+index.array.byteLength;
 t.diagnostic(JSON.stringify({vertices:g.attributes.position.count,triangles:index.count/3,bufferBytes:bytes,
  configuredDrawCalls:1,materials:1,textures:0,postPasses:0}));
});

test('roots follow the real rail outline and supplied rendered pose, independently of aerial carrier pose',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());const a=airborne(),before=structuredClone(a);
 const position=new Vector3(28,7,-49),q=new Quaternion().setFromEuler(new Euler(.72,1.24,-.56));
 f.update(a,position,q,.8);f.mesh.updateMatrixWorld(true);
 assert.deepEqual(a,before);assert.ok(f.mesh.position.distanceTo(position)<1e-10);
 assert.ok(f.mesh.quaternion.angleTo(q)<1e-7);
 for(const id of vertices(f,0,0)){
  const local=point(f,id),u=(local.x-BOARD.tail)/BOARD.length;
  assert.ok(Math.abs(Math.abs(local.z)-boardWidth(u)*.98)<1e-6);
  assert.ok(Math.abs(local.y-boardDeck(local.x,local.z)-.012)<1e-6);
  const expected=local.clone().applyQuaternion(q).add(position);
  assert.ok(f.mesh.localToWorld(local).distanceTo(expected)<1e-6);
 }
});

test('free edges sweep aft, strengthen with forward speed and respond in the rendered board frame',t=>{
 const still=createSuperAirFlames(),fast=createSuperAirFlames(),rotated=createSuperAirFlames();
 t.after(()=>{still.dispose();fast.dispose();rotated.dispose();});
 const a=airborne();a.velocity=[0,0,0];still.update(a,origin,identity,.9);
 a.velocity=[16,0,0];fast.update(a,origin,identity,.9);
 const q=new Quaternion().setFromEuler(new Euler(.3,1.5,-.8));
 a.velocity=new Vector3(16,0,0).applyQuaternion(q).toArray();
 rotated.update(a,new Vector3(41,-9,5),q,.9);
 const roots=vertices(fast,0,0),tips=vertices(fast,0,1);
 assert.equal(roots.length,tips.length);
 for(let i=0;i<roots.length;i++){
  const root=point(fast,roots[i]),tip=point(fast,tips[i]);
  assert.ok(tip.x<root.x-.15,'+X nose means normal forward flight streams toward -X');
  assert.ok(tip.x<point(still,tips[i]).x-.10,'speed stretches the free edge');
  assert.ok(tip.distanceTo(root)<1.5,'low tail tongues stream aft near the board');
 }
 for(const id of vertices(fast))assert.ok(point(fast,id).distanceTo(point(rotated,id))<1e-6);
});

test('low rail flames and trailing fire stay bounded under extreme speed, rolls and position jumps',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());const a=airborne();
 let samples=0,liveEmbers=0;
 for(let frame=0;frame<180;frame++){
  a.velocity=[Math.sin(frame*.2)*400,Math.cos(frame*.17)*300,Math.sin(frame)*500];
  const pos=new Vector3(frame*17,frame*3,-frame*23),q=new Quaternion().setFromEuler(new Euler(frame*.11,frame*.2,frame*.31));
  f.update(a,pos,q,frame/30);
  const life=f.mesh.geometry.attributes.aLife,kind=f.mesh.geometry.attributes.aKind;
  for(let id=0;id<life.count;id++){
   const p=point(f,id);assert.ok(p.toArray().every(Number.isFinite));
   if(life.getX(id)<=0)continue;
   if(kind.getX(id)===0){
    assert.ok(p.x>BOARD.tail-1.55&&p.x<BOARD.nose+.7);
    assert.ok(p.y>-.02&&p.y<.45,'rail tongues lie down instead of standing upright');
    assert.ok(Math.abs(p.z)<BOARD.width/2+.42);
   }else assert.ok(p.distanceTo(new Vector3(BOARD.tail,boardDeck(BOARD.tail)+.045,0))<4.5,'finite wake length even at extreme speed');
   if(kind.getX(id)===1)liveEmbers++;
  }
  samples++;
 }
 assert.ok(liveEmbers>0);assert.ok(liveEmbers/(samples*6)<8,'small fixed spark pool, no accumulating trail');
});

test('simulation-time fire is independent of frame partitioning and holds every buffer/uniform on pause',t=>{
 const direct=createSuperAirFlames(),stepped=createSuperAirFlames();t.after(()=>{direct.dispose();stepped.dispose();});
 const a=airborne(),pos=new Vector3(5,3,9),q=new Quaternion().setFromEuler(new Euler(.1,.6,-.4));
 direct.update(a,pos,q,1);
 for(let frame=0;frame<=120;frame++)stepped.update(a,pos,q,frame/120);
 assert.deepEqual(snapshot(stepped),snapshot(direct));
 const before=snapshot(stepped),versions=[(stepped.mesh.geometry.attributes.position as BufferAttribute).version,(stepped.mesh.geometry.attributes.aLife as BufferAttribute).version];
 a.velocity=[-20,50,40];stepped.update(a,new Vector3(90,90,90),identity,1);
 assert.deepEqual(snapshot(stepped),before);
 assert.deepEqual([(stepped.mesh.geometry.attributes.position as BufferAttribute).version,(stepped.mesh.geometry.attributes.aLife as BufferAttribute).version],versions);
 stepped.update(a,pos,q,1.01);assert.notDeepEqual(snapshot(stepped).position,before.position);
 const rootIds=vertices(stepped,0,0);
 for(const i of rootIds)assert.deepEqual(point(stepped,i).toArray(),before.position.slice(i*3,i*3+3));
});

test('fire body has moving air gaps, fading tendrils and less coverage toward the nose',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());const a=airborne();
 const tailBody=(i:number)=>f.mesh.geometry.attributes.uv.getX(i)<.3;
 const lower=vertices(f,0,.25).filter(tailBody),upper=vertices(f,0,.625).filter(tailBody),roots=vertices(f,0,0);
 let gaps=0,upperGaps=0,bright=0,tail=0,nose=0,changed=0;
 const previous=new Map<number,number>();
 for(let frame=0;frame<120;frame++){
  f.update(a,origin,identity,frame/30);
  const g=f.mesh.geometry,life=g.attributes.aLife;
  for(const id of roots){
   const u=g.attributes.uv.getX(id);
   if(u<.14)assert.ok(life.getX(id)>.9,'hot root persists around tail');
   if(u>.72)assert.equal(life.getX(id),0,'nose stays clear of flame');
  }
  for(const id of lower){
   const opacity=life.getX(id),u=g.attributes.uv.getX(id);
   if(opacity<.03)gaps++;if(opacity>.2)bright++;
   if(previous.has(id)&&Math.abs(previous.get(id)!-opacity)>.02)changed++;
   previous.set(id,opacity);
  }
  for(const id of vertices(f,0,.25)){
   const u=g.attributes.uv.getX(id);
   if(u<.4)tail+=life.getX(id);if(u>.6)nose+=life.getX(id);
  }
  for(const id of upper)if(life.getX(id)<.03)upperGaps++;
 }
 const samples=120*lower.length;
 assert.ok(gaps/samples>.2,'lower-mid body must retain moving gaps, not a solid ribbon');
 assert.ok(bright/samples>.22,'dense flame body must survive gameplay camera distance');
 assert.ok(upperGaps/(120*upper.length)>.65,'tips still taper into separate tendrils');
 assert.ok(changed/samples>.05,'tendrils must breathe rather than stay as static strips');
 assert.ok(tail>nose*20,'fire energy is strongly concentrated at the tail');
 t.diagnostic(JSON.stringify({lowerBodyGapFraction:gaps/samples,upperBodyGapFraction:upperGaps/(120*upper.length),tailToNoseCoverage:tail/nose}));
});

test('tail wake stays behind flight velocity through spins, flips and vertical launches',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());const a=airborne();
 const tail=new Vector3(BOARD.tail,boardDeck(BOARD.tail)+.045,0);
 let clock=0;
 for(const velocity of [[12,0,0],[7,12,3],[0,14,0],[0,-14,0],[-16,2,-3]])for(const angles of [[0,0,0],[Math.PI,0,0],[.8,Math.PI,1.4]]){
  a.velocity=velocity as [number,number,number];const q=new Quaternion().setFromEuler(new Euler(...angles));
  f.update(a,new Vector3(30,8,-5),q,clock+=.1);
  const backwards=new Vector3(...a.velocity).normalize().negate(),g=f.mesh.geometry;
  let farBright=0;
  for(const id of vertices(f,2)){
   if(g.attributes.uv.getY(id)!==.5)continue;
   const age=g.attributes.uv.getX(id),offset=point(f,id).sub(tail).applyQuaternion(q);
   if(age===0){assert.ok(offset.length()<1e-6);continue;}
   assert.ok(offset.clone().normalize().dot(backwards)>.985,'wake must not follow the spinning nose');
   if(g.attributes.aLife.getX(id)>.2)farBright=Math.max(farBright,offset.dot(backwards));
  }
  assert.ok(farBright>2.4,'a substantial fiery trail, not an upright ring');
 }
});

test('wake length grows with speed, is capped, and keeps its root at the tail',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());const a=airborne();
 const tail=new Vector3(BOARD.tail,boardDeck(BOARD.tail)+.045,0),lengths:number[]=[];
 for(const speed of [0,6,12,30,300]){
  a.velocity=[speed,0,0];f.update(a,origin,identity,speed+1);
  const id=vertices(f,2).find(i=>f.mesh.geometry.attributes.uv.getX(i)===1&&f.mesh.geometry.attributes.uv.getY(i)===.5)!;
  lengths.push(tail.x-point(f,id).x);
 }
 assert.ok(lengths[0]<lengths[1]&&lengths[1]<lengths[2]&&lengths[2]<lengths[3]);
 assert.ok(Math.abs(lengths[3]-3.8)<1e-5);assert.ok(Math.abs(lengths[4]-lengths[3])<1e-6);
 t.diagnostic(JSON.stringify({speeds:[0,6,12,30,300],wakeLengths:lengths}));
});

test('touchdown, wipeout, ordinary air and missing state clear immediately, including at paused time',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());
 for(const phase of ['landing','wipeout','grounded'] as const){
  const a=airborne();f.update(a,origin,identity,1);assert.equal(f.mesh.visible,true);
  a.phase=phase;f.update(a,origin,identity,1);cleared(f);
 }
 const a=airborne();a.phase='launch';f.update(a,origin,identity,1);assert.equal(f.mesh.visible,true);
 a.superAir=null;f.update(a,origin,identity,1);cleared(f);
 f.update(airborne(),origin,identity,1);f.update(undefined,origin,identity,1);cleared(f);
});

test('reset, clock rewind and disposal cannot carry particles into another ride',t=>{
 const f=createSuperAirFlames(),fresh=createSuperAirFlames();t.after(()=>{f.dispose();fresh.dispose();});
 const a=airborne();f.update(a,new Vector3(400,50,-700),identity,20);f.reset();cleared(f);
 f.update(a,origin,identity,2);fresh.update(a,origin,identity,2);assert.deepEqual(snapshot(f),snapshot(fresh));
 f.update(a,origin,identity,.2);fresh.reset();fresh.update(a,origin,identity,.2);assert.deepEqual(snapshot(f),snapshot(fresh));
 const parent=new Group();parent.add(f.mesh);let geometryDisposes=0,materialDisposes=0;
 f.mesh.geometry.addEventListener('dispose',()=>geometryDisposes++);
 f.mesh.material.addEventListener('dispose',()=>materialDisposes++);
 f.dispose();cleared(f);assert.equal(f.mesh.parent,null);
 f.update(a,origin,identity,3);f.dispose();cleared(f);
 assert.equal(geometryDisposes,1);assert.equal(materialDisposes,1);
});

test('invalid input cannot leave stale fire or non-finite geometry',t=>{
 const f=createSuperAirFlames();t.after(()=>f.dispose());const a=airborne();
 a.velocity=[NaN,Infinity,0];f.update(a,origin,identity,.1);
 assert.ok(Array.from(f.mesh.geometry.attributes.position.array).every(Number.isFinite));
 f.update(a,origin,identity,NaN);cleared(f);
 f.update(a,origin,identity,1);f.update(a,new Vector3(Infinity,0,0),identity,2);cleared(f);
 f.update(a,origin,identity,1);f.update(a,origin,new Quaternion(0,0,0,0),2);cleared(f);
});
