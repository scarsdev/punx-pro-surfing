import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_SPEED_BY_TIER,AIR_SPEED_CHAMP,AIR_SPEED_ICON,AIR_SPEED_LEGEND,AIR_SPEED_OPTIONS,airSpeedLabel,airSpeedLevel,airSpeedLogo,airSpeedNumber,airSpeedTier,nearestAirSpeed} from './air-speed';
import {existsSync} from 'node:fs';
import {LADDER_TIERS} from './career-ladder';
import {AIR_CLOCK,AIR_MOVE_TIME_SCALE,airHang,airLanding,airMoveTimeScale,createCarveTimeScale,setAirMoveTimeScale} from './surf-carve-time';

// (The user, Oct 19 2026: "Groms should start on 75% Rippers 85% QS 92.5% and CT should be 100%".)
// (No RIPPER tier in the career since Nov 24 2026: RIPPER85 stays an air speed between the GROM's and the QS's.)
test('air speed climbs with the career: grom 75, QS 92.5, CT 100, with RIPPER85 kept as a speed between',()=>{
 assert.deepEqual(LADDER_TIERS.map(t=>AIR_SPEED_BY_TIER[t]),[.75,.925,1]);
 assert.equal(AIR_SPEED_BY_TIER.ripper,.85);assert.equal(airSpeedTier(.85),'ripper');assert.ok(!(LADDER_TIERS as readonly string[]).includes('ripper'));
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedNumber),['75','85','92','100','110','125','150']);
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedLabel),['GROM75','RIPPER85','QS92','CT100','CHAMP110','ICON125','LEGEND150'],'what the badge reads');
 assert.equal(nearestAirSpeed(.9),.925);assert.equal(nearestAirSpeed(.8),.85);assert.equal(nearestAirSpeed(1),1);
 assert.equal(nearestAirSpeed(1.15),AIR_SPEED_CHAMP);assert.equal(nearestAirSpeed(1.3),AIR_SPEED_ICON);assert.equal(nearestAirSpeed(2),AIR_SPEED_LEGEND);
});
// (The user, Nov 7 2026: "a more advanced air speed option of 110".)
test('CHAMP110 is one step past the CT, and the saved 1.1 reloads as it',()=>{
 assert.equal(AIR_SPEED_OPTIONS[AIR_SPEED_OPTIONS.indexOf(1)+1],1.1);assert.equal(airSpeedLevel(1.1),'champ');
 assert.equal(nearestAirSpeed(Number(String(AIR_SPEED_CHAMP))),AIR_SPEED_CHAMP,'localStorage round trip');
 assert.equal(airSpeedTier(1.1),'ct','no career level flies quicker than the CT (its super air grade too)');
 for(const s of AIR_SPEED_OPTIONS.filter(s=>s<=1))assert.equal(airSpeedLevel(s),airSpeedTier(s));
});
// (The user, Nov 8 2026: "add air 150 also".)
// (The user, Nov 8 2026: "lets add 125 as 150 feeling a little strong but keep 150".)
test('ICON125 sits between CHAMP110 and LEGEND150, and the saved 1.25 reloads as it',()=>{
 const i=AIR_SPEED_OPTIONS.indexOf(AIR_SPEED_ICON);
 assert.deepEqual([AIR_SPEED_OPTIONS[i-1],AIR_SPEED_OPTIONS[i+1]],[AIR_SPEED_CHAMP,AIR_SPEED_LEGEND]);
 assert.equal(airSpeedLevel(1.25),'icon');assert.equal(airSpeedTier(1.25),'ct');
 assert.equal(nearestAirSpeed(Number(String(AIR_SPEED_ICON))),AIR_SPEED_ICON,'localStorage round trip');
});
test('LEGEND150 is the last choice, past ICON125, and the saved 1.5 reloads as it',()=>{
 assert.equal(AIR_SPEED_OPTIONS.at(-1),1.5);assert.equal(airSpeedLevel(1.5),'legend');assert.equal(airSpeedTier(1.5),'ct');
 assert.equal(nearestAirSpeed(Number(String(AIR_SPEED_LEGEND))),AIR_SPEED_LEGEND,'localStorage round trip');
});
test('the session\'s air speed is the airborne clock (a grom\'s by default)',()=>{
 assert.equal(AIR_MOVE_TIME_SCALE,.75);
 try{
  for(const s of AIR_SPEED_OPTIONS){setAirMoveTimeScale(s);assert.equal(airMoveTimeScale(),s);
   // (Through the hang: QS and CT dip to AIR_CLOCK.hang since Nov 1 2026, the user's "add a dip".)
   const clock=createCarveTimeScale();assert.ok(Math.abs(clock.advance(.1,false,true,true)-.1*Math.min(s,AIR_CLOCK.hang)*Math.max(1,s))<1e-12);}
  setAirMoveTimeScale(0);assert.equal(airMoveTimeScale(),AIR_SPEED_LEGEND,'nonsense is ignored');
  setAirMoveTimeScale(2);assert.equal(airMoveTimeScale(),AIR_SPEED_LEGEND,'nothing past LEGEND150');
 }finally{setAirMoveTimeScale(AIR_MOVE_TIME_SCALE);}
});
test('CHAMP110 plays the hang 10% quicker than CT100; the lip and the touchdown as every level has them',()=>{
 try{
  const played=(s:number,hang:number,landing:number)=>{setAirMoveTimeScale(s);return createCarveTimeScale().advance(.01,false,true,true,hang,0,landing);};
  assert.ok(Math.abs(played(AIR_SPEED_CHAMP,1,0)/played(1,1,0)-1.1)<1e-9,'the hang');
  assert.ok(Math.abs(played(AIR_SPEED_CHAMP,1,1)/played(1,1,1)-1.1)<1e-9,'the top of the air');
  assert.equal(played(AIR_SPEED_CHAMP,airHang(0,2),airLanding(2)),played(1,airHang(0,2),airLanding(2)),'off the lip');
  assert.equal(played(AIR_SPEED_CHAMP,airHang(1,0),airLanding(0)),played(1,airHang(1,0),airLanding(0)),'into touchdown');
 }finally{setAirMoveTimeScale(AIR_MOVE_TIME_SCALE);}
});
test('ICON125 plays the hang a quarter as quick again as CT100; the lip ramp as the CT\'s, the touchdown keeps up with the hang',()=>{
 try{
  const played=(s:number,hang:number,landing:number)=>{setAirMoveTimeScale(s);return createCarveTimeScale().advance(.01,false,true,true,hang,0,landing);};
  assert.ok(Math.abs(played(AIR_SPEED_ICON,1,0)/played(1,1,0)-1.25)<1e-9,'the hang');
  assert.equal(played(AIR_SPEED_ICON,airHang(0,2),airLanding(2)),played(1,airHang(0,2),airLanding(2)),'off the lip');
  assert.ok(Math.abs(played(AIR_SPEED_ICON,airHang(1,0),airLanding(0))-played(AIR_SPEED_ICON,1,0))<1e-12,'into touchdown: no slowing before the landing');
 }finally{setAirMoveTimeScale(AIR_MOVE_TIME_SCALE);}
});
test('LEGEND150 plays the hang half as quick again as CT100; the lip and the touchdown keep up with it, never slower',()=>{
 try{
  const played=(s:number,hang:number,landing:number)=>{setAirMoveTimeScale(s);return createCarveTimeScale().advance(.01,false,true,true,hang,0,landing);};
  assert.ok(Math.abs(played(AIR_SPEED_LEGEND,1,0)/played(1,1,0)-1.5)<1e-9,'the hang');
  const hang=played(AIR_SPEED_LEGEND,1,0);
  assert.ok(Math.abs(played(AIR_SPEED_LEGEND,airHang(0,2),airLanding(2))-hang)<1e-12,'off the lip: no slower than the hang');
  assert.ok(Math.abs(played(AIR_SPEED_LEGEND,airHang(1,0),airLanding(0))-hang)<1e-12,'into touchdown: no slowing before the landing');
 }finally{setAirMoveTimeScale(AIR_MOVE_TIME_SCALE);}
});
test('each level shows its own logo beside the score (the user\'s GROM / RIPPER / QS / CT marks; CHAMP110, ICON125 and LEGEND150 the CT\'s)',()=>{
 assert.deepEqual(AIR_SPEED_OPTIONS.map(airSpeedLogo),['grom','ripper','qs','ct','ct','ct','ct'].map(t=>`/assets/hud/air-speed/${t}.png`));
 for(const s of AIR_SPEED_OPTIONS)assert.ok(existsSync(new URL(`../public${airSpeedLogo(s)}`,import.meta.url)),airSpeedLogo(s));
});
