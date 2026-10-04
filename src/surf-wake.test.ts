import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {faceContact} from './surf-contact';
import {Vector3,Quaternion,Matrix4,Points,Mesh,type BufferGeometry,type InstancedBufferGeometry,type ShaderMaterial} from 'three';
import {BOARD} from './surf-board';
import {createSurfWake,setLegacySpray,WAKE_RIBBON_ROWS} from './surf-wake';
// These cover the path-derived droplets, now replaced in play by surf-carve-spray.ts.
setLegacySpray(true);
import {createAerialSplash} from './surf-aerial-effects';
import {createAerialState} from './surf-aerial';
import {startCarvingTest,stepSurf,carvingTestRail,SURF_STEP} from './surf-motion';
const drops=(wake:ReturnType<typeof createSurfWake>)=>wake.mesh.children.find(o=>o.type==='Points') as Points<BufferGeometry,ShaderMaterial>;
test('lip penetration leaves the initial splash to the delayed cavity response',()=>{
 const splash=createAerialSplash(),air=createAerialState();
 air.phase='landing';air.landings=1;air.pierceContact=true;air.pierceLip=true;
 splash.update(air,2);splash.update(air,2.1);assert.equal(splash.mesh.visible,false);
 air.phase='grounded';air.pierceContact=false;air.pierceLip=false;splash.update(air,3);assert.equal(splash.mesh.visible,false,'no late generic splash when lip recovery ends');
 air.phase='landing';air.landings=2;air.impact=7;splash.update(air,4);splash.update(air,4.1);assert.equal(splash.mesh.visible,true,'ordinary face contacts keep their normal spray');
 splash.dispose();
});
const strengths=(wake:ReturnType<typeof createSurfWake>)=>Array.from(drops(wake).geometry.attributes.strength.array);
function fixture(bank=.4,speed=12){const m=startCarvingTest(26,defaults);m.speed=speed;m.age=.45;m.path=Array.from({length:7},(_,i)=>({x:30+i*.6,u:.22,age:i*.06,bank,spray:.8,speed}));return m;}
test('wake is finite, pooled, repeatable on pause and cleared with ride mode',()=>{
 const wake=createSurfWake(),m=startCarvingTest(26,defaults);
 for(let i=0;i<648;i++)stepSurf(m,carvingTestRail(m.age),SURF_STEP,26+m.age,defaults);
 wake.update(m,26+m.age,defaults);const data=Array.from(wake.mesh.geometry.attributes.position.array),spray=Array.from(drops(wake).geometry.attributes.position.array);
 assert.ok(data.every(Number.isFinite));assert.equal(wake.mesh.geometry.drawRange.count,(m.path.length-1)*WAKE_RIBBON_ROWS*6);
 wake.update(m,26+m.age,defaults);assert.deepEqual(Array.from(wake.mesh.geometry.attributes.position.array),data);assert.deepEqual(Array.from(drops(wake).geometry.attributes.position.array),spray);
 const alpha=Array.from(wake.mesh.geometry.attributes.strength.array);assert.ok(alpha.some(a=>a>0));assert.ok(alpha.every(a=>a>=0&&a<=1));
 assert.equal(alpha[0],0,'History starts with a faded end cap');assert.equal(wake.mesh.material.allowOverride,false);assert.equal(drops(wake).material.allowOverride,false);
 assert.equal(wake.mesh.getObjectByName('Loaded-turn foam sheet')?.type,'Mesh','Loaded turns keep a connected rail plume');
 wake.update(undefined,26,defaults);assert.equal(wake.mesh.visible,false);wake.dispose();
});
test('loaded moving rails make more spray; stationary boards emit none',()=>{
 const wake=createSurfWake(),m=fixture();m.path.forEach(h=>{h.bank=0;h.spray=0;});wake.update(m,26.45,defaults);const trim=strengths(wake).reduce((a,b)=>a+b,0);
 m.path.forEach(h=>{h.bank=.5;h.spray=1;});wake.update(m,26.45,defaults);assert(strengths(wake).reduce((a,b)=>a+b,0)>trim*2);
 const g=drops(wake).geometry,active=Array.from(g.attributes.radius.array).filter((_,i)=>g.attributes.strength.getX(i)>.001);
 assert(active.length>0);assert(Math.max(...active)<.16,'mist stays soft and fine-grained instead of filling the screen with giant billboards');
 const activeMist=Array.from(g.attributes.mist.array.slice(0,g.drawRange.count)).filter((v,i)=>v>.5&&g.attributes.strength.getX(i)>.001).length;assert(activeMist>active.length*.75,'a loaded turn is carried by a smooth mist body, with only a few heavy droplets');
 m.path.forEach(h=>h.speed=0);wake.update(m,26.45,defaults);assert(strengths(wake).every(a=>a===0));assert(Array.from(wake.mesh.geometry.attributes.strength.array).every(a=>a===0));wake.dispose();
});
test('face turns without a recorded spray value still throw a connected wake at normal surf speed',()=>{
 const wake=createSurfWake(),m=fixture(.48,6);m.path.forEach(h=>{h.bank=.48;h.speed=6;delete h.spray;});
 wake.update(m,26.45,defaults);const strip=wake.mesh.geometry,plume=wake.mesh.getObjectByName('Loaded-turn foam sheet') as Mesh,g=plume.geometry;
 const last=(m.path.length-1)*2,turnWidth=new Vector3().fromBufferAttribute(strip.attributes.position,last).distanceTo(new Vector3().fromBufferAttribute(strip.attributes.position,last+1));
 assert(turnWidth>.24,'bank supplies a visible board wake when older motion samples omit spray load');
 assert(Array.from(g.attributes.strength.array).some(a=>a>.3),'a face carve produces a visible connected foam sheet without a dynamic spray field');
 wake.dispose();
});
test('droplets travel outside either turn and wind moves them without changing the history',()=>{
 for(const bank of [-.4,.4]){const wake=createSurfWake(),m=fixture(bank);wake.update(m,26.45,defaults);const geometry=drops(wake).geometry,still=Array.from(geometry.attributes.position.array),c=faceContact(30,.22,26.45,defaults),next=faceContact(30.6,.22,26.45,defaults);
 const outside=new Vector3().crossVectors(next.position.clone().sub(c.position).normalize(),c.normal).multiplyScalar(Math.sign(bank));let outward=0,count=0;
 for(let i=0;i<geometry.attributes.strength.count;i++)if(geometry.attributes.strength.getX(i)>.01){outward+=new Vector3().fromBufferAttribute(geometry.attributes.position,i).sub(c.position).dot(outside);count++;}
 assert(count>0);assert(outward/count>.3,'Fan travels outside the loaded rail');
 const history=JSON.stringify(m.path);wake.update(m,26.45,defaults,[5,0]);assert.equal(JSON.stringify(m.path),history);let shifted=false;
 for(let i=0;i<geometry.attributes.strength.count;i++)if(geometry.attributes.strength.getX(i)>.01&&geometry.attributes.position.getX(i)>still[i*3]+.01)shifted=true;assert(shifted);wake.dispose();}
});
test('takeoff leaves decaying old foam and spray, without a new trail across the flight gap',()=>{
 const wake=createSurfWake(),m=fixture();wake.update(m,26.45,defaults);assert(strengths(wake).some(a=>a>0));
 m.age=2.5;wake.update(m,28.5,defaults);assert(strengths(wake).every(a=>a===0));assert(Array.from(wake.mesh.geometry.attributes.strength.array).some(a=>a>0));
 m.age=5.6;wake.update(m,31.6,defaults);assert(Array.from(wake.mesh.geometry.attributes.strength.array).every(a=>a===0),'the wider wake fades fully after its longer 5.2 s lifetime');
 m.path=[];wake.update(m,30,defaults);assert.equal(wake.mesh.geometry.drawRange.count,0);assert.equal(drops(wake).geometry.drawRange.count,0);wake.dispose();
});
test('launch/landing water bursts use soft droplets, pause exactly and do not respawn in flight',()=>{
 const splash=createAerialSplash(),air=createAerialState();air.phase='launch';air.velocity=[8,3,0];splash.update(air,1);air.phase='flight';splash.update(air,1.2);
 assert.equal(splash.mesh.visible,true);const data=Array.from(splash.mesh.geometry.attributes.position.array);assert(data.every(Number.isFinite));splash.update(air,1.2);assert.deepEqual(Array.from(splash.mesh.geometry.attributes.position.array),data);
 assert.equal(splash.mesh.material.allowOverride,false);assert(splash.mesh.material.fragmentShader.includes('gl_PointCoord'));splash.update(air,2.2);assert.equal(splash.mesh.visible,false);
 air.phase='landing';air.landings=1;air.impact=7;splash.update(air,2.3);splash.update(air,2.4);assert.equal(splash.mesh.visible,true);assert(Array.from(splash.mesh.geometry.attributes.strength.array).some(a=>a>0));splash.update(undefined,0);assert.equal(splash.mesh.visible,false);splash.dispose();
});

