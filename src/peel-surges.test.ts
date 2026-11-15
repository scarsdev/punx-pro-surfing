import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PEEL_SURGES,TEAHUPOO_FINISH,breakPeelPosition,breakPeelTime,breakPosition,breakProgress,closeoutAt,createBreakProfile,peelSurgeAt,peelSurges,racingStretches,sampleBreak,setBreakVariant,waveMoodAt,type BreakId} from './break-profile';
import {barrelDimensions,ridingDefaults,waveColumn,waveLifecycle,waveLineSections} from './wave';
import {lineSectionShapeAt} from './line-sections';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';

test('without a variant (tests, tools, demo rides) the peel is exactly as authored',()=>{
 const p=createBreakProfile('teahupoo',1);
 assert.deepEqual(peelSurges(p),[]);
 for(const q of [0,.2,.4,.8])assert.equal(peelSurgeAt(p,q),1);
 assert.equal(sampleBreak(p,.3).surge,undefined);
});

test('each wave rolls its own run of peel speeds: end to end, fast after slow, within each stretch length',()=>{
 for(const id of ['skeleton-bay','teahupoo','jbay','pipeline'] as BreakId[]){
  const p=createBreakProfile(id,2);let turns=0,pairs=0,fastest=0,slow=0;
  for(let v=1;v<=60;v++){
   setBreakVariant(p,v);const s=peelSurges(p);
   assert.ok(Math.abs(s[0].start-PEEL_SURGES.from)<1e-12,'the takeoff keeps its authored timing');
   assert.ok(s[s.length-1].end>1,'the run reaches past the finish');
   for(let i=0;i<s.length;i++){
    const level=PEEL_SURGES.levels.find(l=>l.pace===s[i].pace)!,len=(s[i].end-s[i].start)*p.length;
    assert.ok(level&&len>=level.length[0]-1e-6&&len<=level.length[1]+1e-6,`${id} ${len} m at ${s[i].pace}`);
    if(i>0){
     assert.ok(Math.abs(s[i].start-s[i-1].end)<1e-12,'stretches join end to end');
     assert.notEqual(s[i].pace,s[i-1].pace,'a stretch never repeats the last one');
     pairs++;if((s[i].pace-1)*(s[i-1].pace-1)<0)turns++;
    }
    if(s[i].pace>=1.5)fastest++;if(s[i].pace<1)slow++;
   }
  }
  assert.ok(turns/pairs>.6,`${id}: most stretches turn fast to slow or back (${turns}/${pairs})`);
  assert.ok(fastest>0&&slow>0);
  setBreakVariant(p,7);const a=peelSurges(p).map(s=>({...s}));setBreakVariant(p,8);const b=peelSurges(p).map(s=>({...s}));
  setBreakVariant(p,7);assert.deepEqual(peelSurges(p),a,'the same wave peels the same way');assert.notDeepEqual(a,b);
  setBreakVariant(p,0);
 }
 const t=createBreakProfile('teahupoo',1),k=createBreakProfile('skeleton-bay',1);setBreakVariant(t,3);setBreakVariant(k,3);
 assert.notDeepEqual(peelSurges(t).map(s=>s.pace),peelSurges(k).map(s=>s.pace),'each break rolls its own sequence');
 setBreakVariant(t,0);setBreakVariant(k,0);
});

test('the peel eases into its first stretch from the takeoff\'s pace as into every other: no step in the lip (Temae, Nov 2026)',()=>{
 // (Centred on its start as the others are, the first snapped half way there at its start, and the lip's throw with it.)
 for(const id of ['temae','skeleton-bay','teahupoo','jbay','pipeline','g-land'] as BreakId[])for(let v=1;v<=12;v++){
  const p=createBreakProfile(id,1);setBreakVariant(p,v);
  let prev=peelSurgeAt(p,0),worst=0;
  for(let q=0;q<=1.25;q+=.1/p.length){const k=peelSurgeAt(p,q);worst=Math.max(worst,Math.abs(k-prev));prev=k;}
  assert.ok(worst<.02,`${id} v${v}: the peel's surge changes ${worst.toFixed(3)} in 10 cm`);
 }
});

