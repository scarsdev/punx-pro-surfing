import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {WATER_MODELS} from './clearwater-spectrum';
import {WATER_ART_PREVIEWS,WATER_MODEL_PREVIEWS,waterCost,type WaterLookPreview} from './water-look-previews';

const onDisk=(p:WaterLookPreview)=>existsSync(new URL(`../public${p.still}`,import.meta.url));
/** The Water Art row's values: main.ts's water art select. */
const artValues=()=>{const html=/<select id="water-art">(.*?)<\/select>/.exec(readFileSync(new URL('./main.ts',import.meta.url),'utf8'))?.[1]??'';return [...html.matchAll(/value="(\d+)"/g)].map(m=>Number(m[1]));};

test('every water model has a still on disk, a look and its measured cost',()=>{
 for(const m of WATER_MODELS){const p=WATER_MODEL_PREVIEWS[m];assert.ok(p,`model ${m}`);assert.ok(onDisk(p),`${p.still} missing`);assert.ok(p.look&&p.adds&&Number.isFinite(p.extraMs),`model ${m} needs a look, what it adds and its measured cost`);}
});

test('every Water Art choice the menu offers has a still on disk, a look and a measured cost',()=>{
 // (Six since V6 · Reef, reef-look.ts.)
 const values=artValues();assert.equal(values.length,6,'main.ts water art select read');
 assert.deepEqual(Object.keys(WATER_ART_PREVIEWS).map(Number).sort(),[...values].sort());
 for(const v of values){const p=WATER_ART_PREVIEWS[v];assert.ok(onDisk(p),`${p.still} missing`);assert.ok(p.look&&p.adds&&Number.isFinite(p.extraMs),`art ${v} needs a look, what it adds and its measured cost`);}
});

test('each set measures against one cheapest choice, and its labels follow the extra time',()=>{
 for(const set of [Object.values(WATER_MODEL_PREVIEWS),Object.values(WATER_ART_PREVIEWS)]){
  assert.equal(set.filter(p=>p.base).length,1,'one baseline');
  for(const p of set){assert.ok(p.extraMs>=0);assert.equal(p.cost,waterCost(p.extraMs));}
 }
 assert.equal(waterCost(0),'Light');assert.equal(waterCost(3),'Medium');assert.equal(waterCost(8),'Heavy');
});
