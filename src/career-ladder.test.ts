import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hiddenClue,GOAL_TAPES,LADDER_TIERS,LOCALS,TIER_TAPES,TIERS,eddieDay,recordLadderEvent,bestTwo,currentTier,localMark,localWaves,localsBest,recordLadderHeat,newLadder,railTransfers,readLadder,recordLadderRide,recordLadderLive,tapeFor,tierGoals,tierProgress,venueTier,warmUp,resetTape,winTierGate,writeLadder,LADDER_KEY,type Ladder} from './career-ladder';
import type {RideMove,RideSummary} from './ride-log';
import {isBreakId} from './break-profile';

let rideId=0;
const move=(maneuver:RideMove['maneuver'],o:Partial<RideMove>={}):RideMove=>({id:rideId++,maneuver,family:maneuver.includes('air')?'air':maneuver==='barrel'?'barrel':['re-entry','snap','floater','tail-release','tail-blast','carving-360','tail-flair'].includes(maneuver)?'lip':'rail',name:maneuver,execution:'clean',rotation:0,held:0,airHeight:0,grabs:[],backdoor:false,section:0,at:0,...o});
const ride=(o:Partial<RideSummary>={}):RideSummary=>({id:`ride-${rideId++}`,breakId:'duranbah',side:'right',board:'shortboard',height:2,perfectWave:false,moves:[],bailed:0,lames:0,perfects:0,deadCentres:0,tubes:[],sections:[],sectionChain:0,moveChain:0,pumps:0,topSpeed:0,distance:120,end:'made',zones:[],score:0,...o});
const memory=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v)};};

test('every tape has five goals and one hidden, ids unique, and every venue is a real break or the pool',()=>{
 const ids=new Set<string>();
 for(const [venue,tape] of [...Object.entries(GOAL_TAPES),...Object.values(TIER_TAPES).flatMap(t=>Object.entries(t!))]){
  assert.ok(venue==='wave-pool'||isBreakId(venue),venue);
  assert.equal(tape!.length,6,venue);assert.equal(tape!.filter(g=>g.hidden).length,1,venue);
  for(const g of tape!){assert.ok(!ids.has(g.id),g.id);ids.add(g.id);assert.ok(g.target>0,g.id);}
 }
 for(const t of LADDER_TIERS)for(const v of TIERS[t].venues)assert.ok(v==='wave-pool'||isBreakId(v),`${t} ${v}`);
});

test('GROM teaches the spec: first air, a 3-section combo and a first tube are its key goals, all at the beach',()=>{
 const keys=tierGoals('grom').filter(g=>g.key).map(g=>g.id).sort();
 assert.deepEqual(keys,['dbah-air','dbah-combo','dbah-tube']);
 assert.ok(TIERS.grom.goalsToGate<=tierGoals('grom').length);
 assert.equal(venueTier('duranbah'),'grom');assert.equal(venueTier('snapper'),'qs');
});

test('three tiers, no RIPPER; tier wins unlock the quiver in order: fish, gun with the step-up, longboard',()=>{
 assert.deepEqual([...LADDER_TIERS],['grom','qs','ct']);
 assert.deepEqual(LADDER_TIERS.map(t=>TIERS[t].reward),['fish','gun','longboard']);
 assert.deepEqual(LADDER_TIERS.map(t=>TIERS[t].extra),[undefined,'stepup',undefined]);
});

test('a wave moves its venue tape; a goal stays done; the same ride twice counts once',()=>{
 let l=newLadder('cletus-rawlins');
 const air=ride({moves:[move('straight-air',{airHeight:.9})],sectionChain:2});
 const first=recordLadderRide(l,'duranbah',air);l=first.ladder;
 assert.deepEqual(first.completed.map(g=>g.id),['dbah-air']);
 assert.equal(l.goals['dbah-combo'].value,2);assert.equal(l.goals['dbah-combo'].done,false);
 assert.equal(recordLadderRide(l,'duranbah',air).ladder,l);
 const fell=recordLadderRide(l,'duranbah',ride({end:'wipeout'})).ladder;
 assert.equal(fell.goals['dbah-air'].done,true);
});

