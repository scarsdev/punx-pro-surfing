import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS} from './break-profile';
import {seabedKind} from './reef-topography';
import {NEUTRAL_CORAL,SEABED_CORAL,seabedCoral} from './seabed-coral';
import {createBreakEnvironment} from './break-environment';
import {createReefUniforms} from './reef-optics';

test('every coral break has its own reef, and Teahupoʻo keeps the one the user approved',()=>{
 const coral=BREAK_IDS.filter(id=>seabedKind(id)===2);
 for(const id of coral)assert.ok(SEABED_CORAL[id],`${id} has a reef`);
 assert.deepEqual(seabedCoral('teahupoo'),NEUTRAL_CORAL);
 const offsets=coral.map(id=>seabedCoral(id)[0]);
 assert.equal(new Set(offsets).size,offsets.length,'no two breaks share a reef pattern (one put the same sand patch at every paddle-in)');
 for(const id of ['sunset','pipeline','waimea'] as const)assert.ok(seabedCoral(id)[2]>.5,`${id}: Oʻahu basalt lava reef`);
 for(const id of coral.filter(id=>!['sunset','pipeline','waimea'].includes(id)))assert.equal(seabedCoral(id)[2],0,`${id}: no lava`);
 assert.ok(seabedCoral('nias')[3]>seabedCoral('cloudbreak')[3],'Nias: the uplifted, mostly dead platform');
 assert.ok(seabedCoral('temae')[1]>seabedCoral('pipeline')[1],'Temae: a sandy lagoon reef');
 assert.deepEqual(seabedCoral('snapper'),NEUTRAL_CORAL);assert.deepEqual(seabedCoral(undefined),NEUTRAL_CORAL);
});

test('the reef reaches the water shaders when the break changes',()=>{
 const env=createBreakEnvironment(),wave=createReefUniforms();env.bind(wave);
 for(const id of ['pipeline','nias','teahupoo'] as const){env.configure(id);assert.deepEqual(wave.reefCoral.value.toArray(),[...seabedCoral(id)]);}
 env.dispose();
});
