import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,createBreakProfile,breakPosition,sampleBreak} from './break-profile';
import {entryZone,entryZones,validEntryZoneId} from './surf-entry-zones';

test('Atlas entry dots are stable shared profile coordinates with distinct section choices',()=>{
 for(const id of BREAK_IDS){
  const profile=createBreakProfile(id,7),zones=entryZones(profile);
  assert.deepEqual(zones.map(zone=>zone.id),['peak','runner','shoulder'],id);
  assert.ok(zones[0].x<zones[1].x&&zones[1].x<zones[2].x,`${id} zones move along the break`);
  for(const zone of zones){
   assert.equal(zone.x,breakPosition(profile,zone.progress),`${id}/${zone.id} uses the profile x`);
   assert.equal(zone.section,sampleBreak(profile,zone.progress).label,`${id}/${zone.id} reports the actual section`);
   assert.ok(zone.paddleU>.17&&zone.paddleU<.27);
  }
 }
});

test('selected Atlas zone survives a retry and invalid break changes fall back to the opening peak',()=>{
 const profile=createBreakProfile('jbay',13),chosen=entryZone(profile,'shoulder');
 assert.equal(chosen.id,'shoulder');assert.equal(validEntryZoneId(profile,chosen.id),'shoulder');
 assert.equal(validEntryZoneId(profile,'unknown' as never),'peak');
 const retry=entryZone(profile,chosen.id);assert.deepEqual({id:retry.id,x:retry.x,progress:retry.progress},{id:chosen.id,x:chosen.x,progress:chosen.progress});
});
