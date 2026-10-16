import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GOAL_TAPES,LADDER_TIERS,LOCALS,TIERS,bestTwo,currentTier,localMark,localWaves,localsBest,newLadder,railTransfers,readLadder,recordLadderRide,tapeFor,tierGoals,tierProgress,venueTier,winTierGate,writeLadder,LADDER_KEY,type Ladder} from './career-ladder';
import type {RideMove,RideSummary} from './ride-log';
import {isBreakId} from './break-profile';

let rideId=0;
const move=(maneuver:RideMove['maneuver'],o:Partial<RideMove>={}):RideMove=>({id:rideId++,maneuver,family:maneuver.includes('air')?'air':maneuver==='barrel'?'barrel':['re-entry','snap','floater','tail-release','tail-blast','carving-360','tail-flair'].includes(maneuver)?'lip':'rail',name:maneuver,execution:'clean',rotation:0,held:0,airHeight:0,grabs:[],backdoor:false,section:0,at:0,...o});
const ride=(o:Partial<RideSummary>={}):RideSummary=>({id:`ride-${rideId++}`,breakId:'duranbah',side:'right',board:'shortboard',height:2,perfectWave:false,moves:[],bailed:0,lames:0,perfects:0,deadCentres:0,tubes:[],sections:[],sectionChain:0,moveChain:0,pumps:0,topSpeed:0,distance:120,end:'made',zones:[],score:0,...o});
const memory=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v)};};

