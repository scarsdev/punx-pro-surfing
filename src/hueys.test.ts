import test from 'node:test';
import assert from 'node:assert/strict';
import {GILGAMESH,GILGAMESH_STATUES,HUEYS,HUEYS_KEY,findStatue,newHueyStage,placeStatue,readHueyStage,readHueys,refillWaves,restoreHueys,spendHuey,stageVerdict,statueAt,statueHit,statueWaiting,useWave,wavesLeft,writeHueyStage,writeHueys,type StatueRider} from './hueys';
import {heatLost,holdLostHeat,pendingHeat,resurfLostHeat,settleLostHeat,PENDING_HEAT_KEY} from './huey-heat';
import {hueyRow,ordinal} from './huey-icon';
import {createDrawHeat,newCareer,nextPlayerMatch,readCareer,startTourEvent,writeCareer} from './tour-career';
import {simulateOpponentWave,type HeatState} from './surf-heat';
import {tapeAt} from './secret-tapes';
import {AUDIO_EVENTS} from './audio-allocations';

const memory=()=>{const data=new Map<string,string>();return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},removeItem:(k:string)=>{data.delete(k);}};};
const rider=(over:Partial<StatueRider>={}):StatueRider=>({x:0,u:.2,grounded:true,airHeight:0,inBarrel:false,tubeTime:0,superAir:false,...over});

test('a stage gives ten waves: each ridden wave uses one, the tenth is the last, and there is no eleventh',()=>{
 const stage=newHueyStage('tape:a');assert.equal(wavesLeft(stage),HUEYS.waves);assert.equal(HUEYS.waves,10);
 for(let i=0;i<9;i++)assert(useWave(stage));
 assert.equal(wavesLeft(stage),1);assert.equal(stageVerdict(stage,3),'playing');
 assert(useWave(stage));assert.equal(wavesLeft(stage),0);
 assert(!useWave(stage),'no wave left to use');assert.equal(stage.used,10);
 assert.equal(stageVerdict(stage,3),'continue','a HUEY in hand: the continue is offered');
 assert.equal(stageVerdict(stage,0),'game-over','none in hand: game over');
 refillWaves(stage);assert.equal(wavesLeft(stage),10,'a goal made or a HUEY spent: the full set again');
});

test('the waves used at a stage survive a reload of that stage, and another stage starts fresh',()=>{
 const session=memory(),stage=newHueyStage('tape:snapper');useWave(stage);useWave(stage);writeHueyStage(session,stage);
 assert.equal(wavesLeft(readHueyStage(session,'tape:snapper')),8);
 assert.equal(wavesLeft(readHueyStage(session,'tape:jbay')),10);
 session.setItem('punx-huey-stage','{broken');assert.equal(wavesLeft(readHueyStage(session,'tape:snapper')),10);
});

test('three HUEYS on a new save; spending takes one and is saved; none left cannot be spent',()=>{
 const save=memory();assert.equal(readHueys(save).held,3);assert.equal(readHueys(undefined).held,3);
 assert.deepEqual([spendHuey(save).spent,readHueys(save).held],[true,2]);
 spendHuey(save);spendHuey(save);assert.equal(readHueys(save).held,0);
 const none=spendHuey(save);assert.equal(none.spent,false);assert.equal(readHueys(save).held,0);
 assert.equal(JSON.parse(save.getItem(HUEYS_KEY)!).held,0,'kept in the save');
});

test('game over puts the HUEYS back to three and never takes a found statue\'s away',()=>{
 const save=memory();spendHuey(save);spendHuey(save);spendHuey(save);
 assert.equal(restoreHueys(save).held,3);
 findStatue(save,GILGAMESH_STATUES[0]);assert.equal(readHueys(save).held,4);
 assert.equal(restoreHueys(save).held,4,'giving up with four in hand keeps four');
 assert.deepEqual(readHueys(save).found,[GILGAMESH_STATUES[0].id],'the statue stays found');
});

test('a damaged save reads as new, and a held count past the cap is cut to it',()=>{
 const save=memory();save.setItem(HUEYS_KEY,'nope');assert.equal(readHueys(save).held,3);
 save.setItem(HUEYS_KEY,JSON.stringify({version:1,held:99,found:['grom:duranbah','made-up','grom:duranbah']}));
 assert.deepEqual(readHueys(save),{version:1,held:HUEYS.cap,found:['grom:duranbah']});
});

