import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,statSync} from 'node:fs';
import {MENU_LOOP_IDS,MENU_LOOP_SETS,menuLoopSources,pickMenuLoop,type MenuLoopSet} from './menu-loop-backdrop';
import {MENU_LOOP_SCENES} from './menu-loops/scenes';

const memory=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};};

test('every screen set offers at least one loop, without duplicates',()=>{
 for(const [set,ids] of Object.entries(MENU_LOOP_SETS)){
  assert.ok(ids.length>0,set);
  assert.equal(new Set(ids).size,ids.length,set);
 }
});

test('a screen never shows the same loop twice in a row when it has a choice',()=>{
 const storage=memory();
 for(const set of Object.keys(MENU_LOOP_SETS) as MenuLoopSet[]){
  if(MENU_LOOP_SETS[set].length<2)continue;
  let last=pickMenuLoop(set,()=>0,storage,undefined);
  for(let i=0;i<20;i++){const next=pickMenuLoop(set,()=>(i*.37)%1,storage,undefined);assert.notEqual(next,last,set);last=next;}
 }
});

test('a screen plays every loop in its set before any comes round again',()=>{
 for(const set of Object.keys(MENU_LOOP_SETS) as MenuLoopSet[]){
  const storage=memory(),ids=MENU_LOOP_SETS[set] as readonly string[];let k=0;
  for(let round=0;round<3;round++){
   const seen=new Set<string>();for(let i=0;i<ids.length;i++)seen.add(pickMenuLoop(set,()=>((k++)*.618)%1,storage,undefined));
   assert.equal(seen.size,ids.length,`${set} round ${round}`);
  }
 }
});

test('picks stay inside the screen set',()=>{
 for(const set of Object.keys(MENU_LOOP_SETS) as MenuLoopSet[])for(const r of [0,.5,.999999])
  assert.ok((MENU_LOOP_SETS[set] as readonly string[]).includes(pickMenuLoop(set,()=>r,memory(),undefined)));
});

test('every loop a screen can show has an authored scene and a small published video',()=>{
 // Backgrounds must stay light to download: one loop per screen visit.
 // (1080p since Oct 2026: at 1024x576 the user's screen showed them blurred; ~5 MB each, the user's choice.)
 const budget=8*1024*1024;
 for(const id of MENU_LOOP_IDS){
  assert.ok(id in MENU_LOOP_SCENES,`${id} has no scene in src/menu-loops/scenes/index.ts`);
  const {video,poster}=menuLoopSources(id);
  for(const url of [video,poster]){
   const file=new URL(`../public${url}`,import.meta.url);
   assert.ok(existsSync(file),`${url} is not published (node tools/menu-loops/capture.mjs ${id})`);
  }
  assert.ok(statSync(new URL(`../public${video}`,import.meta.url)).size<=budget,`${video} is over the ${budget/1024/1024} MB budget`);
 }
});

test('the title screen plays only top-down water loops, which take its type under their surface',async()=>{
 const {MENU_LOOP_SETS:sets,SUBMERGED_LOOPS}=await import('./menu-loop-backdrop');
 assert.ok(sets.title.length>=2);
 for(const id of sets.title)assert.ok(SUBMERGED_LOOPS.has(id),id);
});
