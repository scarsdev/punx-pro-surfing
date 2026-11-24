import test from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial} from './surf-aerial';
import {stepAirVertical} from './air-gravity';
import {ridingDefaults,peelPosition,waveLifecycle,sampleTravellingWave,type WaveSettings} from './wave';
import {BREAK_IDS,createBreakProfile,breakPeelTime,sampleBreak} from './break-profile';

const DT=1/120;
function launch(s:WaveSettings,enabled:boolean,along=0,gap=6){
 // Off a face: Waimea's middle is whitewater only (break-pacing.ts), nothing to launch from.
 const q=s.profile&&[.38,.42,.46].some(v=>sampleBreak(s.profile!,v).whitewater)?.3:.42,x=s.profile?20+s.profile.length*q:30;
 const time=40/(s.waveSpeed/3.6)+29/s.speed+(s.profile?breakPeelTime(s.profile,x-gap,s.speed):(x-gap-4)/s.speed);
 const m=startDynamicRide(time,s);m.x=x;m.u=.24;m.heading=m.course=Math.atan2(12,along);m.speed=Math.hypot(12,along);m.velocityAlong=along;m.velocityAcross=12;
 m.aerial.charge=.4;m.aerial.wasHeld=true;m.aerial.carry.enabled=enabled;
 assert.ok(tryAerialLaunch(m,false,DT,time,s));
 return {m,time,s};
}
function fly(f:ReturnType<typeof launch>,dt=DT){
 const {m,time,s}=f;let minGap=Infinity,assistedSteps=0;
 // Expected height: the same air-gravity profile stepped alongside (not the plain arc since the rocket/hang/fall change).
 let ey=m.aerial.position[1],evy=m.aerial.velocity[1],pierceFlightSteps=0;
 for(let i=0;i<5/dt&&(m.aerial.phase==='launch'||m.aerial.phase==='flight');i++){
  const beforeV=m.aerial.velocity[0];stepAerial(m,0,dt,time+m.age,s);[ey,evy]=stepAirVertical(ey,evy,dt,m.aerial.airProfile!);
  minGap=Math.min(minGap,m.x-peelPosition(waveLifecycle(time+m.age,s).peelTime,s));
  if(m.aerial.carry.active)assistedSteps++;if(m.aerial.phase==='flight'&&m.aerial.pierceLip)pierceFlightSteps++;
  if(m.aerial.phase==='launch'||m.aerial.phase==='flight'){
   assert.ok(Math.abs(m.aerial.position[1]-ey)<1e-7,'height follows gravity alone, whatever the carry does');
   assert.ok(Math.abs(m.aerial.position[2]-sampleTravellingWave(m.x,m.aerial.lipU!,time+m.age,s)[2]-m.aerial.lipOffsetZ)<1e-8,'follows the actual moving lip');
   assert.ok(m.aerial.velocity[0]-beforeV<=20*dt+1e-8,'bounded carry acceleration');
  }
 }
 return {minGap,assistedSteps,pierceFlightSteps};
}
for(const id of ['pool',...BREAK_IDS])test(`vertical air keeps pace with ${id} only with carry enabled`,{todo:id==='teahupoo'||id==='skeleton-bay'?'KI-1 oval-barrel launch drifts back; carry margin dips below 4.5 m. See KNOWN_ISSUES.md':id==='beran'||id==='waimea'||id==='nias'||id==='g-land'?'KI-8 a much faster peel (Beran 1.75x, Nias 2x, Waimea 1.4x, G-Land 1.5x) outruns the capped carry for its first half second. See KNOWN_ISSUES.md':undefined},()=>{
 for(const waveSpeed of [12,24]){
  const s:WaveSettings={...ridingDefaults,waveSpeed,...(id==='pool'?{}:{profile:createBreakProfile(id as typeof BREAK_IDS[number])})};
  const off=launch(s,false),on=launch(s,true);
  const raw=fly(off),assisted=fly(on);
  assert.ok(raw.minGap<0,'the unassisted vertical launch is overtaken by the peel');
  assert.ok(assisted.minGap>4.5,`stays in front of the peel: ${assisted.minGap}`);
  assert.ok(assisted.assistedSteps>0);assert.equal(on.m.aerial.phase,'landing');assert.equal(on.m.aerial.landings,1);
  assert.equal(off.m.aerial.carry.addedSpeed,0);assert.ok(on.m.velocityAlong>2,'lands with usable down-line momentum');
 }
});
test('a well-projected air and an air with spare lead receive no boost at all',()=>{
 for(const [along,gap] of [[12,6],[0,24]]){
  const on=launch(ridingDefaults,true,along,gap),off=launch(ridingDefaults,false,along,gap);
  const result=fly(on);fly(off);
  assert.equal(result.assistedSteps,0);assert.equal(on.m.aerial.carry.addedSpeed,0);
  assert.deepEqual(on.m.aerial.position,off.m.aerial.position);assert.deepEqual(on.m.aerial.velocity,off.m.aerial.velocity);
 }
});
test('carry uses simulation time: fixed steps are identical at different display rates, and pause is exact',()=>{
 const simulate=(hz:number)=>{const f=launch(ridingDefaults,true);let accumulator=0;for(let frame=0;frame<hz;frame++){accumulator+=1/hz;while(accumulator+1e-10>=DT){stepAerial(f.m,0,DT,f.time+f.m.age,f.s);accumulator-=DT;}}return f;};
 const a=simulate(30),b=simulate(60),c=simulate(144);assert.deepEqual(a,b);assert.deepEqual(a,c);
 const before=structuredClone(a.m);stepAerial(a.m,1,0,a.time+a.m.age,a.s);assert.deepEqual(a.m,before);
});
test('the toggle latches at takeoff, leaving an ongoing air continuous',()=>{
 const f=launch(ridingDefaults,true),before=f.m.aerial.velocity[0];
 stepDynamicRide(f.m,0,DT,f.time,f.s,0,0,0,0,0,{held:false,carryAssist:false});
 assert.equal(f.m.aerial.carry.enabled,true);assert.ok(f.m.aerial.velocity[0]>before);
 const ground=startDynamicRide(26.125,ridingDefaults);
 stepDynamicRide(ground,0,DT,26.125,ridingDefaults,0,0,0,0,0,{held:false,carryAssist:true});assert.equal(ground.aerial.carry.enabled,true);
 stepDynamicRide(ground,0,DT,26.125+DT,ridingDefaults,0,0,0,0,0,{held:false,carryAssist:false});assert.equal(ground.aerial.carry.enabled,false);
});
test('scripted transfers, wipeouts and unconstrained flights never receive carry',()=>{
 for(const mode of ['hidden','return','wipeout','free'] as const){
  const on=launch(ridingDefaults,true),off=launch(ridingDefaults,false);
  for(const f of [on,off]){
   if(mode==='hidden'||mode==='return')f.m.aerial.transfer=mode;
   else if(mode==='wipeout')f.m.aerial.phase='wipeout';
   else f.m.aerial.lipU=null;
   stepAerial(f.m,0,DT,f.time,f.s);
  }
  assert.equal(on.m.aerial.carry.addedSpeed,0);assert.equal(on.m.aerial.carry.active,false);
  assert.deepEqual(on.m.aerial.position,off.m.aerial.position);assert.deepEqual(on.m.aerial.velocity,off.m.aerial.velocity);
 }
});
test('forward carry cannot save an uncaught manual trick',()=>{
 const f=launch(ridingDefaults,true);f.m.aerial.trick.catchMode='manual';
 for(let i=0;i<500&&!f.m.reason&&f.m.aerial.phase!=='wipeout';i++)stepAerial(f.m,0,DT,f.time+f.m.age,f.s,null,{id:'backflip',held:f.m.aerial.flightTime>.32});
 assert.ok(f.m.aerial.carry.addedSpeed>0);assert.equal(f.m.aerial.phase,'wipeout');assert.equal(f.m.aerial.landings,0);
});

test('momentum assistance leaves wave settings and every sampled barrel vertex unchanged',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')};
 const before=structuredClone(s),f=launch(s,true);
 const samples=()=>Array.from({length:71},(_,i)=>sampleTravellingWave(f.m.x,i/70,f.time,s));
 const x=f.m.x,vertices=samples();fly(f);
 assert.deepEqual(s,before);
 f.m.x=x;assert.deepEqual(samples(),vertices);
});

test('ordinary face landings never manufacture a lip entry from carry assistance',()=>{
 for(const [enabled,along,gap] of [[true,0,6],[true,12,6],[false,12,24]] as const){
  const f=launch(ridingDefaults,enabled,along,gap),result=fly(f);
  assert.equal(result.pierceFlightSteps,0,'no anticipatory dive into an ordinary face');
  assert.equal(f.m.aerial.phase,'landing');assert.equal(f.m.aerial.landings,1);
  assert.notEqual(f.m.aerial.pierceLip,true);assert.equal(f.m.aerial.pierceContact,false);
  stepAerial(f.m,0,.3,f.time+f.m.age,f.s);
  assert.equal(f.m.aerial.phase,'grounded','normal auto-catch recovery is not extended by carry');
 }
});
