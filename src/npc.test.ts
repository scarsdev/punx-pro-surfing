import test from 'node:test';
import assert from 'node:assert/strict';
import {createNpc,createNpcs,npcSeed,npcSignature,wildcardNpc} from './npc';
import {WILDCARDS,midSeasonCut,newCareer,startTourEvent,recordCareerHeat,createDrawHeat,nextPlayerMatch,seasonStandings,type Career} from './tour-career';
import {simulateOpponentWave} from './surf-heat';

test('one seed is one NPC: the same name, look and kit every time, and another seed is someone else',()=>{
 assert.deepEqual(createNpc(42),createNpc(42));
 assert.notEqual(npcSignature(createNpc(42)),npcSignature(createNpc(43)));
 const n=createNpc(7);assert.match(n.name,/^\S+ \S+/);assert.equal(n.id,'npc-7');assert(['regular','goofy'].includes(n.stance));
});

test('a field of NPCs has no two alike, in looks or in name',()=>{
 const field=createNpcs(40,3);assert.equal(field.length,40);
 assert.equal(new Set(field.map(npcSignature)).size,40);assert.equal(new Set(field.map(n=>n.name)).size,40);
});

test('NPCs vary in every part: cuts, beards, ink, tops, caps, prints, cloth, tees and boards',()=>{
 const field=Array.from({length:400},(_,i)=>createNpc(i+1)),kinds=(f:(n:ReturnType<typeof createNpc>)=>unknown)=>new Set(field.map(f)).size;
 assert(kinds(n=>n.look.cut??(n.look.mullet?'mullet':'crop'))>=5);assert(kinds(n=>n.look.beard)>=6);assert(kinds(n=>n.look.top?.style)>=4);
 assert(kinds(n=>n.look.panel.style)>=12);assert(kinds(n=>n.kit.tee)>=8);assert(kinds(n=>n.kit.board)>=6);assert(kinds(n=>n.look.skin)>=7);
 assert(field.some(n=>n.look.cap)&&field.some(n=>n.look.ink?.length)&&field.some(n=>n.look.scars?.length)&&field.some(n=>n.look.panel.cloth!==undefined));
 for(const n of field){assert(n.look.panel.width>=.12&&n.look.panel.width<=.151);assert.notEqual(n.look.panel.color,n.look.panel.color2);assert((n.look.ink?.length??0)<=3);
  if(n.look.tips!==undefined)assert(['mohawk','bihawk','spikes'].includes(n.look.cut!),'dyed ends only on a cut that has them');}
});

test('every event wildcard is an NPC of his own: his name and flag kept, his look unlike the others',()=>{
 const npcs=WILDCARDS.map(wildcardNpc);
 npcs.forEach((n,i)=>{assert.equal(n.name,WILDCARDS[i].name);assert.equal(n.flag,WILDCARDS[i].flag);assert.equal(n.seed,npcSeed(WILDCARDS[i].name));});
 assert.equal(new Set(npcs.map(npcSignature)).size,WILDCARDS.length);
});

/** A season on the CT circuit with `events` played, the player winning or going out in round one each time. */
function season(results:readonly boolean[]):Career{
 const c=newCareer('cletus-rawlins',2026,'ct'),breaks=['snapper','jbay','cloudbreak','hts','teahupoo','desert-point'] as const;
 results.forEach((win,i)=>{
  const event=startTourEvent(c,breaks[i],100+i)!;
  for(let guard=0;guard<8&&!event.complete;guard++){
   const match=nextPlayerMatch(event,c.surferId)!,heat=createDrawHeat(event,match,c.surferId);
   const wave=(score:number,e:number,n:number)=>{const w=simulateOpponentWave(heat.seed,n+1,e,'tour');return {...w,cards:w.cards.map(()=>score) as unknown as typeof w.cards,score,id:`w-${i}-${guard}-${e}-${n}`,number:n+1};};
   heat.entrants[0].waves=[wave(win?9:1,0,0),wave(win?8:1,0,1)];heat.entrants[1].waves=[wave(win?2:8,1,0),wave(win?1:7,1,1)];heat.elapsed=180;heat.finished=true;
   assert.notEqual(recordCareerHeat(c,heat,event.id,match.id),'ignored');
  }
  assert(event.complete);
 });
 return c;
}

test('the PRO tour is points only: no lives, and the cut waits for mid-season',()=>{
 const c=season([false,false]),cut=midSeasonCut(c,6);
 assert.deepEqual([cut.at,cut.done,cut.reached,cut.cut,cut.safe],[3,2,false,false,4],'two events without a win and still on tour');
 assert.notEqual(startTourEvent(c,'cloudbreak',9),null,'a third event can be entered');
});

test('bottom half of the leaderboard at mid-season: off the tour, whatever comes after',()=>{
 const c=season([false,false,false]),cut=midSeasonCut(c,6);
 assert(cut.reached);assert(cut.rank>4);assert.equal(cut.cut,true);
 assert.equal(seasonStandings(c).find(r=>r.id===c.surferId)!.points,90,'ninth, three times');
});

test('top half at mid-season stays on, and a later slump does not cut him',()=>{
 const c=season([true,true,true]);assert.deepEqual([midSeasonCut(c,6).cut,midSeasonCut(c,6).rank],[false,1]);
 const later=season([true,true,true,false,false,false]);assert.equal(midSeasonCut(later,6).cut,false,'judged once, at the halfway mark');
 assert.equal(midSeasonCut(season([true]),17).at,9,'a 17-event season is cut after its ninth');
});

test('a GROM series rival is an NPC with a kid\'s look: his own name and flag, no beard, stubble, ink or scars',async()=>{
 const {gromNpc}=await import('./npc');const {GROM_FIELD}=await import('./surf-roster');
 const kids=Object.values(GROM_FIELD).map(gromNpc);
 assert.equal(new Set(kids.map(k=>k.id)).size,kids.length);
 for(const [i,k] of kids.entries()){const g=Object.values(GROM_FIELD)[i];assert.deepEqual([k.name,k.flag],[g.name,g.flag]);assert(k.id.startsWith('grom-'));
  assert.deepEqual([k.look.beard,k.look.stubble,k.look.ink,k.look.scars],[undefined,undefined,undefined,undefined],k.name);}
 assert.deepEqual(gromNpc(Object.values(GROM_FIELD)[0]),kids[0],'the same kid every time');
});
