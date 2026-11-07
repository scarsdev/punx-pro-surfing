import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_SPEED_BY_TIER,AIR_SPEED_CHAMP,AIR_SPEED_OPTIONS,airSpeedLabel,airSpeedLevel,airSpeedLogo,airSpeedNumber,airSpeedTier,nearestAirSpeed} from './air-speed';
import {existsSync} from 'node:fs';
import {LADDER_TIERS} from './career-ladder';
import {AIR_MOVE_TIME_SCALE,airMoveTimeScale,createCarveTimeScale,setAirMoveTimeScale} from './surf-carve-time';

// (The user, Oct 19 2026: "Groms should start on 75% Rippers 85% QS 92.5% and CT should be 100%".)
test('air speed climbs with the career: grom 75, ripper 85, QS 92.5, CT 100',()=>{
 assert.deepEqual(LADDER_TIERS.map(t=>AIR_SPEED_BY_TIER[t]),[.75,.85,.925,1]);
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedNumber),['75','85','92','100','110']);
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedLabel),['GROM75','RIPPER85','QS92','CT100','CHAMP110'],'what the badge reads');
 assert.equal(nearestAirSpeed(.9),.925);assert.equal(nearestAirSpeed(.8),.85);assert.equal(nearestAirSpeed(1),1);assert.equal(nearestAirSpeed(2),AIR_SPEED_CHAMP);
});
// (The user, Nov 7 2026: "a more advanced air speed option of 110".)
test('CHAMP110 is one step past the CT: the last choice, and the saved 1.1 reloads as it',()=>{
 assert.equal(AIR_SPEED_OPTIONS.at(-1),1.1);assert.equal(airSpeedLevel(1.1),'champ');
 assert.equal(nearestAirSpeed(Number(String(AIR_SPEED_CHAMP))),AIR_SPEED_CHAMP,'localStorage round trip');
 assert.equal(airSpeedTier(1.1),'ct','no career level flies quicker than the CT');
 for(const s of AIR_SPEED_OPTIONS.slice(0,-1))assert.equal(airSpeedLevel(s),airSpeedTier(s));
});
test('the session\'s air speed is the airborne clock (a grom\'s by default)',()=>{
 assert.equal(AIR_MOVE_TIME_SCALE,.75);
 try{
  for(const s of AIR_SPEED_OPTIONS){setAirMoveTimeScale(s);assert.equal(airMoveTimeScale(),s);
   const clock=createCarveTimeScale();assert.ok(Math.abs(clock.advance(.1,false,true,true)-.1*s)<1e-12);}
  setAirMoveTimeScale(0);assert.equal(airMoveTimeScale(),AIR_SPEED_CHAMP,'nonsense is ignored');
  setAirMoveTimeScale(1.5);assert.equal(airMoveTimeScale(),AIR_SPEED_CHAMP,'nothing past CHAMP110');
 }finally{setAirMoveTimeScale(AIR_MOVE_TIME_SCALE);}
});
test('CHAMP110 plays every air 10% quicker than CT100',()=>{
 try{
  const played=(s:number)=>{setAirMoveTimeScale(s);return createCarveTimeScale().advance(.1,false,true,true);};
  assert.ok(Math.abs(played(AIR_SPEED_CHAMP)/played(1)-1.1)<1e-9);
 }finally{setAirMoveTimeScale(AIR_MOVE_TIME_SCALE);}
});
test('each level shows its own logo beside the score (the user\'s GROM / RIPPER / QS / CT marks; CHAMP110 the CT\'s)',()=>{
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedLogo),['grom','ripper','qs','ct','ct'].map(t=>`/assets/hud/air-speed/${t}.png`));
 for(const s of AIR_SPEED_OPTIONS)assert.ok(existsSync(new URL(`../public${airSpeedLogo(s)}`,import.meta.url)),airSpeedLogo(s));
});
