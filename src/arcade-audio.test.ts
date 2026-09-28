import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARCADE_AUDIO,ARCADE_AUDIO_MANIFEST} from './arcade-audio';

test('arcade audio manifest maps each supplied clip to one descriptive runtime asset',()=>{
 assert.equal(ARCADE_AUDIO_MANIFEST.length,6);
 assert.equal(new Set(ARCADE_AUDIO_MANIFEST.map(item=>item.url)).size,6);
 for(const item of ARCADE_AUDIO_MANIFEST){
  const bytes=readFileSync(new URL(`../public${item.url}`,import.meta.url));
  assert.ok(bytes.length>1000,item.url);
  assert.equal(item.loop,item.slot.endsWith('theme'));
 }
 assert.equal(ARCADE_AUDIO_MANIFEST.find(item=>item.slot==='superman-air-start')?.url,ARCADE_AUDIO.supermanAir);
});
