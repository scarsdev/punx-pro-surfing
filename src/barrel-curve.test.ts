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
 assert.ok(close(barrelCurvePoint(b,3/7),[3.8,2.4]),'tip');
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
test('the lip throws in one sweep: its sharpest bend through face and roof is well under STAB\'s own corner',()=>{
 // (STAB's face climbs nearly vertical and its roof leaves the crown nearly level: its sharpest bend there is 5-14x its
 // typical one, the "right angle" the user saw. The curve keeps the crest within ~0.6 m of STAB's line, so it is no
 // perfectly even spiral, but its sharpest bend stays a good way under STAB's at every spot.)
 for(const id of ['pipeline','teahupoo','g-land','jbay','snapper']){
  const s=ride(id),t=30,peel=peelPosition(t,s);
  for(const back of [-6,0,4,10]){
   setBarrelCurve(false);const stab=bends(waveColumn(peel-back,t,s,1));
   setBarrelCurve(true);const curve=bends(waveColumn(peel-back,t,s,1));setBarrelCurve(false);
   const r=curve.peak/curve.median,rs=stab.peak/stab.median;
   assert.ok(r<=.6*rs&&r<=5,`${id} ${back} m behind: curve ${r.toFixed(1)}x against STAB's ${rs.toFixed(1)}x`);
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
