import test from 'node:test';
import assert from 'node:assert/strict';
import {isExitAir} from './surf-air-tricks';
import type {TrickScore} from './surf-scoring';
import {EXIT_CALLS,NOMINATOR,NOMINATOR_CALLS,NOMINATOR_RECORDS_KEY,callClock,createNominator,makesCall,pickCall,readNominatorRecords,saveNominatorRecord,scoreMaking as madeOf,seededRandom,topTier} from './nominator';

const memory=()=>{const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};};
const call=(id:string)=>NOMINATOR_CALLS.find(c=>c.id===id)!;
const banked=(s:Partial<TrickScore>):TrickScore=>({id:1,kind:'air',name:'',points:100,quality:.8,tier:3,rating:'sick bruh',status:'banked',detail:'',duration:1,held:0,rotation:0,landingAngle:5,...s});
const everywhere={air:true,barrel:true};

test('every call has its own id, a title, a hint and a tier',()=>{
 assert.equal(new Set(NOMINATOR_CALLS.map(c=>c.id)).size,NOMINATOR_CALLS.length);
 for(const c of NOMINATOR_CALLS){assert.ok(c.title&&c.hint&&c.verb,c.id);assert.ok(c.tier>=1&&c.tier<=4);}
 for(const tier of [1,2,3,4])assert.ok(NOMINATOR_CALLS.some(c=>c.tier===tier),`tier ${tier}`);
 assert.equal(call('indy-360').title,'INDY 360');assert.equal(call('indy-360').verb,'DO AN');
 assert.deepEqual(call('indy-360').parts,[['grab:indy'],['nominator:number-360']],'"Indy" then "360"');
 assert.deepEqual(call('indy-540').parts[1],['nominator:number-540','air-rotation:540'],'540 falls back to the Super Air\'s recording');
});

test('an Indy 360 is the Indy and a 360, nothing else',()=>{
 const indy360=call('indy-360');
 assert.ok(makesCall(indy360,banked({rotation:360,moves:[{kind:'grab',id:'indy'}]})));
 assert.ok(makesCall(indy360,banked({rotation:360,superAir:true,moves:[{kind:'grab',id:'indy'}]})),'a super air counts');
 assert.ok(!makesCall(indy360,banked({rotation:540,moves:[{kind:'grab',id:'indy'}]})),'a 540');
 assert.ok(!makesCall(indy360,banked({rotation:360,moves:[{kind:'grab',id:'indy'},{kind:'grab',id:'mute'}]})),'an extra grab');
 assert.ok(!makesCall(indy360,banked({rotation:360,moves:[{kind:'grab',id:'mute'}]})),'the wrong grab');
 assert.ok(!makesCall(indy360,banked({rotation:360,status:'bailed',moves:[{kind:'grab',id:'indy'}]})),'not landed');
 assert.ok(!makesCall(indy360,banked({rotation:360,status:'building',moves:[{kind:'grab',id:'indy'}]})),'not banked yet');
 assert.ok(!makesCall(call('indy'),banked({rotation:180,moves:[{kind:'grab',id:'indy'}]})),'a plain Indy has no spin');
 assert.ok(makesCall(call('indy'),banked({moves:[{kind:'grab',id:'indy'},{kind:'grab',id:'indy'}]})),'grabbed twice is still an Indy');
 assert.ok(makesCall(call('spin-360'),banked({rotation:360,moves:[]})));
 assert.ok(!makesCall(call('spin-360'),banked({rotation:360,moves:[{kind:'grab',id:'indy'}]})));
});

test('a special is that special, once round, with no grab added',()=>{
 const backflip=call('backflip');
 assert.ok(makesCall(backflip,banked({moves:[{kind:'special',id:'backflip',turns:1,timing:'clean'}]})));
 assert.ok(!makesCall(backflip,banked({moves:[{kind:'special',id:'backflip',turns:2,timing:'clean'}]})),'a double');
 assert.ok(!makesCall(backflip,banked({moves:[{kind:'special',id:'rodeo',turns:1,timing:'clean'}]})));
 assert.ok(!makesCall(backflip,banked({moves:[{kind:'grab',id:'indy'},{kind:'special',id:'backflip',turns:1,timing:'clean'}]})));
 assert.ok(!makesCall(call('indy'),banked({moves:[{kind:'grab',id:'indy'},{kind:'special',id:'backflip',turns:1,timing:'clean'}]})),'nor is it an Indy');
 assert.ok(makesCall(call('lien'),banked({moves:[{kind:'special',id:'lien',turns:1,timing:'perfect'}]})),'chord airs');
});

