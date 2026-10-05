import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seabedGLSL,SEABED_BOULDER,SEABED_MIXED,SEABED_MIXED_ROCK,SEABED_ROCK} from './seabed-glsl';
import {clearwaterWaterGLSL} from './clearwater-optics';
import {reefOpticsDeclarations,reefOpticsFragment} from './reef-optics';
import {INITIAL_BREAKS} from './initial-breaks';
import {seabedKind} from './reef-topography';

test('boulder and sand-and-rock codes sit inside the rock band, apart from rock itself',()=>{
 for(const k of [SEABED_BOULDER,SEABED_ROCK,SEABED_MIXED])assert(k>.5&&k<1.5);
 assert(SEABED_BOULDER<.85&&SEABED_MIXED>1.15&&SEABED_ROCK>.85&&SEABED_ROCK<1.15);
});
test('both water models draw the new seabeds, and the shared code is included once per shader',()=>{
 for(const src of [clearwaterWaterGLSL,reefOpticsDeclarations+reefOpticsFragment])assert.match(src,/#ifndef SEABED_GLSL/);
 assert.match(clearwaterWaterGLSL,/seabedBoulders\(/);assert.match(clearwaterWaterGLSL,/seabedRockAndSand\(/);
 assert.match(reefOpticsFragment,/seabedBoulders\(/);assert.match(reefOpticsFragment,/seabedRockAndSand\(/);
 assert.match(seabedGLSL,/#endif\s*$/);
});
test('seabeds by break: tropical reef, sand, J-Bay rock with sand patches, Lowers cobbled boulders',()=>{
 for(const id of ['teahupoo','cloudbreak','hts','nias','macaronis','g-land','temae','sunset','pipeline','waimea','desert-point'] as const)assert.equal(seabedKind(id),2,id);
 for(const id of ['snapper','wave-pool','duranbah','skeleton-bay'] as const)assert.equal(seabedKind(id),0,id);
 assert.equal(seabedKind('jbay'),SEABED_MIXED);assert.equal(seabedKind('lowers'),SEABED_BOULDER);
 // Hawaiian reefs keep their lava-rock depth; only the look changes.
 for(const id of ['sunset','pipeline','waimea'] as const)assert.equal(INITIAL_BREAKS[id].bankDepth,30);
});
// The user (2026-10-05): J-Bay is golden sand with rock patches, so sand now leads (was 65% rock).
test('J-Bay is about 45% rock patches in 55% golden sand',()=>{
 // Sand fills where a mean-.5, spread-.1 noise falls below .5-.1z.
 const z=Math.log(SEABED_MIXED_ROCK/(1-SEABED_MIXED_ROCK))/1.702,t=.5-.1*z;
 const phi=(x:number)=>.5*(1+Math.tanh(.7979*(x+.044715*x**3))); // normal CDF
 assert(Math.abs(phi((t-.5)/.1)-.55)<.02);
 assert.match(seabedGLSL,/const float SEABED_MIXED_Z=-?0\.\d{4};/);
});

test('seabed GLSL avoids GLSL ES 3 reserved words (the gate cannot compile shaders)',()=>{
 // "patch" slipped through once and broke every water shader at load.
 for(const word of ['patch','sample','input','output','filter','active','common','partition','resource','superp','half','fixed','cast','namespace','using'])
  assert.doesNotMatch(seabedGLSL,new RegExp(`\\b${word}\\b`),word);
});
