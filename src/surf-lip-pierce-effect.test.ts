import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Mesh,Points} from 'three';
import {createAerialState} from './surf-aerial';
import {createLipPierceEffect,LIP_WHITEWATER_DELAY} from './surf-lip-pierce-effect';

function particles(effect:ReturnType<typeof createLipPierceEffect>){return effect.root.children.find(child=>child instanceof Points) as Points;}

test('whitewater releases from the moving cavity after entry, then follows its own trajectory',()=>{
 const effect=createLipPierceEffect(),air=createAerialState();air.pierceContact=true;air.impact=8;air.velocity=[8,-5,0];
 effect.update(air,1,new Vector3(0,1,0),new Vector3(1,0,0),{lipPosition:new Vector3(2,3,4)});
 const cavity=new Vector3(2,2.2,5);
 effect.update(air,1+LIP_WHITEWATER_DELAY+.05,new Vector3(0,1,0),new Vector3(1,0,0),{lipPosition:cavity});
 assert.ok(effect.root.position.distanceTo(cavity.clone().add(new Vector3(0,.035,0)))<1e-9);
 const release=effect.root.position.clone(),g=particles(effect).geometry;
 assert.ok(Array.from({length:g.attributes.velocity.count},(_,i)=>g.attributes.velocity.getY(i)).some(v=>v>4),'the closing cavity releases a distinct upward jet');
 effect.update(air,1.5,new Vector3(0,1,0),new Vector3(1,0,0),{lipPosition:new Vector3(2,3,9)});
 assert.ok(effect.root.position.equals(release),'released droplets do not chase the wave');effect.dispose();
});

test('ordinary landings do not emit the lip-piercing effect',()=>{
 const effect=createLipPierceEffect(),air=createAerialState();
 for(const phase of ['flight','landing','grounded'] as const){
  air.phase=phase;air.impact=12;air.landings=1;air.pierceLip=true;effect.update(air,1);
  assert.equal(effect.events,0);assert.equal(effect.root.visible,false);
 }
 effect.dispose();
});

test('released whitewater inherits the moving wave momentum',()=>{
 const still=createLipPierceEffect(),moving=createLipPierceEffect(),air=createAerialState();air.pierceContact=true;
 const normal=new Vector3(0,1,0),direction=new Vector3(1,0,0);
 still.update(air,1,normal,direction);moving.update(air,1,normal,direction);
 still.update(air,1+LIP_WHITEWATER_DELAY+.2,normal,direction);
 moving.update(air,1+LIP_WHITEWATER_DELAY+.2,normal,direction,{lipVelocity:new Vector3(0,0,6)});
 const a=particles(still).geometry.attributes.position,b=particles(moving).geometry.attributes.position;
 const displacement=new Vector3().fromBufferAttribute(b,0).sub(new Vector3().fromBufferAttribute(a,0)).applyQuaternion(moving.root.quaternion);
 assert.ok(Math.abs(displacement.z-1.2)<1e-6,'foam keeps pace with the moving lip after release');
 still.dispose();moving.dispose();
});

test('a lip intersection emits broken water spray at the sampled surface',()=>{
 const effect=createLipPierceEffect(),air=createAerialState(),lip=new Vector3(4,2,-3);air.position=[2,1.5,-4];air.velocity=[8,-5,1];air.pierceContact=true;
 effect.update(air,1,new Vector3(0,1,0),new Vector3(1,0,0),{lipPosition:lip,bodyPosition:new Vector3(4,3,-3)});
 assert.equal(effect.root.visible,false,'initial penetration pulls the surface inward without an upward blast');assert.equal(effect.events,1);
 effect.update(air,1+LIP_WHITEWATER_DELAY-.01,new Vector3(0,1,0),new Vector3(1,0,0),{lipPosition:lip});assert.equal(effect.root.visible,false);
 effect.update(air,1+LIP_WHITEWATER_DELAY+.05,new Vector3(0,1,0),new Vector3(1,0,0),{lipPosition:lip});assert.equal(effect.root.visible,true);
 assert.ok(effect.root.position.distanceTo(new Vector3(4,2.035,-3))<1e-6,'spray belongs to the sampled lip, not a drifting carrier or rider');
 assert.equal(effect.root.children.filter(child=>child instanceof Points).length,1,'one pooled draw for spray and entrained foam');
 assert.equal(effect.root.children.filter(child=>child instanceof Mesh).length,0,'no solid rings, rays or planar water wings');
 const drops=particles(effect),g=drops.geometry;
 assert.equal(drops.material,effect.sprayMaterial,'the shared water-spray shader remains available to graphics settings');
 assert.ok(Array.from(g.getAttribute('strength').array).some(value=>value>0));
 assert.ok(Math.max(...Array.from(g.getAttribute('radius').array))<.231,'whitewater breaks into small aerated clusters instead of giant confetti');
 const velocities=Array.from(g.getAttribute('velocity').array);
 const lateral=velocities.filter((_,i)=>i%3===2);
 assert.ok(Math.abs(lateral.reduce((sum,v)=>sum+v,0)/lateral.length)>.05,'an asymmetric impact rather than identical left/right wings');
 effect.dispose();
});

