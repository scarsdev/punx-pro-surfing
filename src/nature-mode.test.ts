import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NATURE_MODE_STORAGE,readNatureMode,saveNatureMode} from './nature-mode';

function store(){const map=new Map<string,string>();return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);},map};}

test('nature mode is remembered, off by default, and a link can switch it for one visit',()=>{
 const s=store(),none=new URLSearchParams();
 assert.equal(readNatureMode(s,none),false);
 saveNatureMode(s,true);assert.equal(s.map.get(NATURE_MODE_STORAGE),'on');assert.equal(readNatureMode(s,none),true);
 assert.equal(readNatureMode(s,new URLSearchParams('nature=0')),false);
 saveNatureMode(s,false);assert.equal(readNatureMode(s,new URLSearchParams('nature=1')),true);
 assert.equal(s.map.get(NATURE_MODE_STORAGE),'off','the link does not overwrite the saved choice');
});

test('blocked storage never breaks the game',()=>{
 const broken={getItem:()=>{throw new Error('blocked');},setItem:()=>{throw new Error('blocked');}};
 assert.equal(readNatureMode(broken,new URLSearchParams()),false);
 assert.doesNotThrow(()=>saveNatureMode(broken,true));
 assert.equal(readNatureMode(undefined,new URLSearchParams('nature=on')),true);
});
