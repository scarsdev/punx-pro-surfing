import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FREE_SURF_BOARDS,freeSurfBoardEvent,freeSurfBoardFit,freeSurfBoardFromQuery,freeSurfBoardName,freeSurfBoardOutline,freeSurfBoardStats,stepFreeSurfBoard} from './free-surf-board';
import {AUDIO_EVENTS} from './audio-allocations';
import {recommendedBoard} from './surf-quiver';

// (user, Oct 2026: "we need a board select screen after wave height select screen", "and 5 audio events".)
test('the board select runs the quiver smallest to biggest, without wrapping, and opens on the board made for the swell',()=>{
 assert.deepEqual([...FREE_SURF_BOARDS],['fish','shortboard','stepup','gun','longboard']);
 assert.equal(stepFreeSurfBoard('fish',-1),'fish');assert.equal(stepFreeSurfBoard('fish',1),'shortboard');assert.equal(stepFreeSurfBoard('longboard',1),'longboard');
 assert.deepEqual([2,3,4,5,6].map(recommendedBoard),['fish','shortboard','stepup','gun','gun']);
 for(const h of [2,3,4,5,6])assert.equal(freeSurfBoardFit(recommendedBoard(h),h),'made');
 assert.equal(freeSurfBoardFit('shortboard',6),'small');assert.equal(freeSurfBoardFit('gun',2),'big');
 assert.equal(freeSurfBoardName('stepup'),`STEP-UP 6'4"`);assert.equal(freeSurfBoardName('gun',6),`GUN 7'2"`);assert.equal(freeSurfBoardName('gun',5),`GUN 6'8"`);
 assert.equal(freeSurfBoardFromQuery(new URLSearchParams('board=stepup')),'stepup');assert.equal(freeSurfBoardFromQuery(new URLSearchParams('board=surfmat')),undefined);
});
test('five board calls you can assign, one for each board',()=>{
 const events=FREE_SURF_BOARDS.map(id=>AUDIO_EVENTS.find(e=>e.id===freeSurfBoardEvent(id)));
 assert.equal(events.filter(Boolean).length,5);
 for(const e of events)assert.ok(e&&e.category==='Menus & buttons'&&/Silent until/.test(e.note??''),e?.id);
 assert.equal(new Set(events.map(e=>e!.name)).size,5);
});
test('the bars and the drawn board follow the board and the swell',()=>{
 for(const id of FREE_SURF_BOARDS)for(const h of [2,4,6]){const s=freeSurfBoardStats(id,h);for(const v of Object.values(s))assert.ok(v>0&&v<=1,`${id} ${h}`);}
 assert.ok(freeSurfBoardStats('fish',3).spin>freeSurfBoardStats('gun',5).spin,'the fish spins most');
 assert.ok(freeSurfBoardStats('gun',6).drive>freeSurfBoardStats('fish',3).drive,'the gun drives most');
 assert.ok(freeSurfBoardStats('shortboard',6).drive<freeSurfBoardStats('shortboard',4).drive,'a shortboard in 6 m shows its lost drive');
 const span=(d:string)=>{const xs=[...d.matchAll(/[ML](-?[\d.]+) /g)].map(m=>+m[1]);return Math.max(...xs)-Math.min(...xs);};
 assert.ok(span(freeSurfBoardOutline('gun',6).outline)>span(freeSurfBoardOutline('stepup',4).outline)&&span(freeSurfBoardOutline('stepup',4).outline)>span(freeSurfBoardOutline('fish',2).outline),'drawn at their lengths');
 assert.ok(span(freeSurfBoardOutline('gun',6).outline)>span(freeSurfBoardOutline('gun',5).outline),'the gun longer in a bigger swell');
 for(const id of FREE_SURF_BOARDS)assert.ok(!/NaN/.test(freeSurfBoardOutline(id,4).outline+freeSurfBoardOutline(id,4).fins),id);
});