test('landing starts a separate foam strip instead of spanning a flight',()=>{
 const wake=createSurfWake(),m=fixture();m.path[4].age+=1;m.path[5].age+=1;m.path[6].age+=1;m.age+=1;
 wake.update(m,27.45,defaults);const g=wake.mesh.geometry;
 assert.equal(g.drawRange.count,5*WAKE_RIBBON_ROWS*6);
 // (Rows: the curve through stations 0-3 ends on row 3*R; the landing's strip starts on the next.)
 for(let i=0;i<g.drawRange.count;i+=3){const vertices=[0,1,2].map(j=>Math.floor(g.index!.getX(i+j)/2));assert(!(vertices.includes(3*WAKE_RIBBON_ROWS)&&vertices.includes(3*WAKE_RIBBON_ROWS+1)));}wake.dispose();
});
test('tail spray stays at the rear rail without a foam strip beneath the board',()=>{
 const wake=createSurfWake(),m=fixture();m.x=33;m.u=.22;
 const c=faceContact(m.x,m.u,26.45,defaults),surface=(p:Vector3)=>({position:new Vector3(p.x,c.position.y,p.z),normal:new Vector3(0,1,0)});
 const board={position:c.position.clone(),quaternion:new Quaternion(),grounded:true,surface};
 wake.update(m,26.45,defaults,[0,0],board);const g=drops(wake).geometry,offset=m.path.length*144;
 assert.equal(wake.mesh.getObjectByName('Wet rail froth'),undefined,'the milky wash carried under the board has been removed');
 assert.equal(wake.metrics.drawCalls,4,'wake ribbon, carve threads, textured curls and spray pool');
 assert(g.attributes.strength.array.slice(offset).some(a=>a>0),'live jets still emit from the rear rail');
 m.speed=2.5;wake.update(m,26.45,defaults,[0,0],board);
 assert(Array.from(g.attributes.strength.array.slice(offset)).some(a=>a>.04),'the reduced live rail emitter contributes visible mist before boost speed');
 const jetRadii=Array.from(g.attributes.radius.array.slice(offset)).filter((_,i)=>g.attributes.strength.getX(offset+i)>.001);
 assert(jetRadii.length>0);assert(Math.max(...jetRadii)<.38,'tail-rail mist stays soft and directional rather than becoming giant billboards');
 const liveJets=Array.from({length:g.drawRange.count-offset},(_,i)=>offset+i).filter(i=>g.attributes.strength.getX(i)>.001),mistJets=liveJets.filter(i=>g.attributes.mist.getX(i)>.5);
 assert(mistJets.length>liveJets.length*.55,'loaded rail jets favour soft mist over discrete hard drops');
 board.grounded=false;wake.update(m,26.45,defaults,[0,0],board);assert.equal(g.drawRange.count,offset);
 board.grounded=true;m.speed=0;wake.update(m,26.45,defaults,[0,0],board);assert.equal(g.drawRange.count,offset);wake.dispose();
});


