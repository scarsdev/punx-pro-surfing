import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,breakPosition,closeoutFinish,createBreakProfile,sampleBreak,TEAHUPOO_PASS,WAVE_END,waveBackingOff} from './break-profile';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {barrelDimensions,peelPosition,ridingDefaults,waveLifecycle} from './wave';
import {eligibleForFinish} from './ride-finish';

const curlAt=(s:{profile:ReturnType<typeof createBreakProfile>},x:number)=>{let t=0;while(peelPosition(waveLifecycle(t,s as typeof ridingDefaults).peelTime,s as typeof ridingDefaults)<x)t+=.02;return t;};

test('past the ride\'s end every wave but Teahupoʻo backs off, its lip no longer throwing, as Teahupoʻo\'s does into its pass',()=>{
 for(const id of BREAK_IDS){if(id==='teahupoo')continue;
  const p=createBreakProfile(id,1,undefined,0),at=sampleBreak(p,1),gone=sampleBreak(p,WAVE_END.to);
  assert.ok(gone.hollow<=.01&&gone.pitch<=WAVE_END.backedOff.pitch+.01&&gone.projection<=WAVE_END.backedOff.projection+.01,`${id}: backed off by ${WAVE_END.to}`);
  assert.notEqual(at.label,WAVE_END.label,`${id}: the ride itself is as it was`);
  assert.ok(!waveBackingOff(p,breakPosition(p,.999))&&waveBackingOff(p,breakPosition(p,1)),`${id}: from the ride's end`);
 }
 // (Teahupoʻo's past its end bowl, in the pass: its tube carries on through the bowl.)
 const t=createBreakProfile('teahupoo',1,undefined,0);
 assert.ok(!waveBackingOff(t,breakPosition(t,TEAHUPOO_PASS.from-.001))&&waveBackingOff(t,breakPosition(t,TEAHUPOO_PASS.from)),'Teahupoʻo from its pass');
});

test('a rider in the tube at the ride\'s end rides on till the wave backs off and lets him out clean, his barrel banked (user: "Lets make it end when the wave ends which feels more natural")',()=>{
 assert.ok(!eligibleForFinish(500,480,false,true,false,'idle',true),'the ride\'s end never finishes him in the tube');
 for(const id of ['pipeline','sunset','snapper','jbay'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id,1,undefined,0)},end=breakPosition(s.profile,1),x=end-40,start=curlAt(s,x+3),m=startDynamicRide(start,s);
  Object.assign(m,{x,u:.189,heading:0,course:0,velocityAlong:13,velocityAcross:0,speed:13});
  // Holding his depth in the tube (stall when out near its mouth, drive when deep), past the ride's end.
  let stall=1,drive=0,past=0,finished=false;const seen:number[]=[];
  // (Down Kirra Beach the curl runs slower, and the wave backs off over a longer ride's 10%: SNAPPER_SUPERBANK.)
  for(let n=0;m.age<(id==='snapper'?40:25)&&!m.reason;n++){
   stepDynamicRide(m,0,1/60,start+m.age,s,0,stall-drive,0,0,0,undefined,{stall,drive,armDrag:0},false,undefined,undefined);
   seen.push(m.barrel.distance);if(m.barrel.inside)past=Math.max(past,m.x-end);
   if(m.barrel.inside&&n%3===0){const d=seen[Math.max(0,seen.length-16)],target=barrelDimensions(s,m.x).closure*.45;
    if(d>target+2.5){stall=0;drive=1;}else if(d<target-2.5){stall=.6;drive=0;}else if(Math.abs(d-target)<1){stall=0;drive=0;}}
   assert.equal(closeoutFinish(s.profile,peelPosition(waveLifecycle(start+m.age,s).peelTime,s),m.x,m.barrel.inside),'riding',`${id}: no closeout ends it`);
   if(eligibleForFinish(m.x,end,!!m.reason,true,false,'idle',m.barrel.inside)){finished=true;break;}
  }
  assert.equal(m.reason,'',`${id}: not wiped out`);
  assert.ok(past>=10,`${id}: still in the tube ${past.toFixed(1)} m past the ride's end`);
  assert.ok(finished&&!m.barrel.inside,`${id}: the ride over once he's out`);
  assert.ok(m.barrel.completed>0&&/^Clean barrel!/.test(m.barrel.result),`${id}: let out clean, banked (${m.barrel.result})`);
  assert.ok(!m.barrel.lastExit?.spat,`${id}: no Teahupoʻo spit`);
  // (Riding on past the end, out of it, there's no new tube to get into: the wave is backing off.)
  const covered=m.barrel.completed;
  for(let n=0;n<240&&!m.reason;n++)stepDynamicRide(m,0,1/60,start+m.age,s,0,1,0,0,0,undefined,{stall:1,drive:0,armDrag:0},false,undefined,undefined);
  assert.ok(!m.barrel.inside&&m.barrel.completed===covered&&m.reason==='',`${id}: no tube past the end (${m.reason})`);
 }
});
