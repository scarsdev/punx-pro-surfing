import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {GAME_CREDITS,creditRows} from './game-credits';

const names=GAME_CREDITS.flatMap(g=>g.credits.map(c=>c.name.toLowerCase()));
test('the credits carry the attributions the licences ask for, word for word',()=>{
 const text=JSON.stringify(GAME_CREDITS);
 assert.match(text,/© OpenStreetMap contributors/);assert.match(text,/Contains modified Copernicus Sentinel data/);
 assert.match(text,/DLR e\.V\. 2010-2014/);assert.match(text,/Airbus Defence and Space GmbH 2014-2018/);
 for(const g of GAME_CREDITS)for(const c of g.credits)assert.ok(c.name&&c.by&&c.licence&&c.use,`${c.name}: who, terms and use`);
 assert.equal(new Set(names).size,names.length,'nothing credited twice');
});
test('every third-party notice kept in the repo has its line in the credits',()=>{
 // (The fonts' notices name their typefaces inside; Mulberry32 is public domain, part of ShoreBreak.)
 const notices=readdirSync(new URL('../THIRD_PARTY_NOTICES/',import.meta.url)).filter(f=>f.endsWith('.md')&&!f.includes('fonts')).map(f=>f.slice(0,-3).toLowerCase().replace('-',' '));
 for(const n of notices)assert.ok(names.some(c=>c.replace('-',' ').includes(n)),`${n} is credited`);
 for(const file of ['menu-fonts.md','brush-menu-fonts.md','collectible-fonts.md']){
  const text=readFileSync(new URL(`../THIRD_PARTY_NOTICES/${file}`,import.meta.url),'utf8');
  for(const face of text.matchAll(/^## (?!.*licence)(.+)$/gm))assert.ok(names.some(c=>face[1].toLowerCase().startsWith(c)),`${face[1]} is credited`);
 }
});
test('the credits tab: a heading per group and a row to highlight per credit',()=>{
 const rows=creditRows();
 assert.equal(rows.filter(r=>r.kind==='section').length,GAME_CREDITS.length);assert.equal(rows.filter(r=>r.kind==='action').length,names.length);
 assert.equal(new Set(rows.map(r=>r.id).filter(Boolean)).size,names.length);
});
