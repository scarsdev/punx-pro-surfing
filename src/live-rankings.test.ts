import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EVENT_POINTS,newCareer,startTourEvent,nextPlayerMatch,createDrawHeat,recordCareerHeat,liveRankings,provisionalPlacings,seasonStandings,type Career,type TourEvent} from './tour-career';
import {averageJudgeCards} from './surf-wave-judging';

/** Surf the player's next heat in this event, winning (9s against 7s) or losing (5s against 8s). */
function surf(c:Career,event:TourEvent,win:boolean){
 const match=nextPlayerMatch(event,c.surferId)!,heat=createDrawHeat(event,match,c.surferId),[ours,theirs]=win?[9,7]:[5,8];
 heat.elapsed=180;heat.finished=true;
 heat.entrants.forEach((e,i)=>e.waves=[0,1].map(n=>({...averageJudgeCards(((s:number)=>[s,s,s,s,s] as const)(i?theirs:ours)),id:`${event.id}-${match.id}-${match.attempt}-${i}-${n}`,number:n+1})));
 return recordCareerHeat(c,heat,event.id,match.id);
}

test('between events the live rankings are the season standings, with movement since the event before',()=>{
 const c=newCareer('tico-navalha',2026);
 assert.ok(liveRankings(c).every(r=>r.points===0&&r.rank===0&&r.move===0&&r.alive===undefined),'nothing surfed: no ranks, no movement');
 const first=startTourEvent(c,'cloudbreak',71,false)!;surf(c,first,true);surf(c,first,true);surf(c,first,true);
 const one=liveRankings(c),season=seasonStandings(c);
 assert.deepEqual(one.map(r=>[r.id,r.points,r.rank]),season.map(r=>[r.id,r.points,r.rank]));
 assert.ok(one.every(r=>r.move===0),'after the first event there is nothing to move against');
 const second=startTourEvent(c,'jbay',83,false)!;surf(c,second,false);
 assert.ok(second.complete,'a quarterfinal loss settles the rest of the draw');
 const two=liveRankings(c),prior=new Map(one.map(r=>[r.id,r.rank]));
 for(const r of two)assert.equal(r.move,prior.get(r.id)!-r.rank,`${r.name}: places moved since the first event`);
 assert.ok(two.some(r=>r.move!==0),'someone moved');
});

test('during an event: eliminated surfers are counted at their place, surfers still in at the lowest place they can finish',()=>{
 const c=newCareer('tico-navalha',2026),event=startTourEvent(c,'cloudbreak',71,false)!;
 // Before anyone surfs: all eight are in, each guaranteed 8th.
 let live=provisionalPlacings(event);
 assert.equal(live.alive.length,8);assert.ok(Object.values(live.places).every(p=>p===8));
 assert.ok(liveRankings(c).every(r=>r.alive===true&&r.points===EVENT_POINTS[8]));
 // The player wins the quarterfinal; the other quarterfinals are surfed too.
 surf(c,event,true);live=provisionalPlacings(event);
 assert.equal(live.alive.length,4,'four through to the semifinals');
 assert.ok(live.alive.includes(c.surferId));
 for(const id of live.alive)assert.equal(live.places[id],4,'a semifinalist finishes 4th at worst');
 const out=Object.entries(live.places).filter(([id])=>!live.alive.includes(id as never)).map(([,p])=>p).sort();
 assert.deepEqual(out,[5,6,7,8],'the decided quarterfinal round places its losers 5th to 8th');
 const rows=liveRankings(c);
 assert.equal(rows.filter(r=>r.alive).length,4);assert.equal(rows.filter(r=>r.alive===false).length,4);
 assert.equal(rows.find(r=>r.id===c.surferId)!.points,EVENT_POINTS[4]);
 assert.ok(rows.every((r,i)=>i===0||rows[i-1].points>=r.points),'ranked by points');
});

test('with the opening round still to surf the player can yet finish ninth; out in it, he is counted ninth and the event is settled',()=>{
 const c=newCareer('tico-navalha',2026),event=startTourEvent(c,'cloudbreak',71)!;
 let live=provisionalPlacings(event);
 assert.equal(live.places[c.surferId],9);assert.ok(Object.entries(live.places).every(([id,p])=>id===c.surferId||p===8));
 assert.equal(liveRankings(c).find(r=>r.id===c.surferId)!.points,EVENT_POINTS[9]);
 // Through Round One, Round Two still to surf: still ninth at worst. Through both: guaranteed 8th like the rest.
 assert.equal(surf(c,event,true),'advanced');assert.equal(provisionalPlacings(event).places[c.surferId],9);
 assert.equal(surf(c,event,true),'advanced');live=provisionalPlacings(event);
 assert.equal(live.alive.length,8);assert.ok(Object.values(live.places).every(p=>p===8));
 // Out in the opening round of the next event.
 const lost=newCareer('tico-navalha',2026),second=startTourEvent(lost,'jbay',83)!;
 assert.equal(surf(lost,second,false),'event-complete');
 const done=provisionalPlacings(second);assert.deepEqual(done.alive,[]);assert.equal(done.places[lost.surferId],9);
 const rows=liveRankings(lost);assert.equal(rows.find(r=>r.id===lost.surferId)!.points,EVENT_POINTS[9]);
 assert.deepEqual(rows.map(r=>[r.id,r.points,r.rank]),seasonStandings(lost).map(r=>[r.id,r.points,r.rank]));
});
