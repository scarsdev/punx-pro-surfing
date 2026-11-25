import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHALLENGER_CPU_DIFFICULTY,EVENT_POINTS,newCareer,startTourEvent,nextPlayerMatch,createDrawHeat,recordCareerHeat,eventPlacings,seasonStandings,tourStatus,readCareer,writeCareer,careerKey,saveFinishedCareerHeat,roundLabel,rivalName,matchSeed,WILDCARDS,type Career,type TourEvent} from './tour-career';
import {averageJudgeCards} from './surf-wave-judging';
import {POOL_RUNS,advanceSurfHeat,enableHeatPriority,heatStandings,recordHeatWave,restoreSurfHeat,simulateOpponentWave} from './surf-heat';
import {GROM_FIELD,SURFER_IDS,isSurferId,surferProfile} from './surf-roster';
function storage(){const values=new Map<string,string>();return {values,getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};}
function finish(c:Career,event:TourEvent,ours=9,theirs=7){
 const match=nextPlayerMatch(event,c.surferId)!,heat=createDrawHeat(event,match,c.surferId);
 heat.elapsed=180;heat.finished=true;
 heat.entrants.forEach((e,i)=>e.waves=[0,1].map(n=>({...averageJudgeCards([i?theirs:ours,i?theirs:ours,i?theirs:ours,i?theirs:ours,i?theirs:ours]),id:`${event.id}-${match.id}-${match.attempt}-${i}-${n}`,number:n+1})));
 return {heat,match,result:recordCareerHeat(c,heat,event.id,match.id)};
}
function scoredHeat(event:TourEvent,match:TourEvent['matches'][number],first:number[],second:number[]){
 const heat=createDrawHeat(event,match,match.surfers[0]);heat.elapsed=180;heat.finished=true;
 const waves=(scores:number[],side:string)=>scores.map((score,number)=>({...averageJudgeCards([score,score,score,score,score]),id:`${event.id}-${match.id}-${side}-${number}`,number:number+1}));
 heat.entrants[0].waves=waves(first,'a');heat.entrants[1].waves=waves(second,'b');return heat;
}
function syntheticCompleteEvent(c:Career,breakId:Parameters<typeof startTourEvent>[1]='cloudbreak'){
 const event=startTourEvent(c,breakId,700)!;
 const qfs=event.matches.slice(0,4),qfWinners=qfs.map(match=>match.surfers[1]);
 // Two QF losers tie on total and best wave; roster order must settle them.
 [[9,9],[9,9],[10,7],[9,8]].forEach((scores,index)=>{const match=qfs[index];match.heat=scoredHeat(event,match,scores,[10,10]);match.winner=qfWinners[index];});
 const semis=event.matches.slice(4,6),semiWinners=[qfWinners[0],qfWinners[2]];
 semis[0].surfers=[qfWinners[0],qfWinners[1]];semis[0].heat=scoredHeat(event,semis[0],[8,8],[8,8]);semis[0].winner=semiWinners[0];
 semis[1].surfers=[qfWinners[2],qfWinners[3]];semis[1].heat=scoredHeat(event,semis[1],[8,8],[8,8]);semis[1].winner=semiWinners[1];
 const final=event.matches[6];final.surfers=semiWinners;final.heat=scoredHeat(event,final,[9,9],[8,8]);final.winner=semiWinners[0];event.complete=true;return event;
}
test('three real heat wins advance through distinct opponents to an event title and one points award',()=>{
 const c=newCareer('tico-navalha',2026),e=startTourEvent(c,'cloudbreak',71,false)!;
 assert.equal(nextPlayerMatch(e,c.surferId)?.round,0);assert.equal(seasonStandings(c).every(r=>r.points===0&&r.rank===0),true);
 const q=finish(c,e);assert.equal(q.result,'advanced');assert.equal(nextPlayerMatch(e,c.surferId)?.round,1);assert.equal(e.matches.filter(m=>m.winner).length,4);
 assert.equal(recordCareerHeat(c,q.heat,e.id,q.match.id),'duplicate');assert.equal(c.heats.length,1);
 finish(c,e);assert.equal(nextPlayerMatch(e,c.surferId)?.round,2);
 finish(c,e);assert(e.complete);assert.equal(eventPlacings(e)[c.surferId],1);
 const row=seasonStandings(c).find(r=>r.id===c.surferId)!;assert.equal(row.points,1000);assert.equal(row.wins,1);assert.equal(row.events,1);
 const places=eventPlacings(e);assert.equal(Object.keys(places).length,8);assert.deepEqual(Object.values(places).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);
});
test('quarterfinal, semifinal and final defeats complete the CPU draw and award correct event placements',()=>{
 for(const [wins,lowest,highest] of [[0,5,8],[1,3,4],[2,2,2]]){
  const c=newCareer('bluey-finnegan'),e=startTourEvent(c,'jbay',83,false)!;
  for(let i=0;i<wins;i++)finish(c,e);
  assert.equal(finish(c,e,6,9).result,'event-complete');assert(e.matches.every(m=>m.winner));
  const placement=eventPlacings(e)[c.surferId]!;assert.ok(placement>=lowest&&placement<=highest);
  assert.equal(seasonStandings(c).find(r=>r.id===c.surferId)?.points,EVENT_POINTS[placement]);
 }
});
test('completed draws assign unique places using heat total, best wave, then roster order',()=>{
 const c=newCareer('cletus-rawlins'),event=syntheticCompleteEvent(c),places=eventPlacings(event);
 assert.deepEqual(Object.values(places).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);
 assert.equal(places['spike-dooley'],1);assert.equal(places['gaz-feral'],2);
 assert.equal(places['makoa-grimes'],3);assert.equal(places['bluey-finnegan'],4);
 assert.equal(places['cletus-rawlins'],5);assert.equal(places['tico-navalha'],6);
 assert.equal(places['dazza-muldoon'],7);assert.equal(places['earl-tibbs'],8);
 assert.equal(EVENT_POINTS[1],1000);assert.equal(EVENT_POINTS[2],400);assert.equal(EVENT_POINTS[3],250);assert.equal(EVENT_POINTS[4],200);
 assert.equal(EVENT_POINTS[5],150);assert.equal(EVENT_POINTS[6],120);assert.equal(EVENT_POINTS[7],90);assert.equal(EVENT_POINTS[8],60);
});
test('tied heats replay without advancement or points and use a fresh match seed',()=>{
 const c=newCareer('cletus-rawlins'),e=startTourEvent(c,'cloudbreak',42,false)!;
 const first=finish(c,e,8,8);assert.equal(first.result,'replay');assert.equal(e.matches[0].attempt,1);assert(!e.matches[0].winner);assert(!e.complete);
 const replay=createDrawHeat(e,e.matches[0],c.surferId);assert.notEqual(replay.seed,first.heat.seed);
 assert.equal(recordCareerHeat(c,first.heat,e.id,first.match.id),'duplicate');assert.equal(finish(c,e).result,'advanced');
});
test('wrong opponent, event, seed, partial heat and free-surf results cannot advance a draw',()=>{
 const c=newCareer('dazza-muldoon'),e=startTourEvent(c,'jbay',19)!,m=nextPlayerMatch(e,c.surferId)!,h=createDrawHeat(e,m,c.surferId);
 assert.equal(recordCareerHeat(c,h,e.id,m.id),'ignored');
 h.finished=true;h.elapsed=180;h.entrants[0].waves=[{...averageJudgeCards([8,8,8,8,8]),id:'wave',number:1}];
 assert.equal(recordCareerHeat(c,h,'wrong',m.id),'ignored');h.seed++;
 assert.equal(recordCareerHeat(c,h,e.id,m.id),'ignored');h.seed--;h.entrants[1].surferId='bluey-finnegan';
 assert.equal(recordCareerHeat(c,h,e.id,m.id),'ignored');
 assert.equal(recordCareerHeat(c,h),'recorded');assert.equal(c.heats.length,1);assert.equal(e.matches.filter(m=>m.winner).length,0);assert.equal(seasonStandings(c).every(r=>r.points===0),true);
});
test('events cannot overlap, repeat for extra points, or start at unsupported breaks',()=>{
 const c=newCareer('cletus-rawlins'),e=startTourEvent(c,'cloudbreak',51)!;
 assert.equal(startTourEvent(c,'jbay',52),null);finish(c,e,6,9);
 assert.equal(startTourEvent(c,'cloudbreak',53),null);const next=startTourEvent(c,'snapper',54)!;assert.equal(next.breakId,'snapper');
});
test('each of the six registered breaks can host a Tour draw',()=>{
 for(const [index,breakId] of ['cloudbreak','jbay','snapper','hts','desert-point','teahupoo'].entries()){
  const c=newCareer('cletus-rawlins'),event=startTourEvent(c,breakId as 'cloudbreak'|'jbay'|'snapper'|'hts'|'desert-point'|'teahupoo',index+1)!;
  assert.equal(event.matches.slice(0,4).reduce((count,match)=>count+match.surfers.length,0),8);
 }
});
test('three completed event eliminations spend the Tour lives and close further Tour entries',()=>{
 const c=newCareer('cletus-rawlins');
 for(const [breakId,seed] of [['cloudbreak',1],['jbay',2],['snapper',3]] as const){const event=startTourEvent(c,breakId,seed)!;assert.equal(finish(c,event,6,9).result,'event-complete');}
 assert.deepEqual(tourStatus(c),{lives:0,losses:3,division:'challenger',complete:true});
 assert.equal(startTourEvent(c,'hts',4),null);
});
test('ties and unscored wipeouts leave a career eligible without consuming a Tour life',()=>{
 const c=newCareer('spike-dooley'),event=startTourEvent(c,'cloudbreak',44)!,tie=finish(c,event,8,8);
 assert.equal(tie.result,'replay');assert.deepEqual(tourStatus(c),{lives:3,losses:0,division:'tour',complete:false});
 const match=nextPlayerMatch(event,c.surferId)!,wipeout=createDrawHeat(event,match,c.surferId);wipeout.elapsed=180;wipeout.finished=true;wipeout.entrants[0].waves=[];
 assert.equal(recordCareerHeat(c,wipeout,event.id,match.id),'ignored');assert.equal(event.complete,false);assert.equal(c.heats.length,1);assert.equal(tourStatus(c).losses,0);
});
test('completed and active draws survive saving and reload, while corrupted saves stay untouched',()=>{
 const c=newCareer('earl-tibbs'),e=startTourEvent(c,'cloudbreak',923,false)!;finish(c,e);const store=storage();
 assert(writeCareer(store,c));const restored=readCareer(store,c.surferId);assert.equal(restored.status,'ready');assert.deepEqual(restored.career,c);
 assert.equal(nextPlayerMatch(restored.career.events[0],c.surferId)?.round,1);
 const legacy=JSON.parse(JSON.stringify(c));delete legacy.circuit;store.setItem(careerKey(c.surferId),JSON.stringify(legacy));const legacyRead=readCareer(store,c.surferId);assert.equal(legacyRead.status,'ready');assert.equal(legacyRead.career.circuit,'tour');
 finish(c,e);finish(c,e);assert(writeCareer(store,c));assert.equal(readCareer(store,c.surferId).status,'ready');
 const broken=JSON.parse(JSON.stringify(c));broken.events[0].matches[6].winner='bluey-finnegan';store.setItem(careerKey(c.surferId),JSON.stringify(broken));
 assert.equal(readCareer(store,c.surferId).status,'damaged');const before=store.getItem(careerKey(c.surferId));
 assert.equal(saveFinishedCareerHeat(store,c.heats[0]),'damaged');assert.equal(store.getItem(careerKey(c.surferId)),before);
});
test('year-to-date points accumulate by event and multiple equal totals share ranks',()=>{
 const c=newCareer('gaz-feral'),first=startTourEvent(c,'cloudbreak',991)!;finish(c,first,5,9);
 const second=startTourEvent(c,'jbay',442)!;finish(c,second,5,9);
 const firstPlace=eventPlacings(first)[c.surferId]!,secondPlace=eventPlacings(second)[c.surferId]!,row=seasonStandings(c).find(r=>r.id===c.surferId)!;assert.equal(row.points,EVENT_POINTS[firstPlace]+EVENT_POINTS[secondPlace]);assert.equal(row.results.cloudbreak?.points,EVENT_POINTS[firstPlace]);assert.equal(row.results.jbay?.points,EVENT_POINTS[secondPlace]);assert.equal(row.events,2);
 const peers=seasonStandings(c).filter(r=>r.points===row.points);assert(peers.every(r=>r.rank===row.rank));
});
test('challenger careers use a separate save key and never report Tour lives',()=>{
 const store=storage(),c=newCareer('gaz-feral',2026,'challenger');assert.notEqual(careerKey(c.surferId),careerKey(c.surferId,'challenger'));assert(writeCareer(store,c));
 assert.equal(readCareer(store,c.surferId).career.events.length,0);const loaded=readCareer(store,c.surferId,'challenger');assert.equal(loaded.status,'ready');assert.equal(loaded.career.circuit,'challenger');assert.deepEqual(tourStatus(loaded.career),{lives:0,losses:0,division:'challenger',complete:false});
 assert(startTourEvent(loaded.career,'teahupoo',9));
});
test('Challenger draw heats carry learner difficulty and lower simulated CPU scores',()=>{
 const tour=newCareer('cletus-rawlins',2026,'tour'),challenger=newCareer('cletus-rawlins',2026,'challenger');
 const tourEvent=startTourEvent(tour,'cloudbreak',601,false)!,challengerEvent=startTourEvent(challenger,'cloudbreak',601,false)!;
 const tourMatch=nextPlayerMatch(tourEvent,tour.surferId)!,challengerMatch=nextPlayerMatch(challengerEvent,challenger.surferId)!;
 assert.equal(createDrawHeat(tourEvent,tourMatch,tour.surferId).difficulty,'tour');
 assert.equal(createDrawHeat(challengerEvent,challengerMatch,challenger.surferId).difficulty,'challenger');
 assert.equal(finish(tour,tourEvent).result,'advanced');assert.equal(finish(challenger,challengerEvent).result,'advanced');
 const cpuTotal=(event:TourEvent)=>event.matches.filter(m=>m.round===0&&m.heat).reduce((sum,m)=>sum+heatStandings(m.heat!).standings.filter(row=>row.surferId!==event.matches[0].surfers[0]).reduce((inner,row)=>inner+row.total,0),0);
 assert.equal(CHALLENGER_CPU_DIFFICULTY,.55);assert.ok(cpuTotal(challengerEvent)<cpuTotal(tourEvent));
});
test('storage failure is reported, and completed heat IDs remain idempotent after reload',()=>{
 const c=newCareer('spike-dooley'),e=startTourEvent(c,'cloudbreak',27)!,done=finish(c,e);const store=storage();writeCareer(store,c);
 assert.equal(saveFinishedCareerHeat(store,done.heat,e.id,done.match.id),'duplicate');
 assert.equal(readCareer(undefined,c.surferId).status,'unavailable');assert.equal(writeCareer({getItem:()=>null,setItem:()=>{throw Error('quota');}},c),false);
});
test('the career ladder\'s GROM COMP runs on its own circuit: its own save, the learner field, no tour lives, at Duranbah',()=>{
 const store=storage(),c=newCareer('dazza-muldoon',2026,'grom'),event=startTourEvent(c,'duranbah',77)!;
 assert.ok(event);assert(writeCareer(store,c));
 assert.notEqual(careerKey(c.surferId,'grom'),careerKey(c.surferId,'challenger'));
 assert.equal(readCareer(store,c.surferId).career.events.length,0);
 const loaded=readCareer(store,c.surferId,'grom');assert.equal(loaded.status,'ready');assert.equal(loaded.career.events[0].breakId,'duranbah');
 const heat=createDrawHeat(event,nextPlayerMatch(event,c.surferId)!,c.surferId);assert.equal(heat.difficulty,'challenger');
 const {result}=finish(c,event,9,4);assert.equal(result,'advanced');
 assert.deepEqual(tourStatus(c),{lives:0,losses:0,division:'grom',complete:false});
});
test('the career ladder\'s CT season runs on the tour\'s rules on a save of its own: the tour\'s field, points only (no lives)',()=>{
 const store=storage(),c=newCareer('dazza-muldoon',2026,'ct'),event=startTourEvent(c,'pipeline',91)!;
 assert.ok(event);assert(writeCareer(store,c));
 assert.equal(readCareer(store,c.surferId).career.events.length,0,'the old tour save is untouched');
 assert.equal(readCareer(store,c.surferId,'ct').career.events[0].breakId,'pipeline');
 assert.equal(createDrawHeat(event,nextPlayerMatch(event,c.surferId)!,c.surferId).difficulty,'tour');
 assert.equal(tourStatus(c).lives,0,'no lives on the PRO tour: the mid-season cut decides (midSeasonCut, npc.test.ts)');
});
test('the GROM COMP\'s rivals are groms: named from the grom field in the heat, after a save, and in CPU heats; the player stays himself',async()=>{
  const c=newCareer('dazza-muldoon',2026,'grom'),event=startTourEvent(c,'duranbah',41,false)!,match=nextPlayerMatch(event,c.surferId)!;
 const heat=createDrawHeat(event,match,c.surferId),rival=heat.entrants[1];
 assert.equal(heat.field,'groms');assert.equal(heat.entrants[0].name,surferProfile('dazza-muldoon').name);assert.equal(rival.name,GROM_FIELD[rival.surferId].name);
 const restored=restoreSurfHeat(JSON.stringify(heat))!;assert.equal(restored.field,'groms');assert.equal(restored.entrants[1].name,rival.name);assert.equal(restored.entrants[0].name,heat.entrants[0].name);
 const {result}=finish(c,event,9,4);assert.equal(result,'advanced');
 const cpu=event.matches.find(m=>m.round===0&&!m.surfers.includes(c.surferId)&&m.heat)!.heat!;
 assert.ok(cpu.entrants.every(e=>e.name===GROM_FIELD[e.surferId].name),'a heat between two groms names both');
 const store=storage();assert(writeCareer(store,c));const read=readCareer(store,c.surferId,'grom').career.events[0].matches.find(m=>m.id===event.matches.find(x=>x.heat===cpu)!.id)!.heat!;
 assert.ok(read.entrants.every(e=>e.name===GROM_FIELD[e.surferId].name),'and still after the save is read back');
 const tour=newCareer('dazza-muldoon',2026,'tour'),pro=createDrawHeat(startTourEvent(tour,'jbay',41,false)!,nextPlayerMatch(tour.events[0],'dazza-muldoon')!,'dazza-muldoon');
 assert.equal(pro.field,undefined);assert.equal(pro.entrants[1].name,surferProfile(pro.entrants[1].surferId).name,'the tour meets pros');
});

