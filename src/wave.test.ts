import { test } from 'node:test';
import assert from 'node:assert/strict';
import {breakPeelTime,breakPosition,createBreakProfile} from './break-profile';
test('unbroken crest does not expose a vertical lip-thickness wall',()=>{
 for(const thickness of [.15,.35,.7])for(const height of [2,4.2,6]){
  const s={...defaults,thickness,height};
  const inner=sampleWave(40,3/7,0,s),outer=sampleWave(40,4/7,0,s);
  assert.ok(Math.hypot(inner[1]-outer[1],inner[2]-outer[2])<1e-6);
 }
});
import { defaults, barrelDimensions, barrelTurbulence, localWaveSettings, sampleWave, surfaceFoam, peelPosition, sampleTravellingWave, travellingFoam, waveLifecycle, impactAge, impactRidges, reverberationAge } from './wave';
test('profiled Teahupoo roof follows the rounded secret-wave oval',()=>{
 const profile=createBreakProfile('teahupoo',7),s={...defaults,profile};
 const x=breakPosition(profile,.5),time=breakPeelTime(profile,x,s.speed);
 const shape=localWaveSettings(s,x),height=shape.height,barrel=barrelDimensions(shape);
 const radiusZ=Math.min(barrel.projection*.7+height*.1,height*.72),radiusY=height*.5;
 const crown=sampleWave(x,2/7,time,s),tip=sampleWave(x,3/7,time,s);
 for(const t of [.1,.3,.5,.7,.9]){
  const point=sampleWave(x,(2+t)/7,time,s);
  const oval=((point[2]-crown[2])/radiusZ)**2+((point[1]-height*.5)/radiusY)**2;
  assert.ok(Math.abs(oval-1)<.12,`roof left the shared oval at ${t}: ${oval}`);
 }
 assert.ok(tip[1]<crown[1]&&tip[2]>crown[2],'the lip should curl out and down from the crown');
});
test('incoming-to-curl boundary has no lateral wall or position jump',()=>{
 for(const steepness of [.25,.5,.75,1])for(const incomingSteepness of [.25,.75,1]){
  const s={...defaults,steepness,incomingSteepness};
  for(let j=40;j<=80;j++){
   const u=j/280,e=1e-5;
   const a=sampleWave(20-e,u,0,s),b=sampleWave(20+e,u,0,s);
   assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001,`wall at ${u}/${steepness}/${incomingSteepness}`);
  }
 }
});
test('barrel face midpoint stays at mid-height instead of rising into an internal wall',()=>{
 for(const steepness of [.25,.5,.75,1])for(const d of [-10,-6,0,4]){
  const s={...defaults,steepness},x=peelPosition(0,s)-d;
  const floor=sampleWave(x,1/7,0,s),middle=sampleWave(x,1.5/7,0,s),roof=sampleWave(x,2/7,0,s);
  const fraction=(middle[1]-floor[1])/(roof[1]-floor[1]);
  assert.ok(fraction>.4&&fraction<.6,`raised interior at ${d}/${steepness}: ${fraction}`);
 }
});
test('round barrel blends into the incoming wall without a shoulder overshoot',()=>{
 for(const incomingSteepness of [.25,.75,.94,1]){
  const s={...defaults,steepness:.25,incomingSteepness};
  for(let u=.19;u<=.28;u+=.005){
   // Measure relative to the crest to exclude the shared plan-view waviness.
   const offset=(d:number)=>{
    const x=peelPosition(0,s)-d;
    return sampleWave(x,u,0,s)[2]-sampleWave(x,2/7,0,s)[2];
   };
   const incoming=offset(-46),barrel=offset(0);
   for(let d=-46;d<=0;d+=.25){
    const z=offset(d);
    assert.ok(z>=Math.min(incoming,barrel)-.03&&z<=Math.max(incoming,barrel)+.03,
     `shoulder bulge at ${d}/${u}/${incomingSteepness}: ${z}`);
   }
  }
 }
});
test('upper face continues into the roof with matching slope and bend',()=>{
 // One-sided bend estimates converge linearly at this C2 join. Use a
 // smaller step so the wider roof's third derivative doesn't dominate.
 const e=2e-6;
 for(const u of [1.5/7,2/7])for(const height of [2,4.2,6])for(const steepness of [.25,.75,1])for(const projection of [1,2.8,4])for(const distance of [-8,0,4]){
  const s={...defaults,height,steepness,throw:projection},x=peelPosition(0,s)-distance;
  const p=sampleWave(x,u,0,s),l=sampleWave(x,u-e,0,s),ll=sampleWave(x,u-2*e,0,s),r=sampleWave(x,u+e,0,s),rr=sampleWave(x,u+2*e,0,s);
  for(const axis of [1,2]){
   const left=(p[axis]-l[axis])/e,right=(r[axis]-p[axis])/e;
   assert.ok(Math.abs(left-right)<.03,`slope mismatch ${distance}/${height}/${steepness}`);
   const bendL0=(p[axis]-2*l[axis]+ll[axis])/(e*e),bendR0=(rr[axis]-2*r[axis]+p[axis])/(e*e);
   // Extrapolate the one-sided estimates to the join itself, removing
   // their first-order offset on the tightly curved lower-face connection.
   const lh=sampleWave(x,u-e/2,0,s),rh=sampleWave(x,u+e/2,0,s);
   const bendL=2*(p[axis]-2*lh[axis]+l[axis])/(e*e/4)-bendL0;
   const bendR=2*(r[axis]-2*rh[axis]+p[axis])/(e*e/4)-bendR0;
   assert.ok(Math.abs(bendL-bendR)<2,`bend mismatch ${distance}/${height}/${steepness}: ${bendL}/${bendR}`);
  }
 }
});
test('barrel roundness opens riding room without changing the incoming face',()=>{
 const broad={...defaults,steepness:.25},upright={...defaults,steepness:1};
 assert.ok(barrelDimensions(broad).projection>barrelDimensions(upright).projection*1.15);
 assert.ok(barrelDimensions(broad).projection<defaults.height,'avoid an oversized cavern');
 assert.ok(barrelDimensions(defaults).projection>defaults.throw*1.1);
 let last=Infinity;
 for(let i=0;i<=15;i++){
  const s={...defaults,steepness:.25+i*.05};
  const projection=barrelDimensions(s).projection;
  assert.ok(projection<last);last=projection;
  for(let j=0;j<=140;j++)assert.ok(sampleWave(0,j/140,0,s).every(Number.isFinite));
 }
 // Outside the existing shoulder-transition band, the incoming face is independent.
 for(let j=0;j<=140;j++)assert.deepEqual(sampleWave(100,j/140,0,broad),sampleWave(100,j/140,0,upright));
});
test('reverberation trails the lip deeper into broken water with a crash delay',()=>{
 const s=defaults,t=20,mouth=peelPosition(waveLifecycle(t,s).peelTime,s)-4;
 for(const behind of [0,2,4,6])assert.ok(reverberationAge(mouth-behind,t,s)<0);
 assert.ok(reverberationAge(mouth-9,t,s)>0);
 assert.ok(reverberationAge(-500,43/(s.waveSpeed/3.6)+.4,s)<0);
 assert.ok(reverberationAge(-500,43/(s.waveSpeed/3.6)+1,s)>0);
});
test('impact ridges are local, deterministic and diffuse out within four seconds',()=>{
 for(const age of [-1,0,4,8])for(let z=0;z<25;z++)assert.equal(impactRidges(0,z,age,4.2),0);
 const peak=(age:number)=>Math.max(...Array.from({length:221},(_,i)=>Math.abs(impactRidges(0,i*.1,age,4.2))));
 assert.ok(peak(1)>.15);
 assert.ok(peak(3.8)<peak(1)*.1);
 assert.equal(impactRidges(0,-1,1,4.2),0);
 assert.equal(impactRidges(0,23,1,4.2),0);
 assert.equal(impactRidges(3,4,1,4.2),impactRidges(3,4,1,4.2));
 assert.notEqual(impactRidges(0,4,1,4.2),impactRidges(0,4,1.2,4.2));
});
test('ridge age follows initial landing and later local peel independently',()=>{
 for(const waveSpeed of [9,18,45]){
  const s={...defaults,waveSpeed},initial=43/(waveSpeed/3.6);
  assert.ok(Math.abs(impactAge(-500,initial+1,s)-1)<1e-9);
  const t=initial+10,pocket=peelPosition(waveLifecycle(t,s).peelTime,s);
  assert.ok(Math.abs(impactAge(pocket-4-s.speed,t,s)-1)<1e-9);
  assert.ok(impactAge(pocket,t,s)<0);
 }
});
test('incoming wall steepness changes face width independently of the barrel',()=>{
 const gentle={...defaults,incomingSteepness:.25},steep={...defaults,incomingSteepness:1};
 for(const height of [2,4.2,6]){
  gentle.height=steep.height=height;
  const width=(s:typeof defaults)=>sampleWave(40,1/7,0,s)[2]-sampleWave(40,2/7,0,s)[2];
  // (36 m down the line a 5 m+ swell fills even a steep wall's shoulder out: wave.ts SHOULDER_FULL.big.)
  assert.ok(width(gentle)>width(steep)*(height>=5?2.2:3));
  assert.deepEqual(sampleWave(40,2/7,0,gentle),sampleWave(40,2/7,0,steep),'crest unchanged');
  for(let j=0;j<=140;j++)assert.deepEqual(sampleWave(0,j/140,0,gentle),sampleWave(0,j/140,0,steep),'formed barrel unchanged');
  assert.deepEqual(waveLifecycle(6,gentle),waveLifecycle(6,steep),'travel unchanged');
 }
});
test('incoming slope extremes remain finite with continuous profile joins',()=>{
 for(const incomingSteepness of [.25,1])for(const time of [0,6,8,9,12]){
  const s={...defaults,incomingSteepness};
  for(const x of [-100,0,40]){
   for(let j=0;j<=140;j++)assert.ok(sampleTravellingWave(x,j/140,time,s).every(Number.isFinite));
   for(let j=1;j<7;j++){
    const a=sampleTravellingWave(x,j/7-1e-7,time,s),b=sampleTravellingWave(x,j/7+1e-7,time,s);
    assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001);
   }
  }
 }
});
test('initial throwing sheet and untouched flats are foam-free',()=>{
 for(const waveSpeed of [9,18,45]){
  const s={...defaults,waveSpeed},time=40/(waveSpeed/3.6);
  for(const x of [-550,-150,-50,0,50])for(let j=0;j<=140;j++)assert.equal(travellingFoam(x,j/140,time,s),0);
 }
 for(const d of [4,8,12]){
  const x=peelPosition(0,defaults)-d;
  for(const u of [.08,.10,.12,.14])assert.ok(surfaceFoam(x,u,0,defaults)<.12);
 }
});
test('landing foam coats the entire lip edge and blends into a surface footprint',()=>{
 for(const height of [2,4.2,6])for(const hollow of [0,.75,1]){
  const s={...defaults,height,hollow};
  for(const d of [4,8,16,28,60]){
   const x=peelPosition(0,s)-d;
   for(let j=0;j<=20;j++)assert.ok(surfaceFoam(x,(3+j/20)/7,0,s)>.99,'no dark outer-tip seam');
   assert.ok(surfaceFoam(x,.19,0,s)>=0,'interior surface foam may recede between surges');
   assert.ok(surfaceFoam(x,0,0,s)<.00001,'distant water remains clear');
   if(d<=16)assert.ok(surfaceFoam(x,.12,0,s)<.15,'untouched flats stay clear');
  }
  assert.ok(surfaceFoam(0,2/7,0,s)<.15,'roof remains clear');
  assert.equal(surfaceFoam(20,.17,0,s),0,'no foam on the unbroken face');
 }
});
test('both roof shoulders retain height throughout barrel-to-bore closure',()=>{
 for(const height of [2,4.2,6])for(const hollow of [0,.4,.75,1]){
  const s={...defaults,height,hollow},b=barrelDimensions(s);
  for(let step=0;step<=30;step++){
   const distance=b.closure+b.closureLength*step/30;
   const x=peelPosition(20,s)-distance;
   for(const u of [2/7,5/7])assert.ok(sampleWave(x,u,20,s)[1]>=height*.93,'closure must not develop a low saddle');
  }
 }
});
test('surface stays finite through all slider extremes and playback stages',()=>{
 for(const height of [2,6])for(const steepness of [.25,1])for(const lipThrow of [1,4])for(const thickness of [.15,.7])for(const time of [0,5,15,28])for(let x=-32;x<=32;x+=4)for(let j=0;j<=140;j++){
  const p=sampleWave(x,j/140,time,{...defaults,height,steepness,throw:lipThrow,thickness});assert.ok(p.every(Number.isFinite));assert.ok(p[1]>-1&&p[1]<8);
 }
});
test('profile segments join continuously',()=>{for(let j=1;j<7;j++){const a=sampleWave(0,j/7-1e-7,0,defaults),b=sampleWave(0,j/7+1e-7,0,defaults);assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001);}});
test('surface query is deterministic and crest advances in world units',()=>{assert.deepEqual(sampleWave(2,.3,8,defaults),sampleWave(2,.3,8,defaults));assert.equal(peelPosition(10,defaults)-peelPosition(0,defaults),16);});
test('curl is an overhang, not a single-valued heightfield',()=>{const face=sampleWave(0,2/7,0,defaults),lip=sampleWave(0,3/7,0,defaults);assert.ok(lip[2]>face[2]+2);assert.ok(lip[1]<face[1]);});
test('broken section retains almost all open-face height',()=>{
 for(const height of [2,4.2,6])for(const speed of [.5,1.6,3]){
  const s={...defaults,height,speed};
  // Compare the same central section before breaking and well behind the break.
  const x=12, brokenTime=40/speed;
  const openCrown=sampleWave(x,2/7,0,s)[1];
  const brokenCrown=Math.max(...Array.from({length:141},(_,j)=>sampleWave(x,j/140,brokenTime,s)[1]));
  assert.ok(brokenCrown/openCrown>=.89);
  // Independent swell phases and rolling agitation may lift a small wave
  // a few centimetres; disallow a material increase in the bore's height.
  assert.ok(brokenCrown/openCrown<=1.05);
 }
});
test('fully broken profile is a filled bore, not a hollow folded lip',()=>{
 let previous=Infinity;
 for(let j=0;j<=140;j++){const z=sampleWave(0,j/140,20,defaults)[2];assert.ok(z<=previous+1e-8);previous=z;}
 assert.ok(surfaceFoam(0,.4,20,defaults)>.9);
 assert.equal(surfaceFoam(20,.3,0,defaults),0);
});
test('whole wave travels shoreward independently of peel speed',()=>{
 for(const speed of [.5,1.6,3])for(const waveSpeed of [9,15,18,20,45]){
  const s={...defaults,speed,waveSpeed},distance=10*waveSpeed/3.6;
  assert.ok(Math.abs(waveLifecycle(40,s).z-waveLifecycle(30,s).z-distance)<1e-8);
  assert.ok(Math.abs(peelPosition(waveLifecycle(40,s).peelTime,s)-peelPosition(waveLifecycle(30,s).peelTime,s)-10*speed)<1e-8);
  for(const u of [0,1])assert.ok(sampleTravellingWave(0,u,40,s)[2]>sampleTravellingWave(0,u,30,s)[2]+distance-1);
 }
});
test('offshore swell starts rounded and foam-free then grows',()=>{
 assert.equal(travellingFoam(-20,.4,0,defaults),0);
 const crest=(t:number)=>Math.max(...Array.from({length:141},(_,j)=>sampleTravellingWave(0,j/140,t,defaults)[1]));
 assert.ok(crest(0)<1.4);assert.ok(crest(25)>3.8);
});
test('travelling packet is finite and continuous across lifecycle',()=>{
 for(const t of [0,10,20,24,30,45,60])for(let j=0;j<=140;j++){
  const p=sampleTravellingWave(0,j/140,t,defaults);assert.ok(p.every(Number.isFinite));
  const q=sampleTravellingWave(0,j/140,t+.00001,defaults);assert.ok(Math.hypot(...p.map((v,i)=>v-q[i]))<.001);
 }
});
test('broken side extends at full height far beyond the original patch',()=>{
 for(const x of [-550,-250,-80,-32]){
  const crest=Math.max(...Array.from({length:141},(_,j)=>sampleWave(x,j/140,20,defaults)[1]));
  assert.ok(crest>defaults.height*.88);assert.ok(surfaceFoam(x,.4,20,defaults)>.9);
 }
});
test('only unbroken side tapers, retaining a continuous swell line',()=>{
 const crest=(x:number)=>Math.max(...Array.from({length:141},(_,j)=>sampleWave(x,j/140,0,defaults)[1]));
 assert.ok(crest(20)>crest(80));assert.ok(crest(80)>crest(200));assert.ok(crest(550)>1);
});
test('offshore crest remains long, unbroken and foam-free across the bay',()=>{
 for(const x of [-550,-250,0,250,550]){
  assert.equal(travellingFoam(x,.4,0,defaults),0);
  const crown=sampleTravellingWave(x,2/7,0,defaults);
  const lip=sampleTravellingWave(x,3/7,0,defaults);
  assert.ok(crown[1]>.9);assert.ok(lip[2]<=crown[2]+1e-6);
 }
});
test('fully thrown lip reaches the trough rather than hanging at mid-face',()=>{
 for(const height of [2,4.2,6])for(const lipThrow of [1,2.8,4]){
  const s={...defaults,height,throw:lipThrow};
  const crown=sampleWave(0,2/7,0,s),tip=sampleWave(0,3/7,0,s);
  // The tip must stay above the rising trough face until impact, not pass
  // through it merely to meet the old 7%-of-height visual tuning value.
  assert.ok(tip[1]<height*.2);assert.ok(tip[1]>-.1);
  assert.ok(Math.abs(tip[2]-crown[2]-barrelDimensions(s).projection)<.001);
 }
});
test('inner and outer lip stay a bounded thick matched sheet',()=>{
 for(const thickness of [.15,.35,.7])for(const lipThrow of [1,4])for(let j=0;j<=20;j++){
  const t=j/20,s={...defaults,thickness,throw:lipThrow};
  const inner=sampleWave(0,(2+t)/7,0,s),outer=sampleWave(0,(5-t)/7,0,s);
  const distance=Math.hypot(inner[1]-outer[1],inner[2]-outer[2]);
  assert.ok(distance<thickness*1.65*1.2+.06,`sheet thickness ${distance}`);
  if(j===0)assert.ok(distance>thickness*1.5,'throwing crown retains a substantial roof');
 }
});
test('lip launches as an arc rather than a crown-height shelf, then lands',()=>{
 const x=0,tEarly=(-4-4)/defaults.speed,tLate=0;
 const crown=sampleWave(x,2/7,tEarly,defaults),early=sampleWave(x,3/7,tEarly,defaults),late=sampleWave(x,3/7,tLate,defaults);
 assert.ok(early[2]-crown[2]>defaults.throw*.8);
 assert.ok(early[1]>defaults.height*.6&&early[1]<defaults.height*.8);
 assert.ok(late[1]<defaults.height*.2);
});
test('initial heave spans 17 metres without changing travel or landing position',()=>{
 for(const waveSpeed of [9,18,45]){
  const s={...defaults,waveSpeed},v=waveSpeed/3.6;
  assert.equal(waveLifecycle(26/v,s).breaking,0);
  assert.equal(waveLifecycle(43/v,s).breaking,1);
  const mid=waveLifecycle(34.5/v,s);
  assert.ok(Math.abs(mid.breaking-.5)<1e-8);
  assert.ok(Math.abs(mid.z+13.5)<1e-8);
 }
});
test('pre-impact cross-sections keep the backing outside the barrel at slider extremes',()=>{
 const cross=(a:number[],b:number[],c:number[])=>(b[2]-a[2])*(c[1]-a[1])-(b[1]-a[1])*(c[2]-a[2]);
 for(const steepness of [.25,.39,.75,1])for(const incomingSteepness of [.25,.75,1])for(const height of [2,5.5,6])for(const projection of [1,3.1,4])for(const d of [-13,-6,0,4]){
  const settings={...defaults,steepness,incomingSteepness,height,throw:projection};
  const points=Array.from({length:281},(_,i)=>sampleWave(0,i/280,(d-4)/settings.speed,settings));
  for(let i=0;i<280;i++)for(let j=i+2;j<280;j++){
   const [a,b,c,e]=[points[i],points[i+1],points[j],points[j+1]];
   const intersects=cross(a,b,c)*cross(a,b,e)<-1e-12&&cross(c,e,a)*cross(c,e,b)<-1e-12;
   assert.ok(!intersects,`intersection at ${height}/${steepness}/${projection}, break distance ${d}, segments ${i}/${j}`);
  }
 }
});
test('barrel depth and projection scale with height and hollow wave type',()=>{
 for(const height of [2,4.2,6]){
  const beach=barrelDimensions({...defaults,height,hollow:0}),reef=barrelDimensions({...defaults,height,hollow:.75});
  assert.ok(beach.depth>=3);assert.ok(reef.depth>beach.depth);assert.ok(reef.projection>beach.projection);
 }
 assert.ok(barrelDimensions({...defaults,height:6}).depth>barrelDimensions({...defaults,height:2}).depth*2);
});
test('turbulence increases through the hollow without filling its roof with foam',()=>{
 for(const hollow of [0,.4,.75])for(const height of [2,4.2,6]){
  const s={...defaults,hollow,height},b=barrelDimensions(s);
  let previous=-1;
  for(let i=0;i<=20;i++){
   const d=b.contact+b.depth*i/20,t=(d-4)/s.speed;
   const turbulence=barrelTurbulence(d,s);
   assert.ok(turbulence>=previous&&turbulence<=1);previous=turbulence;
   assert.ok(surfaceFoam(0,2/7,t,s)<.15);
  }
  const samples=Array.from({length:200},(_,i)=>{const t=i*.2;return surfaceFoam(peelPosition(t,s)-b.closure,.19,t,s);});
  assert.ok(Math.max(...samples)>.7,'deep barrel foam returns strongly');
 }
});
test('curtain bows outward and joins its longitudinal stages without tangent jumps',()=>{
 const s=defaults,b=barrelDimensions(s);
 const at=(d:number)=>sampleWave(0,3/7,(d-4)/s.speed,s);
 const mid=at(b.contact+b.depth/2),crown=sampleWave(0,2/7,b.depth/2/s.speed,s);
 assert.ok(mid[2]-crown[2]>b.projection*1.2);
 for(const d of [-14,-5.5,-4,4,b.closure,b.closure+b.closureLength]){
  const e=.0001,a=at(d-e),p=at(d),c=at(d+e);
  for(const axis of [1,2])assert.ok(Math.abs((c[axis]-p[axis])/e-(p[axis]-a[axis])/e)<.01);
 }
});
test('lip contact starts a sustained hollow corridor before the foam closure',()=>{
 for(const hollow of [0,.4,.75])for(const height of [2,4.2,6]){
  const s={...defaults,hollow,height},b=barrelDimensions(s);
  for(const offset of [.5,b.depth*.5,b.depth-.1]){
   const d=b.contact+offset,t=(d-4)/s.speed;
   const crown=sampleWave(0,2/7,t,s),lip=sampleWave(0,3/7,t,s);
   assert.ok(lip[2]-crown[2]>b.projection*.99);
   assert.ok(lip[1]<height*.2);
   assert.ok(surfaceFoam(0,2/7,t,s)<.15);
  }
  assert.ok(surfaceFoam(0,.4,(b.closure+b.closureLength+1-4)/s.speed,s)>.9);
 }
});