test('going left and right off the peak collects across waves',()=>{
 let l=newLadder('cletus-rawlins');
 l=recordLadderRide(l,'duranbah',ride({side:'right'})).ladder;l=recordLadderRide(l,'duranbah',ride({side:'right'})).ladder;
 assert.equal(l.goals['dbah-sides'].done,false);
 const both=recordLadderRide(l,'duranbah',ride({side:'left'}));
 assert.ok(both.completed.some(g=>g.id==='dbah-sides'));
 // (100 m ridden counts however the wave ends; a shorter ride does not.)
 assert.deepEqual(recordLadderRide(newLadder('cletus-rawlins'),'duranbah',ride({side:'left',end:'wipeout'})).ladder.goals['dbah-sides']?.tokens,['left']);
 assert.equal(recordLadderRide(newLadder('cletus-rawlins'),'duranbah',ride({side:'left',distance:99})).ladder.goals['dbah-sides'],undefined);
});

test('rail to rail counts bottom turns straight into a move off the top',()=>{
 const r=ride({moves:[move('bottom-turn'),move('top-carve'),move('bottom-turn'),move('face-carve'),move('bottom-turn'),move('re-entry'),move('bottom-turn'),move('cutback')]});
 assert.equal(railTransfers(r),3);
});

test('a tier opens only once the one below is won; its venues earn nothing before',()=>{
 let l=newLadder('cletus-rawlins');
 assert.equal(currentTier(l),'grom');
 assert.equal(recordLadderRide(l,'jbay',ride({breakId:'jbay',tubes:[{time:4,depth:.5,stall:0,pumps:1,backdoor:false,section:0}]})).ladder,l);
 assert.equal(tierProgress(l,'qs').gateOpen,false);assert.equal(winTierGate(l,'qs').ladder,l,'the QS cannot be won before the GROM tier');
 assert.equal(winTierGate(l,'ct').ladder,l);
 for(const g of tierGoals('grom'))l.goals[g.id]={value:g.target,done:true};
 const p=tierProgress(l,'grom');assert.equal(p.gateOpen,true);assert.equal(p.keysDone,3);
 const won=winTierGate(l,'grom');assert.equal(won.reward,'fish');assert.equal(currentTier(won.ladder),'qs');
 assert.equal(winTierGate(won.ladder,'grom').ladder,won.ladder);
 assert.equal(tierProgress(won.ladder,'qs').gateOpen,true);assert.equal(tierProgress(won.ladder,'ct').gateOpen,false);
});

test('every gate is a series, open from the start: goals and key goals are shown, not needed',()=>{
 for(const t of LADDER_TIERS)assert.equal(TIERS[t].gate.kind,'series',t);
 assert.deepEqual(TIERS.grom.gate.events,['duranbah','lowers','wave-pool']);
 assert.equal(TIERS.grom.gate.events!.at(-1),'wave-pool','the pool is the GROM series\' last event');
 const fresh=newLadder('cletus-rawlins');
 assert.equal(tierProgress(fresh,'grom').gateOpen,true,'no goals needed to enter the series');
 assert.equal(winTierGate(fresh,'grom').reward,'fish');
 const l=newLadder('cletus-rawlins');
 for(const g of tierGoals('grom'))if(g.id!=='dbah-tube')l.goals[g.id]={value:g.target,done:true};
 const p=tierProgress(l,'grom');assert.equal(p.keysDone,2);assert.equal(p.keys,3);assert.equal(p.gateOpen,true);
});

