import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {COAST_PARALLAX,coastParallax,seenAlong} from './coast-parallax';
import {createBreakEnvironment} from './break-environment';
import {createReefUniforms} from './reef-optics';
import {BREAK_CONFIG,createBreakProfile} from './break-profile';
import {ridingDefaults,type WaveSettings} from './wave';

test('at Duranbah the beach and hill draw closer, but by only part of the true distance',()=>{
 const p=COAST_PARALLAX.duranbah!;
 assert.ok(p.along>0&&p.along<1&&p.shoreward>0&&p.shoreward<1,'still closer, never frozen or receding faster than you ride');
 const [dx,dz]=coastParallax('duranbah',10,-20,210,80);
 assert.ok(dx>0&&dx<200&&dz>0&&dz<100);
 assert.deepEqual(coastParallax('duranbah',0,0,0,-30),[0,0],'never pulls the coast in toward the rider');
 assert.deepEqual(coastParallax('teahupoo',0,0,300,100),[0,0],'other breaks keep their true distances');
 assert.deepEqual(coastParallax(undefined,0,0,300,100),[0,0]);
});

test('at Duranbah no ride runs you along into the Tweed wall or Point Danger\'s rocks',()=>{
 // (The player, Oct 2026: the last 15% of a ride went left into the training wall, out of sight.)
 const p=COAST_PARALLAX.duranbah!,{maxLength}=BREAK_CONFIG.duranbah;
 const seen=(ridden:number)=>ridden-coastParallax('duranbah',0,0,ridden,0)[0];
 assert.ok(seen(maxLength+60)<=p.reach!.most&&p.reach!.most<=125,'never past 120-odd m seen from the peak; the wall is ~160 m along');
 assert.ok(Math.abs(seen(100)-(1-p.along)*100)<1e-9,'a short ride keeps its plain share');
 let last=0;
 for(let r=1;r<=maxLength+60;r++){const s=seen(r);assert.ok(s>last&&s-last<=1-p.along+1e-9,`still moving on at ${r} m, never faster than before`);last=s;}
 assert.ok(Math.abs(seenAlong(p,-200)+seenAlong(p,200))<1e-9,'the same either way along');
});

test('the coast and its seabed shift together, and come back exactly',()=>{
 const env=createBreakEnvironment(),wave=createReefUniforms();env.bind(wave);env.configure('duranbah',390,-1);
 env.root.updateMatrixWorld(true);const before=new Vector3().setFromMatrixPosition(env.root.matrixWorld);
 env.setParallax(40,25);env.root.updateMatrixWorld(true);
 const moved=new Vector3().setFromMatrixPosition(env.root.matrixWorld);
 assert.ok(Math.abs(moved.x-before.x-40)<1e-9&&Math.abs(moved.z-before.z-25)<1e-9);
 assert.deepEqual(wave.reefParallax.value.toArray(),[40,25],'the water reads the bed where the coast now is');
 env.configure('duranbah',390,-1); // a frame's reconfigure keeps the offset
 assert.deepEqual(wave.reefParallax.value.toArray(),[40,25]);
 env.setParallax(0,0);env.root.updateMatrixWorld(true);
 assert.ok(new Vector3().setFromMatrixPosition(env.root.matrixWorld).distanceTo(before)<1e-9);
 env.dispose();
});

test('an A-frame\'s other shoulder keeps the real coast: never mirrored, still under its seabed',()=>{
 // The game mirrors the wave world for the other shoulder; the coast must not mirror with it
 // (Duranbah: the Tweed breakwall stays south, Point Danger north).
 const ride={...ridingDefaults,profile:createBreakProfile('duranbah',1)} as WaveSettings;
 const worldOf=(h:1|-1,dx=0,dz=0)=>{
  const env=createBreakEnvironment(),wave=createReefUniforms();env.bind(wave);
  const world=new Group();world.scale.x=h;world.add(env.root);
  env.configure('duranbah',390,h,ride);env.setParallax(dx,dz);world.updateMatrixWorld(true);
  const at=(x:number,z:number)=>new Vector3(x,0,z).applyMatrix4(env.root.matrixWorld);
  const a=at(0,0),b=at(100,0),c=at(0,100);
  // The water's seabed lookup for world point a, as reefUV sees it before undoing the ride fit.
  const p=[a.x*wave.reefShape.value.z-wave.reefParallax.value.x,a.z-wave.reefParallax.value.y];
  env.dispose();return {a,b,c,p};
 };
 const right=worldOf(-1),left=worldOf(1);
 // Same handedness of the coast in the world: the cross product of its axes keeps its sign.
 const turn=(o:ReturnType<typeof worldOf>)=>Math.sign((o.b.x-o.a.x)*(o.c.z-o.a.z)-(o.b.z-o.a.z)*(o.c.x-o.a.x));
 assert.equal(turn(left),turn(right),'the coast is not a mirror image on the other shoulder');
 for(const o of [right,left,worldOf(1,30,20),worldOf(-1,30,20)]){
  // reefUV inverts only the ride fit: the base point (0,0) maps to the fit's own origin.
  const base=createBreakEnvironment();base.configure('duranbah',390,-1,ride);const ref=new Vector3().applyMatrix4(base.root.matrix);base.dispose();
  assert.ok(Math.abs(o.p[0]-ref.x)<1e-6&&Math.abs(o.p[1]-ref.z)<1e-6,`seabed lookup ${o.p} vs ${ref.x},${ref.z}`);
 }
});
