import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {ktx2CopyUrl} from './ktx2-textures';
import {KTX2_ASSETS} from './ktx2-assets';

test('a listed model loads from its compressed copy beside it; anything else as asked',()=>{
 const listed=new Set(['/assets/props/kayak.glb','/assets/surfer-prototype/Superhero_Male_FullBody.gltf']);
 assert.equal(ktx2CopyUrl('/assets/props/kayak.glb',listed),'/assets/props/kayak.ktx2.glb');
 assert.equal(ktx2CopyUrl('http://127.0.0.1:5173/assets/props/kayak.glb?v=2',listed),'http://127.0.0.1:5173/assets/props/kayak.ktx2.glb?v=2');
 assert.equal(ktx2CopyUrl('/assets/surfer-prototype/Superhero_Male_FullBody.gltf',listed),'/assets/surfer-prototype/Superhero_Male_FullBody.ktx2.gltf');
 assert.equal(ktx2CopyUrl('/assets/props/canoe.glb',listed),'/assets/props/canoe.glb');
});

test('every listed model has its copy, and the served transcoder is three\'s own',()=>{
 const pub=new URL('../public',import.meta.url).pathname;
 for(const p of KTX2_ASSETS)assert.ok(existsSync(pub+p.replace(/\.(glb|gltf)$/,'.ktx2.$1')),`${p}: run tools/ktx2/convert.mjs`);
 // (A three upgrade must bring its transcoder along: copy examples/jsm/libs/basis to public/basis.)
 for(const f of ['basis_transcoder.js','basis_transcoder.wasm'])
  assert.ok(readFileSync(`${pub}/basis/${f}`).equals(readFileSync(new URL(`../node_modules/three/examples/jsm/libs/basis/${f}`,import.meta.url))),`public/basis/${f} matches three's`);
});
