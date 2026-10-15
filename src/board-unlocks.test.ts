import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_UNLOCKS_KEY,UNLOCK_BOARDS,boardsDevOpen,unlockBoard,unlockedBoards} from './board-unlocks';
import {QUIVER_ORDER} from './surf-quiver';

// (user, Oct 2026: "lets have longboard, gun, step-up and fish as unlocks only. Obv as dev testting i need access to all
// for testing", then "lets define unlocks later".)
const store=(init:Record<string,string>={})=>{const m=new Map(Object.entries(init));return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},m};};
test('a player starts with only the shortboard; the fish, step-up, gun and longboard are unlocks',()=>{
 assert.deepEqual([...unlockedBoards(store())],['shortboard']);
 assert.deepEqual([...UNLOCK_BOARDS],['fish','stepup','gun','longboard']);
});
test('earned boards stay earned; the dev server has them all',()=>{
 const s=store();unlockBoard(s,'gun');unlockBoard(s,'gun');
 assert.deepEqual([...unlockedBoards(s)].sort(),['gun','shortboard']);
 assert.deepEqual([...unlockedBoards(store({[BOARD_UNLOCKS_KEY]:JSON.stringify(['fish','surfmat'])}))].sort(),['fish','shortboard'],'junk ignored');
 assert.deepEqual([...unlockedBoards(store(),true)],[...QUIVER_ORDER]);
 assert.equal(boardsDevOpen(new URLSearchParams()),false,'(tests are not a dev build)');
});
