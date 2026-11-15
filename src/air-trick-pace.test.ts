import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_TRICK_PACE,airTrickPace,setAirTrickPacing,tricksPerAir} from './air-trick-pace';
import {STAT_KEYS,STAT_UPGRADES,setRiderUpgrades,type StatKey} from './rider-upgrades';
import {AIR_TRICK_ARC,AUTO_AIR,airTrickBinding,airTrickRate,createAirTrick,pacedAirDuration,automaticAirDuration,selectAirTrick,stepAirTrick,AIR_TRICKS} from './surf-air-tricks';
import {createAerialGrab,stepAerialGrab} from './surf-aerial-grabs';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {createBreakProfile} from './break-profile';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {setSuperAirGrade} from './surf-super-air';

const none={speed:0,power:0,control:0,agility:0,barrel:0,air:0};
const maxed=Object.fromEntries(STAT_KEYS.map(k=>[k,STAT_UPGRADES.cap])) as Record<StatKey,number>;
/** Pace tricks as the game does, for the surfer with these pips, then put modules back on today's pace. */
function riding<T>(pips:Partial<Record<StatKey,number>>|null,run:()=>T){
 setAirTrickPacing(pips!==null);setRiderUpgrades(pips??undefined);
 try{return run();}finally{setAirTrickPacing(false);setRiderUpgrades();}
}

test('modules and tests fly today\'s pace; the game paces by the surfer\'s gold pips, novice to quicker than today',()=>{
 assert.equal(airTrickPace(),1);
 assert.equal(riding({},()=>airTrickPace()),AIR_TRICK_PACE.novice);
 assert.ok(AIR_TRICK_PACE.novice>=2,'a novice\'s backflip is one slow rotation, at least twice today\'s');
 assert.ok(riding(maxed,()=>airTrickPace())<1,'every pip spent: quicker than today');
 assert.equal(airTrickRate('backflip'),AIR_TRICKS.backflip.rate);assert.equal(pacedAirDuration('backflip'),automaticAirDuration('backflip'));
});

test('every gold pip, on any rating, compounds tricks per air: Air most, then Agility; no step stalls or jumps',()=>{
 assert.equal(tricksPerAir(none),1);
 for(const k of STAT_KEYS){
  let last=1;
  for(let n=1;n<=STAT_UPGRADES.cap;n++){
   const now=tricksPerAir({...none,[k]:n}),gain=now/last;
   assert.ok(gain>1.01&&gain<1.2,`${k} pip ${n}: x${gain.toFixed(3)}`);
   assert.ok(Math.abs(gain-AIR_TRICK_PACE.perPip[k])<1e-9,`${k}: the same step every pip`);last=now;
  }
 }
 for(const k of STAT_KEYS)if(k!=='air')assert.ok(AIR_TRICK_PACE.perPip.air>AIR_TRICK_PACE.perPip[k]);
 for(const k of STAT_KEYS)if(k!=='air'&&k!=='agility')assert.ok(AIR_TRICK_PACE.perPip.agility>AIR_TRICK_PACE.perPip[k]);
 // The same pips in any order give the same pace; one more pip anywhere is always quicker.
 assert.equal(tricksPerAir({...none,air:2,agility:1}),tricksPerAir({...none,agility:1,air:2}));
 assert.ok(airTrickPace({...none,air:3,barrel:1})<airTrickPace({...none,air:3}));
});

test('a novice\'s grab reaches the rail, counts and lets go slower than a pro\'s',()=>{
 const count=(pace:number)=>{const g=createAerialGrab();let t=0;while(!g.performed.length&&t<3){stepAerialGrab(g,'indy',true,1/120,pace);t+=1/120;}return t;};
 const novice=count(AIR_TRICK_PACE.novice),today=count(1);
 assert.ok(Math.abs(novice/today-AIR_TRICK_PACE.novice)<.1,`${novice} vs ${today}`);
});