// (User, Nov 24 2026: "add opening round and add some NPC's as required".)
test('every new event opens with a round before the quarterfinals: the player against a made-up wildcard in a roster surfer\'s slot',()=>{
 for(const seed of [0,5,71,923,4096]){
  const c=newCareer('tico-navalha',2026),e=startTourEvent(c,'cloudbreak',seed)!,o=e.opening!;
  assert.ok(o,'an opening round');assert.equal(o.id,'r1');assert.equal(o.round,-1);assert.equal(o.attempt,0);assert.equal(o.winner,undefined);
  assert.equal(o.surfers.length,2);assert.equal(o.surfers[0],c.surferId);assert.ok(isSurferId(o.surfers[1])&&o.surfers[1]!==c.surferId,'a roster surfer stands in');
  assert.ok(WILDCARDS.includes(o.npc!),'a wildcard');assert.ok(!SURFER_IDS.some(id=>surferProfile(id).name===o.npc!.name),'not a tour surfer');
  assert.equal(e.matches.length,7,'the main draw is unchanged');assert.ok(!e.matches.includes(o));
  assert.equal(nextPlayerMatch(e,c.surferId),o,'the opening match is first');
  assert.equal(roundLabel(o),'ROUND ONE');assert.equal(rivalName(e,o,c.surferId),o.npc!.name);
 }
 const old=startTourEvent(newCareer('tico-navalha',2026),'cloudbreak',71,false)!;
 assert.equal(old.opening,undefined,'an event of the old format has none');assert.equal(nextPlayerMatch(old,'tico-navalha')?.id,'r0-0');
 assert.deepEqual([old.matches[0],old.matches[4],old.matches[6]].map(roundLabel),['QUARTERFINAL','SEMIFINAL','FINAL']);
 assert.equal(rivalName(old,old.matches[0],'tico-navalha'),surferProfile(old.matches[0].surfers[1]).name);
 const grom=startTourEvent(newCareer('tico-navalha',2026,'grom'),'duranbah',71)!;
 assert.equal(rivalName(grom,grom.matches[0],'tico-navalha'),GROM_FIELD[grom.matches[0].surfers[1]].name);
 assert.equal(rivalName(grom,grom.opening!,'tico-navalha'),grom.opening!.npc!.name,'the wildcard keeps his own name in the GROM COMP');
});
test('the opening heat carries the wildcard\'s name, and still does after it is restored',()=>{
 for(const circuit of ['tour','grom'] as const){
  const c=newCareer('dazza-muldoon',2026,circuit),e=startTourEvent(c,'duranbah',41)!,o=e.opening!,heat=createDrawHeat(e,o,c.surferId);
  assert.equal(heat.seed,matchSeed(e,o));assert.ok(e.matches.every(m=>matchSeed(e,m)!==heat.seed),'a seed of its own');
  assert.equal(heat.entrants[0].surferId,c.surferId);assert.equal(heat.entrants[0].name,surferProfile(c.surferId).name);
  assert.equal(heat.entrants[1].surferId,o.surfers[1]);assert.equal(heat.entrants[1].name,o.npc!.name);
  assert.deepEqual(heat.npc,{entrant:heat.entrants[1].id,name:o.npc!.name});
  const restored=restoreSurfHeat(JSON.stringify(heat))!;
  assert.deepEqual(restored.npc,heat.npc,circuit);assert.equal(restored.entrants[1].name,o.npc!.name,circuit);assert.equal(restored.entrants[0].name,heat.entrants[0].name);
 }
 const c=newCareer('dazza-muldoon',2026),e=startTourEvent(c,'jbay',41,false)!;
 assert.equal(createDrawHeat(e,e.matches[0],c.surferId).npc,undefined,'a quarterfinal has no wildcard');
});
test('winning rounds one and two advances to the quarterfinal, and the event title is still three wins away',()=>{
 const c=newCareer('tico-navalha',2026),e=startTourEvent(c,'cloudbreak',71)!;
 const first=finish(c,e);assert.equal(first.match,e.opening);assert.equal(first.result,'advanced');
 assert.equal(e.opening!.winner,c.surferId);assert.ok(e.opening!.heat);assert.equal(e.complete,false);assert.equal(c.heats.length,1);
 assert.ok(e.matches.every(m=>!m.winner&&!m.heat),'no quarterfinal is surfed yet');
 assert.equal(recordCareerHeat(c,first.heat,e.id,first.match.id),'duplicate');
 // Round Two: another wildcard, on its own seed, before any quarterfinal.
 const two=nextPlayerMatch(e,c.surferId)!;assert.equal(two,e.opening2);assert.equal(roundLabel(two),'ROUND TWO');assert.equal(roundLabel(e.opening!),'ROUND ONE');
 assert.notEqual(two.npc!.name,e.opening!.npc!.name);assert.notEqual(createDrawHeat(e,two,c.surferId).seed,first.heat.seed);
 assert.equal(finish(c,e).result,'advanced');assert.ok(e.matches.every(m=>!m.winner&&!m.heat),'no quarterfinal is surfed yet');
 const qf=nextPlayerMatch(e,c.surferId)!;assert.equal(qf.id,'r0-0');assert.equal(qf.round,0);assert.equal(roundLabel(qf),'QUARTERFINAL');
 assert.equal(createDrawHeat(e,qf,c.surferId).entrants[1].name,surferProfile(qf.surfers[1]).name,'a tour surfer, not the wildcard');
 assert.equal(finish(c,e).result,'advanced');assert.equal(finish(c,e).result,'advanced');assert.equal(finish(c,e).result,'event-complete');
 const places=eventPlacings(e);assert.equal(places[c.surferId],1);assert.deepEqual(Object.values(places).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);
 assert.equal(seasonStandings(c).find(r=>r.id===c.surferId)!.points,1000);assert.equal(c.heats.length,5,'R1, R2, QF, SF, F');
});
test('losing the opening round plays the event out without the player: ninth and 30 points, the other seven placed first to seventh',()=>{
 const c=newCareer('bluey-finnegan',2026),e=startTourEvent(c,'jbay',83)!,npc=e.opening!.npc!;
 const lost=finish(c,e,6,9);assert.equal(lost.match,e.opening);assert.equal(lost.result,'event-complete');
 assert.ok(e.complete);assert.notEqual(e.opening!.winner,c.surferId);assert.ok(e.matches.every(m=>m.winner&&m.heat));
 assert.equal(nextPlayerMatch(e,c.surferId),undefined);assert.equal(c.heats.length,1,'only his own heat is kept');
 const places=eventPlacings(e);
 assert.equal(Object.keys(places).length,8,'eight placings in total');assert.equal(places[c.surferId],9);
 assert.deepEqual(SURFER_IDS.filter(id=>id!==c.surferId).map(id=>places[id]!).sort((a,b)=>a-b),[1,2,3,4,5,6,7]);
 assert.equal(EVENT_POINTS[9],30);
 const row=seasonStandings(c).find(r=>r.id===c.surferId)!;assert.equal(row.points,30);assert.equal(row.events,1);assert.equal(row.wins,0);assert.deepEqual(row.results.jbay,{place:9,points:30});
 // The wildcard took his quarterfinal, under his own name, and went no further.
 const qf=e.matches[0];assert.ok(qf.surfers.includes(c.surferId));assert.notEqual(qf.winner,c.surferId);
 assert.equal(qf.heat!.npc?.name,npc.name);assert.equal(qf.heat!.entrants.find(x=>x.id===qf.heat!.npc!.entrant)!.name,npc.name);
 assert.ok(e.matches.filter(m=>m.round>0).every(m=>!m.surfers.includes(c.surferId)));
 assert.deepEqual(tourStatus(c),{lives:2,losses:1,division:'tour',complete:false},'it costs a tour life like any event not won');
 assert.ok(startTourEvent(c,'snapper',84),'and the next event can start');
});
test('a tied opening heat replays on a fresh seed without a result',()=>{
 const c=newCareer('cletus-rawlins',2026),e=startTourEvent(c,'cloudbreak',42)!;
 const tie=finish(c,e,8,8);assert.equal(tie.result,'replay');assert.equal(e.opening!.attempt,1);assert.equal(e.opening!.winner,undefined);assert.equal(e.opening!.heat,undefined);assert.equal(e.complete,false);
 assert.equal(nextPlayerMatch(e,c.surferId),e.opening);assert.notEqual(createDrawHeat(e,e.opening!,c.surferId).seed,tie.heat.seed);
 assert.equal(recordCareerHeat(c,tie.heat,e.id,tie.match.id),'duplicate');
 assert.equal(finish(c,e).result,'advanced');assert.equal(nextPlayerMatch(e,c.surferId),e.opening2);
 assert.equal(finish(c,e).result,'advanced');assert.equal(nextPlayerMatch(e,c.surferId)?.round,0);
});
test('a save with an opening round survives saving and reload: pending, won and lost; a damaged one is refused',()=>{
 for(const circuit of ['tour','grom'] as const){
  const breakId=circuit==='grom'?'duranbah':'cloudbreak';
  const reload=(c:Career)=>{const store=storage();assert(writeCareer(store,c));const read=readCareer(store,c.surferId,circuit);assert.equal(read.status,'ready',circuit);assert.deepEqual(read.career,JSON.parse(JSON.stringify(c)),circuit);return read.career;};
  // Pending.
  const pending=newCareer('earl-tibbs',2026,circuit),pe=startTourEvent(pending,breakId,923)!;
  const p=reload(pending).events[0];assert.deepEqual(p.opening,pe.opening);assert.equal(nextPlayerMatch(p,'earl-tibbs')?.round,-1);
  // Won.
  const won=newCareer('earl-tibbs',2026,circuit),we=startTourEvent(won,breakId,923)!;assert.equal(finish(won,we).result,'advanced');
  const w=reload(won).events[0];assert.equal(w.opening!.winner,'earl-tibbs');assert.equal(w.opening!.heat!.npc?.name,we.opening!.npc!.name);assert.equal(nextPlayerMatch(w,'earl-tibbs')?.id,'r2');
  // (And the draw goes on from the reloaded save.)
  const next=reload(won);assert.equal(finish(next,next.events[0]).result,'advanced');assert.equal(nextPlayerMatch(reload(next).events[0],'earl-tibbs')?.id,'r0-0');
  assert.equal(finish(next,next.events[0]).result,'advanced');assert.equal(nextPlayerMatch(next.events[0],'earl-tibbs')?.round,1);reload(next);
  // Lost in Round Two: out, ninth, the event played out without him.
  const out2=newCareer('earl-tibbs',2026,circuit),oe=startTourEvent(out2,breakId,923)!;assert.equal(finish(out2,oe).result,'advanced');assert.equal(finish(out2,oe,6,9).result,'event-complete');
  const o=reload(out2).events[0];assert.ok(o.complete);assert.equal(eventPlacings(o)['earl-tibbs'],9);
  // Lost.
  const lost=newCareer('earl-tibbs',2026,circuit),le=startTourEvent(lost,breakId,923)!;assert.equal(finish(lost,le,6,9).result,'event-complete');
  const l=reload(lost).events[0];assert.ok(l.complete);assert.equal(eventPlacings(l)['earl-tibbs'],9);assert.equal(Object.keys(eventPlacings(l)).length,8);
  assert.equal(l.matches[0].heat!.npc?.name,le.opening!.npc!.name,'the wildcard keeps his name in the quarterfinal he took');
  assert.equal(l.matches[0].heat!.entrants.find(x=>x.id===l.matches[0].heat!.npc!.entrant)!.name,le.opening!.npc!.name);
  // Damaged.
  const store=storage(),key=careerKey('earl-tibbs',circuit);
  const damaged=(edit:(c:Career)=>void,from:Career)=>{const copy=JSON.parse(JSON.stringify(from)) as Career;edit(copy);store.setItem(key,JSON.stringify(copy));return readCareer(store,'earl-tibbs',circuit).status;};
  assert.equal(damaged(()=>{},pending),'ready');
  assert.equal(damaged(c=>{delete c.events[0].opening!.npc;},pending),'damaged','no wildcard');
  assert.equal(damaged(c=>{c.events[0].opening!.surfers=['earl-tibbs','earl-tibbs'];},pending),'damaged','the player against himself');
  assert.equal(damaged(c=>{c.events[0].opening!.winner='earl-tibbs';},pending),'damaged','a winner without a heat');
  assert.equal(damaged(c=>{c.events[0].opening!.winner=c.events[0].opening!.surfers[1];},won),'damaged','a winner the heat did not have');
 }
});

