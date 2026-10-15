import test from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {createTailFlair,flairChordAt,stepFlairBalance,tailFlairActive} from './surf-tail-flair';
import {reoLipU} from './surf-backside-reo';
import {createSurfScoring} from './surf-scoring';
import {setRidePace} from './ride-pace';

function rider(){const m=startDynamicRide(30,ridingDefaults);m.x+=10;m.u=.255;m.heading=m.course=1.05;m.speed=13;m.velocityAlong=13*Math.cos(m.heading);m.velocityAcross=13*Math.sin(m.heading);return m;}
function tick(m:ReturnType<typeof rider>,held=true,rail=-.6,eligible=true){stepDynamicRide(m,rail,1/120,30+m.age,ridingDefaults,.7,.6,0,0,0,undefined,{stall:0,armDrag:0},false,{held,eligible});}

test('Circle vertical approach pivots and slides across its travel direction',()=>{
 const m=rider();for(let i=0;i<120&&m.tailFlair.phase!=='slide';i++)tick(m);
 assert.equal(m.tailFlair.phase,'slide');assert.equal(m.aerial.phase,'grounded');assert.equal(m.grab,0);
 assert.ok(Math.abs(m.heading-m.course)>1.3,'heading and velocity separate for a boardslide');
 const x=m.x;for(let i=0;i<30;i++)tick(m,true,0);
 assert.ok(m.x>x+1,'slide travels along the lip');assert.equal(m.u,2/7);assert.equal(m.lipCarve.exposure,0,'mid-board sits on the crest; the tail half hangs behind it');assert.ok(m.lipCarve.active);
});

test('the first slide is forgiving, difficulty grows and opposing input corrects the balance',()=>{
 const f=createTailFlair();for(let i=0;i<60;i++)stepFlairBalance(f,0,1/120);
 assert.ok(Math.abs(f.balance)<.2);const initial=f.difficulty;
 for(let i=0;i<120;i++)stepFlairBalance(f,0,1/120);
 assert.ok(f.difficulty>initial+1);const correct={...f},wrong={...f};
 for(let i=0;i<20;i++){stepFlairBalance(correct,-1,1/120);stepFlairBalance(wrong,1,1/120);}
 assert.ok(Math.abs(correct.balance)<Math.abs(wrong.balance));
 const snapshot={...f};stepFlairBalance(f,1,0);assert.deepEqual(f,snapshot);
});

test('a balanced hold releases into a successful reentry and one combo addition',()=>{
 const m=rider(),scoring=createSurfScoring();let release=false,returned=false;const events=[];
 for(let i=0;i<600;i++){
  const f=m.tailFlair;if(f.slideTime>=1.3)release=true;
  const rail=f.phase==='slide'?Math.max(-1,Math.min(1,-f.balance*.8-f.balanceVelocity*.6)):-.6;
  tick(m,!release,rail);const current=scoring.step(m,1/120,1,{squareHeld:false});events.push(...current);
  if(!release)assert.equal(current.filter(e=>e.name==='Tail flair').length,0,'hold stays provisional');
  assert.equal(m.reason,'');
  if(m.tailFlair.phase==='landed'){returned=true;break;}
 }
 assert.ok(returned);assert.ok(m.u<.25);assert.equal(m.lipCarve.active,false);
 const moves=events.filter(e=>e.name==='Tail flair');assert.equal(moves.length,1);assert.equal(moves[0].status,'banked');assert.ok(moves[0].points>400);
 for(let i=0;i<10;i++){tick(m,false,0);assert.equal(scoring.step(m,1/120).filter(e=>e.name==='Tail flair').length,0);}
});

test('uncorrected extended sliding loses balance and never banks the pending move',()=>{
 const m=rider(),scoring=createSurfScoring();const events=[];
 for(let i=0;i<1200&&!m.reason;i++){tick(m,true,m.tailFlair.phase==='slide'?0:-.6);events.push(...scoring.step(m,1/120));}
 assert.match(m.reason,/lost balance/);assert.ok(m.tailFlair.slideTime>1);
 const moves=events.filter(e=>e.name==='Tail flair');assert.equal(moves.length,1);assert.equal(moves[0].status,'bailed');assert.equal(moves[0].points,0);
});