test('automatic specials take pace times as long, catch included: a novice backflip vs today\'s',()=>{
 // (A second trick asked for mid-turn: the first then goes at his pace, not carried through the arc.)
 const time=(pace:number)=>{
  const t=createAirTrick();let s=0;
  const rate=riding(pace===1?null:{},()=>{
   for(let i=0;s<5&&t.phase!=='caught';s+=1/120,i++)stepAirTrick(t,{id:'backflip',held:i===0||i===2,strength:1},1/120,.4+s,4,false,5-s);
   return airTrickRate('backflip');
  });
  return {s,rate};
 };
 const novice=time(AIR_TRICK_PACE.novice),today=time(1);
 assert.ok(Math.abs(novice.s/today.s-AIR_TRICK_PACE.novice)<.03,`${novice.s} vs ${today.s}`);
 assert.ok(Math.abs(today.rate/novice.rate-AIR_TRICK_PACE.novice)<1e-9);
});

/** A full air off Snapper's air section (the super air practice line, no super air): tap the backflip again and again
 * through the air (each ask waits for the trick before it), as many as fit, and hold the L1 / R1 spin in a second flight. */
function fullAir(superAir=false){
 const dt=1/60,s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s,12)!;
 const run=(spin:number)=>{
  const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.superAirReady=superAir;
  let first=-1,tapped=-1;
  for(let f=0;f<60*8&&!m.reason;f++){
   const a=m.aerial,inAir=a.phase==='flight'||a.phase==='launch',ready=a.trick.phase==='idle'||a.trick.phase==='caught',b=airTrickBinding('backflip')!;
   const tap=!spin&&inAir&&a.flightTime>=.1&&f-tapped>8;if(tap)tapped=f;
   stepDynamicRide(m,0,dt,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),trick:selectAirTrick(tap,b.x,b.y,'square'),grab:null,spin:spin&&(inAir||m.u>.2)?spin:0},{stall:0,armDrag:0});
   if(first<0&&a.trick.phase==='caught')first=a.flightTime;
   if(a.phase==='landing'||a.phase==='wipeout')break;
  }
  return {tricks:m.aerial.trick.completed?.length??0,first,spin:Math.abs(m.aerial.spin),landed:m.aerial.landings};
 };
 return {flips:run(0),spin:run(1).spin};
}

test('a novice fits one slow backflip in a full air; pips buy more; every pip spent fits several and five in a super air',()=>{
 const today=fullAir(),novice=riding({},()=>fullAir()),air=riding({air:6,agility:6},()=>fullAir()),pro=riding(maxed,()=>fullAir());
 assert.equal(novice.flips.tricks,1,'one trick per air');assert.equal(novice.flips.landed,1);
 // (Over 1.8x today's since the user's "a tad" quicker for new riders, Nov 1 2026; it was over 2x.)
 assert.ok(novice.flips.first>1.8*today.flips.first,`the novice backflip takes far longer than today's: ${novice.flips.first} vs ${today.flips.first}`);
 assert.ok(air.flips.tricks>novice.flips.tricks&&pro.flips.tricks>air.flips.tricks,JSON.stringify([novice.flips,air.flips,pro.flips]));
 assert.ok(pro.flips.tricks>=today.flips.tricks,'all pips: at least today\'s');
 assert.ok(novice.spin<today.spin*.6&&pro.spin>today.spin,`spins: ${novice.spin} ${today.spin} ${pro.spin}`);
 // (The big super air: the old rocket, kept as the 'pro' grade: surf-super-air.ts.)
 setSuperAirGrade('pro');
 const big=riding(maxed,()=>fullAir(true)),learner=riding({},()=>fullAir(true));
 setSuperAirGrade('grom');
 assert.equal(big.flips.tricks,5,'five backflips on a big super air');assert.ok(learner.flips.tricks<=2,JSON.stringify(learner.flips));
});

