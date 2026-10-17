import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';

const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const {codepoints}=JSON.parse(read('public/fonts/menu/subset.json')) as {codepoints:number[]};
const kept=new Set(codepoints);

test('every character the menus write is in the bundled font subsets (re-run tools/fonts/subset-menu-fonts.py when adding Japanese)',()=>{
 // (The same files the subsetter scans; the menu music titles come from the user's library and fall back to system fonts.)
 for(const file of ['src/game-front-end.ts','src/tour-results.ts','src/live-rankings.ts','src/surf-roster.ts','src/break-profile.ts','src/free-surf-chart.ts','src/free-surf-height-modal.ts','src/player-select.ts','src/ride-finish-hud.ts','src/heat-wave-ledger.ts','src/ride-finish.css']){
  const missing=[...new Set([...read(file)].filter(c=>c.codePointAt(0)!>0x7e&&/\p{L}|\p{P}|\p{S}/u.test(c)&&!kept.has(c.codePointAt(0)!)))];
  assert.deepEqual(missing,[],`${file}: ${missing.join(' ')}`);
 }
});

test('the menu fonts are bundled, small, and declared only by the menus\' stylesheet',()=>{
 const css=read('src/front-menus.css');
 for(const name of ['michroma-400','zen-kaku-gothic-new-400','zen-kaku-gothic-new-500','zen-kaku-gothic-new-700']){
  assert.ok(css.includes(`/fonts/menu/${name}.woff2`),name);
  assert.ok(statSync(new URL(`../public/fonts/menu/${name}.woff2`,import.meta.url)).size<120*1024,`${name} stays a small subset`);
 }
 assert.ok(!/fonts\.googleapis/.test(read('src/game-front-end.ts')+read('src/tour-results.ts')+read('src/submerged-type.ts')),'no font CDN');
});
