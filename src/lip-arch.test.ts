import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPosition,breakPeelTime,type BreakId} from './break-profile';
import {defaults,ridingDefaults,waveColumn,sampleWaveAt,type WaveColumn} from './wave';

// The lip thrown as one curve (wave.ts LIP_ARCH; user, Oct 2026: "we need to fix square lip projection its too
// unrealistic ... it just looks fake and right angled unlike the curves of nature").
const ride=(id:BreakId,height:number)=>({...ridingDefaults,height,profile:createBreakProfile(id,1)});
function column(id:BreakId,height:number,q:number,distance:number){
 const s=ride(id,height),x=breakPosition(s.profile,q);
 return waveColumn(x,breakPeelTime(s.profile,x+distance,s.speed),s,1);
}
/** Cross-section point [z shoreward, y up]. */
const at=(c:WaveColumn,u:number)=>{const p=sampleWaveAt(c,u);return [p[2],p[1]];};

test('a wide throw pitches forward and down as it reaches out, not out level as a shelf',()=>{
 for(const height of [2,4,6])for(const distance of [-9,-7,-5,-3]){
  const c=column('waimea',height,.15,distance);
  assert.equal(c.archWeight,1,`Waimea's mega barrel throws wide (${height} m)`);
  // The roof's heading into the tip (it left the crown level and reached the tip at 19-30 deg down).
  const a=at(c,3/7-.004),b=at(c,3/7),heading=Math.atan2(a[1]-b[1],b[0]-a[0])*180/Math.PI;
  assert.ok(heading>35,`${height} m, ${distance} m: the lip pitches down into its tip (${heading.toFixed(1)} deg)`);
  // It rises out of the crown no more than a tenth of the wave's height.
  let top=-Infinity;for(let u=2/7;u<=3/7;u+=.002)top=Math.max(top,at(c,u)[1]);
  assert.ok(top-c.h<.1*c.h,`${height} m, ${distance} m: the arch stays near the crown (${(top-c.h).toFixed(2)} m)`);
 }
});

test('its leading edge is a round nose, not a square cut',()=>{
 for(const height of [2,6])for(const distance of [-9,-5,-1,3]){
  const c=column('waimea',height,.15,distance);
  const a=at(c,3/7-.004),tip=at(c,3/7),outer=at(c,4/7),nose=at(c,3.5/7);
  const along=[tip[0]-a[0],tip[1]-a[1]],n=Math.hypot(along[0],along[1]),edge=Math.hypot(outer[0]-tip[0],outer[1]-tip[1]);
  // How far the nose stands out in front of its edge's two corners, along the lip (a half-round: half its thickness).
  const ahead=((nose[0]-(tip[0]+outer[0])/2)*along[0]+(nose[1]-(tip[1]+outer[1])/2)*along[1])/n;
  assert.ok(ahead>.4*edge,`${height} m, ${distance} m: nose ${ahead.toFixed(2)} m ahead of a ${edge.toFixed(2)} m edge`);
 }
});

test('the face sweeps on into the lip: slope and bend carry over the crown',()=>{
 const e=2e-6;
 for(const height of [2,4,6])for(const distance of [-8,-3,0,3]){
  const c=column('waimea',height,.15,distance),u=2/7;
  const p=sampleWaveAt(c,u),l=sampleWaveAt(c,u-e),r=sampleWaveAt(c,u+e),lh=sampleWaveAt(c,u-e/2),rh=sampleWaveAt(c,u+e/2);
  const ll=sampleWaveAt(c,u-2*e),rr=sampleWaveAt(c,u+2*e);
  for(const axis of [1,2]){
   const left=(p[axis]-l[axis])/e,right=(r[axis]-p[axis])/e;
   assert.ok(Math.abs(left-right)<.03*Math.max(1,Math.abs(left)),`slope ${height} m, ${distance} m: ${left}/${right}`);
   const bendL=2*(p[axis]-2*lh[axis]+l[axis])/(e*e/4)-(p[axis]-2*l[axis]+ll[axis])/(e*e);
   const bendR=2*(r[axis]-2*rh[axis]+p[axis])/(e*e/4)-(rr[axis]-2*r[axis]+p[axis])/(e*e);
   assert.ok(Math.abs(bendL-bendR)<2+.02*Math.abs(bendL),`bend ${height} m, ${distance} m: ${bendL}/${bendR}`);
  }
 }
});

test("Pipeline's barrel is one round tube, about as wide as it is tall",()=>{
 // (The user, Oct 2026, of Pipe's 15 m throw on an 8 m face: "yes make more rounded": it curls over as one oval.)
 for(const height of [2,4,6])for(const distance of [0,2]){
  const c=column('pipeline',height,.15,distance);
  assert.equal(c.ovalWeight,1);assert.ok(c.open>.95);
  let back=Infinity,front=-Infinity;
  for(let u=1/7;u<=2/7;u+=.002)back=Math.min(back,at(c,u)[0]);
  for(let u=2/7;u<=3/7;u+=.002)front=Math.max(front,at(c,u)[0]);
  assert.ok((front-back)/c.h<1.6,`${height} m, ${distance} m: ${(front-back).toFixed(1)} m wide for ${c.h.toFixed(1)} m`);
 }
});

test('ordinary walls keep their own lip',()=>{
 for(const height of [2,4.2,6])for(const distance of [-10,-3,0,4]){
  const s={...defaults,height},c=waveColumn(4-distance,0,s,1);
  assert.equal(c.archWeight,0);assert.equal(c.arch,undefined);
 }
 // (A performance wave's crest crumbles over: its throw is short.)
 for(let q=0;q<=1;q+=.05)assert.equal(column('lowers',4,q,-3).archWeight,0);
});

test('wide throws stay finite from the first pitch to the landing',()=>{
 for(const id of ['pipeline','waimea','beran','teahupoo','nias'] as const)for(const height of [2,6])for(const q of [.1,.5])
  for(let distance=-60;distance<=40;distance+=2.5){
   const c=column(id,height,q,distance);
   for(let u=0;u<=1;u+=.01)assert.ok(sampleWaveAt(c,u).every(Number.isFinite),`${id} ${height} m q ${q} d ${distance} u ${u}`);
  }
});
