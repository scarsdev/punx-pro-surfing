import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HEADSHOTS,bugNeeds,bugRound,bugSide,headshotStyle} from './heat-bug-data';
import {newSurfHeat,recordHeatWave} from './surf-heat';
import {averageJudgeCards} from './surf-wave-judging';
import {SURFERS} from './surf-roster';

test('who is in a slot: a pro with a headshot of their own sheet, a grom or a career local by their initials',()=>{
 const heat=newSurfHeat('snapper',1,1,SURFERS[0].id),[me,rival]=heat.entrants;
 const pro=bugSide(heat,me);assert.equal(pro.abbr,'SLA');assert.equal(pro.flag,'us');assert.ok(pro.portrait?.url.endsWith('slater-curren.png'));
 assert.equal(bugSide(heat,rival).portrait?.url,SURFERS.find(s=>s.id===rival.surferId)!.portrait);
 const local=bugSide(heat,{...rival,name:'Cooper'});assert.equal(local.portrait,undefined);assert.equal(local.initials,'C');assert.equal(local.abbr,'COO');
 assert.equal(local.flag,'au','a local surfs for the country of their break');assert.equal(bugSide(heat,{...rival,name:'Kai'}).flag,'za');
 const grom=bugSide({field:'groms'},rival);assert.equal(grom.portrait,undefined);assert.equal(grom.initials.length,2);
});

test('a headshot fills its block: the crop scaled to the block and placed by its share of the spare sheet',()=>{
 const s=headshotStyle('/a.png',[18,90,734,420,1536,1024]);
 assert.equal(s.backgroundSize,`${(1536/734*100).toFixed(3)}% auto`);
 assert.equal(s.backgroundPosition,`${(18/(1536-734)*100).toFixed(3)}% ${(90/(1024-420)*100).toFixed(3)}%`);
 // (Every crop is the block's 7:4 and inside its sheet: nothing outside the art shows.)
 for(const [x,y,w,h,W,H] of HEADSHOTS){assert.ok(Math.abs(w/h-1.75)<.01);assert.ok(x>=0&&y>=0&&x+w<=W&&y+h<=H);}
});

test('the round as the bug names it, and what second needs for first',()=>{
 assert.deepEqual(bugRound({round:0,heat:3}),['','QF3']);assert.deepEqual(bugRound({round:2}),['','FINAL']);
 assert.deepEqual(bugRound({}),['ROUND','RD1']);assert.deepEqual(bugRound({labels:['GOAL','TAPE']}),['GOAL','TAPE']);
 const heat=newSurfHeat('snapper',1,1,SURFERS[0].id);
 assert.deepEqual(bugNeeds(heat)?.value,'—','nobody has scored');
 recordHeatWave(heat,averageJudgeCards([6,6,6,6,6]),'w1');
 const need=bugNeeds(heat)!;assert.equal(need.who,bugSide(heat,heat.entrants[1]).abbr,'second place is the rival');assert.match(need.value,/^\d+\.\d\d$|COMBO/);
 assert.equal(bugNeeds({...heat,entrants:[heat.entrants[0]]}),undefined,'alone: no chase');
});
