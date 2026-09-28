import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deformLipSurface,refineLipSampleX,LIP_DEFORMATION_LIFETIME,type LipDeformationImpact,type MutableLipPoint} from './surf-lip-deformation';

const impact: LipDeformationImpact={center:[10,4,3],normal:[0,0,1],age:.1,strength:1};
const distance=(a:readonly number[],b:readonly number[])=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

test('adaptive lip sampling refines a coarse crest without crossing rows',()=>{
 const center=impact.center[0],spacing=1.14;
 const near=refineLipSampleX(center+spacing/2,impact)-refineLipSampleX(center-spacing/2,impact);
 assert.ok(near>.13&&near<.15,'coarse 1.14 m rows become approximately 0.14 m around the impact');
 for(const age of [.001,.03,.06,.4,.8,1.0,1.099]){
  const event={...impact,age};let previous=refineLipSampleX(center-13,event);
  for(let x=center-13+.01;x<center+13;x+=.01){
   const next=refineLipSampleX(x,event);
   assert.ok(next>previous,'sampling order stays strictly monotone');
   assert.ok(next-previous>.00119,'minimum spacing retains the analytic 0.12 derivative bound');
   previous=next;
  }
 }
});

test('adaptive sampling is exact outside its footprint and smoothly switches off',()=>{
 for(const offset of [-30,-12,0,12,30]){
  const x=impact.center[0]+offset;assert.equal(refineLipSampleX(x,impact),x);
 }
 for(const age of [-1,0,LIP_DEFORMATION_LIFETIME,3,NaN])assert.equal(refineLipSampleX(10.7,{...impact,age}),10.7);
 assert.equal(refineLipSampleX(10.7,{...impact,strength:0}),10.7);
 assert.equal(refineLipSampleX(10.7,{...impact,strength:NaN}),10.7);
 const dt=1e-5;
 for(const age of [0,.06,.8,LIP_DEFORMATION_LIFETIME]){
  const before=refineLipSampleX(10.7,{...impact,age:age-dt}),at=refineLipSampleX(10.7,{...impact,age}),after=refineLipSampleX(10.7,{...impact,age:age+dt});
  assert.ok(Math.abs(before-after)<.001);
  assert.ok(Math.abs((after-at)/dt-(at-before)/dt)<.02,'no sudden row velocity at temporal joins');
 }
 for(const offset of [-12,12]){
  const x=impact.center[0]+offset;
  assert.ok(Math.abs((refineLipSampleX(x+dt,impact)-refineLipSampleX(x-dt,impact))/(2*dt)-1)<1e-7,'sampling slope matches the unchanged grid at patch edges');
 }
});

test('the lip first implodes into a body-sized cavity and returns the supplied output buffer',()=>{
 const p:MutableLipPoint=[10,4,3],out:MutableLipPoint=[0,0,0];
 assert.equal(deformLipSurface(p,.5,impact,out),out);
 assert.ok(distance(out,p)>.8&&distance(out,p)<1.05,'a substantial entry cavity rather than a tiny decal or an enormous spike');
 assert.ok(out[2]<p[2],'initial motion is inward, opposite the surface normal');assert.deepEqual(p,[10,4,3],'base mesh positions remain reusable');
 const alias:MutableLipPoint=[...p];deformLipSurface(alias,.5,impact,alias);assert.deepEqual(alias,out,'in-place use is safe');
 for(const u of [.70,5/7])assert.ok(distance(deformLipSurface(p,u,impact),p)>.8,'outer-crown contacts retain the full cavity');
});

test('the top surface sinks first, refills, then makes a smaller delayed eruption',()=>{
 const top={...impact,normal:[0,1,0]},p=top.center;
 const height=(age:number)=>deformLipSurface(p,.70,{...top,age})[1]-p[1];
 for(const age of [.01,.04,.07,.10,.14,.20,.25])assert.ok(height(age)<0,'no outward explosion on entry');
 assert.ok(height(.07)<-.8&&height(.14)<-.8,'the full cavity holds briefly while the rider enters');
 assert.ok(height(.30)>height(.14),'the entry draws closed after the downward impact');
 assert.ok(height(.35)>0&&height(.40)>.15&&height(.40)<.35,'a modest eruption follows the inward cavity');
 assert.ok(Math.abs(height(.70))<.07&&Math.abs(height(1.0))<.005,'the later warble loses energy and settles');
 assert.equal(height(LIP_DEFORMATION_LIFETIME),0);
});