test('every tape has five goals and one hidden, ids unique, and every venue is a real break or the pool',()=>{
 const ids=new Set<string>();
 for(const [venue,tape] of Object.entries(GOAL_TAPES)){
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
 assert.equal(venueTier('duranbah'),'grom');assert.equal(venueTier('snapper'),'ripper');
});

test('tier wins unlock the quiver in order: fish, step-up, gun, longboard',()=>{
 assert.deepEqual(LADDER_TIERS.map(t=>TIERS[t].reward),['fish','stepup','gun','longboard']);
});

test('a wave moves its venue tape; a goal stays done; the same ride twice counts once',()=>{
 let l=newLadder('kelly-slater');
 const air=ride({moves:[move('straight-air',{airHeight:.9})],sectionChain:2});
 const first=recordLadderRide(l,'duranbah',air);l=first.ladder;
 assert.deepEqual(first.completed.map(g=>g.id),['dbah-air']);
 assert.equal(l.goals['dbah-combo'].value,2);assert.equal(l.goals['dbah-combo'].done,false);
 assert.equal(recordLadderRide(l,'duranbah',air).ladder,l);
 const fell=recordLadderRide(l,'duranbah',ride({end:'wipeout'})).ladder;
 assert.equal(fell.goals['dbah-air'].done,true);
});

test('going left and right off the peak collects across waves',()=>{
 let l=newLadder('kelly-slater');
 l=recordLadderRide(l,'duranbah',ride({side:'right'})).ladder;l=recordLadderRide(l,'duranbah',ride({side:'right'})).ladder;
 assert.equal(l.goals['dbah-sides'].done,false);
 const both=recordLadderRide(l,'duranbah',ride({side:'left'}));
 assert.ok(both.completed.some(g=>g.id==='dbah-sides'));
 assert.equal(recordLadderRide(newLadder('kelly-slater'),'duranbah',ride({side:'left',end:'wipeout'})).ladder.goals['dbah-sides'],undefined);
});

test('rail to rail counts bottom turns straight into a move off the top',()=>{
 const r=ride({moves:[move('bottom-turn'),move('top-carve'),move('bottom-turn'),move('face-carve'),move('bottom-turn'),move('re-entry'),move('bottom-turn'),move('cutback')]});
 assert.equal(railTransfers(r),3);
});

test('a tier opens only once the one below is won; its venues earn nothing before',()=>{
 let l=newLadder('kelly-slater');
 assert.equal(currentTier(l),'grom');
 assert.equal(recordLadderRide(l,'jbay',ride({breakId:'jbay',tubes:[{time:4,depth:.5,stall:0,pumps:1,backdoor:false,section:0}]})).ladder,l);
 assert.equal(winTierGate(l,'grom').ladder,l);
 for(const g of tierGoals('grom'))l.goals[g.id]={value:g.target,done:true};
 const p=tierProgress(l,'grom');assert.equal(p.gateOpen,true);assert.equal(p.keysDone,3);
 const won=winTierGate(l,'grom');assert.equal(won.reward,'fish');assert.equal(currentTier(won.ladder),'ripper');
 assert.equal(winTierGate(won.ladder,'grom').ladder,won.ladder);
});

test('the gate needs every key goal, not just the count',()=>{
 const l=newLadder('kelly-slater');
 for(const g of tierGoals('grom'))if(g.id!=='dbah-tube')l.goals[g.id]={value:g.target,done:true};
 assert.equal(tierProgress(l,'grom').gateOpen,false);
});

test('saves round-trip per surfer; damaged or out-of-order saves start fresh',()=>{
 const store=memory();let l:Ladder=recordLadderRide(newLadder('gabriel-medina'),'duranbah',ride({moves:[move('grab-air',{grabs:['indy']})]})).ladder;
 assert.ok(writeLadder(store,l));
 assert.deepEqual(readLadder(store,'gabriel-medina'),l);
 assert.deepEqual(readLadder(store,'kelly-slater'),newLadder('kelly-slater'));
 store.setItem(LADDER_KEY('gabriel-medina'),JSON.stringify({...l,won:['ripper']}));
 assert.deepEqual(readLadder(store,'gabriel-medina'),newLadder('gabriel-medina'));
 store.setItem(LADDER_KEY('gabriel-medina'),'{broken');
 assert.deepEqual(readLadder(store,'gabriel-medina'),newLadder('gabriel-medina'));
});

test('a tape is empty for a venue with no goals yet',()=>{assert.deepEqual(tapeFor('teahupoo'),[]);});

test('RIPPER teaches the spec: beat a local at their break, a full rotation, a set-length tube',()=>{
 assert.deepEqual(tierGoals('ripper').filter(g=>g.key).map(g=>g.id).sort(),['jbay-reverse','snapper-local','snapper-tube']);
 assert.equal(TIERS.ripper.gate.kind,'showdown');assert.ok(TIERS.ripper.gate.waves! >= 1);
});

test('a local\'s mark is their morning through the live judge, best two added up: the duel needs a session total that beats it',()=>{
 const duel=tapeFor('snapper').find(g=>g.id==='snapper-local')!,mark=localMark('snapper');
 assert.ok(mark>0&&mark<20);assert.equal(mark,bestTwo(localWaves('snapper').map(w=>w.score)));assert.ok(duel.target>mark);assert.ok(duel.label.includes(LOCALS.snapper!.name));assert.ok(duel.label.includes(mark.toFixed(2)));
 const l=newLadder('kelly-slater');l.won=['grom'];
 assert.equal(recordLadderRide(l,'snapper',ride({breakId:'snapper',score:9.9,heatTotal:mark})).ladder.goals['snapper-local'].done,false,'one big wave alone is not the total');
 assert.ok(recordLadderRide(l,'snapper',ride({breakId:'snapper',heatTotal:mark+.01})).completed.some(g=>g.id==='snapper-local'));
 const best=localsBest();for(const v of ['snapper','jbay','macaronis'] as const)assert.ok(best.mark>=localMark(v));
});

test('J-Bay\'s Impossibles and racing walls want moves in them and riding out past them; the mushy section a cutback',()=>{
 const l=newLadder('kelly-slater');l.won=['grom'];
 const zones=[{kind:'stretch',label:'Impossibles',made:true,wiped:false,tubed:false,moves:['top-carve' as const,'air-reverse' as const]},{kind:'race',label:'Racing wall',made:false,wiped:true,tubed:false,moves:[]},{kind:'mush',label:'Mushy section',made:true,wiped:false,tubed:false,moves:['cutback' as const]}];
 const done=recordLadderRide(l,'jbay',ride({breakId:'jbay',zones})).completed.map(g=>g.id).sort();
 assert.deepEqual(done,['jbay-impossible-reverse','jbay-impossibles','jbay-mush']);
 const passive=[{kind:'stretch',label:'Impossibles',made:true,wiped:false,tubed:false,moves:[]},{kind:'race',label:'Racing wall',made:true,wiped:false,tubed:false,moves:[]}];
 assert.deepEqual(recordLadderRide(l,'jbay',ride({breakId:'jbay',zones:passive})).completed,[],'riding them out alone is not enough');
});
