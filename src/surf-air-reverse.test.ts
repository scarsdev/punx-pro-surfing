import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_REVERSE,airReverseLanding} from './surf-air-tricks';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {defaults} from './wave';
import {createSurfScoring,scoreAir,type TrickScore} from './surf-scoring';

// (The user's references, Oct 2026: John John Florence's frontside air reverses and Filipe Toledo's backside one.)
test('an air reverse lands only off a plain spin held round and coming in sideways to backwards',()=>{
 const deg=(d:number)=>d*Math.PI/180;
 assert.ok(airReverseLanding(null,true,deg(200),deg(170)),'held round, coming in backwards');
 assert.ok(airReverseLanding(null,true,deg(-230),deg(120)),'either way round, within the window');
 assert.ok(!airReverseLanding(null,false,deg(200),deg(170)),'let go: the board lines itself up instead');
 assert.ok(!airReverseLanding(null,true,deg(90),deg(170)),'not spun round far enough');
 assert.ok(airReverseLanding(null,true,deg(200),deg(90)),'sideways after a full spin: the fins slide it round');
 assert.ok(!airReverseLanding(null,true,deg(110),deg(90)),'a short spin landing sideways still washes out');
 assert.ok(!airReverseLanding(null,true,deg(300),deg(20)),'lined up: an ordinary spin landing');
 assert.ok(!airReverseLanding('backflip',true,deg(200),deg(170)),'specials keep their own catches');
});

test('an air reverse banks under its name, frontside or backside',()=>{
 const base={duration:1.2,height:2,spin:Math.PI*1.1,holds:{},landingAngle:.2,impact:4,landed:true};
 assert.equal(scoreAir({...base,reverse:'Frontside'}).name,'Frontside Air Reverse');
 assert.equal(scoreAir({...base,reverse:'Backside',holds:{indy:.5}}).name,'Backside Air Reverse · Indy');
 assert.equal(scoreAir(base).name,'180° Air','without the reverse it is the plain spin');
});

/** When the held spin starts (s into the flight): the sweep finds the flights that come in backwards. */
const STARTS=Array.from({length:26},(_,i)=>.05+i*.05);
// A basic launch (surf-auto-air.test.ts's), the spin (R1) held from `holdFrom` s into the flight through touchdown.
function flySpin(holdFrom:number,dir:1|-1,backside=false,hz=60){
 const dt=1/hz,s=defaults,heading=1.13;
 const m=startDynamicRide(26.125,s);
 Object.assign(m,{u:.202,speed:8.8,heading,course:heading,velocityAlong:8.8*Math.cos(heading),velocityAcross:8.8*Math.sin(heading)});
 m.aerial.superAirReady=false;m.backside=backside;
 const scoring=createSurfScoring(),events:TrickScore[]=[];
 let landedAt:number|null=null,spinOutSigns=new Set<number>(),aligned:number|null=null;
 for(let frame=0;frame<hz*6&&!m.reason;frame++){
  const a=m.aerial,inAir=a.phase==='flight'||a.phase==='launch';
  const spin=inAir&&a.flightTime>=holdFrom?dir:0;
  stepDynamicRide(m,0,dt,26.125+m.age,s,0,0,0,0,0,{held:a.landings===0&&a.phase==='grounded',trick:undefined,grab:null,spin},{stall:0,armDrag:0});
  events.push(...scoring.step(m,dt));
  if(a.phase==='landing'&&landedAt===null)landedAt=m.age;
  if(m.spinOut)spinOutSigns.add(Math.sign(m.yawRate));
  if(landedAt!==null&&aligned===null&&!m.spinOut&&a.airReverse){
   const travel=Math.atan2(m.velocityAcross,m.velocityAlong),err=Math.atan2(Math.sin(travel-m.heading),Math.cos(travel-m.heading));
   if(Math.abs(err)<.25)aligned=m.age-landedAt;
  }
  if(landedAt!==null&&m.age-landedAt>1.6)break;
 }
 return {m,events,landedAt,aligned,spinOutSigns,reverse:m.aerial.airReverse};
}

test('a held spin coming in backwards lands as an air reverse, slides round the way it spun and rides out',()=>{
 for(const dir of [1,-1] as const){
  // Sweep when the spin starts so one flight comes in backwards; every reverse must ride out cleanly.
  const reverses=STARTS.map(t=>flySpin(t,dir)).filter(f=>f.reverse);
  assert.ok(reverses.length>0,`dir ${dir}: some flight lands as an air reverse`);
  for(const f of reverses){
   assert.equal(f.m.reason,'',`dir ${dir}: no wipeout`);
   assert.equal(f.reverse,'Frontside');
   assert.deepEqual([...f.spinOutSigns],[dir],`dir ${dir}: slides round the way it spun`);
   assert.ok(f.aligned!==null&&f.aligned<1.2,`dir ${dir}: pointing down the line again (${f.aligned})`);
   const named=f.events.filter(e=>e.kind==='air').at(-1);
   assert.match(named?.name??'',/Frontside Air Reverse/);
  }
 }
 // Riding backside, the same air is the backside air reverse.
 const back=STARTS.map(t=>flySpin(t,1,true)).find(f=>f.reverse);
 assert.equal(back?.reverse,'Backside');
 assert.ok(AIR_REVERSE.minSpin<Math.PI);
});