test('moves by their kind, either stance; face and tube tricks by name; a barrel',()=>{
 assert.ok(makesCall(call('re-entry'),banked({kind:'turn',name:'Backside re-entry',maneuver:'re-entry'})));
 assert.ok(makesCall(call('re-entry'),banked({kind:'turn',name:'Frontside re-entry',maneuver:'re-entry'})));
 assert.ok(!makesCall(call('re-entry'),banked({kind:'turn',name:'Frontside snap',maneuver:'snap'})));
 assert.ok(makesCall(call('cutback'),banked({kind:'turn',name:'Roundhouse cutback',maneuver:'roundhouse'})));
 assert.ok(makesCall(call('gouge'),banked({kind:'turn',name:'Gouge',maneuver:'gouge'})));
 assert.ok(makesCall(call('hang-ten'),banked({kind:'turn',name:'Hang Ten',maneuver:'face-trick'})));
 assert.ok(!makesCall(call('hang-ten'),banked({kind:'turn',name:'Manual',maneuver:'face-trick'})));
 assert.ok(makesCall(call('barrel'),banked({kind:'barrel',name:'Deep barrel',maneuver:'barrel'})));
 assert.ok(!makesCall(call('cutback'),banked({kind:'air',name:'Straight air'})),'an air is no move');
});

test('the clock shortens each call to a floor; harder tiers open as you survive',()=>{
 assert.equal(callClock(1),NOMINATOR.firstClock);assert.equal(callClock(2),NOMINATOR.firstClock-NOMINATOR.clockStep);
 assert.equal(callClock(100),NOMINATOR.minClock);
 assert.equal(topTier(1),1);assert.equal(topTier(2),1);assert.equal(topTier(3),2);assert.equal(topTier(6),3);assert.equal(topTier(10),4);assert.equal(topTier(40),4);
 const random=seededRandom(7);
 for(let i=0;i<40;i++)assert.equal(pickCall(1,random,everywhere).tier,1);
});

test('no air calls where the break throws none, no tube calls without a barrel, no repeats close together',()=>{
 const random=seededRandom(3);
 for(let round=1;round<30;round++){
  const c=pickCall(round,random,{air:false,barrel:false});assert.equal(c.where,'face',c.id);
  const d=pickCall(round,random,{air:true,barrel:false});assert.ok(d.where==='face'||d.where==='air',d.id);
 }
 const recent:string[]=[];
 for(let round=1;round<60;round++){const c=pickCall(round,random,everywhere,recent);assert.ok(!recent.slice(-NOMINATOR.noRepeat).includes(c.id),c.id);recent.push(c.id);}
});

test('the same seed calls the same tricks (a group heat calls everyone the same)',()=>{
 const run=(seed:number)=>{const n=createNominator('snapper',everywhere,seed),ids:string[]=[];
  let e=n.step(NOMINATOR.firstCallDelay,true).find(x=>x.type==='call');
  for(let i=0;i<8&&e?.type==='call';i++){ids.push(e.call.id);n.step(.1,true);e=n.offer(madeOf(e.call)).find(x=>x.type==='call');}
  return ids;};
 assert.deepEqual(run(42),run(42));assert.notDeepEqual(run(42),run(43));
});

test('every call can be made',()=>{for(const c of [...NOMINATOR_CALLS,...EXIT_CALLS])assert.ok(makesCall(c,madeOf(c)),c.id);});

test('no call ends the ride or needs a particular lip: no exit airs, no floater',()=>{
 for(const c of NOMINATOR_CALLS){
  assert.ok(!(c.need.kind==='air'&&c.need.special&&isExitAir(c.need.special)),`${c.id} is an exit: it ends the ride`);
  assert.ok(!(c.need.kind==='move'&&c.need.maneuver?.includes('floater')),`${c.id} is a floater: only some lips allow one`);
 }
 for(const id of ['pressure-drop','fist-pump','floater'])assert.ok(!NOMINATOR_CALLS.some(c=>c.id===id),id);
});

test('a session ends on an exit air: made the moment it is recognised in the air, before the fall',()=>{
 assert.ok(EXIT_CALLS.length>=5&&EXIT_CALLS.every(c=>c.finale&&c.need.kind==='air'&&!!c.need.special&&isExitAir(c.need.special)),'the finale is always an exit air');
 assert.ok(EXIT_CALLS.some(c=>c.id==='pressure-drop')&&EXIT_CALLS.some(c=>c.id==='fist-pump'));
 const n=createNominator('snapper',everywhere,5);
 let e=n.step(NOMINATOR.firstCallDelay,true).find(x=>x.type==='call');
 while(e?.type==='call'&&e.round<NOMINATOR.sessionCalls){
  assert.ok(!e.call.finale,`call ${e.round} is no exit (${e.call.id})`);
  n.step(.1,true);
  if(e.call.need.kind==='air'&&e.call.need.special)assert.deepEqual(n.recognise(e.call.need.special),[],'only the finale is made in the air');
  e=n.offer(madeOf(e.call)).find(x=>x.type==='call');
 }
 assert.ok(e?.type==='call'&&e.round===NOMINATOR.sessionCalls&&e.call.finale,'the last call is the finale');
 if(e?.type!=='call'||e.call.need.kind!=='air'||!e.call.need.special)throw Error('no finale');
 const exit=e.call.need.special,other=EXIT_CALLS.find(c=>c.id!==exit)!.id as typeof exit;
 assert.deepEqual(n.recognise(exit),[],'not before its clock has run');
 n.step(.5,true);
 assert.deepEqual(n.recognise(other),[],'another exit: nothing');
 const done=n.recognise(exit);assert.deepEqual(done.map(x=>x.type),['made','complete']);
 assert.ok(n.complete&&n.finished&&!n.eliminated);
 assert.deepEqual(n.step(1,false,true),[],'the fall into the water after it changes nothing');
 assert.deepEqual(n.offer(madeOf(e.call)),[],'nor does its banked landing');
 const sum=n.summary();assert.ok(sum.complete);assert.equal(sum.survived,NOMINATOR.sessionCalls);assert.equal(sum.made.at(-1)?.call.id,exit);
});

