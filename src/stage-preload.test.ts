import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {beatStage,clearStageReady,holdStage,markStageReady,nextSlateKind,onStageReady,onStageRelease,otherSlateKind,readHandoff,releaseStage,stage,stageAlive,stageIsReady,stageSearch,writeHandoff} from './stage-preload';
import {SPONSORS,PRESENTING_SPONSOR} from './sponsors';
import {MENU_LOOP_SETS} from './menu-loop-backdrop';

const memory=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}};};

test('the sponsor slates take turns: presented by, then brought to you by our sponsors',()=>{
 const s=memory();
 assert.deepEqual([1,2,3,4].map(()=>nextSlateKind(s)),['presented','brought','presented','brought']);
 assert.equal(otherSlateKind('presented'),'brought');
});

test('the menu and the game page agree on the stage by its query, whatever the origin',()=>{
 const url='/?graphics=4&break=pipeline&mode=freesurf&height=4&preload=1';
 assert.equal(stageSearch(url,'http://127.0.0.1:5190'),stageSearch('http://localhost:5198'+url));
});

test('the menu waits only while a prerendered stage is beating, and goes once it says ready',()=>{
 const s=memory(),search='?break=pipeline&preload=1';
 assert.equal(stageAlive(search,s),false,'nothing prerendered');
 beatStage(search,s,1000);
 assert.equal(stageAlive(search,s,1500),true);assert.equal(stageAlive(search,s,3000),false,'a dropped prerender stops beating');
 assert.equal(stageAlive('?break=sunset&preload=1',s,1500),false,'another stage');
 assert.equal(stageIsReady(search,s),false);
 markStageReady(search,s);assert.equal(stageIsReady(search,s),true);
 clearStageReady(s);assert.equal(stageIsReady(search,s),false);assert.equal(stageAlive(search,s,1500),false);
});

test('the slate handoff is read only by its own stage, and only fresh',()=>{
 const s=memory(),h={kind:'presented' as const,loop:'cobalt-cove',search:'?break=pipeline&preload=1',label:'PIPELINE · HAWAII',detail:'FREE SURF · 4 M',at:10_000};
 writeHandoff(h,s);
 assert.deepEqual(readHandoff(h.search,s,20_000),h);
 assert.equal(readHandoff('?break=sunset',s,20_000),undefined);
 assert.equal(readHandoff(h.search,s,80_000),undefined,'stale after a minute');
});

test('a held stage tells its listeners when it is ready and when it is released',()=>{
 let ready=0,released=0;
 holdStage();assert.equal(stage.held,true);
 onStageReady(()=>ready++);onStageRelease(()=>released++);
 markStageReady('?x',memory());markStageReady('?x',memory());
 assert.equal(ready,1,'once');onStageReady(()=>ready++);assert.equal(ready,2,'late listeners run at once');
 releaseStage();releaseStage();assert.equal(released,1);assert.equal(stage.held,false);
});

test('the sponsor logos are published, and the slate has its own loops',()=>{
 for(const s of SPONSORS)for(const src of [s.lockup,s.mark])assert.ok(existsSync(new URL(`../public${src}`,import.meta.url)),src);
 assert.ok(SPONSORS.includes(PRESENTING_SPONSOR));
 assert.ok(MENU_LOOP_SETS.sponsor.length>=3);
});
