import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_TRICK_PACE,airTrickPace,setAirTrickPacing,tricksPerAir} from './air-trick-pace';
import {STAT_KEYS,STAT_UPGRADES,setRiderUpgrades,type StatKey} from './rider-upgrades';
import {airTrickBinding,airTrickRate,createAirTrick,pacedAirDuration,automaticAirDuration,selectAirTrick,stepAirTrick,AIR_TRICKS} from './surf-air-tricks';
import {createAerialGrab,stepAerialGrab} from './surf-aerial-grabs';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {createBreakProfile} from './break-profile';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';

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
 const time=(pace:number)=>{
  const t=createAirTrick();let s=0;
  const rate=riding(pace===1?null:{},()=>{
   for(;s<5&&t.phase!=='caught';s+=1/120)stepAirTrick(t,{id:'backflip',held:s===0,strength:1},1/120,.4+s,4,false,5-s);
   return airTrickRate('backflip');
  });
  return {s,rate};
 };
 const novice=time(AIR_TRICK_PACE.novice),today=time(1);
 assert.ok(Math.abs(novice.s/today.s-AIR_TRICK_PACE.novice)<.03,`${novice.s} vs ${today.s}`);
 assert.ok(Math.abs(today.rate/novice.rate-AIR_TRICK_PACE.novice)<1e-9);
});

/** A full air off Snapper's air section (the super air practice line, no super air): tap the backflip again whenever
 * the last is caught, as many as fit, and hold the L1 / R1 spin in a second flight. */
function fullAir(superAir=false){
 const dt=1/60,s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s,12)!;
 const run=(spin:number)=>{
  const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.superAirReady=superAir;
  let first=-1,tapped=-1;
  for(let f=0;f<60*8&&!m.reason;f++){
   const a=m.aerial,inAir=a.phase==='flight'||a.phase==='launch',ready=a.trick.phase==='idle'||a.trick.phase==='caught',b=airTrickBinding('backflip')!;
   const tap=!spin&&inAir&&a.flightTime>=.1&&ready&&f-tapped>2;if(tap)tapped=f;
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
 assert.ok(novice.flips.first>2*today.flips.first,`the novice backflip takes over twice today's: ${novice.flips.first} vs ${today.flips.first}`);
 assert.ok(air.flips.tricks>novice.flips.tricks&&pro.flips.tricks>air.flips.tricks,JSON.stringify([novice.flips,air.flips,pro.flips]));
 assert.ok(pro.flips.tricks>=today.flips.tricks,'all pips: at least today\'s');
 assert.ok(novice.spin<today.spin*.6&&pro.spin>today.spin,`spins: ${novice.spin} ${today.spin} ${pro.spin}`);
 const big=riding(maxed,()=>fullAir(true)),learner=riding({},()=>fullAir(true));
 assert.equal(big.flips.tricks,5,'five backflips on a big super air');assert.ok(learner.flips.tricks<=2,JSON.stringify(learner.flips));
});
