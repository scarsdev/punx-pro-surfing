import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_CONFIG,breakPosition,breakProgress,breakRideEnd,breakShapeVersion,breakShoreZ,closeoutSections,createBreakProfile,setBreakLandEnd,setBreakShoreline,type BreakId} from './break-profile';
import {SHOREBREAK} from './break-pacing';
import {LANDFALL,ridingDefaults,sampleTravellingWave,waveLandfall,waveLifecycle,type WaveSettings} from './wave';

// Waimea's ride ran ~100 m past where its line meets the real beach: the
// shorebreak broke on across the dry sand and the rider surfed it (the player, Oct 2026).
test('a land end moves the shorebreak dump to just before the sand',()=>{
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

test('the shoreline reads where the sand begins, nothing where there is none',()=>{
 const p=createBreakProfile('waimea' as BreakId,1),version=breakShapeVersion(p);
 assert.equal(breakShoreZ(p,100),Infinity);
 setBreakShoreline(p,{x0:0,step:4,z:Float32Array.from([200,204,Infinity,210])});
 assert.ok(breakShapeVersion(p)>version,'the wave rebuilds its sections');
 assert.equal(breakShoreZ(p,2),202);
 assert.equal(breakShoreZ(p,6),Infinity,'no sand beside a gap');
 assert.equal(breakShoreZ(p,-1),Infinity);assert.equal(breakShoreZ(p,40),Infinity);
 setBreakShoreline(p,undefined);assert.equal(breakShoreZ(p,2),Infinity);
});

// The player (Oct 2026): once it hits the beach the wave loses all its power.
test('the wave keeps its power until it reaches the sand, then dies there, never to NaN',()=>{
 const p=createBreakProfile('waimea' as BreakId,1),s={...ridingDefaults,profile:p} as WaveSettings;
 const x=200,early=40/(s.waveSpeed/3.6)+29/s.speed+8,z=waveLifecycle(early,s).z;
 const before=sampleTravellingWave(x,2/7,early,s)[1];
 // Sand well inshore of the wave now: still a full wave.
 setBreakShoreline(p,{x0:0,step:4,z:new Float32Array(200).fill(z+120)});
 assert.equal(waveLandfall(x,early,s),0);
 assert.ok(Math.abs(sampleTravellingWave(x,2/7,early,s)[1]-before)<1e-9);
 // The wave's front has reached the sand: gone, down to a few centimetres.
 setBreakShoreline(p,{x0:0,step:4,z:new Float32Array(200).fill(z+LANDFALL.lead-LANDFALL.after-1)});
 assert.equal(waveLandfall(x,early,s),1);
 const crest=sampleTravellingWave(x,2/7,early,s)[1];
 assert.ok(Math.abs(crest)<Math.abs(before)*.1+.3,`dead on the beach (${crest.toFixed(2)} vs ${before.toFixed(2)})`);
 for(let t=early-6;t<early+30;t+=3)for(const u of [0,.1,1/7,.2,2/7,3/7,.6,1])
  assert.ok(sampleTravellingWave(x,u,t,s).every(Number.isFinite),`finite at u ${u} t ${t}`);
 setBreakShoreline(p,undefined);
});

test('a land end at or past the ride\'s own end changes nothing',()=>{
 const p=createBreakProfile('pipeline' as BreakId,1),version=breakShapeVersion(p);
 setBreakLandEnd(p,1);setBreakLandEnd(p,1.2);setBreakLandEnd(p,Number.NaN);
 assert.equal(breakRideEnd(p),1);assert.equal(breakShapeVersion(p),version);
 assert.ok(breakPosition(p,breakRideEnd(p))>0);
});