test('a new set of waves starts the stop\'s goal list again, until the tape is complete',()=>{
 const open=tapeFor('duranbah').filter(g=>!!g.read&&!g.hidden&&!/\b(heat|final)\b/i.test(g.label));
 const l=newLadder('cletus-rawlins');open.slice(0,-2).forEach(g=>l.goals[g.id]={value:g.target,done:true});l.goals['other-venue-goal']={value:1,done:true};
 const again=resetTape(l,'duranbah');
 assert.equal(warmUp(again,'duranbah').done,0);assert.deepEqual(again.goals,{'other-venue-goal':{value:1,done:true}});assert.equal(warmUp(l,'duranbah').done,open.length-2,'the ladder passed in is untouched');
 open.forEach(g=>l.goals[g.id]={value:g.target,done:true});
 assert.equal(resetTape(l,'duranbah'),l,'a complete tape is kept');
 assert.equal(resetTape(newLadder('cletus-rawlins'),'duranbah').goals&&true,true);
});
test('a stop\'s event waits for its warm-up: every goal a session can make on its tape',()=>{
 const l=newLadder('cletus-rawlins');
 const open=tapeFor('duranbah').filter(g=>!!g.read&&!g.hidden&&!/\b(heat|final)\b/i.test(g.label));
 const need=open.length;
 assert.deepEqual(warmUp(l,'duranbah'),{need,done:0,ready:false});assert.ok(need>3);
 open.slice(0,need-1).forEach(g=>l.goals[g.id]={value:g.target,done:true});
 assert.deepEqual(warmUp(l,'duranbah'),{need,done:need-1,ready:false});
 l.goals[open[need-1].id]={value:open[need-1].target,done:true};
 assert.deepEqual(warmUp(l,'duranbah'),{need,done:need,ready:true});
 // The hidden goal and a heat's or an event's goals are not a session's to make.
 const other=newLadder('cletus-rawlins');
 for(const g of tapeFor('sunset'))if(g.hidden||!g.read||/\b(heat|final)\b/i.test(g.label))other.goals[g.id]={value:g.target,done:true};
 assert.equal(warmUp(other,'sunset').done,0);assert.equal(warmUp(other,'sunset').ready,false);
 // Every stop asks for all it has.
 for(const t of LADDER_TIERS)for(const v of TIERS[t].gate.events!){const w=warmUp(newLadder('cletus-rawlins'),v);assert.ok(w.need>=1,`${t} ${v}`);assert.equal(w.ready,false,v);}
});

test('saves round-trip per surfer; an old RIPPER win is dropped; damaged or out-of-order saves start fresh',()=>{
 const store=memory();let l:Ladder=recordLadderRide(newLadder('tico-navalha'),'duranbah',ride({moves:[move('grab-air',{grabs:['indy']})]})).ladder;
 assert.ok(writeLadder(store,l));
 assert.deepEqual(readLadder(store,'tico-navalha'),l);
 assert.deepEqual(readLadder(store,'cletus-rawlins'),newLadder('cletus-rawlins'));
 store.setItem(LADDER_KEY('tico-navalha'),JSON.stringify({...l,won:['ripper']}));
 assert.deepEqual(readLadder(store,'tico-navalha'),l,'a save from before the RIPPER tier went is kept, without that win');
 store.setItem(LADDER_KEY('tico-navalha'),JSON.stringify({...l,won:['grom','ripper','qs']}));
 assert.deepEqual(readLadder(store,'tico-navalha'),{...l,won:['grom','qs']});
 store.setItem(LADDER_KEY('tico-navalha'),JSON.stringify({...l,won:['qs']}));
 assert.deepEqual(readLadder(store,'tico-navalha'),newLadder('tico-navalha'),'a later tier without the earlier is damaged');
 store.setItem(LADDER_KEY('tico-navalha'),JSON.stringify({...l,won:['legend']}));
 assert.deepEqual(readLadder(store,'tico-navalha'),newLadder('tico-navalha'));
 store.setItem(LADDER_KEY('tico-navalha'),'{broken');
 assert.deepEqual(readLadder(store,'tico-navalha'),newLadder('tico-navalha'));
});

test('a tape is empty for a venue the tier does not have; every location is on a tier',()=>{
 assert.deepEqual(tapeFor('wave-pool','ct'),[]);assert.deepEqual(tapeFor('waimea','qs'),[]);
 assert.equal(venueTier('skeleton-bay'),'ct');assert.equal(tapeFor('skeleton-bay').length,7);
});

test('the old RIPPER spec opens the QS: beat a local at their break, a full rotation, a set-length tube',()=>{
 assert.deepEqual(['jbay-reverse','snapper-local','snapper-tube'].filter(id=>tierGoals('qs').some(g=>g.id===id&&g.key)),['jbay-reverse','snapper-local','snapper-tube']);
 assert.equal(TIERS.qs.gate.kind,'series');assert.deepEqual(TIERS.qs.gate.events!.slice(0,3),['snapper','jbay','macaronis'],'the old RIPPER stops open the QS');
});