test('a wave pool event is surfed as pool runs: four waves each in turn, best two, no clock or priority, and it saves to the career',()=>{
 const store=storage(),c=newCareer('cletus-rawlins',2026,'grom'),event=startTourEvent(c,'wave-pool',77)!;
 assert.ok(event,'the pool can hold an event');assert.equal(event.breakId,'wave-pool');assert.ok(writeCareer(store,c));
 const match=nextPlayerMatch(event,c.surferId)!,heat=createDrawHeat(event,match,c.surferId);
 assert.equal(heat.runs,POOL_RUNS);assert.equal(heat.breakId,'lowers','the report carries the stand-in break');
 assert.equal(enableHeatPriority(heat),undefined);advanceSurfHeat(heat,60);assert.equal(heat.elapsed,0,'no clock');
 for(let n=1;n<=POOL_RUNS;n++){
  assert.equal(heat.finished,false);
  assert.ok(recordHeatWave(heat,simulateOpponentWave(9,n,3),`w${n}`));
  assert.deepEqual(heat.entrants.map(e=>e.waves.length),[n,n],'the rival answers each wave');
 }
 assert.equal(heat.finished,true);assert.equal(recordHeatWave(heat,simulateOpponentWave(9,9,3),'extra'),false,'no fifth wave');
 const st=heatStandings(heat).standings;assert.ok(st.every(e=>e.best.length===2));
 // The same heat scores the rival the same again, and survives a reload.
 const again=createDrawHeat(event,match,c.surferId);for(let n=1;n<=POOL_RUNS;n++)recordHeatWave(again,simulateOpponentWave(9,n,3),`w${n}`);
 assert.deepEqual(again.entrants[1].waves.map(w=>w.score),heat.entrants[1].waves.map(w=>w.score));
 const back=restoreSurfHeat(JSON.stringify(heat))!;assert.equal(back.runs,POOL_RUNS);assert.equal(back.finished,true);
 const saved=saveFinishedCareerHeat(store,heat,event.id,match.id,'grom');assert.ok(['saved','replay','event-complete','advanced'].includes(saved)||typeof saved==='string'&&!['unavailable','damaged','ignored'].includes(saved),saved);
 assert.equal(readCareer(store,c.surferId,'grom').status,'ready');
});
