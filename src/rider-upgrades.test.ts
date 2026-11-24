import test from 'node:test';
import assert from 'node:assert/strict';
import {STAT_KEYS,STAT_UPGRADES,floaterReach,airTimeScale,hardLandingLimit,landingLimitDeg,paddlePower,riderHandling,riderUpgrades,setRiderUpgrades,statEffect} from './rider-upgrades';
import {airApexHeight,airTimeToDrop} from './air-gravity';
import {QUIVER,getBoardHandling,type BoardHandling} from './surf-quiver';
import {startDynamicRide} from './surf-dynamics';
import {tryAerialLaunch} from './surf-aerial';
import {defaults} from './wave';

const KNOBS=['drive','burst','rail','rollResponse','tubeStability','airLift','spin'] as const;

test('with no pips the ride is exactly as it was: the board alone, the paddle and the landing limits untouched',()=>{
 setRiderUpgrades();
 assert.equal(riderHandling('fish',2),getBoardHandling('fish',2));
 assert.equal(paddlePower(),1);assert.equal(landingLimitDeg(),65);assert.equal(hardLandingLimit(),13);
});

test('each rating\'s pips move only its own knobs, and a maxed one at most half the quiver\'s biggest difference',t=>{
 t.after(()=>setRiderUpgrades());
 const base=getBoardHandling('shortboard');
 const owns:Record<typeof STAT_KEYS[number],readonly (typeof KNOBS[number])[]>={speed:['drive'],power:['burst'],control:[],agility:['rail','rollResponse'],barrel:['tubeStability'],air:['airLift','spin']};
 for(const key of STAT_KEYS){
  setRiderUpgrades({[key]:STAT_UPGRADES.cap});
  const h=riderHandling('shortboard');
  for(const knob of KNOBS){
   if(!owns[key].includes(knob)){assert.equal(h[knob],base[knob],`${key} leaves ${knob} alone`);continue;}
   const spread=Math.max(...Object.values(QUIVER).map((b:BoardHandling)=>Math.abs(b[knob]-base[knob])));
   assert.ok(h[knob]>base[knob],`${key} raises ${knob}`);
   assert.ok(h[knob]-base[knob]<=spread/2+1e-9,`${key} maxed: ${knob} +${(h[knob]-base[knob]).toFixed(3)} within half the quiver's ${spread.toFixed(3)}`);
  }
  assert.equal(paddlePower()>1,key==='speed');
  assert.equal(floaterReach(),key==='speed'?2:1,'Speed maxed: a floater twice as far across the top');
  assert.equal(landingLimitDeg()>65&&hardLandingLimit()>13,key==='control');
  assert.match(statEffect(key,STAT_UPGRADES.cap),/\d/);
 }
});

test('pips are whole, capped and never negative; a change reaches the handling straight away',t=>{
 t.after(()=>setRiderUpgrades());
 setRiderUpgrades({air:99,speed:-3,power:NaN,agility:2.7});
 assert.deepEqual({...riderUpgrades()},{speed:0,power:0,control:0,agility:2,barrel:0,air:STAT_UPGRADES.cap});
 const before=riderHandling('shortboard').airLift;setRiderUpgrades({air:1});assert.ok(riderHandling('shortboard').airLift<before);
});

test('Air\'s pips: a pro\'s air off the same lip is as high but quicker, a learner\'s floatier',t=>{
 t.after(()=>setRiderUpgrades());
 // (The user, Oct 19 2026: "pro riders should get less time in the air ... learners more lofty and floaty".)
 const launch=(air:number)=>{
  setRiderUpgrades({air});const m=startDynamicRide(26.125,defaults);
  Object.assign(m,{u:.25,heading:1.05,course:1.05,speed:9,velocityAlong:4,velocityAcross:8});Object.assign(m.aerial,{wasHeld:true,charge:.45});
  assert.ok(tryAerialLaunch(m,false,1/120,26.125,defaults));
  const p=m.aerial.airProfile!,scale=airTimeScale();
  return {apex:airApexHeight(m.aerial.launchVy,p,scale),airtime:airTimeToDrop(m.aerial.launchVy,0,p,scale),apexPull:p.hang};
 };
 const pro=launch(STAT_UPGRADES.cap),learner=launch(0);
 assert.ok(pro.apex>learner.apex*.98,`as high (${pro.apex.toFixed(2)} vs ${learner.apex.toFixed(2)} m)`);
 assert.ok(pro.airtime<learner.airtime*.95,`quicker (${pro.airtime.toFixed(2)} vs ${learner.airtime.toFixed(2)} s)`);
 assert.ok(pro.apexPull>learner.apexPull,'firmer over the top');
});
