import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPeelTime,breakPosition,setBreakShoreline,PEEL_ON_FRONTS} from './break-profile';
import {SWELL_FRONTS,solveSwellFronts,frontsBreakBase,breakOffAt} from './swell-fronts';
import {pocketArrivalTime,pocketZ} from './ride-geography';
import {ridingDefaults} from './wave';

// (The user, Oct 25 2026, of Angourie's curl: "it should stay within 28m of the racks never above 30m"; "adjust peel
// speed to make it work"; "it can be slow peeling and just slowly bend around the headland".)
test('with the swell\'s fronts, the curl peels along the line where they break, that far off the land',()=>{
 const p=createBreakProfile('angourie',1),s={...ridingDefaults,profile:p},v=s.waveSpeed/3.6;
 const authored=[60,200,320].map(x=>breakPeelTime(p,x,s.speed));
 // (A shore running in across the ride at 45 deg: the line comes on to it bit by bit, no faster than the peel can go.)
 const shore=(x:number)=>180+x;
 const fronts=solveSwellFronts((x,z)=>z>=shore(x)?-2:12,{x0:-400,x1:800,z0:-900,z1:900},16);
 setBreakShoreline(p,{x0:-400,step:10,z:new Float32Array(121).fill(Infinity),fronts,peelRatio:v/s.speed});
 try{
  let last=-Infinity,checked=0;
  for(let x=breakPosition(p,p.start)+20;x<=breakPosition(p,.9);x+=10){
   const base=-48+v*pocketArrivalTime(p,x,s),at=frontsBreakBase(fronts,x);
   assert.ok(base>last,'the peel never runs backwards');last=base;
   if(!Number.isFinite(at))continue;checked++;
   // (Behind it at most a little where the break's own pace holds it back: PEEL_ON_FRONTS.pace. Where the break eases
   // back out from SWELL_FRONTS.breakNear the line breaks a step further out at each x, faster than the peel may go.)
   const n=SWELL_FRONTS.breakNear;if(n&&x>n.until&&x<n.until+n.ease+40)continue;
   assert.ok(base-at>-4&&base-at<PEEL_ON_FRONTS.behind,`x ${x}: the curl comes as its line breaks (base ${base.toFixed(1)} vs ${at.toFixed(1)})`);
   const off=(shore(x)-pocketZ(p,x,s))*Math.SQRT1_2,want=breakOffAt(SWELL_FRONTS,x);
   assert.ok(off>want-6&&off<want+5,`x ${x}: ${off.toFixed(1)} m off the land (${want.toFixed(1)} wanted)`);
  }
  assert.ok(checked>10);
  // (The coast is laid by the break's own pacing: unchanged.)
  assert.deepEqual([60,200,320].map(x=>breakPeelTime(p,x,s.speed,true)),authored);
  assert.ok(PEEL_ON_FRONTS.slowest<PEEL_ON_FRONTS.fastest);
 }finally{setBreakShoreline(p,undefined);}
});