test('Gilgamesh statues are rare: four in the whole game, never where the stop\'s secret tape hides',()=>{
 assert.equal(GILGAMESH_STATUES.length,4);
 assert.equal(new Set(GILGAMESH_STATUES.map(s=>s.id)).size,4);
 for(const s of GILGAMESH_STATUES){assert.equal(statueAt(s.tier,s.venue),s);assert.notEqual(tapeAt(s.tier,s.venue)?.hide,s.hide,s.id);}
 assert.equal(statueAt('grom','wave-pool'),undefined);assert.equal(statueAt('ct','jbay'),undefined,'only at its own tier\'s stop');
});

test('a statue is one more HUEY, once in a save, kept after a reload, and never past the cap',()=>{
 const save=memory(),[a,b,c]=GILGAMESH_STATUES;
 assert.deepEqual([findStatue(save,a).found,readHueys(save).held],[true,4]);
 assert.deepEqual([findStatue(save,a).found,readHueys(save).held],[false,4],'found once');
 // (Read back from the stored text, as a reload does.)
 const reloaded=memory();reloaded.setItem(HUEYS_KEY,save.getItem(HUEYS_KEY)!);
 assert(!statueWaiting(readHueys(reloaded),a),'still collected after a reload');assert(statueWaiting(readHueys(reloaded),b));
 findStatue(save,b);assert.equal(readHueys(save).held,HUEYS.cap);
 assert(!statueWaiting(readHueys(save),c),'at the cap the next statue waits');
 assert.deepEqual([findStatue(save,c).found,readHueys(save).found.length],[false,2]);
 spendHuey(save);assert(findStatue(save,c).found,'room in hand again: it can be found');assert.equal(readHueys(save).held,HUEYS.cap);
});

test('a statue hides in the hard place: deep after a long tube, or high above the lip on a super air',()=>{
 const tube=placeStatue(statueAt('ct','waimea')!,{startX:0,endX:500,barrel:[60,300],air:[200],barrels:true})!;
 assert.deepEqual([tube.hide,tube.x,tube.spot,tube.char],['deep-tube',300,'barrel','gilgamesh']);
 assert(statueHit(tube,rider({x:302,u:.19,inBarrel:true,tubeTime:3.6})));
 assert(!statueHit(tube,rider({x:302,u:.19,inBarrel:true,tubeTime:2})),'not long enough in the tube');
 assert(!statueHit(tube,rider({x:302,u:GILGAMESH.deepU+.05,inBarrel:true,tubeTime:5})),'not deep enough');
 assert(!statueHit(tube,rider({x:320,u:.19,inBarrel:true,tubeTime:5})),'not there');
 assert.equal(placeStatue(statueAt('ct','waimea')!,{startX:0,endX:500,air:[200],barrels:true}),undefined,'a wave with no barrel has no statue');
 const air=placeStatue(statueAt('qs','jbay')!,{startX:0,endX:500,air:[150,350],barrels:true})!;
 assert.deepEqual([air.hide,air.x,air.spot],['super-air',350,'peak']);
 assert(statueHit(air,rider({x:351,grounded:false,superAir:true,airHeight:3.2})));
 assert(!statueHit(air,rider({x:351,grounded:false,superAir:false,airHeight:4})),'an ordinary air');
 assert(!statueHit(air,rider({x:351,grounded:false,superAir:true,airHeight:2.5})),'not high enough');
});

/** A tour event's first heat, finished, the player beaten (or the winner). */
function finishedHeat(save:ReturnType<typeof memory>,lost:boolean){
 const career=newCareer('cletus-rawlins',2026,'qs'),event=startTourEvent(career,'sunset',7)!;writeCareer(save,career);
 const match=nextPlayerMatch(event,'cletus-rawlins')!,heat:HeatState=createDrawHeat(event,match,'cletus-rawlins');
 const wave=(score:number,i:number,n:number)=>{const w=simulateOpponentWave(heat.seed,n+1,i,'qs'),cards=w.cards.map(()=>score) as unknown as typeof w.cards;return {...w,cards,score,id:`w-${i}-${n}`,number:n+1};};
 heat.entrants[0].waves=[wave(lost?2:9,0,0),wave(lost?1:8,0,1)];heat.entrants[1].waves=[wave(lost?8:2,1,0),wave(lost?7:1,1,1)];heat.elapsed=180;heat.finished=true;
 return {event,match,heat};
}

