import {test} from 'node:test';
import assert from 'node:assert/strict';
import {barrelCurveFor,barrelCurveOuterCrown,barrelCurvePoint,setBarrelCurve} from './barrel-curve';
import {BREAK_IDS,createBreakProfile,setBreakVariant} from './break-profile';
import {peelPosition,ridingDefaults,sampleWave,sampleWaveAt,waveColumn,type WaveSettings} from './wave';

const ride=(id:string):WaveSettings=>{const s:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile(id as (typeof BREAK_IDS)[number],1)};setBreakVariant(s.profile!,3);return s;};
/** Peak and median bend (degrees per metre) of a column's face and roof (u 1/7-3/7), finely sampled. */
function bends(c:ReturnType<typeof waveColumn>){
 const n=700,pts:[number,number][]=[];
 for(let j=n/7;j<=n*3/7;j++){const p=sampleWaveAt(c,j/n);pts.push([p[2],p[1]]);}
 const k:number[]=[];
 for(let i=3;i<pts.length-3;i++){
  const a=Math.atan2(pts[i][1]-pts[i-3][1],pts[i][0]-pts[i-3][0]),b=Math.atan2(pts[i+3][1]-pts[i][1],pts[i+3][0]-pts[i][0]);
  let d=(b-a)*180/Math.PI;while(d>180)d-=360;while(d<-180)d+=360;
  k.push(Math.abs(d)/Math.max(.01,Math.hypot(pts[i+3][0]-pts[i-3][0],pts[i+3][1]-pts[i-3][1])/2));
 }
 const sorted=[...k].sort((a,b)=>a-b);return {peak:sorted[sorted.length-1],median:sorted[Math.floor(sorted.length/2)]};
}

