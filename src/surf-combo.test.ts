import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfCombo,COMBO_LINK_SECONDS,COMBO_MAX_MULTIPLIER,groupComboMoves} from './surf-combo';
import {createSurfScoring,scoreTurn,type TrickScore} from './surf-scoring';
import {startDynamicRide} from './surf-dynamics';
import {defaults} from './wave';

const move=(id:number,kind:TrickScore['kind']='turn',points=400):TrickScore=>({...scoreTurn({duration:1.4,arc:1.5,bank:.5,slip:0,entrySpeed:12,exitSpeed:12,power:0,grab:0,minU:.18,maxU:.23}),id,kind,points,status:'banked'});
test('repeated move labels group into squared and cubed display stacks without reordering',()=>{
 assert.deepEqual(groupComboMoves(['Bottom Turn','Power Carve','bottom   turn']),[
  {name:'Bottom Turn',count:2,key:'bottom turn'},{name:'Power Carve',count:1,key:'power carve'},
 ]);
 assert.deepEqual(groupComboMoves(['A','A','A'])[0],{name:'A',count:3,key:'a'});
});
test('turn, air and barrel links refill the clock and bank the bonus exactly once',()=>{
 const c=createSurfCombo();c.add(move(1));c.step(6,null);assert.equal(c.remaining,2);
 c.add(move(2,'air',1000));assert.equal(c.multiplier,1.5);assert.equal(c.remaining,8);
 c.add(move(3,'barrel',600));assert.equal(c.multiplier,2);assert.equal(c.points,4000);
 assert.equal(c.step(COMBO_LINK_SECONDS,null),2000);assert.equal(c.phase,'banked');
 assert.equal(c.finish(),0);assert.equal(c.step(1,null),0);
});
test('active maneuvers protect the link window, pause freezes it and idle eventually banks',()=>{
 const c=createSurfCombo();c.add(move(1));c.step(6,null);
 const active={...move(0,'barrel'),status:'building' as const};
 for(let i=0;i<1200;i++)c.step(1/120,active);
 assert.equal(c.remaining,2);assert.equal(c.holding,true);
 c.step(0,null);c.step(NaN,null);assert.equal(c.remaining,2);
 c.step(1,null);assert.equal(c.remaining,1);c.step(1,null);assert.equal(c.phase,'banked');
});
test('a stale held maneuver cannot protect a chain indefinitely',()=>{
 const c=createSurfCombo();c.add(move(1));
 for(let i=0;i<2100;i++)c.step(1/120,{...move(0),status:'building'});
 assert.notEqual(c.phase,'linking');
});
test('wipeout loses only the pending bonus, duplicates do not refill and reset starts fresh',()=>{
 const c=createSurfCombo();c.add(move(1));c.add(move(2));c.step(3,null);c.add(move(2));c.add(move(1));
 assert.equal(c.remaining,5);assert.equal(c.count,2);
 assert.equal(c.step(.1,null,true),0);assert.equal(c.phase,'broken');assert.equal(c.bonus,0);assert.equal(c.base,800);
 c.add(move(3));assert.equal(c.count,1);assert.equal(c.multiplier,1);
 c.reset();c.add(move(1));assert.equal(c.count,1);
});
test('zero scores and provisional moves cannot start a combo; multiplier is capped',()=>{
 const c=createSurfCombo();c.add(move(1,'air',0));c.add({...move(2),status:'building'});assert.equal(c.phase,'idle');
 for(let id=3;id<30;id++)c.add(move(id));assert.equal(c.multiplier,COMBO_MAX_MULTIPLIER);
});
test('scorer adds combo bonus to ride total once without fabricating extra trick events',()=>{
 const s=createSurfScoring(),m=startDynamicRide(26.125,defaults),dt=1/120;let base=0;
 // (Face carves: a bottom turn is the join between moves, not a move.)
 m.u=.2;m.bank=.5;m.speed=12;m.heading=m.course=0;
 const tick=(delta=0)=>{m.age+=dt;m.heading=m.course+=delta;for(const e of s.step(m,dt))base+=e.points;};
 for(const direction of [1,-1]){
  m.pressure=direction*.8;m.bank=direction*.5;
  for(let i=0;i<140;i++)tick(direction*.012);
  m.pressure=0;for(let i=0;i<20;i++)tick();
 }
 assert.equal(s.combo.count,2);assert.equal(s.total,base);assert.equal(s.combo.multiplier,1.5);
 const remaining=s.combo.remaining;s.step(m,dt);s.step(m,0);assert.equal(s.combo.remaining,remaining);
 for(let i=0;i<1000;i++)tick();
 assert.equal(s.comboBonus,Math.round(base*.5));assert.equal(s.total,base+s.comboBonus);assert.equal(s.count,2);
 s.finishRide();assert.equal(s.total,base+s.comboBonus);
 s.reset();assert.equal(s.combo.phase,'idle');assert.equal(s.comboBonus,0);
});
