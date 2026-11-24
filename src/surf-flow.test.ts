import test from 'node:test';
import assert from 'node:assert/strict';
import {readControlPlan,createFlowPump,stepFlowPump,cancelFlowPump,createFlowWindow,stepFlowWindow,flowTakeoffScale,type FlowPumpInput} from './surf-flow';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
import {createSurfCombo} from './surf-combo';
import {createSurfScoring,scoreTurn,type TrickScore} from './surf-scoring';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {defaults} from './wave';
import {AIR_TRICKS,createAirTrick,stepAirTrick} from './surf-air-tricks';
const pad=():SurfPad=>({index:0,id:'flow pad',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
const move=(id:number):TrickScore=>({...scoreTurn({duration:1,arc:1,bank:.5,slip:0,entrySpeed:10,exitSpeed:10,power:0,grab:0,minU:.17,maxU:.22}),id,status:'banked',points:400});
const input:FlowPumpInput={dt:1/120,pressure:0,u:.17,across:1,speed:8,alignment:1,bank:.3,grounded:true,inside:false,blocked:false,distance:10,ceiling:18};
function stroke(hz=120,hold=.4,overrides:Partial<FlowPumpInput>={}){
 const p=createFlowPump();let gain=0,distance=0;const tick=(pressure:number)=>{distance+=8/hz;gain+=stepFlowPump(p,{...input,...overrides,dt:1/hz,pressure,distance})/hz;};
 for(let i=0;i<Math.ceil(hz*.2);i++)tick(0);
 for(let i=0;i<Math.round(hz*hold);i++)tick(1);
 for(let i=0;i<hz;i++)tick(0);
 return {p,gain};
}
test('Plan A is the default; only an explicit Plan B preference enables it',()=>{
 assert.equal(readControlPlan(new URLSearchParams()),'classic');
 assert.equal(readControlPlan(new URLSearchParams('controls=flow')),'flow');
 assert.equal(readControlPlan(new URLSearchParams('controls=classic'),{getItem:()=> 'flow'}),'classic');
 assert.equal(readControlPlan(new URLSearchParams(),{getItem:()=>{throw Error();}}),'classic');
});
test('Plan B separates triggers, air, stall, grab selection, intensity and bumpers',()=>{
 // (Chords off: this presses ✕ and then ○ within a millisecond, which the two-button chords read as ✕ + ○; in play ✕
 // is held from the launch long before the grab.)
 const p=pad(),r=createSurfGamepad({chords:false});p.axes=[-.8,.7,.4,-.8];p.buttons[7].value=.63;p.buttons[6].value=.29;p.buttons[0].pressed=true;
 const a=r.read([p],true,false,'flow');assert.equal(a.pump,.63);assert.equal(a.crouch,.29);assert.equal(a.aerial,true);assert.equal(a.power,0);assert.ok(a.stall>0&&a.stall<1,'stick Down feathers the tail stall');assert.ok(a.rail>0&&a.turnIntensity>.5&&a.weight<0);
 p.buttons[2].pressed=true;assert.equal(r.read([p],true,false,'flow').stall,1);
 p.buttons[1].pressed=true;p.axes=[-1,1,0,-1];p.buttons[4].pressed=true;
 const air=r.read([p],true,true,'flow');assert.equal(air.aerialGrab,'nose');assert.equal(air.airSpin,-.65);assert.equal(air.stall,0);assert.equal(air.trick.held,true);assert.equal(air.trick.id,'mctwist');
 p.buttons[2].pressed=false;p.buttons[3].pressed=true;assert.equal(r.read([p],true,false,'flow').trick.held,false);
 const blur=r.read([p],false,false,'flow');assert.equal(blur.pump,0);assert.equal(blur.trick.held,false);
 assert.equal(r.read([],true,false,'flow').pump,0);
});
test('perfect pump beats no input while early, late and unconnected strokes bleed speed',()=>{
 const perfect=stroke();assert.equal(perfect.p.cycles,1);assert.ok(perfect.p.quality>.9);assert.ok(perfect.gain>1);
 for(const result of [stroke(120,.08),stroke(120,.9),stroke(120,.4,{u:.21}),stroke(120,.4,{bank:0})]){assert.equal(result.p.cycles,0);assert.ok(result.gain<0);}
 assert.equal(stroke(120,.4,{grounded:false}).gain,0);
});
test('pump timing survives 30/60/120 Hz and frozen time; hold spam cannot build speed',()=>{
 const gains=[30,60,120].map(hz=>stroke(hz).gain);assert.ok(Math.max(...gains)-Math.min(...gains)<.16);
 const p=createFlowPump(),before=structuredClone(p);stepFlowPump(p,{...input,dt:0,pressure:1});assert.deepEqual(p,before);
 for(let i=0;i<600;i++)stepFlowPump(p,{...input,pressure:1,distance:10+i*.1});assert.equal(p.cycles,0);assert.equal(p.impulse,0);
 cancelFlowPump(p);stepFlowPump(p,{...input,pressure:0});assert.equal(p.impulse,0);
});
test('successful repeated strokes compound, capped speed gives no extra impulse, stall cancels stored work',()=>{
 const p=createFlowPump();let distance=0;
 for(let cycle=0;cycle<3;cycle++)for(let n=0;n<144;n++){distance+=8/120;stepFlowPump(p,{...input,distance,pressure:n>=24&&n<71?1:0});}
 assert.equal(p.cycles,3);assert.equal(p.streak,3);
 assert.ok(stroke(120,.4,{speed:18,ceiling:18}).gain<=0);
 p.impulse=2;stepFlowPump(p,{...input,blocked:true});assert.equal(p.impulse,0);
});
test('section window requires fresh entry with speed, angle and no stall',()=>{
 const w=createFlowWindow();stepFlowWindow(w,.01,'bottom',3,1,false);assert.equal(w.open,false);
 stepFlowWindow(w,.01,'wall',8,1,false);assert.equal(w.open,true);
 stepFlowWindow(w,0,'lip',8,1,false);assert.equal(w.section,'wall');
 stepFlowWindow(w,3,'wall',8,1,false);assert.equal(w.open,false);
 stepFlowWindow(w,.01,'lip',8,.4,false);assert.equal(w.open,false);
 stepFlowWindow(w,.01,'barrel',8,1,true);assert.equal(w.open,false);
});
test('Flow completed moves refill the link clock and a stalled chain banks once on timeout',()=>{
 const c=createSurfCombo(()=>true);c.add(move(1));assert.equal(c.step(7,null),0);assert.equal(c.remaining,1);
 c.add(move(2));assert.equal(c.multiplier,1.5);assert.equal(c.remaining,8);
 c.setFlowLink(true,true);c.add(move(3));assert.equal(c.multiplier,1.5);assert.equal(c.frozen,true);
 assert.equal(c.step(7,null),0);assert.equal(c.remaining,1);assert.equal(c.step(1,null),1800);
 assert.equal(c.phase,'banked');assert.equal(c.finish(),0);assert.equal(c.step(.1,null),0);assert.equal(c.best?.points,1800);
 c.setFlowLink(true,false);c.add(move(4));assert.equal(c.count,1);assert.equal(c.multiplier,1);assert.equal(c.step(8,null),400);
});
test('Flow active moves have bounded timer protection, pause freezes time, and stalls do not',()=>{
 const c=createSurfCombo(()=>true);c.add(move(1));c.step(6,null);
 const active={...move(0),kind:'air' as const,status:'building' as const};
 for(let i=0;i<600;i++)assert.equal(c.step(1/60,active),0);
 assert.equal(c.remaining,2);assert.equal(c.holding,true);
 c.step(0,null);c.step(NaN,null);assert.equal(c.remaining,2);
 c.setFlowLink(true,true);assert.equal(c.step(1,active),0);assert.equal(c.remaining,1);assert.equal(c.holding,false);
 assert.equal(c.step(1,active),400);
 c.reset();c.add(move(1));let payout=0;
 for(let i=0;i<1500;i++)payout+=c.step(1/60,active);
 assert.equal(payout,400);assert.notEqual(c.phase,'linking','A held move cannot prevent banking forever');
});
test('Flow fall resets multiplier and forfeits all pending points',()=>{
 const c=createSurfCombo(()=>true);c.add(move(1));c.add(move(2));c.step(.1,null,true);assert.equal(c.points,0);assert.equal(c.multiplier,1);assert.equal(c.finish(),0);
 c.add(move(3));assert.equal(c.count,1);assert.equal(c.multiplier,1);
});
function scoringRun(fail=false){
 const score=createSurfScoring(()=>undefined,()=>true),m=startDynamicRide(26,defaults),dt=1/120;
 m.u=.2;m.speed=10;m.heading=m.course=0;m.pressure=.8;m.bank=.5;
 for(let i=0;i<120;i++){m.age+=dt;m.heading=m.course+=.012;score.step(m,dt);}
 m.pressure=0;for(let i=0;i<20;i++){m.age+=dt;score.step(m,dt);}
 assert.ok(score.combo.points>0);assert.equal(score.total,0);assert.ok(score.last?.provisional);
 if(fail){m.reason='wipeout';m.age+=dt;score.step(m,dt);}
 return score;
}
test('wave end still banks a pending Flow combo once and an unbanked wipeout pays nothing',()=>{
 const score=scoringRun(),pending=score.combo.points;score.endSection();score.finishRide();assert.equal(score.total,pending);assert.equal(score.completed[0].provisional,false);score.finishRide();assert.equal(score.total,pending);
 const failed=scoringRun(true);failed.endSection(true);failed.finishRide();assert.equal(failed.total,0);assert.equal(failed.count,0);assert.equal(failed.completed.length,0);
});
function scoringLine(hz=120){
 const score=createSurfScoring(()=>undefined,()=>true),m=startDynamicRide(26,defaults),dt=1/hz;
 m.u=.2;m.speed=10;m.heading=m.course=0;m.pressure=0;m.bank=.5;
 const tick=(delta=0,stalled=false)=>{m.age+=dt;m.heading=m.course+=delta;return score.step(m,dt,1,{stalled});};
 const wait=(seconds:number,stalled=false)=>{for(let i=0;i<Math.round(seconds*hz);i++)tick(0,stalled);};
 const carve=()=>{
  const before=score.count;m.u=m.u===.2?.24:.2;m.pressure=.8; // (a top carve off the lip and a face carve on the wall: a bottom turn is no move)
  for(let i=0;i<hz;i++)tick(1.44/hz);
  m.pressure=0;
  for(let i=0;i<hz/2&&score.count===before;i++)tick();
  assert.equal(score.count,before+1);assert.equal(score.combo.remaining,8,'Completion refills the full link window');
 };
 return {score,m,tick,wait,carve};
}
test('Flow scorer banks a single move at link expiry at 30, 60 and 120 Hz without duplicate payout',()=>{
 for(const hz of [30,60,120]){
  const {score,m,wait,carve}=scoringLine(hz);carve();const pending=score.combo.points;
  assert.ok(pending>0);assert.equal(score.total,0);
  wait(7);const remaining=score.combo.remaining;score.step(m,0);assert.equal(score.combo.remaining,remaining);
  assert.equal(score.total,0);wait(1);
  assert.equal(score.combo.phase,'banked');assert.equal(score.total,pending);assert.equal(score.comboBonus,0);
  assert.equal(score.completed[0].provisional,false);assert.equal(score.byKind.turn,pending);
  wait(10);score.finishRide();score.finishRide();assert.equal(score.total,pending);
 }
});
test('Flow timed payouts include the multiplier and a later wipeout preserves earlier banked combos',()=>{
 const {score,m,tick,wait,carve}=scoringLine();carve();wait(5);carve();
 assert.equal(score.combo.count,2);assert.equal(score.combo.multiplier,1.5);assert.equal(score.total,0);
 const payout=score.combo.points,extra=score.combo.bonus;wait(8);
 assert.equal(score.total,payout);assert.equal(score.comboBonus,extra);assert.equal(score.byKind.turn,payout);
 assert.ok(score.completed.every(move=>!move.provisional));
 const bankedIds=score.completed.map(move=>move.id);carve();
 assert.equal(score.combo.count,1);assert.equal(score.combo.multiplier,1);assert.ok(score.last?.provisional);
 m.reason='wipeout';tick();score.endSection(true);score.finishRide();
 assert.equal(score.total,payout);assert.equal(score.comboBonus,extra);assert.equal(score.byKind.turn,payout);
 assert.equal(score.count,2);assert.deepEqual(score.completed.map(move=>move.id),bankedIds);
 assert.equal(score.combo.points,0);assert.equal(score.last?.status,'bailed');
});
test('a completed Flow move links on the final timer tick and keeps the entire new window',()=>{
 const {score,m,tick,carve}=scoringLine();carve();m.u=.2;m.pressure=.8;
 for(let i=0;i<120;i++)tick(.012);
 m.pressure=0;for(let i=0;i<14;i++)tick();assert.ok(score.active);
 score.combo.setFlowLink(true,true);score.combo.step(score.combo.remaining-1/120,score.active);
 assert.ok(score.combo.remaining<.009);
 tick();
 assert.equal(score.combo.count,2);assert.equal(score.combo.remaining,8);assert.equal(score.total,0);
 m.pressure=0;score.finishRide();assert.equal(score.total,score.combo.points);
});
test('Plan B reduces automatic drive and applies earned pump forces through the same contact solver',()=>{
 const a=startDynamicRide(26,defaults),b=structuredClone(a),c=structuredClone(a);
 for(const m of [a,b,c]){m.heading=m.course=0;m.velocityAlong=m.speed=8;m.velocityAcross=0;}
 const tick=(m:typeof a,flow?:{turn:number;pumpAcceleration:number;tuck:number})=>stepDynamicRide(m,0,1/120,26,defaults,0,0,0,0,0,undefined,undefined,false,undefined,flow);
 tick(a);tick(b,{turn:0,pumpAcceleration:0,tuck:0});tick(c,{turn:0,pumpAcceleration:8,tuck:0});
 assert.ok(a.velocityAlong>b.velocityAlong);assert.ok(c.velocityAlong>b.velocityAlong);
 assert.ok(flowTakeoffScale(.9,20)>flowTakeoffScale(.2,40));
});


test('Plan B air buttons select both trick families only in air, including a held landing',()=>{
 const p=pad(),r=createSurfGamepad();r.read([p],true,false,'flow');
 for(const [button,family] of [[2,'square'],[3,'triangle']] as const){
  for(const [x,y] of [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]){
   p.axes=[0,0,x,y];p.buttons[button].pressed=true;
   const air=r.read([p],true,true,'flow');
   assert.equal(air.stall,0);assert.ok(air.trick.id);
   assert.equal(AIR_TRICKS[air.trick.id!].family,family);
   assert.equal(r.read([p],true,false,'flow').trick.held,false,'Air tricks stop when the board touches down');
   p.buttons[button].pressed=false;r.read([p],true,false,'flow');
  }
 }
 p.axes=[0,0,0,0];p.buttons[3].pressed=true;const surface=r.read([p],true,false,'flow');
 assert.equal(surface.active,false);assert.equal(surface.trick.held,false);assert.equal(surface.aerial,false);assert.equal(surface.stall,0);
});
test('Plan B Triangle input reaches the existing automatic signature animation and catch',()=>{
 const p=pad(),r=createSurfGamepad(),trick=createAirTrick(false,'auto');r.read([p],true,true,'flow');
 p.axes=[0,0,1,0];p.buttons[3].pressed=true;
 const intent=r.read([p],true,true,'flow');assert.equal(intent.trick.id,'sean-penn');
 stepAirTrick(trick,intent.trick,1/120,.3,3,false,2);
 p.buttons[3].pressed=false;
 for(let i=0;i<110;i++)stepAirTrick(trick,r.read([p],true,true,'flow').trick,1/120,.3+i/120,3,false,2-i/120);
 assert.equal(trick.id,'sean-penn');assert.equal(trick.phase,'caught');assert.equal(trick.completed?.[0]?.id,'sean-penn');
});
