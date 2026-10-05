import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {setRidePace} from './ride-pace';
import {CUTBACK,cutbackClip,cutbackShare} from './surf-cutback';
import {createSurfScoring} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Out on the face going along the line; `circle` presses Circle on the first step. */
function ride(o:{circle?:boolean;rail?:number;backside?:boolean;u?:number;heading?:number;seconds?:number}={}){
 setRidePace('tight');
 try{
  const m:DynamicRide=startDynamicRide(t,s),h=o.heading??.25,backside=o.backside??false,scoring=createSurfScoring();
  Object.assign(m,{u:o.u??.222,heading:h,course:h,speed:11,velocityAlong:11*Math.cos(h),velocityAcross:11*Math.sin(h),backside});
  const r={m,path:[] as {age:number;heading:number;phase:string;u:number;share:number;x:number}[],start:NaN,names:[] as string[]};
  for(let i=0;i<(o.seconds??2.6)*120&&!m.reason;i++){
   if(i===0&&o.circle)m.circleBuffer=.3;
   stepDynamicRide(m,m.tailFlair.mode==='cutback'?0:o.rail??0,dt,t+m.age,s);m.backside=backside;
   const f=m.tailFlair;
   if(f.mode==='cutback'&&f.phase!=='idle'){if(Number.isNaN(r.start))r.start=m.age;r.path.push({age:m.age-r.start,heading:m.heading,phase:f.phase,u:m.u,share:cutbackShare(m.x,t+m.age,s,m.u),x:m.x});}
   for(const e of scoring.step(m,dt,1))r.names.push(e.name);
   if(f.mode==='cutback'&&f.phase==='landed')break;
  }
  return r;
 }finally{setRidePace('classic');}
}

test('Circle out on the face is the cutback; steering hard without it is not',()=>{
 assert.ok(!Number.isNaN(ride({circle:true}).start),'Circle starts it');
 assert.ok(Number.isNaN(ride({rail:-1}).start),'a hard top-turn rail alone stays an ordinary turn');
 assert.ok(Number.isNaN(ride({circle:true,u:.15,heading:0}).start),'not low on the face');
});

test('the arc follows the clips: over the top, round through straight down, at the bottom pointing back at the curl',()=>{
 const r=ride({circle:true}),arc=r.path.filter(p=>p.phase==='pivot');
 for(let i=1;i<arc.length;i++)assert.ok(wrap(arc[i].heading-arc[i-1].heading)<=1e-9,'always the top-turn way');
 const end=arc.at(-1)!;
 assert.ok(Math.cos(end.heading)<-.97,`pointing back at the curl by the end of the arc (${end.heading.toFixed(2)})`);
 assert.ok(Math.abs(end.share-CUTBACK.low)<.05,`at the bottom of the face (${end.share.toFixed(2)})`);
 const down=arc.find(p=>p.heading<-Math.PI/2)!;
 assert.ok(down.age>.45&&down.age<.75,`straight down the face a little past halfway (${down.age.toFixed(2)} s)`);
 assert.ok(arc[Math.floor(arc.length*.2)].share>arc[0].share-.03,'still up on the shoulder while the rail bites');
});

test('a roundhouse: always back round off the foam and down the line, its track crossing itself (the figure 8)',()=>{
 for(const backside of [false,true]){
  const r=ride({circle:true,backside,seconds:3});
  assert.ok(r.path.some(p=>p.phase==='reentry'),'the rebound always comes');
  const end=r.path.at(-1)!;
  assert.equal(end.phase,'landed');
  assert.ok(Math.cos(end.heading)>.85&&Math.sin(end.heading)<0,`out of it heading down the line (${end.heading.toFixed(2)})`);
  assert.ok(end.share>.2&&end.share<.45,`about a third up the face, into the next turn, not the flats (${end.share.toFixed(2)})`);
  assert.equal(r.m.reason,'');
  // The knock round brings him back down the line over the drive's track (the
  // second loop closing; it crosses the arc's bottom as he rides on out of it).
  const driveEnd=r.path.filter(p=>p.phase==='slide').at(-1)!,knock=r.path.filter(p=>p.phase==='reentry');
  assert.ok(end.x>driveEnd.x+1,`back down the line past where the drive ended (${(end.x-driveEnd.x).toFixed(1)} m)`);
  const top=Math.max(...knock.map(p=>p.share));
  assert.ok(top>.7,`up into the foam (${top.toFixed(2)})`);
 }
});

test('the trick feed names it frontside and backside',()=>{
 const fs=ride({circle:true}),bs=ride({circle:true,backside:true});
 assert.ok(fs.names.includes('Frontside roundhouse cutback'),fs.names.join());
 assert.ok(bs.names.includes('Backside roundhouse cutback'),bs.names.join());
});

test('clip timeline is continuous through the phases',()=>{
 const f={phase:'pivot',time:CUTBACK.arc,slideTime:0} as Parameters<typeof cutbackClip>[0];
 assert.deepEqual(cutbackClip(f),cutbackClip({...f,phase:'slide',time:0}));
 assert.deepEqual(cutbackClip({...f,phase:'slide',slideTime:CUTBACK.drive}),cutbackClip({...f,phase:'reentry',time:0}));
});