test('the lip races off and hangs back, at least two to one through a barrel, never reversing or jumping',()=>{
 for(const id of ['skeleton-bay','teahupoo'] as BreakId[])for(const v of [1,2,3,4]){
  const p=createBreakProfile(id,1),speed=ridingDefaults.speed;
  const takeoffBefore=breakPeelTime(p,breakPosition(p,.1),speed);
  setBreakVariant(p,v);
  assert.ok(Math.abs(breakPeelTime(p,breakPosition(p,.1),speed)-takeoffBefore)<1e-9,'the takeoff is untouched');
  let last=breakPeelPosition(p,0,speed),lastRate=NaN,fast=0,slow=Infinity;
  for(let t=.1;;t+=.1){
   const x=breakPeelPosition(p,t,speed),rate=(x-last)/.1;
   assert.ok(rate>0,'the peel never runs backwards');
   // Speeding up from a slow stretch into the fastest one takes about a second, never a step.
   // (Skeleton Bay's closeout sections shut down near-instantly by design: closeouts.test.ts.)
   const closing=closeoutAt(p,breakProgress(p,x+20))>0||closeoutAt(p,breakProgress(p,last-20))>0;
   if(Number.isFinite(lastRate)&&!closing)assert.ok(Math.abs(rate-lastRate)<1.5,`${id} v${v}: the peel speed eases (${lastRate.toFixed(2)} → ${rate.toFixed(2)} m/s at ${t.toFixed(1)} s)`);
   if(x>breakPosition(p,.15)){fast=Math.max(fast,rate);slow=Math.min(slow,rate);}
   // (Teahupoʻo's short ride is all barrel, to its final air.)
   last=x;lastRate=rate;if(x>breakPosition(p,id==='teahupoo'?TEAHUPOO_FINISH.apex:.85))break;
  }
  assert.ok(fast/slow>2,`${id} v${v}: fastest ${fast.toFixed(1)} vs slowest ${slow.toFixed(1)} m/s`);
  assert.ok(racingStretches(p).length>0,'the fastest stretches glisten ahead');
  setBreakVariant(p,0);
 }
});

type Policy=(d:number,closure:number)=>{stall:number;drive:number};
/** Stall into Skeleton Bay's tube, then ride it with a policy; seconds covered and how it ended. */
function tubeRide(variant:number,policy:Policy){
 const s={...ridingDefaults,height:4,profile:createBreakProfile('skeleton-bay',1+variant%2,undefined,0)};
 setBreakVariant(s.profile,variant);
 try{
  const x=breakPosition(s.profile,.14),start=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-8,s.speed);
  const m=startDynamicRide(start,s);
  Object.assign(m,{x,u:.189,heading:0,course:0,velocityAlong:13,velocityAcross:0,speed:13});
  const hz=60,tick=(stall:number,drive:number)=>stepDynamicRide(m,0,1/hz,start+m.age,s,0,stall-drive,0,0,0,undefined,{stall,drive,armDrag:0},false,undefined,undefined);
  while(m.age<5&&!m.barrel.inside&&!m.reason)tick(1,0);
  assert.ok(m.barrel.inside,'the stall catches the tube');
  // A quarter-second reaction: the policy sees the depth from 15 steps ago.
  const t0=m.age,seen:number[]=[];let input={stall:0,drive:0};
  for(let n=0;m.age<t0+30&&!m.reason&&m.barrel.inside;n++){
   seen.push(m.barrel.distance);
   if(n%3===0)input=policy(seen[Math.max(0,seen.length-16)],barrelDimensions(s,m.x).closure);
   tick(input.stall,input.drive);
  }
  return {time:m.age-t0,ended:!!m.reason||!m.barrel.inside};
 }finally{setBreakVariant(s.profile,0);}
}
test('Skeleton Bay: a hands-off rider no longer sits in the tube all wave; a rider who reads it still rides long barrels',()=>{
 // Its trim used to carry a released board at the instantaneous peel speed:
 // one depth, risk free, for the whole wave (user report). Now it glides at
 // the wave's steady pace and the surges move the lip off and back.
 const handsOff=[1,2,3,4,5,6].map(v=>tubeRide(v,()=>({stall:0,drive:0})));
 for(const r of handsOff)assert.ok(r.ended,`hands off, the tube ends within 30 s (${r.time.toFixed(1)} s)`);
 let held=0;
 for(const v of [1,2,3,4,5,6]){
  let latch={stall:0,drive:0};
  const r=tubeRide(v,(d,closure)=>{
   const target=closure*.45;
   if(d>target+2.5)latch={stall:0,drive:1};else if(d<target-2.5)latch={stall:.6,drive:0};else if(Math.abs(d-target)<1)latch={stall:0,drive:0};
   return latch;
  });
  if(r.time>=12)held++;
 }
 assert.ok(held>=4,`driving out of the deep and stalling in the shallows holds the tube (${held}/6 waves for 12 s or more)`);
});