test('a local\'s mark is their morning through the live judge, best two added up: the duel needs a session total that beats it',()=>{
 const duel=tapeFor('snapper').find(g=>g.id==='snapper-local')!,mark=localMark('snapper');
 assert.ok(mark>0&&mark<20);assert.equal(mark,bestTwo(localWaves('snapper').map(w=>w.score)));assert.ok(duel.target>mark);assert.ok(duel.label.includes(LOCALS.snapper!.name));assert.ok(duel.label.includes(mark.toFixed(2)));
 const l=newLadder('cletus-rawlins');l.won=['grom'];
 assert.equal(recordLadderRide(l,'snapper',ride({breakId:'snapper',score:9.9,heatTotal:mark})).ladder.goals['snapper-local'].done,false,'one big wave alone is not the total');
 assert.ok(recordLadderRide(l,'snapper',ride({breakId:'snapper',heatTotal:mark+.01})).completed.some(g=>g.id==='snapper-local'));
 const best=localsBest();for(const v of ['snapper','jbay','macaronis'] as const)assert.ok(best.mark>=localMark(v));
});

test('J-Bay\'s Impossibles and racing walls want moves in them and riding out past them; the mushy section a cutback',()=>{
 const l=newLadder('cletus-rawlins');l.won=['grom'];
 const zones=[{kind:'stretch',label:'Impossibles',made:true,wiped:false,tubed:false,moves:['top-carve' as const,'air-reverse' as const]},{kind:'race',label:'Racing wall',made:false,wiped:true,tubed:false,moves:[]},{kind:'mush',label:'Mushy section',made:true,wiped:false,tubed:false,moves:['cutback' as const]}];
 const done=recordLadderRide(l,'jbay',ride({breakId:'jbay',zones})).completed.map(g=>g.id).sort();
 assert.deepEqual(done,['jbay-impossible-reverse','jbay-impossibles','jbay-mush']);
 const passive=[{kind:'stretch',label:'Impossibles',made:true,wiped:false,tubed:false,moves:[]},{kind:'race',label:'Racing wall',made:true,wiped:false,tubed:false,moves:[]}];
 assert.deepEqual(recordLadderRide(l,'jbay',ride({breakId:'jbay',zones:passive})).completed,[],'riding them out alone is not enough');
});

test('the QS is a series won in competition: open from the start, its key goals shown not required, the gun lent for the Beran slab',()=>{
 const l=newLadder('cletus-rawlins');l.won=['grom'];
 assert.equal(TIERS.qs.gate.kind,'series');assert.deepEqual(TIERS.qs.gate.events,['snapper','jbay','macaronis','sunset','g-land','nias','hts','beran']);
 assert.deepEqual(TIERS.qs.venues,TIERS.qs.gate.events);
 assert.equal(tierProgress(l,'qs').gateOpen,true,'no goals needed to enter the series');
 assert.equal(winTierGate(l,'qs').reward,'gun');assert.equal(TIERS.qs.extra,'stepup');
 for(const v of TIERS.qs.venues)assert.equal(tapeFor(v).length,7,v);
 assert.equal(TIERS.qs.loans?.beran,'gun');assert.equal(TIERS.qs.venueHeights?.beran,5);assert.ok(5>TIERS.qs.height);
 for(const v of ['snapper','jbay','macaronis'] as const)assert.equal(venueTier(v),'qs',v);
 // Waimea is the CT's (user, Oct 2026): not a QS venue.
 assert.ok(!TIERS.qs.venues.includes('waimea'));assert.equal(venueTier('waimea'),'ct');
 assert.deepEqual(tierGoals('qs').filter(g=>g.key).map(g=>g.id).sort(),['gland-first','jbay-reverse','nias-holddown','snapper-local','snapper-tube','sunset-heat']);
});

test('a QS heat\'s result moves the heat goals once: a win on two scoring waves, a comeback, the margin',()=>{
 const l=newLadder('cletus-rawlins');l.won=['grom'];
 const heat={id:'sunset:1',won:true,scoringWaves:2,total:11.2,margin:5.4,comeback:true};
 const r=recordLadderHeat(l,'sunset',heat);
 assert.deepEqual(r.completed.map(g=>g.id).sort(),['sunset-comeback','sunset-heat','sunset-margin']);
 assert.equal(recordLadderHeat(r.ladder,'sunset',heat).ladder,r.ladder,'the same heat counts once');
 const one=recordLadderHeat(l,'sunset',{...heat,id:'sunset:2',scoringWaves:1,comeback:false,margin:1});
 assert.deepEqual(one.completed,[],'a win on one scoring wave is not the goal');
 assert.equal(recordLadderRide(l,'sunset',ride({breakId:'sunset'})).ladder.goals['sunset-heat'],undefined,'a wave alone never moves a heat goal');
});