test('off by default: STAB\'s own cross-section is untouched',()=>{
 const s=ride('pipeline'),t=30,x=peelPosition(t,s)-4;
 const before=[0,.2,.3,.4,.5,.7].map(u=>sampleWave(x,u,t,s));
 setBarrelCurve(false);
 assert.deepEqual([0,.2,.3,.4,.5,.7].map(u=>sampleWave(x,u,t,s)),before);
});
test('the curve keeps STAB\'s landmarks: the trough, the crown height, the lip tip and the outer crown',()=>{
 const b=barrelCurveFor([5,0],[3.8,2.4],5,.4,3.8,1)!;
 const close=(p:[number,number],q:[number,number])=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-9;
 assert.ok(close(barrelCurvePoint(b,1/7),[5,0]),'trough');
 assert.ok(Math.abs(barrelCurvePoint(b,2/7)[1]-5)<1e-9,'crown height');
 assert.ok(Math.hypot(barrelCurvePoint(b,3/7)[0]-3.8,barrelCurvePoint(b,3/7)[1]-2.4)<1e-3,'tip');
 assert.ok(close(barrelCurvePoint(b,5/7),barrelCurveOuterCrown(b)),'outer crown');
 assert.ok(Math.abs(barrelCurveOuterCrown(b)[1]-5.4)<1e-9);
});
test('one continuous curve: no join steps, and the floor of the tube never dips below sea level',()=>{
 for(const [tip,reach] of [[[3.8,2.4],3.8],[[4.2,.7],4.2],[[1.2,4.6],1.2]] as [[number,number],number][]){
  const b=barrelCurveFor([5,0],tip,5,.4,reach,1)!;
  let last=barrelCurvePoint(b,1/7);
  for(let u=1/7;u<=5/7;u+=.001){
   const p=barrelCurvePoint(b,u);
   assert.ok(Math.hypot(p[0]-last[0],p[1]-last[1])<.2,`a step at u ${u.toFixed(3)}`);
   if(u<=b.uF)assert.ok(p[1]>=-1e-9,`below sea level at u ${u.toFixed(3)}`);
   last=p;
  }
 }
});
test('the lip throws in one sweep: where the curve is in, its sharpest bend is well under STAB\'s own corner',()=>{
 // (STAB's face climbs nearly vertical and its roof leaves the crown nearly level: its sharpest bend there is 5-14x its
 // typical one, the "right angle" the user saw. The curve is blended with STAB's shape (BARREL_CURVE.strength) and keeps
 // STAB's crest, so it is no perfect spiral; where it has fully come in its sharpest bend is under two-thirds of STAB's,
 // and while it is still handing over from the shoulder, never worse than STAB's.)
 for(const id of ['pipeline','teahupoo','g-land','jbay','snapper']){
  const s=ride(id),t=30,peel=peelPosition(t,s);
  for(const back of [-6,0,4,10]){
   setBarrelCurve(false);const stab=bends(waveColumn(peel-back,t,s,1));
   setBarrelCurve(true);const curve=bends(waveColumn(peel-back,t,s,1));setBarrelCurve(false);
   const r=curve.peak/curve.median,rs=stab.peak/stab.median;
   assert.ok(back<0?r<=rs:r<=.67*rs,`${id} ${back} m behind: curve ${r.toFixed(1)}x against STAB's ${rs.toFixed(1)}x`);
  }
 }
});
test('the lower face is hollow: it bows in from the trough-to-crown line further than STAB\'s',()=>{
 // (User, from inside the tube: "the lower face isn't curved and hollow but flattened - it should be more curved and hollow".)
 const bow=(c:ReturnType<typeof waveColumn>)=>{const a=sampleWaveAt(c,1/7),b=sampleWaveAt(c,2/7),dz=b[2]-a[2],dy=b[1]-a[1],L=Math.hypot(dz,dy);let m=0;
  for(let j=1;j<10;j++){const p=sampleWaveAt(c,1/7+j/70);m=Math.min(m,((p[2]-a[2])*dy-(p[1]-a[1])*dz)/L);}return -m;};
 for(const id of ['pipeline','g-land','jbay']){
  const s=ride(id),t=30,peel=peelPosition(t,s);
  for(const back of [0,4,10]){
   setBarrelCurve(false);const stab=bow(waveColumn(peel-back,t,s,1));
   setBarrelCurve(true);const curve=bow(waveColumn(peel-back,t,s,1));setBarrelCurve(false);
   assert.ok(curve>stab*1.2,`${id} ${back} m behind: bows ${curve.toFixed(2)} m against STAB's ${stab.toFixed(2)} m`);
  }
 }
});
test('an unbroken shoulder keeps STAB\'s face; the curve comes in as the lip pitches',()=>{
 assert.equal(barrelCurveFor([5,0],[0,5],5,.4,0,.05),undefined);
 assert.equal(barrelCurveFor([5,0],[3,2],5,.4,3,1,1),undefined,'nor on a crumbling crest');
 const s=ride('pipeline'),t=30,x=peelPosition(t,s)+60;
 const stab=sampleWave(x,.25,t,s);
 try{setBarrelCurve(true);assert.deepEqual(sampleWave(x,.25,t,s),stab);}finally{setBarrelCurve(false);}
});
test('the lip stays a lip: the cross-section never crosses itself, and from in front it is no taller than STAB\'s',()=>{
 // (With the roof on the curve and the outer side STAB's, the curve's roof rose through the outer lip. The outer side now
 // follows the curve too, capped at STAB's crest height so no hump shows from in front.)
 const cross=(a:number[],b:number[],c:number[],d:number[])=>{const o=(p:number[],q:number[],r:number[])=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;};
 for(const id of ['pipeline','g-land','jbay','snapper']){
  const s=ride(id),t=30,peel=peelPosition(t,s);
  for(const back of [-8,-4,0,4,8,14]){
   setBarrelCurve(false);const top=(c:ReturnType<typeof waveColumn>)=>{let m=-Infinity;for(let j=0;j<=80;j++)m=Math.max(m,sampleWaveAt(c,j/80)[1]);return m;};
   const stabTop=top(waveColumn(peel-back,t,s,1));
   setBarrelCurve(true);const c=waveColumn(peel-back,t,s,1);setBarrelCurve(false);
   const pts:number[][]=[];for(let j=0;j<=160;j++){const p=sampleWaveAt(c,1/7+j/160*4/7);pts.push([p[2],p[1]]);}
   for(let i=0;i<pts.length-1;i++)for(let j=i+2;j<pts.length-1;j++)assert.ok(!cross(pts[i],pts[i+1],pts[j],pts[j+1]),`${id} ${back} m behind: the cross-section crosses itself`);
   assert.ok(top(c)<=stabTop+.1,`${id} ${back} m behind: ${top(c).toFixed(2)} m tall against STAB's ${stabTop.toFixed(2)} m`);
  }
 }
});
test('the tube deepens gradually: no wall jutting out at the barrel\'s mouth',()=>{
 // (The curve's wall stands 2-3 m further back than STAB's low down. Handed over with the lip's pitch alone, it came
 // back to STAB's face within the few metres of the mouth: "a huge lump at the barrel exit region", "that bulge isn't
 // realistic" (user, 12 Oct 2026). Measured: where the face reaches 1, 2 and 3 m, every metre from 8 m inside the tube
 // to 18 m ahead; its sharpest along-shore kink must stay close to STAB's own.)
 const kink=(s:WaveSettings,t:number,peel:number)=>{
  const at=(x:number)=>{const c=waveColumn(peel+x,t,s,1),tr=sampleWaveAt(c,1/7);return [1,2,3].map(y=>{let prev=tr;
   for(let j=1;j<=400;j++){const p=sampleWaveAt(c,1/7+j/400*2/7);if(p[1]-tr[1]>=y&&prev[1]-tr[1]<y)return prev[2]+(p[2]-prev[2])*(y-(prev[1]-tr[1]))/(p[1]-prev[1]);prev=p;}return NaN;});};
  const W:number[][]=[];for(let x=-8;x<=18;x++)W.push(at(x));
  let m=0;for(let i=1;i<W.length-1;i++)for(let h=0;h<3;h++){const k=Math.abs(W[i-1][h]-2*W[i][h]+W[i+1][h]);if(k>m)m=k;}return m;
 };
 for(const id of ['pipeline','jbay','snapper','desert-point']){
  const s=ride(id),t=30,peel=peelPosition(t,s);
  setBarrelCurve(false);const stab=kink(s,t,peel);
  setBarrelCurve(true);const curve=kink(s,t,peel);setBarrelCurve(false);
  assert.ok(curve<=stab+.1,`${id}: the wall kinks ${curve.toFixed(2)} m along the shore against STAB's ${stab.toFixed(2)} m`);
 }
});