test('loaded face turns form a connected wake that expands with projection; trim lines do not',()=>{
 const bands=12,wake=createSurfWake(),m=fixture(.48,14);wake.update(m,26.45,defaults);const sheet=wake.mesh.getObjectByName('Loaded-turn foam sheet') as Mesh;
 const g=sheet.geometry,alpha=Array.from(g.attributes.strength.array),heights=Array<number>(m.path.length).fill(0);
 for(let i=0;i<m.path.length;i++)if(alpha[i*bands]>.05){const root=new Vector3().fromBufferAttribute(g.attributes.position,i*bands);heights[i]=Math.max(...Array.from({length:bands-1},(_,band)=>new Vector3().fromBufferAttribute(g.attributes.position,i*bands+band+1).distanceTo(root)));assert(alpha[i*bands+bands-1]>.001,'the curling outer lip remains feathered but visible instead of vanishing at the shader boundary');}
 assert.equal(g.drawRange.count,(m.path.length-1)*(bands-1)*6,'the loaded rail uses a rounded multi-band cross section with connected triangles');
 assert.notEqual(sheet.material,wake.mesh.material,'the loaded sheet keeps a dense water body instead of reusing the perforated trail shader');
 const strip=wake.mesh.geometry,recent=(m.path.length-1)*WAKE_RIBBON_ROWS*2,aged=WAKE_RIBBON_ROWS*2,recentWidth=new Vector3().fromBufferAttribute(strip.attributes.position,recent).distanceTo(new Vector3().fromBufferAttribute(strip.attributes.position,recent+1)),agedWidth=new Vector3().fromBufferAttribute(strip.attributes.position,aged).distanceTo(new Vector3().fromBufferAttribute(strip.attributes.position,aged+1));
 assert(heights.filter(height=>height>0).length>2,'sheet follows multiple carve samples');assert(agedWidth>recentWidth*2,'wake ribbon starts tight by the surfer and fans wider as it projects away');assert(heights[1]>heights.at(-1)!*2,'the lofted throw builds lift with distance instead of opening as a large sheet beside the board');
 assert(g.attributes.uv.getX(0)>.05&&g.attributes.uv.getX(bands-1)<.95,'foam profile stays in the shader visible region from wet root through feathered crest');
 m.age=2;wake.update(m,28,defaults);assert(alpha.every((_,i)=>i%bands!==0||g.attributes.strength.getX(i)===0),'the lofted face-turn sheet dissolves quickly instead of stretching into an oversized panel');
 m.path.forEach(h=>{h.bank=0;h.spray=0;});wake.update(m,26.45,defaults);assert(Array.from(g.attributes.strength.array).every(a=>a===0),'no lofted spray sheet on a trim line');wake.dispose();
});