/** An auto backflip on an air coming down in `air` s (foreseen at each step as `foresee` of the truth), paced as a
 * novice; returns when it was caught and when the air ends. */
function lastTrick(air:number,foresee=(left:number)=>left){
 const t=createAirTrick();let s=0,caughtAt=-1,last=0,smooth=true;
 riding({},()=>{for(let i=0;s<air;s+=1/120,i++){
  stepAirTrick(t,{id:'backflip',held:i===0,strength:1},1/120,.1+s,4,false,foresee(air-s));
  if(t.rotation<last-1e-9)smooth=false;last=t.rotation;if(caughtAt<0&&t.phase==='caught')caughtAt=s;}});
 return {caughtAt,smooth,arc:t.arc};
}
test('an air\'s last trick is carried through the arc: caught shortly before touchdown, not finished at the top',()=>{
 // (Airs within the arc's reach: on a longer one it stops at AIR_TRICK_ARC.stretch x his pace, the next test.)
 for(const air of [1.8,2,2.2]){
  const f=lastTrick(air);
  // (Caught AIR_TRICK_ARC.lead before touchdown: time to line the board up for the landing.)
  assert.ok(f.caughtAt>air-AIR_TRICK_ARC.lead-.2&&f.caughtAt<air-AIR_TRICK_ARC.lead,`${air} s air: caught at ${f.caughtAt.toFixed(2)} s`);assert.ok(f.smooth,'turns one way, no jumps');
 }
});
test('the arc never slows a trick past twice its pace, and quickens when the air comes down sooner than foreseen',()=>{
 const paced=riding({},()=>pacedAirDuration('backflip')),catchTime=riding({},()=>AUTO_AIR.catchTime*airTrickPace());
 const long=lastTrick(8);assert.ok(Math.abs(long.caughtAt-(paced*AIR_TRICK_ARC.stretch+catchTime))<.03,`${long.caughtAt} vs ${paced*AIR_TRICK_ARC.stretch+catchTime}`);
 // Foreseen as 2.6 s, it comes down in 2.2: still caught before touchdown.
 const short=lastTrick(2.2,left=>left+.4*Math.min(1,left/2.2));assert.ok(short.caughtAt>0&&short.caughtAt<2.2,`caught at ${short.caughtAt}`);
});
test('modules and tests keep fixed-length tricks: no arc without the game\'s air feel',()=>{
 const t=createAirTrick();for(let i=0;i<240;i++)stepAirTrick(t,{id:'backflip',held:i===0,strength:1},1/120,.4+i/120,4,false,5-i/120);
 assert.equal(t.arc,undefined);assert.equal(t.phase,'caught');
});

test('a mix of stat points, earned in any order, makes every move finish quicker in the air, pip after pip',()=>{
 // A run through the career: points land on whatever the player picks, here round the ratings and back again.
 const order:StatKey[]=['air','agility','speed','control','air','power','barrel','agility','air','speed','agility','control','power','air','barrel'];
 const pips:Record<StatKey,number>={...none};let last=riding(pips,()=>pacedAirDuration('backflip')),lastTricks=tricksPerAir(pips);
 for(const k of [...order,...order,...order].slice(0,30)){
  if(pips[k]>=STAT_UPGRADES.cap)continue;pips[k]++;
  const backflip=riding(pips,()=>pacedAirDuration('backflip')),grab=riding(pips,()=>airTrickPace());
  assert.ok(backflip<last,`a ${k} point quickens the backflip: ${backflip.toFixed(3)} after ${last.toFixed(3)} s`);
  assert.ok(tricksPerAir(pips)>lastTricks);assert.ok(grab<AIR_TRICK_PACE.novice);
  last=backflip;lastTricks=tricksPerAir(pips);
 }
 assert.ok(last<riding({},()=>pacedAirDuration('backflip'))*.55,'thirty points: well under half the novice\'s time');
});