test('delayed whitewater remains bounded and fades after its gravity arc',()=>{
 const effect=createLipPierceEffect(),air=createAerialState();air.pierceContact=true;air.impact=100;air.velocity=[100,-100,100];
 effect.update(air,2);const drops=particles(effect),g=drops.geometry;
 for(let age=0;age<1.35;age+=.05){
  effect.update(air,2+age);
  const position=g.getAttribute('position'),strength=g.getAttribute('strength');
  for(let i=0;i<position.count;i++){
   const point=new Vector3().fromBufferAttribute(position,i);
   assert.ok(Number.isFinite(point.length())&&point.length()<4,'finite, board-scale water displacement');
   assert.ok(strength.getX(i)>=0&&strength.getX(i)<=.780001);
  }
 }
 effect.update(air,3.4);assert.equal(effect.root.visible,false);assert.equal(drops.visible,false);effect.dispose();
});

test('droplets accelerate downward in world space even when the lip normal is horizontal',()=>{
 const effect=createLipPierceEffect(),air=createAerialState();air.pierceContact=true;
 effect.update(air,1,new Vector3(0,0,1),new Vector3(1,0,0));
 effect.update(air,1+LIP_WHITEWATER_DELAY+.01,new Vector3(0,0,1),new Vector3(1,0,0));
 const drops=particles(effect),velocity=drops.geometry.getAttribute('velocity');
 const initial=Array.from({length:velocity.count},(_,i)=>new Vector3().fromBufferAttribute(velocity,i).applyQuaternion(effect.root.quaternion));
 effect.update(air,1+LIP_WHITEWATER_DELAY+.21,new Vector3(0,0,1),new Vector3(1,0,0));
 for(let i=0;i<velocity.count;i++){
  const after=new Vector3().fromBufferAttribute(velocity,i).applyQuaternion(effect.root.quaternion);
  assert.ok(after.y<initial[i].y,'gravity pulls toward the sea instead of along the face normal');
 }
 effect.dispose();
});

test('one event per lip-contact edge, with clean ride reset and disposal',()=>{
 const effect=createLipPierceEffect(),air=createAerialState();air.pierceContact=true;effect.update(air,4);effect.update(air,4.1);assert.equal(effect.events,1);
 air.pierceContact=false;effect.update(air,4.2);air.pierceContact=true;effect.update(air,4.3);assert.equal(effect.events,2);
 effect.update(air,0);assert.equal(effect.root.visible,false,'a reset restarts the inward-entry beat');assert.equal(effect.events,3);
 effect.clear();assert.equal(effect.root.visible,false);assert.ok(Array.from(particles(effect).geometry.getAttribute('strength').array).every(value=>value===0));
 let geometryDisposed=false,materialDisposed=false;particles(effect).geometry.addEventListener('dispose',()=>{geometryDisposed=true;});effect.sprayMaterial.addEventListener('dispose',()=>{materialDisposed=true;});
 effect.dispose();assert.equal(geometryDisposed,true);assert.equal(materialDisposed,true);
});


test('cavity rebound emits progressively instead of a single solid clump',()=>{
 const effect=createLipPierceEffect(),air=createAerialState();air.pierceContact=true;
 effect.update(air,1);effect.update(air,1+LIP_WHITEWATER_DELAY+.04);
 const strength=particles(effect).geometry.getAttribute('strength');
 const count=()=>Array.from(strength.array).filter(v=>v>0).length;
 const early=count();assert.ok(early>0&&early<strength.count*.5,'only the leading droplets release first');
 effect.update(air,1+LIP_WHITEWATER_DELAY+.22);assert.ok(count()>early*2,'refilling water continues feeding the splash');
 effect.dispose();
});