test('the hold-down goal is the wave after a heavy hold-down breathed through, and it has to score',()=>{
 const l=newLadder('cletus-rawlins');l.won=['grom'];
 assert.equal(recordLadderRide(l,'nias',ride({breakId:'nias',afterHoldDown:true,score:3.9})).completed.length,0);
 assert.ok(recordLadderRide(l,'nias',ride({breakId:'nias',afterHoldDown:true,score:4.2})).completed.some(g=>g.id==='nias-holddown'));
 const ct=newLadder('cletus-rawlins');ct.won=['grom','qs'];
 assert.ok(recordLadderRide(ct,'waimea',ride({breakId:'waimea',end:'wipeout',wipeout:{reason:'Over the falls',severity:.8,breath:.7}})).completed.some(g=>g.id==='waimea-holddown'));
 assert.equal(recordLadderRide(l,'waimea',ride({breakId:'waimea'})).ladder,l,'Waimea waits for the CT');
});

test('the CT is every location but Waimea, ending at Pipeline, won by finishing first, every stop with a tape of its own',()=>{
 const events=TIERS.ct.gate.events!;
 assert.equal(TIERS.ct.gate.kind,'series');assert.equal(events.length,17);assert.equal(events.at(-1),'pipeline');assert.equal(new Set(events).size,17);
 assert.ok(!events.includes('waimea')&&!events.includes('wave-pool'));assert.ok(events.every(v=>v!=='wave-pool'&&isBreakId(v)));
 for(const t of ['grom','qs'] as const)for(const v of TIERS[t].gate.events!)if(v!=='wave-pool')assert.ok((events as readonly string[]).includes(v),`${v} is on the CT too`);
 assert.deepEqual(TIERS.ct.venues,[...events,'waimea']);
 assert.equal(TIERS.ct.reward,'longboard');
 for(const v of events){const own=TIER_TAPES.ct![v];assert.ok(own,v);assert.deepEqual(tapeFor(v,'ct').filter(g=>!g.id.startsWith('letters-')),own,v);}
 assert.notDeepEqual(tapeFor('snapper','ct'),tapeFor('snapper'),'the CT stop at Snapper has its own tape; a free session reads the QS\'s');
 assert.deepEqual(tapeFor('waimea','ct').filter(g=>!g.id.startsWith('letters-')),GOAL_TAPES.waimea);
 for(const v of TIERS.ct.venues)assert.equal(tapeFor(v,'ct').length,7,v);
});

test('a CT stop\'s event places move its podium and win; its records need the CT open',()=>{
 const l=newLadder('cletus-rawlins');l.won=['grom','qs'];
 const third=recordLadderEvent(l,'teahupoo',{id:'2026-teahupoo-1',place:3},'ct');
 assert.deepEqual(third.completed.map(g=>g.id),['ct-teahupoo-podium']);
 assert.deepEqual(recordLadderEvent(third.ladder,'teahupoo',{id:'2026-teahupoo-2',place:1},'ct').completed.map(g=>g.id),['ct-teahupoo-win']);
 const early=newLadder('cletus-rawlins');early.won=['grom'];
 assert.equal(recordLadderEvent(early,'snapper',{id:'x',place:1},'ct').ladder,early,'not before the CT');
 const slab=recordLadderRide(l,'teahupoo',ride({breakId:'teahupoo',inHeat:true,tubes:[{time:5.2,depth:.7,stall:0,pumps:1,backdoor:false,section:0}]}),'ct');
 assert.ok(slab.completed.some(g=>g.id==='ct-teahupoo-five'));
});