test('a lost tour heat waits for its continue: a HUEY surfs the match again, giving up writes the loss',()=>{
 const save=memory(),{event,match,heat}=finishedHeat(save,true);
 assert(heatLost(heat,'cletus-rawlins'));
 assert(holdLostHeat(save,{heat,eventId:event.id,matchId:match.id,circuit:'qs',surferId:'cletus-rawlins'}));
 assert.equal(pendingHeat(save)?.matchId,match.id);
 // Held: nothing in the draw yet.
 assert.equal(nextPlayerMatch(readCareer(save,'cletus-rawlins','qs').career.events[0],'cletus-rawlins')?.winner,undefined);
 assert(resurfLostHeat(save),'a HUEY: the match again');
 const again=nextPlayerMatch(readCareer(save,'cletus-rawlins','qs').career.events[0],'cletus-rawlins')!;
 assert.deepEqual([again.id,again.attempt,again.winner],[match.id,1,undefined],'the same match, a new heat');
 assert.equal(pendingHeat(save),undefined);assert.equal(save.getItem(PENDING_HEAT_KEY),null);
 assert.equal(settleLostHeat(save),'ignored','nothing left to settle');
});

test('giving up (or leaving the continue unanswered) lets the lost heat stand in the draw',()=>{
 const save=memory(),{event,match,heat}=finishedHeat(save,true);
 holdLostHeat(save,{heat,eventId:event.id,matchId:match.id,circuit:'qs',surferId:'cletus-rawlins'});
 assert.equal(settleLostHeat(save),'event-complete','the player is out: the rest of the event is played without him');
 const done=readCareer(save,'cletus-rawlins','qs').career.events[0];
 assert(done.complete);assert.notEqual(done.matches[0].winner,'cletus-rawlins');
 assert.equal(pendingHeat(save),undefined);assert(!resurfLostHeat(save),'no heat held: nothing to surf again');
});

test('a heat the player won, or one not finished, is never held',()=>{
 const save=memory(),{heat}=finishedHeat(save,false);
 assert(!heatLost(heat,'cletus-rawlins'));assert(!heatLost({...heat,finished:false},'cletus-rawlins'));
});

test('the HUD row shows every HUEY in hand, the spent ones of the three dimmed, and the wave as 1ST, 2ND, 3RD',()=>{
 const lit=(html:string)=>(html.match(/huey-icon on/g)??[]).length,all=(html:string)=>(html.match(/<svg/g)??[]).length;
 assert.deepEqual([lit(hueyRow(3)),all(hueyRow(3))],[3,3]);assert.deepEqual([lit(hueyRow(1)),all(hueyRow(1))],[1,3]);
 assert.deepEqual([lit(hueyRow(0)),all(hueyRow(0))],[0,3]);assert.deepEqual([lit(hueyRow(5)),all(hueyRow(5))],[5,5]);
 assert.deepEqual([1,2,3,4,10,11,12,13,21,22].map(ordinal),['1ST','2ND','3RD','4TH','10TH','11TH','12TH','13TH','21ST','22ND']);
});

test('the HUEY sounds have Audio Settings slots, silent until assigned',()=>{
 for(const id of ['huey:spent','huey:found','huey:last-wave','screen:continue','screen:game-over']){const e=AUDIO_EVENTS.find(x=>x.id===id);assert(e,id);assert.equal((e as {defaultClip?:string}).defaultClip,undefined,id);}
});

test('the stage counts every wave ridden, through goals made and a reload', () => {
 const stage=newHueyStage('tape:a:grom:duranbah');
 for(let i=0;i<4;i++){useWave(stage);refillWaves(stage);}
 assert.equal(stage.ridden,4,'four waves that each made a goal');assert.equal(wavesLeft(stage),10);
 useWave(stage);useWave(stage);assert.equal(stage.ridden,6);assert.equal(wavesLeft(stage),8);
 const store={v:JSON.stringify(stage),getItem(){return this.v;}};
 assert.equal(readHueyStage(store,stage.id).ridden,6);
 assert.equal(readHueyStage({getItem:()=>JSON.stringify({id:stage.id,limit:10,used:3})},stage.id).ridden,3,'a save from before the count');
});
