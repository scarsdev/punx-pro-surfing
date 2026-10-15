import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_UNLOCKS,BOARD_UNLOCKS_KEY,boardsDevOpen,readBoardProgress,unlockedBoards,type BoardProgress} from './board-unlocks';
import {QUIVER_ORDER} from './surf-quiver';

// (user, Oct 2026: "lets have longboard, gun, step-up and fish as unlocks only. Obv as dev testting i need access to all
// for testing".)
const store=(init:Record<string,string>={})=>{const m=new Map(Object.entries(init));return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},m};};
test('a new player has only the shortboard; the others are earned, each with how to earn it',()=>{
 assert.deepEqual([...unlockedBoards(store())],['shortboard']);
 assert.deepEqual(readBoardProgress(store()),{heatWins:0,challengerPodium:false,challengerWin:false,tourWin:false});
 for(const id of QUIVER_ORDER)if(id!=='shortboard')assert.ok(BOARD_UNLOCKS[id].how.length>8,id);
 const p=(o:Partial<BoardProgress>):BoardProgress=>({heatWins:0,challengerPodium:false,challengerWin:false,tourWin:false,...o});
 const open=(o:Partial<BoardProgress>)=>QUIVER_ORDER.filter(id=>BOARD_UNLOCKS[id].open(p(o)));
 assert.deepEqual(open({heatWins:1}),['fish','shortboard']);
 assert.deepEqual(open({heatWins:3,challengerPodium:true}),['fish','shortboard','stepup']);
 assert.deepEqual(open({heatWins:3,challengerPodium:true,challengerWin:true}),['fish','shortboard','stepup','gun']);
 assert.deepEqual(open({heatWins:9,challengerPodium:true,challengerWin:true,tourWin:true}),[...QUIVER_ORDER]);
});
test('earned boards stay earned; the dev server has them all',()=>{
 const s=store({[BOARD_UNLOCKS_KEY]:JSON.stringify(['fish','gun','surfmat'])});
 assert.deepEqual([...unlockedBoards(s)].sort(),['fish','gun','shortboard']);
 assert.deepEqual(JSON.parse(s.m.get(BOARD_UNLOCKS_KEY)!).sort(),['fish','gun','shortboard'],'saved back, junk dropped');
 assert.deepEqual([...unlockedBoards(store(),true)],[...QUIVER_ORDER]);
 assert.equal(boardsDevOpen(new URLSearchParams()),false,'(tests are not a dev build)');
});
