import {airTrickBinding,airTrickChordFamily,chordTricksEnabled,airTrickKeyboardKeys,createAirChordGate,isExitAir,isChordAirTrick,keyboardAirChord,keyboardAirTrick as mappedKeyboard} from './surf-air-tricks';
import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_TRICKS,createAirTrick,stepAirTrick,airTrickReady,airTrickDemoInput,selectAirTrick,keyboardAirTrick,type AirTrickId} from './surf-air-tricks';
import {createSurfGamepad} from './surf-gamepad';
import {isAirborne} from './surf-aerial';
import {ridingDefaults} from './wave';
import {createBreakProfile} from './break-profile';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createSurfScoring,type TrickScore} from './surf-scoring';
// (The chord-entered airs have their own tests below.)
const ids=(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(id=>!isChordAirTrick(id)),DT=1/120;
test('DualSense Square/left stick selects physical directions in air without adding yaw',()=>{
 for(const [x,y,id] of [[0,-1,'mctwist'],[0,1,'backflip'],[-1,0,'madonna'],[1,-1,'kickflip-indy'],[1,0,'varial']] as const){
  assert.equal(selectAirTrick(true,x,y).id,id);
  const pad={index:0,id:'DualSense',connected:true,mapping:'standard',axes:[x,y,-x,-y],buttons:Array.from({length:16},(_,i)=>({pressed:i===2,value:i===2?1:0}))};
  const reader=createSurfGamepad(),state=reader.read([pad],true,true);assert.equal(state.trick.id,id);assert.equal(state.rail,0);assert.equal(state.power,0);
  const face=reader.read([pad]);assert.equal(face.power,1);assert.equal(face.trick.id,id);assert.equal(face.rail,-x||0);
  assert.equal(reader.read([pad],false).trick.held,false);
  assert.equal(reader.read([]).trick.held,false);
 }
 for(const id of ids)assert.equal(keyboardAirTrick(new Set(airTrickKeyboardKeys(id))).id,id);
 assert.equal(selectAirTrick(true,.2,.2).id,null);assert.equal(selectAirTrick(false,1,0).id,null);
});
test('Square power hold carried through a real launch requires release/re-press for an air trick',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.trick.catchMode='manual';
 const pad={index:0,id:'DualSense',connected:true,mapping:'standard',axes:[0,1,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===2,value:i===2?1:0}))};
 const reader=createSurfGamepad();
 const face=reader.read([pad]);assert.equal(face.power,1);assert.equal(face.trick.id,'backflip');
 let powered=false;
 // Travel up the face with Square held and release Cross at the actual lip.
 const advance=()=>{
  pad.buttons[0].pressed=superAirDemoHeld(m);
  const input=reader.read([pad],true,isAirborne(m.aerial));
  stepDynamicRide(m,0,DT,setup.time+m.age,s,0,0,input.power,0,0,{held:input.aerial,trick:input.trick},{stall:0,armDrag:0});
  powered ||= m.power>.1;
 };
 for(let i=0;i<180&&m.aerial.flightTime<.4&&!m.reason;i++)advance();
 assert.ok(powered,'Square powered the approach');assert.ok(isAirborne(m.aerial));
 assert.equal(m.aerial.trick.wasHeld,true);
 assert.equal(m.power,0);
 assert.equal(m.aerial.trick.id,null,'a held power turn must not become an air trick');
 pad.buttons[2].pressed=false;advance();
 pad.buttons[2].pressed=true;advance();
 assert.equal(m.aerial.trick.id,'backflip');assert.equal(m.aerial.trick.phase,'executing');
});
test('hold executes, release window catches, no auto-recovery and one attempt per flight',()=>{
 for(const id of ids){
  const t=createAirTrick(false,'manual');
  for(let i=0;i<300;i++)stepAirTrick(t,airTrickDemoInput(id,t,.4,4),DT,.4,4);
  assert.equal(t.id,id);assert.equal(t.phase,'caught');assert.equal(t.weight,0);assert.ok(airTrickReady(t));
  const copy=structuredClone(t);stepAirTrick(t,{id,held:true},0,1,5);assert.deepEqual(t,copy);
  stepAirTrick(t,{id:ids.find(x=>x!==id)!,held:true},DT,1,5);assert.equal(t.id,id);
  const early=createAirTrick(false,'manual');stepAirTrick(early,{id,held:true},DT,.4,4);stepAirTrick(early,{id,held:false},DT,.4,4);
  assert.equal(early.phase,'failed');assert.equal(airTrickReady(early),false);
  const held=createAirTrick(false,'manual');for(let i=0;i<300;i++)stepAirTrick(held,{id,held:true},DT,.4,4);
  assert.equal(held.phase,'executing');assert.equal(airTrickReady(held),false);
 }
});
test('ground-held modifiers cannot trigger on takeoff; low clearance, pause and non-finite input stay safe',()=>{
 const t=createAirTrick(true,'manual');stepAirTrick(t,{id:'backflip',held:true},DT,.5,5);assert.equal(t.id,null);
 stepAirTrick(t,{id:null,held:false},DT,.5,5);stepAirTrick(t,{id:'backflip',held:true},DT,.1,.2);assert.equal(t.id,null);
 stepAirTrick(t,{id:null,held:false},DT,.5,5);stepAirTrick(t,{id:'backflip',held:true,strength:NaN},DT,.5,5);assert.ok(Number.isFinite(t.rotation));
 const copy=structuredClone(t);stepAirTrick(t,undefined,NaN,2,4);assert.deepEqual(t,copy);
});
function fly(id:AirTrickId,breakId:'cloudbreak'|'jbay',failure?:'early'|'held',dt=DT,grace=false){
 const s={...ridingDefaults,profile:createBreakProfile(breakId)},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.superAirReady=true;m.aerial.trick.catchMode='manual';m.aerial.mermaidGrace=grace;const score=createSurfScoring(),events:TrickScore[]=[];
 let landedAt:number|null=null,bankedAt:number|null=null,maxRotation=0;
 const reader=createSurfGamepad();
 const binding=airTrickBinding(id);
 const pad={index:0,id:'DualSense fixture',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 for(let i=0;i<900&&!m.reason&&!events.some(e=>e.kind==='air');i++){
  let input=airTrickDemoInput(id,m.aerial.trick,m.aerial.flightTime,m.aerial.height);
  if(failure==='held'&&m.aerial.flightTime>.35)input={id,held:true};
  if(failure==='early'&&m.aerial.trick.heldTime>.10)input={id,held:false};
  pad.buttons[0].pressed=superAirDemoHeld(m);pad.buttons[2].pressed=input.held&&binding?.family==='square';pad.buttons[3].pressed=input.held&&binding?.family==='triangle';
  pad.axes=input.held&&binding?[binding.x,binding.y,0,0]:[0,0,0,0];
  const mapped=reader.read([pad],true,isAirborne(m.aerial));
  if(!binding)mapped.trick=mappedKeyboard(new Set(input.held?airTrickKeyboardKeys(id):[]));
  if(isAirborne(m.aerial))assert.equal(mapped.power,0,'air Square cannot power turn');
  stepDynamicRide(m,mapped.rail,dt,setup.time+m.age,s,0,0,mapped.power,0,0,{held:mapped.aerial,trick:mapped.trick},{stall:0,armDrag:0});
  maxRotation=Math.max(maxRotation,m.aerial.trick.rotation);
  if(m.aerial.phase==='landing'&&landedAt===null)landedAt=m.age;
  const e=score.step(m,dt);if(e.some(e=>e.status==='banked'&&e.kind==='air'))bankedAt=m.age;events.push(...e);
 }
 return {m,score,events,landedAt,bankedAt,maxRotation};
}
test('all mapped and legacy input approaches land, catch and bank only after controlled ride-out on both breaks',t=>{
 for(const b of ['cloudbreak','jbay'] as const)for(const id of ids){
  const f=fly(id,b);t.diagnostic(JSON.stringify({id,b,phase:f.m.aerial.phase,reason:f.m.aerial.failure,landed:f.landedAt,banked:f.bankedAt,result:f.score.last}));
  assert.equal(f.m.aerial.trick.phase,'caught');assert.equal(f.score.last?.status,'banked',`${b} ${id}`);
  assert.ok(f.score.last!.name.includes(AIR_TRICKS[id].name));
  assert.ok(f.bankedAt!-f.landedAt!>=.75-DT-.0001);assert.equal(f.events.filter(e=>e.kind==='air').length,1);
 }
});
test('early release and holding through touchdown fail even when the flight would otherwise land',()=>{
 for(const id of ids)for(const failure of ['early','held'] as const){
  const f=fly(id,'cloudbreak',failure);assert.equal(f.m.aerial.phase,'wipeout',`${id} ${failure}`);
  assert.equal(f.score.total,0);assert.equal(f.score.last?.status,'bailed');assert.equal(f.m.aerial.landings,0);
 }
});
test('fixed-rate equivalents at 60 and 120 Hz keep every trick catchable',()=>{
 for(const id of ids){const f=fly(id,'jbay',undefined,1/60);assert.equal(f.score.last?.status,'banked',id);}
});

test('Mermaid’s Grace keeps every Square special catchable on actual flights on both breaks',()=>{
 for(const hz of [60,120])for(const b of ['cloudbreak','jbay'] as const)for(const id of ids){
  const f=fly(id,b,undefined,1/hz,true);assert.equal(f.m.aerial.trick.mermaidGrace,true);
  assert.equal(f.m.aerial.trick.phase,'caught');assert.equal(f.score.last?.status,'banked',`${b} ${id} ${hz}Hz`);
 }
});


test('D-pad up-right selects Kickflip Indy while left selects Madonna, with stick diagonals in a bounded sector',()=>{
 const pad={index:0,id:'DualSense',connected:true,mapping:'standard',axes:[-1,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 pad.buttons[2].pressed=true;pad.buttons[12].pressed=true;pad.buttons[15].pressed=true;
 const reader=createSurfGamepad();assert.equal(reader.read([pad],true,true).trick.id,'kickflip-indy');
 assert.equal(reader.read([pad],true,false).trick.id,'kickflip-indy','ground input is available for a short takeoff buffer');
 pad.buttons[12].pressed=pad.buttons[15].pressed=false;pad.buttons[14].pressed=true;
 assert.equal(reader.read([pad],true,true).trick.id,'madonna');
 for(const [x,y,id] of [[1,-.1,'varial'],[.1,-1,'mctwist'],[.7,-.7,'kickflip-indy']] as const)assert.equal(selectAirTrick(true,x,y).id,id);
});
test('chord airs are two-button chords + direction, ○ + △ first, then ✕ + ○, unless ?chords=off',()=>{
 // (The user, 12 Oct 2026: every button + direction was taken; "use circle and triangle first", "x+circle is the next easiest".)
 const ids=(family:string)=>(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(id=>AIR_TRICKS[id].family===family);
 for(const family of ['circle-triangle','cross-circle']){
  const dirs=ids(family).map(id=>AIR_TRICKS[id].direction);
  assert.equal(dirs.length,8,family);assert.equal(new Set(dirs).size,8,`${family}: one trick per direction`);
 }
 assert.ok(ids('circle-triangle').includes('front-flip')&&ids('circle-triangle').includes('right-flip')&&ids('circle-triangle').includes('left-flip'),'the flips sit on the easy chord');
 assert.equal(chordTricksEnabled(''),true,'the chords are on in the game');assert.equal(chordTricksEnabled('?chords=off'),false);
 assert.equal(airTrickChordFamily(false,true,true,false,false),'triangle','with the chords off the chord is plain △');
 assert.equal(airTrickChordFamily(false,true,true,false,true),'circle-triangle');
 assert.equal(airTrickChordFamily(false,true,false,true,true),'cross-circle');
 assert.equal(selectAirTrick(true,0,-1,'circle-triangle').id,'front-flip');
 assert.equal(selectAirTrick(true,1,1,'cross-circle').id,'heelflip');
});
test('a chord needs both buttons down together; a △ a moment early gives way to the chord, with no button delayed',()=>{
 const gate=createAirChordGate();
 assert.equal(gate(false,false,true,0,true),'triangle','△ counts at once (no input lag)');
 assert.equal(gate(false,true,true,.04,true),'circle-triangle','○ joins within the window');
 assert.equal(gate(false,true,true,.5,true),'circle-triangle','held, the chord stays made');
 const late=createAirChordGate();
 assert.equal(late(false,false,false,0,true,true),null,'✕ held from the launch');
 assert.equal(late(false,true,false,.6,true,true),null,'○ much later is a grab, not a ✕ + ○ chord');
 const t=createAirTrick(false,'auto');
 stepAirTrick(t,{held:true,id:'christ',strength:1},DT,.5,3,false,3);stepAirTrick(t,{held:true,id:'christ',strength:1},DT,.5,3,false,3);
 assert.equal(t.id,'christ');stepAirTrick(t,{held:true,id:'front-flip',strength:1},DT,.5,3,false,3);
 assert.equal(t.id,'front-flip','the just-started signature gives way to the chord');
 const busy=createAirTrick(false,'auto');for(let i=0;i<40;i++)stepAirTrick(busy,{held:true,id:'christ',strength:1},DT,.5,3,false,3);
 stepAirTrick(busy,{held:true,id:'front-flip',strength:1},DT,.5,3,false,3);assert.equal(busy.id,'christ','but not once it is well under way');
 assert.equal(keyboardAirChord(new Set(['KeyE','KeyT','ArrowUp']),true,0)?.id,'front-flip');
 assert.equal(keyboardAirChord(new Set(['KeyE','KeyT','ArrowUp']),false,0),null,'keyboard chords go off with them');
});
test('every chord air completes one cycle and is caught in auto catch, the flips through a full turn',()=>{
 for(const id of (Object.keys(AIR_TRICKS) as AirTrickId[]).filter(id=>isChordAirTrick(id)&&!isExitAir(id))){
  const t=createAirTrick(false,'auto');let caught=false;
  for(let i=0;i<Math.ceil(2.5/DT)&&!caught;i++){stepAirTrick(t,{held:i<4,id,strength:1},DT,i*DT,3,false,10);caught=t.phase==='caught';}
  assert.ok(caught,`${id} is caught`);assert.ok(airTrickReady(t),`${id} leaves the rider ready to land`);
 }
});
test('exits (□ + △) play through with no catch and hold their last pose for the water',()=>{
 assert.equal(airTrickChordFamily(true,false,true,false,true),'square-triangle');
 assert.equal(selectAirTrick(true,1,0,'square-triangle').id,'pressure-drop');
 const exits=(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(isExitAir);assert.equal(exits.length,8);
 const t=createAirTrick(false,'auto');
 for(let i=0;i<Math.ceil(2.5/DT);i++)stepAirTrick(t,{held:i<4,id:'back-flop',strength:1},DT,i*DT,3,false,10);
 assert.equal(t.phase,'executing','never caught');assert.equal(airTrickReady(t),false);
 assert.ok(t.rotation<Math.PI*2&&t.rotation>Math.PI*2*.99,'held at the end of its animation');
});
