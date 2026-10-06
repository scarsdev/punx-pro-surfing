import {isInitialBreak} from './initial-breaks';
import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS} from './break-profile';
import {FREE_SURF_PREVIEW_IDS,freeSurfPreviewKind,freeSurfPreviewSource} from './free-surf-atlas-preview';

test('animated Free Surf preview maps every destination to a real source and renderer',()=>{
 assert.deepEqual(FREE_SURF_PREVIEW_IDS,[...BREAK_IDS,'wave-pool']);
 for(const id of FREE_SURF_PREVIEW_IDS){
  // (The initial breaks' illustrated layouts gave way to real aerials: atlas-initial-aerial.ts.)
  assert.match(freeSurfPreviewSource(id),/^\/assets\//,id);
  assert.equal(freeSurfPreviewKind(id),id==='snapper'?'snapper-candidate':id==='wave-pool'?'wave-pool':'atlas',id);
 }
 assert.match(freeSurfPreviewSource('snapper'),/snapper-aerial-calm-v1\.png$/);
 assert.match(freeSurfPreviewSource('wave-pool'),/wave-pool-california-satellite-v1\.png$/);
});