test('the lower riding face and the offshore shoulder never move',()=>{
 for(const u of [0,1/7,2/7-.001,2/7,.82,.821,1]){
  const p:MutableLipPoint=[10,4,3];assert.deepEqual(deformLipSurface(p,u,impact),p,`unchanged surface at u=${u}`);
 }
 for(const p of [[8,4,3],[12,4,3],[13,4,3],[10,6.3,3],[10,4,5.3]] as MutableLipPoint[]){
  assert.deepEqual(deformLipSurface(p,.5,impact),p,'compact support cannot bend the rest of the crest');
 }
});

test('deformation is zero before contact, after recovery and at zero strength',()=>{
 for(const age of [-1,0,LIP_DEFORMATION_LIFETIME,2,NaN,Infinity])assert.deepEqual(deformLipSurface(impact.center,.5,{...impact,age}),impact.center);
 assert.deepEqual(deformLipSurface(impact.center,.5,{...impact,strength:0}),impact.center);
 assert.deepEqual(deformLipSurface(impact.center,.5,{...impact,strength:NaN}),impact.center);
 assert.deepEqual(deformLipSurface(impact.center,.5,{...impact,normal:[0,0,0]}),impact.center);
 assert.deepEqual(deformLipSurface(impact.center,.5,{...impact,normal:[0,Infinity,0]}),impact.center);
});

test('the onset, relaxation and patch boundaries have no sudden jumps',()=>{
 const dt=1e-5,p=impact.center;
 for(const t of [0,.07,.14,.23,.29,.34,.35,.40,.42,.50,.70,LIP_DEFORMATION_LIFETIME]){
  const before=deformLipSurface(p,.5,{...impact,age:t-dt}),at=deformLipSurface(p,.5,{...impact,age:t}),after=deformLipSurface(p,.5,{...impact,age:t+dt});
  assert.ok(distance(before,after)<.001,'position remains continuous in time');
  const previousVelocity=(at[2]-before[2])/dt,nextVelocity=(after[2]-at[2])/dt;
  assert.ok(Math.abs(previousVelocity-nextVelocity)<.02,'temporal envelope has a continuous first derivative');
 }
 for(const u of [2/7,.82])assert.ok(distance(deformLipSurface(p,u+dt,impact),deformLipSurface(p,u-dt,impact))<1e-6);
 const inside:MutableLipPoint=[11.9999,4,3];assert.ok(distance(deformLipSurface(inside,.5,impact),inside)<1e-9);
});

test('the moving water stays finite, bounded and asymmetric throughout the warble',()=>{
 let peak=0;
 for(let age=.01;age<LIP_DEFORMATION_LIFETIME;age+=.02)for(let x=-1.9;x<=1.9;x+=.2){
  const p:MutableLipPoint=[10+x,4,3],result=deformLipSurface(p,.5,{...impact,age,strength:100});
  assert.ok(result.every(Number.isFinite));const displacement=distance(result,p);peak=Math.max(peak,displacement);assert.ok(displacement<1.1);
 }
 assert.ok(peak>.7);
 const left:MutableLipPoint=[9.5,4,3],right:MutableLipPoint=[10.5,4,3];
 assert.ok(Math.abs(distance(deformLipSurface(left,.5,impact),left)-distance(deformLipSurface(right,.5,impact),right))>.02,'the cavity does not form a perfectly mirrored shock ring');
 const half=deformLipSurface(impact.center,.5,{...impact,strength:.5}),full=deformLipSurface(impact.center,.5,impact);
 assert.ok(Math.abs(distance(half,impact.center)*2-distance(full,impact.center))<1e-9,'strength scales the reaction without changing its timing');
});