test('normal turns, disabled bullet time, held aerial grabs and free flight cannot initiate a tail flair',()=>{
 for(const scenario of ['released','disabled','air','low','airGrabBlocked']){
  const m=rider();m.u=scenario==='low'?.18:.276;if(scenario==='air')m.aerial.phase='flight';
  if(scenario==='airGrabBlocked')m.aerial.groundGrabBlocked=true;
  tick(m,scenario!=='released',-.6,scenario!=='disabled');assert.equal(tailFlairActive(m.tailFlair),false,scenario);
 }
 const m=rider();for(let i=0;i<60;i++)tick(m);const snapshot=structuredClone(m.tailFlair);
 stepDynamicRide(m,1,0,30+m.age,ridingDefaults,0,0,0,0,0,undefined,undefined,false,{held:false,eligible:false});assert.deepEqual(m.tailFlair,snapshot);
});


test('releasing during the pivot starts reentry without snapping the contact or board pose',()=>{
 const m=rider();for(let i=0;i<120&&m.tailFlair.phase!=='pivot';i++)tick(m);
 for(let i=0;i<13;i++)tick(m);
 const before={u:m.u,weight:m.tailFlair.weight,pitch:m.tailFlair.pitch};tick(m,false);
 assert.equal(m.tailFlair.phase,'reentry');assert.ok(Math.abs(m.u-before.u)<.004);assert.ok(Math.abs(m.tailFlair.weight-before.weight)<.1);assert.ok(Math.abs(m.tailFlair.pitch-before.pitch)<.12);
});

test('under the tight pace the tail flair is R1 + Circle: Circle alone at the lip is the cutback\'s (the player, Oct 13)',()=>{
 setRidePace('tight');
 try{
  const step=(m:ReturnType<typeof rider>,chord:boolean)=>stepDynamicRide(m,-.6,1/120,30+m.age,ridingDefaults,.7,.6,0,0,0,undefined,{stall:0,armDrag:0},false,{held:true,eligible:true,chord});
  const alone=rider(),chorded=rider();
  for(let i=0;i<60;i++){step(alone,false);step(chorded,true);}
  assert.ok(!(alone.tailFlair.mode===undefined&&tailFlairActive(alone.tailFlair)),'Circle alone: no lip slide');
  assert.ok(tailFlairActive(chorded.tailFlair)&&chorded.tailFlair.mode===undefined,'R1 + Circle: the lip slide');
 }finally{setRidePace('classic');}
});

test('R1 + Circle is the tail flair chord only at the lip: anywhere else it is the hand drag and the cutback',()=>{
 // (The player, Oct 14: limit the R1 chord to the lip only.)
 const s0={...ridingDefaults},t0=40/(s0.waveSpeed/3.6)+29/s0.speed+4,m=startDynamicRide(t0,s0);
 const lip=reoLipU(m.x,t0,s0,.25);
 Object.assign(m,{u:lip-.005});assert.equal(flairChordAt(m,t0,s0),true,'at the lip');
 Object.assign(m,{u:lip+.01});assert.equal(flairChordAt(m,t0,s0),true,'over it');
 Object.assign(m,{u:lip-.05});assert.equal(flairChordAt(m,t0,s0),false,'down the face: the cutback');
 Object.assign(m,{u:.16});assert.equal(flairChordAt(m,t0,s0),false,'low on the face');
 Object.assign(m,{u:lip});Object.assign(m.tailFlair,{mode:'cutback',phase:'pivot'});
 assert.equal(flairChordAt(m,t0,s0),false,'not in a cutback laid over from just under the lip');
 Object.assign(m.tailFlair,{mode:'cutback',phase:'landed'});assert.equal(flairChordAt(m,t0,s0),true,'after it, at the lip again');
 m.aerial.phase='flight';assert.equal(flairChordAt(m,t0,s0),false,'not in the air');
});
