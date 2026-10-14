import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults,sampleTravellingWave} from './wave';
import {RIDE_PACE,RIDE_SPEEDS,rideCruise,setRidePace,setRideSpeed,type RidePace} from './ride-pace';
import {powerCarveSpeedCeiling} from './surf-dynamics';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4;
function cruise(pace:RidePace){setRidePace(pace);
 const m=startDynamicRide(t,s);Object.assign(m,{u:.2,heading:-.15,course:-.15,speed:9,velocityAlong:9*Math.cos(-.15),velocityAcross:9*Math.sin(-.15)});
 for(let i=0;i<600&&!m.reason;i++)stepDynamicRide(m,0,1/120,t+m.age,s);return m.speed;}
function bottomTurn(pace:RidePace,heading:number,rail:number){setRidePace(pace);
 const m=startDynamicRide(t,s);Object.assign(m,{u:.25,heading,course:heading,speed:12,velocityAlong:12*Math.cos(heading),velocityAcross:12*Math.sin(heading)});
 let out=0,back=0,minU=1;
 for(let i=1;i<=480&&!m.reason&&!back;i++){stepDynamicRide(m,rail,1/120,t+m.age,s);
  out=Math.max(out,sampleTravellingWave(m.x,m.u,t+m.age,s)[2]-sampleTravellingWave(m.x,1/7,t+m.age,s)[2]);minU=Math.min(minU,m.u);if(m.velocityAcross>0&&minU<.2)back=i/120;}
 return {out,back};}

test('tight pace keeps the classic rocket: same cruising speed (13 m/s lost the projection for big airs)',()=>{
 const tight=cruise('tight'),classic=cruise('classic');setRidePace('classic');
 assert(Math.abs(tight-classic)<.5,`${tight} vs ${classic}`);
});
test('tight pace draws its turns no wider than classic, with no steering assist',()=>{
 for(const heading of [-1.2,-1.5,-2])for(const rail of [1,-1]){
  const tight=bottomTurn('tight',heading,rail),classic=bottomTurn('classic',heading,rail);
  assert(tight.out<=classic.out+.3,`${heading}/${rail}: ${tight.out} vs ${classic.out} m past the foot`);
  // Leaning into it (the rail that turns back up), the lean alone draws a compact U.
  // 2.5x cap: under 3 m past the foot (classic runs up to ~10 m).
  if(rail===1){assert(tight.out<3,`${heading}: ${tight.out} m past the foot`);assert(tight.back>0&&tight.back<.9,`${heading}: back up at ${tight.back}s`);}
 }
 setRidePace('classic');assert.equal(RIDE_PACE.name,'classic');
});

test('projection: release the rail climbing out of a bottom turn and the board finishes turning up, then meets the lip near 12 o\'clock, never past it',()=>{
 setRidePace('tight');
 for(const releaseAt of [.8,1,1.2])for(const speed of [12,15]){
  const m=startDynamicRide(t,s),h=-1.45;Object.assign(m,{u:.13,heading:h,course:h,speed,velocityAlong:speed*Math.cos(h),velocityAcross:speed*Math.sin(h)});
  let held=true,atLip=NaN;
  for(let i=0;i<360&&!m.reason&&Number.isNaN(atLip);i++){if(held&&m.heading>releaseAt)held=false;stepDynamicRide(m,held?1:0,1/120,t+m.age,s);if(m.u>=.24)atLip=m.heading;}
  assert(atLip<Math.PI/2,`released at ${releaseAt} rad: met the lip at ${(atLip*180/Math.PI).toFixed(0)}deg (past vertical)`);
  assert(atLip>1.2,`released at ${releaseAt} rad: met the lip at only ${(atLip*180/Math.PI).toFixed(0)}deg (an early release still climbs)`);
 }
 // Holding the rail still turns as far as the rider wants.
 const m=startDynamicRide(t,s),h=-1.45;Object.assign(m,{u:.13,heading:h,course:h,speed:12,velocityAlong:12*Math.cos(h),velocityAcross:12*Math.sin(h)});
 let maxH=-9;for(let i=0;i<240&&!m.reason;i++){stepDynamicRide(m,1,1/120,t+m.age,s);maxH=Math.max(maxH,m.heading);}
 assert(maxH>2.5,`held rail turned to ${maxH.toFixed(2)} rad`);
 setRidePace('classic');
});

test('RIDER SPEED slows his cruise along the line, never the climb to the lip or the power line that launch the big airs',()=>{
 // (The player, Oct 14: "it feels a tad too fast". Scaling the top speed too cost airtime, as slowing the pace did.)
 try{
  const full=cruise('tight');
  setRideSpeed(.9);assert.equal(rideCruise(),RIDE_PACE.cruise*.9);
  const slower=cruise('tight');
  assert.ok(slower<full-.8,`cruises slower: ${slower.toFixed(1)} against ${full.toFixed(1)} m/s`);
  assert.equal(powerCarveSpeedCeiling(8,1),RIDE_PACE.topMax>8*2.4?8*2.4:RIDE_PACE.topMax,'a loaded power line still reaches the pace top speed');
  assert.equal(powerCarveSpeedCeiling(8,0),RIDE_PACE.cruise*.9);
  assert.equal(powerCarveSpeedCeiling(8,0,Math.sin(1.1)),RIDE_PACE.cruise,'projecting up the face to the lip, driven as at full pace');
  setRideSpeed(5);assert.equal(RIDE_PACE.speedScale,1.1,'kept in range');setRideSpeed(Number.NaN);assert.equal(RIDE_PACE.speedScale,1);
  assert.deepEqual([...RIDE_SPEEDS],[1,.95,.9,.85]);
 }finally{setRideSpeed(1);setRidePace('classic');}
});