test('an exit air landed on another call does nothing; the finale banked at touchdown still completes it',()=>{
 const n=createNominator('pipeline',everywhere,9);n.step(NOMINATOR.firstCallDelay,true);n.force('indy');n.step(.2,true);
 assert.deepEqual(n.recognise('pressure-drop'),[]);assert.deepEqual(n.offer(madeOf(EXIT_CALLS.find(c=>c.id==='pressure-drop')!)),[]);
 assert.equal(n.force('nose-dive',NOMINATOR.sessionCalls)?.type,'call');assert.equal(n.round,NOMINATOR.sessionCalls);
 n.step(.2,true);assert.deepEqual(n.offer(madeOf(n.call!)).map(x=>x.type),['made','complete']);
});

test('a run: the call, the clock on your feet only, survived and the next call at once, eliminated when the clock runs out',()=>{
 const n=createNominator('lowers',everywhere,1);
 assert.deepEqual(n.step(1,false),[]);
 const first=n.step(1,false)[0];assert.equal(first?.type,'call');assert.equal(n.round,1);assert.equal(n.clock,callClock(1));
 if(first?.type!=='call')throw Error('no call');
 assert.deepEqual(n.offer(madeOf(first.call)),[],'already landing as the call is made: its clock has not run');
 n.step(5,false);assert.equal(n.clock,callClock(1),'paddling: the clock waits');assert.ok(!n.running);
 n.step(4,true);assert.equal(n.clock,callClock(1)-4);assert.ok(n.running);
 assert.deepEqual(n.offer(banked({kind:'turn',name:'Nothing',maneuver:'bottom-turn'})),[],'the wrong move does nothing');
 const made=n.offer(madeOf(first.call));assert.deepEqual(made.map(e=>e.type),['made','call'],'the next call the moment the call is made');
 assert.equal(made[0].type==='made'&&made[0].spare,callClock(1)-4);assert.equal(n.survived,1);
 const second=made[1];assert.equal(n.phase,'called');assert.equal(n.round,2);assert.equal(n.clock,callClock(2));
 assert.ok(second.type==='call'&&second.call.id!==first.call.id&&second.round===2);
 assert.deepEqual(n.offer(madeOf(first.call)),[],'one move makes one call: the next call\'s clock has not run');
 const ticks:number[]=[];let out;
 for(let i=0;i<200&&!n.eliminated;i++)for(const e of n.step(.25,true)){if(e.type==='tick')ticks.push(e.seconds);out=e;}
 assert.deepEqual(ticks,[5,4,3,2,1]);
 assert.equal(out?.type,'eliminated');assert.equal(out?.type==='eliminated'&&out.cause,'time');
 assert.deepEqual(n.step(1,true),[],'nothing after');assert.equal(n.summary().survived,1);assert.equal(n.summary().made[0].call.id,first.call.id);assert.equal(n.summary().cause,'time');
});

test('a wipeout with a call on you, once you are up, eliminates; before you are up on the wave it does not',()=>{
 const n=createNominator('pipeline',everywhere,2);n.step(NOMINATOR.firstCallDelay,false);
 n.newWave();assert.deepEqual(n.step(.1,false,true),[],'missed the takeoff');
 n.step(1,true);const out=n.step(.1,false,true);assert.equal(out[0]?.type,'eliminated');assert.equal(n.summary().cause,'wipeout');
});

test('records keep each break\'s most calls survived',()=>{
 const s=memory();
 assert.deepEqual(saveNominatorRecord(s,{breakId:'snapper',survived:4,round:5,seed:1,made:[]}),{record:{best:4,runs:1},newBest:true});
 assert.deepEqual(saveNominatorRecord(s,{breakId:'snapper',survived:2,round:3,seed:2,made:[]}),{record:{best:4,runs:2},newBest:false});
 assert.deepEqual(readNominatorRecords(s),{snapper:{best:4,runs:2}});
 s.setItem(NOMINATOR_RECORDS_KEY,'{"snapper":{"best":-1},"__proto__":{"best":3}}');assert.deepEqual(readNominatorRecords(s),{});
});