test('fins-out slide throws spray from lip contact even with its tail above water',()=>{
 const wake=createSurfWake(),m=fixture();m.u=2/7;m.x=33;
 const c=faceContact(m.x,m.u,26.45,defaults);
 const board={position:c.position.clone().add(new Vector3(0,.4,0)),quaternion:new Quaternion(),grounded:true,lipSlide:1};
 wake.update(m,26.45,defaults,[0,0],board);
 const g=drops(wake).geometry,offset=m.path.length*144;
 assert.ok(g.attributes.strength.array.slice(offset).some(a=>a>.08),'fins-out rail spray remains visible at half intensity');
 assert.equal(wake.metrics.drawCalls,4,'the textured curls and loaded-turn threads remain pooled');
 board.grounded=false;wake.update(m,26.45,defaults,[0,0],board);
 assert.equal(g.drawRange.count,offset,'no new contact spray in flight');wake.dispose();
});

test('a banked carve has one outward tail exit even when the exit rail is raised',()=>{
 for(const bank of [-.55,.55])for(const heading of [-.6,.6]){
  const wake=createSurfWake(),m=fixture(bank);m.bank=bank;m.heading=heading;m.x=33;m.u=.22;
  const c=faceContact(m.x,m.u,26.45,defaults);
  const forward=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading));
  const up=c.normal.clone().applyAxisAngle(forward,-bank),boardSide=new Vector3().crossVectors(forward,up);
  const quaternion=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,up,boardSide));
  const surface=(p:Vector3)=>({position:p.clone().addScaledVector(c.normal,-p.clone().sub(c.position).dot(c.normal)),normal:c.normal.clone()});
  const board={position:c.position.clone().addScaledVector(c.normal,.09),quaternion,grounded:true,surface};
  // Derive the force direction from the physically LOWER rail, not the spray
  // sign formula. In this fixture one rail is wet and the opposite is raised.
  const lower=boardSide.clone().multiplyScalar(boardSide.dot(c.normal)>0?-1:1);
  const loading=lower.addScaledVector(c.normal,-lower.dot(c.normal)).normalize();
  const tail=surface(new Vector3(BOARD.tail+.04,0,0).applyQuaternion(quaternion).add(board.position)).position;
  wake.update(m,26.45,defaults,[0,0],board);
  const g=drops(wake).geometry,offset=m.path.length*144;
  const active=Array.from({length:g.drawRange.count-offset},(_,i)=>offset+i).filter(i=>g.attributes.strength.getX(i)>.001);
  assert(active.length>100,'pressure at the wet rail still feeds spray at the raised outward tail exit');
  for(const i of active){
   assert(new Vector3().fromBufferAttribute(g.attributes.position,i).sub(tail).dot(loading)<-.015,'the inside/loaded edge stays clean of the main spray');
   const v=new Vector3().fromBufferAttribute(g.attributes.velocity,i);
   // Gravity can add a cross-slope component later in flight; test freshly
   // emitted jets to isolate the board's initial outward water impulse.
   if(g.attributes.radius.getX(i)<.09)assert(v.dot(loading)<0,'water is thrown against the rail loading direction');
  }
  const frozen=Array.from(g.attributes.position.array);wake.update(m,26.45,defaults,[0,0],board);assert.deepEqual(Array.from(g.attributes.position.array),frozen);
  board.position.addScaledVector(c.normal,1);wake.update(m,26.45,defaults,[0,0],board);
  assert(Array.from(g.attributes.strength.array.slice(offset)).every(a=>a===0),'no live jet if both rails leave the face');
  wake.dispose();
 }
});