test('the Pipe double-up wants a barrel on it past the split; the Eddie counts only on a day it goes',()=>{
 const l=newLadder('cletus-rawlins');l.won=['grom','qs'];
 const tube={time:1.6,depth:.5,stall:.4,pumps:0,backdoor:false};
 const sections=[{index:0,label:'Pipeline',flags:[],moves:0,tubed:true,wiped:false},{index:1,label:'Second barrel',flags:['fork' as const],moves:0,tubed:true,wiped:false}];
 const doubleUp=(o:Partial<RideSummary>)=>recordLadderRide(l,'pipeline',ride({breakId:'pipeline',fork:'inside',sections,...o}),'ct').completed.some(g=>g.id==='ct-pipe-double-up');
 assert.ok(doubleUp({tubes:[{...tube,section:1}]}),'barrelled on the double-up and out');
 assert.ok(!doubleUp({tubes:[{...tube,section:0}]}),'a barrel before the split is not on it');
 assert.ok(!doubleUp({tubes:[]}),'riding it is not enough');
 assert.equal(recordLadderRide(l,'waimea',ride({breakId:'waimea',score:7})).ladder.goals['waimea-eddie'],undefined);
 assert.ok(recordLadderRide(l,'waimea',ride({breakId:'waimea',score:7,eddie:true})).completed.some(g=>g.id==='waimea-eddie'));
 const days=Array.from({length:600},(_,i)=>eddieDay(Date.UTC(2026,0,1)+i*86400000)).filter(Boolean).length;
 assert.ok(days>60&&days<140,`${days} Eddie days in 600`);assert.equal(eddieDay(Date.UTC(2026,9,16,1)),eddieDay(Date.UTC(2026,9,16,23)),'one call for the whole UTC day');
});

test('every stop\'s tape carries C-O-M-B-O: all five letters on one wave, before the hidden goal',()=>{
 for(const tier of LADDER_TIERS)for(const v of TIERS[tier].venues){
  const tape=tapeFor(v,tier),letters=tape.find(g=>g.id===`letters-${tier}-${v}`);
  assert.ok(letters,`${tier} ${v}`);assert.equal(letters!.target,5);assert.equal(letters!.mode,'wave','one wave, never added up across waves');
  const hidden=tape.findIndex(g=>g.hidden);if(hidden>=0)assert.equal(tape.indexOf(letters!),hidden-1);
  assert.equal(tapeFor(v,tier),tape,'the same tape each time');
 }
 const goal=tapeFor('lowers').find(g=>g.id.startsWith('letters-'))!;
 assert.equal(goal.read!({letters:5} as never),5);assert.equal(goal.read!({} as never),0);
});

test('a hidden goal gives its riddle once the tape\'s own goals are made, never its name', ()=>{
 const tape=tapeFor('duranbah'),secret=tape.find(g=>g.hidden)!,own=tape.filter(g=>!g.hidden&&!g.id.startsWith('letters-'));
 const made=(n:number)=>Object.fromEntries(own.slice(0,n).map(g=>[g.id,{value:g.target,done:true}]));
 assert.equal(hiddenClue(tape,{}),undefined);assert.equal(hiddenClue(tape,made(own.length-1)),undefined);
 // (C-O-M-B-O isn't asked for.)
 assert.equal(hiddenClue(tape,made(own.length)),secret.riddle);assert.ok(secret.riddle&&!secret.riddle.includes('1.5'));
 assert.equal(hiddenClue(tape,{...made(own.length),[secret.id]:{value:2,done:true}}),undefined);
 // Every hidden goal on every tape has a riddle.
 for(const t of LADDER_TIERS)for(const g of tierGoals(t))if(g.hidden)assert.ok(g.riddle&&g.riddle.length>12,g.id);
});

test('a goal made mid-wave is banked at once, and the wave\'s end is still recorded',()=>{
 const l=newLadder('cletus-rawlins'),air={id:1,name:'Straight air',maneuver:'straight-air',family:'air',grabs:[],airHeight:1,execution:'clean',rotation:0,held:0,backdoor:false,section:0,at:3} as unknown as RideSummary['moves'][number];
 const mid=ride({id:'wave-1',moves:[air],distance:40,end:'wipeout'});
 const live=recordLadderLive(l,'duranbah',mid);
 assert.ok(live.completed.some(g=>g.id==='dbah-air'));assert.equal(live.ladder.goals['dbah-air'].done,true);assert.deepEqual(live.ladder.rides,[],'the ride is not yet seen');
 assert.equal(recordLadderLive(live.ladder,'duranbah',mid).ladder,live.ladder,'nothing new: the same ladder back');
 const end=recordLadderRide(live.ladder,'duranbah',ride({id:'wave-1',moves:[air],distance:140,side:'left',end:'wipeout'}));
 assert.deepEqual(end.ladder.goals['dbah-sides']?.tokens,['left']);assert.ok(!end.completed.some(g=>g.id==='dbah-air'),'not completed twice');assert.deepEqual(end.ladder.rides,['wave-1']);
});