test('the lip throws longer and thinner where the peel races; where it slows the throw narrows and still lands in front of the face',()=>{
 for(const id of ['teahupoo','skeleton-bay'] as BreakId[]){
  const p=createBreakProfile(id,1),s={...ridingDefaults,profile:p},start=40/(s.waveSpeed/3.6)+29/s.speed;
  // The column 5 m behind the peel, where the lip comes down: [reach, thickness, floor].
  const lip=(x:number)=>{const t=start+breakPeelTime(p,x+5,s.speed),st=waveLifecycle(t,s),c=waveColumn(x,st.peelTime,s,st.breaking,st.reef);return {reach:c.reach,th:c.th,floor:c.trough[0],curl:c.curl};};
  let racing=0,slowing=0;
  for(let v=1;v<=12;v++){
   setBreakVariant(p,v);
   for(const r of peelSurges(p).filter(r=>r.start>.15&&r.end<.85&&(r.end-r.start)*p.length>=20)){
    const x=breakPosition(p,(r.start+r.end)/2),change=sampleBreak(p,(r.start+r.end)/2).peelChange??1;
    const with_=lip(x);setBreakVariant(p,0);const authored=lip(x);setBreakVariant(p,v);
    // (A fat section shapes its own softer, narrower throw.)
    // (A closeout section dumps its own thick, short lip.)
    // (A section down the line breaks off its own shoal, with its own breaker: line-sections.ts.)
    if([-10,0,10].some(dx=>lineSectionShapeAt(waveLineSections(s),x+dx)))continue;
    if(with_.curl<.9||[r.start,(r.start+r.end)/2,r.end].some(q=>waveMoodAt(p,q).fat>0||closeoutAt(p,q)>0||closeoutAt(p,q+10/p.length)>0||closeoutAt(p,q-10/p.length)>0))continue;
    if(change>1.2){racing++;assert.ok(with_.reach>authored.reach*1.08&&with_.th<authored.th*.92,`${id} v${v}: a racing lip throws further and thinner (${authored.reach.toFixed(2)}→${with_.reach.toFixed(2)} m, ${authored.th.toFixed(2)}→${with_.th.toFixed(2)} m)`);}
    if(change<.92){slowing++;assert.ok(with_.reach<authored.reach*.93,`${id} v${v}: a slowing lip throws shorter (${authored.reach.toFixed(2)}→${with_.reach.toFixed(2)} m)`);
     assert.ok(with_.reach-with_.floor>=Math.min(.3,authored.reach-authored.floor),`${id} v${v}: the narrowed lip still lands in front of the face (${(with_.reach-with_.floor).toFixed(2)} m)`);}
   }
  }
  setBreakVariant(p,0);
  assert.ok(racing>2&&slowing>2,`${id}: both kinds were checked (${racing} racing, ${slowing} slowing)`);
 }
});