test('new contact spray changes exit rail after a reversal without flipping the old wake',()=>{
 const wake=createSurfWake(),m=fixture(.5);m.x=33;m.u=.22;m.bank=.5;
 const c=faceContact(m.x,m.u,26.45,defaults),forward=c.along,side=new Vector3().crossVectors(forward,c.normal);
 const board={position:c.position.clone(),quaternion:new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,c.normal,side)),grounded:true,
  surface:(p:Vector3)=>({position:p.clone().addScaledVector(c.normal,-p.clone().sub(c.position).dot(c.normal)),normal:c.normal.clone()})};
 wake.update(m,26.45,defaults,[0,0],board);const g=drops(wake).geometry,offset=m.path.length*144;
 const oldWake=Array.from(g.attributes.position.array.slice(0,offset*3));
 m.bank=-.5;wake.update(m,26.45,defaults,[0,0],board);
 assert.deepEqual(Array.from(g.attributes.position.array.slice(0,offset*3)),oldWake,'emitted water retains its original turn direction');
 const active=Array.from({length:g.drawRange.count-offset},(_,i)=>offset+i).filter(i=>g.attributes.strength.getX(i)>.001);
 assert(active.length>100);
 for(const i of active)assert(new Vector3().fromBufferAttribute(g.attributes.position,i).sub(c.position).dot(side)<0,'fresh tail jets now exit on the other side');
 wake.dispose();
});

test('aerated water curls vary, disperse with time, freeze on pause and expire',()=>{
 const wake=createSurfWake(),m=fixture(.5);wake.update(m,26.45,defaults);
 const curls=wake.mesh.getObjectByName('Aerated rail curls') as Mesh<InstancedBufferGeometry,ShaderMaterial>,g=curls.geometry;
 assert(g.instanceCount>7,'multiple overlapping water curls fill the gap between droplets and surface foam');
 const sizes=Array.from({length:g.instanceCount},(_,i)=>g.attributes.curlSize.getX(i));assert(new Set(sizes).size>7,'each curl has a distinct silhouette size');
 const positions=Array.from(g.attributes.curlCentre.array),states=Array.from(g.attributes.curlState.array);
 assert(positions.every(Number.isFinite));assert.equal(curls.material.allowOverride,false);
 wake.update(m,26.45,defaults);assert.deepEqual(Array.from(g.attributes.curlCentre.array),positions);assert.deepEqual(Array.from(g.attributes.curlState.array),states);
 m.age+=.12;wake.update(m,26.57,defaults);assert.notDeepEqual(Array.from(g.attributes.curlCentre.array),positions,'water continues to disperse after birth');
 m.age=5;wake.update(m,31,defaults);assert.equal(g.instanceCount,0,'old curls vanish rather than collecting in the wake');
 m.age=.45;m.path.forEach(h=>{h.bank=0;h.spray=0;});wake.update(m,26.45,defaults);assert.equal(g.instanceCount,0,'straight trim retains a low surface wake, without a carve explosion');
 wake.dispose();
});
