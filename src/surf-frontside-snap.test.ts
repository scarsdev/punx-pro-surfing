import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {setRidePace} from './ride-pace';
import {SNAP_RELEASE,snapReleaseClip,snapReleaseSwing} from './surf-frontside-snap';
import {createSurfScoring} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Climb steeply toward the lip, frontside, and steer by `steer(m)` (rail, + into the face). */
function ride(steer:(m:DynamicRide)=>number,o:{heading?:number;u?:number;seconds?:number;backside?:boolean}={}){
 setRidePace('tight');
 try{
  const m=startDynamicRide(t,s),h=o.heading??1.45,scoring=createSurfScoring(),backside=o.backside??false;
  Object.assign(m,{u:o.u??.235,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),backside});
  const r={m,headings:[] as {age:number;heading:number;phase:string;x:number;u:number}[],start:NaN,maxExtra:0,landed:undefined as undefined|{heading:number;along:number;across:number;speed:number;age:number},names:[] as string[]};
  for(let i=0;i<(o.seconds??2.5)*120&&!m.reason;i++){
   stepDynamicRide(m,steer(m),dt,t+m.age,s);m.backside=backside;const f=m.tailFlair;
   if(f.mode==='release'&&f.phase!=='idle'){
    if(Number.isNaN(r.start))r.start=m.age;
    r.headings.push({age:m.age-r.start,heading:m.heading,phase:f.phase,x:m.x,u:m.u});r.maxExtra=Math.max(r.maxExtra,f.extra??0);
    if(f.phase==='landed'&&!r.landed)r.landed={heading:m.heading,along:m.velocityAlong,across:m.velocityAcross,speed:m.speed,age:m.age-r.start};
   }
   for(const e of scoring.step(m,dt,1))r.names.push(e.name);
  }
  return r;
 }finally{setRidePace('classic');}
}
const flick=(m:DynamicRide)=>m.tailFlair.mode==='release'?0:m.u>=.245?-1:0;
const hold=(m:DynamicRide)=>m.tailFlair.mode==='release'?(m.tailFlair.phase==='pivot'||m.tailFlair.phase==='slide'?-1:0):m.u>=.245?-1:0;

test('frontside, near vertical just under the lip, a flick into the top turn is the snap to tail release',()=>{
 const r=ride(flick);
 assert.ok(!Number.isNaN(r.start),'it starts');assert.equal(r.m.reason,'');
 assert.ok(r.headings[0].u<.262,'just under the lip, not up in it');
 const back=ride(flick,{backside:true});
 assert.notEqual(back.m.tailFlair.mode,'release','backside it is the reo');
});

test('the snap swings the nose 12 -> 9 -> 6 the top-turn way, then the released tail slides on past 180',()=>{
 const r=ride(flick),snap=r.headings.filter(h=>h.phase==='pivot');
 let prev=snap[0].heading,turned=0;
 for(const h of snap.slice(1)){const d=wrap(h.heading-prev);assert.ok(d<=1e-9,'turns the top-turn way');turned-=d;prev=h.heading;}
 assert.ok(turned>Math.PI*.8&&turned<Math.PI*1.1,`about 180 deg in the snap (${(turned*180/Math.PI).toFixed(0)})`);
 // The rail loads before it drives, so down the line comes about halfway (the clip: ~.17-.2 s).
 assert.ok(snap.find(h=>h.heading<=0)!.age<.24,'down the line about halfway through the snap');
 assert.ok(r.maxExtra>1,`even a flick: the load breaks the tail loose well past 180 (${(180+r.maxExtra*180/Math.PI).toFixed(0)} deg)`);
 const pushed=ride(hold);
 assert.ok(pushed.maxExtra>1.5&&pushed.maxExtra<=SNAP_RELEASE.extraMax+1e-9,`holding the push takes it round to ~270 (${(180+pushed.maxExtra*180/Math.PI).toFixed(0)} deg)`);
 const deepest=pushed.headings.reduce((a,h)=>Math.cos(h.heading)<Math.cos(a.heading)?h:a);
 assert.ok(Math.cos(deepest.heading)<-.5,'the nose points back at the pocket');
});

test('hung through the snap, a short skid toward the shoulder as the tail lets go, then the fins grab and he drives off down the line',()=>{
 for(const steer of [flick,hold]){
  const r=ride(steer),release=r.headings.filter(h=>h.phase==='slide'),regrab=r.headings.filter(h=>h.phase==='reentry');
  const skid=regrab.find(h=>h.age-regrab[0].age>.14)!.x-release[0].x;
  assert.ok(skid>.6&&skid<2.5,`the loose tail skids him a metre or two toward the shoulder (${skid.toFixed(2)} m)`);
  assert.ok(Math.abs(release[0].x-r.headings[0].x)<1,'but hardly moves along the lip through the snap itself');
  assert.ok(release[0].u-release.at(-1)!.u<.015,'barely sinking through the release');
  assert.ok(release.at(-1)!.age-release[0].age<.36,'the tail is only loose for a moment');
  const early=regrab.filter(h=>h.age-regrab[0].age<.1);
  assert.ok(early.every(h=>Math.abs(wrap(h.heading-regrab[0].heading))<.15),'drops still pointing back an instant before the fins swing it round');
  assert.ok(r.landed&&Math.cos(r.landed.heading)>.15&&r.landed.across<0,`rides away down the face toward the line (${r.landed?.heading.toFixed(2)})`);
  assert.ok(r.landed!.speed>10,`projection back up (${r.landed!.speed.toFixed(1)} m/s)`);
  assert.equal(r.m.reason,'');
 }
});

test('the trick feed names the release',()=>{
 assert.ok(ride(hold).names.includes('Frontside snap to tail release'));
});

test('swing and clip timeline are continuous',()=>{
 assert.equal(snapReleaseSwing(0),0);assert.ok(Math.abs(snapReleaseSwing(1)-1)<1e-12);
 for(let g=0;g<1;g+=.01)assert.ok(snapReleaseSwing(g+.01)>=snapReleaseSwing(g));
 const f={phase:'pivot',time:SNAP_RELEASE.snap,slideTime:0,extra:0} as Parameters<typeof snapReleaseClip>[0];
 assert.deepEqual(snapReleaseClip(f),snapReleaseClip({...f,phase:'slide',time:0}));
 const slid=snapReleaseClip({...f,phase:'slide',slideTime:.3,extra:1});
 assert.deepEqual(snapReleaseClip({...f,phase:'reentry',time:0,hangPose:slid.slide}),slid);
});

test('hit from up in the lip already, it never climbs past the crest line',()=>{
 const r=ride(m=>m.tailFlair.mode==='release'?0:-1,{u:.283,heading:1.5});
 assert.ok(!Number.isNaN(r.start),'it starts');
 assert.ok(Math.max(...r.headings.map(h=>h.u))<=.284,`stays under the crest (${Math.max(...r.headings.map(h=>h.u)).toFixed(3)})`);
});
