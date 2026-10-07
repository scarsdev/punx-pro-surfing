import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_CONFIG,LAND_END_FADE,LAND_END_FLOOR,breakPosition,breakProgress,breakRideEnd,breakShapeVersion,closeoutSections,createBreakProfile,sampleBreak,setBreakLandEnd,type BreakId} from './break-profile';
import {SHOREBREAK} from './break-pacing';
import {ridingDefaults,sampleTravellingWave,type WaveSettings} from './wave';

// Waimea's ride ran ~100 m past where its line meets the real beach: the
// shorebreak broke on across the dry sand and the rider surfed it (the player, Oct 2026).
test('a land end moves the shorebreak dump before the sand and ends the ride there',()=>{
 const p=createBreakProfile('waimea' as BreakId,1),len=BREAK_CONFIG.waimea.length;
 const own=closeoutSections(p)[0].start;
 assert.equal(breakRideEnd(p),1);
 const land=breakProgress(p,340);setBreakLandEnd(p,land);
 assert.equal(breakRideEnd(p),land);
 const dump=closeoutSections(p)[0].start;
 assert.ok(Math.abs(dump-(land-SHOREBREAK.dump/len))<1e-9,'dumps the same distance before the sand');
 assert.ok(dump<own);
 setBreakLandEnd(p,undefined);
 assert.equal(breakRideEnd(p),1);assert.equal(closeoutSections(p)[0].start,own,'cleared, its own end again');
});

test('past the land end the wave dies on the beach, and never samples to NaN',()=>{
 const p=createBreakProfile('waimea' as BreakId,1),s={...ridingDefaults,profile:p} as WaveSettings,landX=340;
 const before=sampleBreak(p,breakProgress(p,landX-30)).height;
 const version=breakShapeVersion(p);setBreakLandEnd(p,breakProgress(p,landX));
 assert.ok(breakShapeVersion(p)>version,'the wave rebuilds its sections');
 const past=sampleBreak(p,breakProgress(p,landX+LAND_END_FADE+4)).height;
 assert.ok(past<=before*LAND_END_FLOOR*1.6,`flattened (${past.toFixed(3)} of ${before.toFixed(3)})`);
 assert.ok(sampleBreak(p,breakProgress(p,landX-30)).height>before*.5,'the ride before the sand keeps its wave');
 for(let t=20;t<80;t+=4)for(let x=landX-20;x<=landX+120;x+=8)for(const u of [0,.1,1/7,.2,2/7,3/7,.6,1])
  assert.ok(sampleTravellingWave(x,u,t,s).every(Number.isFinite),`finite at x ${x} u ${u} t ${t}`);
 setBreakLandEnd(p,undefined);
});

test('a land end at or past the ride\'s own end changes nothing',()=>{
 const p=createBreakProfile('pipeline' as BreakId,1),version=breakShapeVersion(p);
 setBreakLandEnd(p,1);setBreakLandEnd(p,1.2);setBreakLandEnd(p,Number.NaN);
 assert.equal(breakRideEnd(p),1);assert.equal(breakShapeVersion(p),version);
 assert.ok(breakPosition(p,breakRideEnd(p))>0);
});
