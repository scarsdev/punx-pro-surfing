import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {setRidePace} from './ride-pace';
import {SNAP_RELEASE,SNAP_RELEASE_PIVOT,snapReleaseClip,snapReleasePathU,snapReleaseSwing,snapReleaseTopU} from './surf-frontside-snap';
import {faceContact} from './surf-contact';
import {createSurfScoring} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Climb steeply toward the lip, frontside, and steer by `steer(m)` (rail, + into the face). */
/** With `triangle` held it is the snap to tail release; with `square` instead, the frontside re-entry. */
function ride(steer:(m:DynamicRide)=>number,o:{heading?:number;u?:number;seconds?:number;backside?:boolean;triangle?:boolean;square?:boolean}={}){
 setRidePace('tight');
 try{
  const m=startDynamicRide(t,s),h=o.heading??1.45,scoring=createSurfScoring(),backside=o.backside??false;
  Object.assign(m,{u:o.u??.235,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),backside});
  const r={m,headings:[] as {age:number;heading:number;phase:string;x:number;u:number}[],start:NaN,maxExtra:0,landed:undefined as undefined|{heading:number;along:number;across:number;speed:number;age:number;reason:string},names:[] as string[],peak:NaN};
  for(let i=0;i<(o.seconds??2.5)*120&&!m.reason;i++){
   m.triangle=o.triangle??true;m.square=o.square??false;stepDynamicRide(m,steer(m),dt,t+m.age,s);m.backside=backside;const f=m.tailFlair;
   if(f.mode==='release'&&f.phase!=='idle'){
    if(Number.isNaN(r.start))r.start=m.age;
    r.peak=f.peakU??NaN;
    r.headings.push({age:m.age-r.start,heading:m.heading,phase:f.phase,x:m.x,u:m.u});r.maxExtra=Math.max(r.maxExtra,f.extra??0);
    if(f.phase==='landed'&&!r.landed)r.landed={heading:m.heading,along:m.velocityAlong,across:m.velocityAcross,speed:m.speed,age:m.age-r.start,reason:m.reason};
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
 assert.ok(!Number.isNaN(r.start),'it starts');assert.equal(r.landed?.reason,'','rides it out');
 assert.ok(r.headings[0].u<.262,'just under the lip, not up in it');
 const back=ride(flick,{backside:true});
 assert.notEqual(back.m.tailFlair.mode,'release','backside it is the reo');
 // Triangle at the lip is the trigger on its own: no steer needed.
 const pressed=ride(()=>0,{triangle:true});
 assert.ok(!Number.isNaN(pressed.start)&&pressed.m.tailFlair.release===true,'Triangle alone at the lip throws the snap to tail release');
 assert.ok(Number.isNaN(ride(()=>0,{triangle:false}).start),'no button and no steer: no lip move');
});

// The board's path tracked off the player's clip (surf-frontside-snap.ts SNAP_RELEASE).
/** The move's headings unwrapped (pivot to the fins grabbing; after that the ride's own steering). */
const unwrap=(hs:{heading:number;phase:string}[])=>{const move=hs.filter(h=>h.phase!=='landed'),out=[move[0].heading];for(let i=1;i<move.length;i++)out.push(out[i-1]+wrap(move[i].heading-move[i-1].heading));return out;};
test('thrown 12 -> 9 o\'clock in the snap, then the loose tail spins on round ~280 deg in all, back at the pocket',()=>{
 const r=ride(flick),raw=unwrap(r.headings);
 for(let i=1;i<raw.length;i++)assert.ok(raw[i]-raw[i-1]<=1e-9,'always the top-turn way, never swinging back');
 const along=r.headings.find(h=>h.heading<=0)!;
 assert.ok(Math.abs(along.age-SNAP_RELEASE.snap)<.03,`along the crest at the hit, ~.2 s in (${along.age.toFixed(2)} s)`);
 const turned=raw[0]-raw[raw.length-1];
 assert.ok(turned>Math.PI*1.4&&turned<Math.PI*1.75,`~280 deg in all, the clip (${(turned*180/Math.PI).toFixed(0)})`);
 assert.ok(Math.cos(r.landed!.heading)<-.95,`rides out pointing back at the pocket (${r.landed!.heading.toFixed(2)})`);
 const pushed=ride(hold),praw=unwrap(pushed.headings);
 assert.ok(praw[0]-praw[praw.length-1]>turned+.2&&pushed.maxExtra<=SNAP_RELEASE.extraMax+1e-9,'holding the push takes it further round');
 // The tail lets go faster than the snap threw it (the clip's quickest rotation).
 const rate=(phase:string)=>{const hs=r.headings.filter(h=>h.phase===phase);let m=0;for(let i=1;i<hs.length;i++)m=Math.max(m,-wrap(hs[i].heading-hs[i-1].heading)/(hs[i].age-hs[i-1].age));return m;};
 assert.ok(rate('slide')>rate('pivot'),`spins fastest once loose (${rate('slide').toFixed(1)} vs ${rate('pivot').toFixed(1)} rad/s)`);
});

test('hit at the top of the face, falling from the crest even while hung, a short skid toward the shoulder, then he rides out the way it points',()=>{
 for(const steer of [flick,hold]){
  const r=ride(steer),snap=r.headings.filter(h=>h.phase==='pivot'),release=r.headings.filter(h=>h.phase==='slide'),regrab=r.headings.filter(h=>h.phase==='reentry');
  const hit=snap.find(h=>h.age>=SNAP_RELEASE.snap)!;
  assert.ok(Math.abs(hit.u-r.peak)<.004,`up at the top of the standing face for the hit (${hit.u.toFixed(3)} vs ${r.peak.toFixed(3)})`);
  assert.ok(snap.at(-1)!.u<hit.u-.005,'already falling from the crest through the hang');
  assert.ok(Math.abs(snap.at(-1)!.x-hit.x)<.2,'but hardly moving along the line: projection all but halted');
  const skid=Math.max(...release.map(h=>h.x))-release[0].x;
  assert.ok(skid>.6&&skid<2.5,`the loose tail skids him a metre or two toward the shoulder (${skid.toFixed(2)} m)`);
  assert.ok(release.at(-1)!.age-release[0].age<.5,'the tail is only loose for a moment');
  assert.ok(regrab.every(h=>Math.abs(wrap(h.heading-regrab[0].heading))<.02),'the fins grab and hold its line: no swing back round (it read as the tail sliding)');
  assert.ok(r.landed&&r.landed.along<0,'riding out back across the face toward the pocket');
  assert.ok(r.landed!.speed>10,`projection back up (${r.landed!.speed.toFixed(1)} m/s)`);
  assert.equal(r.landed!.reason,'');
 }
});

test('the fall follows the clip in shares of the face height, whatever the wave',()=>{
 for(const x of [0,10,20]){
  const top=snapReleaseTopU(x,t,s,.22),path=snapReleasePathU(x,t,s,top),y=(u:number)=>faceContact(x,u,t,s).position.y,h=(u:number)=>(y(u)-y(1/7))/(y(2/7)-y(1/7));
  assert.ok(faceContact(x,top,t,s).normal.y>=SNAP_RELEASE.overhang-1e-9,'the top is not on the curling lip');
  path.forEach((u,i)=>assert.ok(Math.abs(h(top)-h(u)-SNAP_RELEASE.fall[i])<.04,`x ${x}: ${SNAP_RELEASE.fall[i]} of the face below the top (${(h(top)-h(u)).toFixed(2)})`));
 }
});

// The player's mapping (Oct 6): the re-entry is on Square (it was steering in with no button, which
// blocked airs off the lip).
test('with Square (not Triangle) the same lip hit is the frontside re-entry: straight back down the face, ready to link',()=>{
 const r=ride(flick,{triangle:false,square:true}),hs=r.headings.filter(h=>h.phase!=='landed');
 assert.ok(!Number.isNaN(r.start),'it starts');assert.equal(r.landed?.reason,'');
 const hit=hs.find(h=>h.age>=SNAP_RELEASE.snap)!;
 assert.ok(Math.abs(hit.u-r.peak)<.004&&Math.abs(hit.heading)<.12,'the same hit: up at the top of the face, along the crest');
 const raw=unwrap(r.headings);for(let i=1;i<raw.length;i++)assert.ok(raw[i]-raw[i-1]<=1e-9,'the top-turn way only');
 const lowest=Math.min(...raw);
 assert.ok(lowest>=-Math.PI/2+SNAP_RELEASE.reo.exitLine-.02,`no tail release past straight down (${lowest.toFixed(2)})`);
 const drop=r.headings.filter(h=>h.phase==='reentry');
 assert.ok(drop.every(h=>Math.abs(wrap(h.heading-drop[0].heading))<.02),'no more rotation once off the lip');
 assert.ok(r.landed!.across<0&&r.landed!.along>0,`drives off down the face toward the line (${r.landed!.heading.toFixed(2)})`);
 assert.ok(r.landed!.speed>10,`with speed to link the next move (${r.landed!.speed.toFixed(1)} m/s)`);
 assert.ok(r.names.includes('Frontside re-entry'));
 assert.ok(!r.names.includes('Frontside snap to tail release'));
});

test('the trick feed names the release',()=>{
 assert.ok(ride(hold).names.includes('Frontside snap to tail release'));
});

test('swing and clip timeline are continuous',()=>{
 assert.equal(snapReleaseSwing(0),0);assert.ok(Math.abs(snapReleaseSwing(1)-1)<1e-12);
 for(let g=0;g<1;g+=.01)assert.ok(snapReleaseSwing(g+.01)>=snapReleaseSwing(g));
 const f={phase:'pivot',time:SNAP_RELEASE_PIVOT,slideTime:0,extra:0,pushMax:0} as Parameters<typeof snapReleaseClip>[0];
 assert.deepEqual(snapReleaseClip(f),snapReleaseClip({...f,phase:'slide',time:0}));
 assert.deepEqual(snapReleaseClip({...f,phase:'slide',slideTime:SNAP_RELEASE.drop}),snapReleaseClip({...f,phase:'reentry',time:0}));
});

test('hit from up in the lip already, it never climbs past the crest line',()=>{
 const r=ride(m=>m.tailFlair.mode==='release'?0:-1,{u:.283,heading:1.5});
 assert.ok(!Number.isNaN(r.start),'it starts');
 assert.ok(Math.max(...r.headings.map(h=>h.u))<=.284,`stays under the crest (${Math.max(...r.headings.map(h=>h.u)).toFixed(3)})`);
});
