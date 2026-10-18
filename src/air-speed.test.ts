import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_SPEED_BY_TIER,AIR_SPEED_OPTIONS,airSpeedLabel,airSpeedNumber,nearestAirSpeed} from './air-speed';
import {LADDER_TIERS} from './career-ladder';
import {AIR_MOVE_TIME_SCALE,airMoveTimeScale,createCarveTimeScale,setAirMoveTimeScale} from './surf-carve-time';

// (The user, Oct 19 2026: "Groms should start on 75% Rippers 85% QS 92.5% and CT should be 100%".)
test('air speed climbs with the career: grom 75, ripper 85, QS 92.5, CT 100',()=>{
 assert.deepEqual(LADDER_TIERS.map(t=>AIR_SPEED_BY_TIER[t]),[.75,.85,.925,1]);
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedNumber),['75','85','92','100']);
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedLabel),['GROM75','RIPPER85','QS92','CT100'],'what the badge reads');
 assert.equal(nearestAirSpeed(.9),.925);assert.equal(nearestAirSpeed(.8),.85);assert.equal(nearestAirSpeed(2),1);
});
test('the session\'s air speed is the airborne clock (a grom\'s by default)',()=>{
 assert.equal(AIR_MOVE_TIME_SCALE,.75);
 try{
  for(const s of AIR_SPEED_OPTIONS){setAirMoveTimeScale(s);assert.equal(airMoveTimeScale(),s);
   const clock=createCarveTimeScale();assert.ok(Math.abs(clock.advance(.1,false,true,true)-.1*s)<1e-12);}
  setAirMoveTimeScale(0);assert.equal(airMoveTimeScale(),1,'nonsense is ignored');
 }finally{setAirMoveTimeScale(AIR_MOVE_TIME_SCALE);}
});
