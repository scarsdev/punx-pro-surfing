import {test} from 'node:test';
import assert from 'node:assert/strict';
import {breakPeelTime,breakPosition,createBreakProfile,sampleBreak,setBreakVariant} from './break-profile';
import {breakTravel} from './break-pacing';
import {barrelDimensions,peelPosition,ridingDefaults,waveLifecycle,waveLineSections,type WaveSettings} from './wave';
import {startV4Ride} from './surf-line-demo';
import {autoPopNow,entryPeelDelay,entryPeelLead,startPaddleEntry,stepPaddleEntry,takeoffSpotShift} from './surf-takeoff';
import {stepDynamicRide} from './surf-dynamics';
import {entryZone,DEFAULT_ENTRY_ZONE} from './surf-entry-zones';
import {createBarrelState,stepBarrel,TUBE_MIN_TIME} from './surf-barrel';

// Waimea's takeoff (user, Nov 5 2026): "upon takeoff the surfer has 1-2 seconds to pull themselves under the lip of a
// huge fast peeling barrel that is fast peeling but makeable". Its old backdoor ledge met him with "a huge fast
// closeout section" instead: ~60 m of lip thrown ahead of the curl as he stood.
const HZ=60,VARIANTS=[7920,15839,23758,31677];
const curl=(t:number,s:WaveSettings)=>peelPosition(waveLifecycle(t,s).peelTime,s);
/** Paddled in and popped as main.ts startFreeSurfRide does it (the takeoff spot, its entry clock), POP NOW, and the drop
 * steered round to WAIMEA_DROP_LINE (the line is the rider's, surf-takeoff POPUP_TURN_RATE; the pop-up used to force it). */
const WAIMEA_DROP_LINE=-.62;
function takeoff(variant:number,height=4){
 const p=createBreakProfile('waimea',1);setBreakVariant(p,variant);
 const s:WaveSettings={...ridingDefaults,profile:p,height,waveSpeed:breakTravel('waimea')!};
 const zone=entryZone(p,DEFAULT_ENTRY_ZONE),spot={...zone,x:zone.x+takeoffSpotShift(s)};
 let time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(p,spot.x-entryPeelLead(s),s.speed)+entryPeelDelay(s);
 const m=startV4Ride(time,s);time=startPaddleEntry(m,time,s,spot);
 let popped=false;
 for(let i=0;i<30*HZ&&!m.reason&&m.takeoff!.phase!=='riding';i++){
  const pop=!popped&&autoPopNow(m,time,s);if(pop)popped=true;
  const rail=m.takeoff!.phase==='popup'?Math.max(-1,Math.min(1,(WAIMEA_DROP_LINE-m.heading)*4)):0;
  stepPaddleEntry(m,1/HZ,time,s,{effort:1,crossShore:.45,rail,pop});time+=1/HZ;
 }
 return {s,m,time};
}
/** He rides on from his feet planting: holding his line ~.19 up the face; pulling in (`pull`) by stalling from the
 * bottom of the drop until the lip is ~.5 m off, then driving whenever he falls deep in the tube. (Up mid-face by .8 s
 * now, the user Nov 14 2026: "its a very fast process irl", the curl 1-5 m behind him as he stands. It was ~5 m behind
 * after the 1.95 s pop-up, and he stalled from .2 s in until it was ~3 m off.) */
function ride(f:ReturnType<typeof takeoff>,seconds:number,pull:boolean){
 const {s,m}=f,t0=f.time,exits:string[]=[];let covered=NaN,wasIn=false,speed=0;
 for(let i=0;i<seconds*HZ&&!m.reason;i++){
  const age=f.time-t0,behind=curl(f.time,s)-m.x,target=age<.45?.13:.19;
  const rail=Math.max(-1,Math.min(1,(target-m.u)*14-Math.sin(m.heading)*4));
  const stall=pull&&!m.barrel.inside&&age>.5&&m.u>.145&&behind< -.5?1:0;
  const drive=m.barrel.inside?(behind>barrelDimensions(s,m.x).closure*.35?1:behind>2?.5:0):0;
  stepDynamicRide(m,rail,1/HZ,f.time,s,0,stall?1:drive?-1:0,0,0,0,undefined,{stall,drive,armDrag:0,pump:drive});f.time+=1/HZ;
  if(m.barrel.inside&&Number.isNaN(covered))covered=age;
  if(wasIn&&!m.barrel.inside)exits.push(m.barrel.result);wasIn=m.barrel.inside;
  if(age<6)speed=Math.max(speed,m.velocityAlong);
 }
 return {covered,exits,reason:m.reason,speed};
}

test('Waimea: nothing breaks down the line; the curl stands just behind him as he gets up, on every wave',()=>{
 const arrivals:number[]=[];
 for(const v of VARIANTS){
  const f=takeoff(v);assert.equal(f.m.takeoff!.phase,'riding',`wave ${v}: ${f.m.reason}`);
  assert.equal(waveLineSections(f.s).length,0,'no ledge section thrown ahead of the curl');
  const w=waveLifecycle(f.time,f.s),behind=f.m.x-peelPosition(w.peelTime,f.s);
  // (Seconds till the curl reaches where his feet planted.)
  const arrive=breakPeelTime(f.s.profile!,f.m.x,f.s.speed)-w.peelTime;arrivals.push(arrive);
  assert.ok(behind>1&&arrive<1.2,`wave ${v}: the curl ${behind.toFixed(1)} m (${arrive.toFixed(2)} s) behind him as he stands`);
 }
 assert.ok(Math.max(...arrivals)-Math.min(...arrivals)<.5,`whatever each wave's pace (${arrivals.map(a=>a.toFixed(2))})`);
});

test('Waimea: pull in off the drop and the fast peeling barrel is over you within ~2 s, and it can be made',()=>{
 for(const height of [4,6])for(const v of VARIANTS){
  const label=`${height} m wave ${v}`;
  const r=ride(takeoff(v,height),10,true);
  assert.ok(r.covered<2.75,`${label}: under the lip ${r.covered.toFixed(2)} s after standing`);
  assert.equal(r.reason,'',`${label}: no closeout or foamball on a sensible line`);
  assert.match(r.exits[0]??'',/^Clean barrel!/,`${label}: the tube made (${r.exits.join('; ')})`);
 }
});

test('Waimea: the opening barrel peels fast, just under a trimming rider: one who never pulls in outruns it',()=>{
 for(const v of VARIANTS){
  const f=takeoff(v),x0=curl(f.time,f.s),t0=f.time;const r=ride(f,6,false);
  const peel=(curl(f.time,f.s)-x0)/(f.time-t0);
  // (From his stand, 1.15 s sooner since the pop-up's quicker, the user Nov 14 2026: the opening curl is still winding
  // up, 13.0-13.6 m/s over these 6 s; it was 13.6-14.5 from 1.15 s later.)
  assert.ok(peel>12.5&&peel<19,`wave ${v}: the curl peels ${peel.toFixed(1)} m/s (was ~10)`);
  assert.ok(r.speed>peel+1,`wave ${v}: a trimming rider's ${r.speed.toFixed(1)} m/s beats it`);
  assert.equal(r.reason,'',`wave ${v}: and is never swallowed by a section`);
 }
});

test('a tube that bursts into rolling whitewater ahead lets him out with it made (Waimea at 40%)',()=>{
 const p=createBreakProfile('waimea',1),s:WaveSettings={...ridingDefaults,profile:p,height:4,waveSpeed:breakTravel('waimea')!};
 // The mega barrel's end: the foam stretch, and a column back in the barrel.
 let foam=.4;for(let q=.4;q<=.47;q+=.005)if((sampleBreak(p,q).whitewater??0)>(sampleBreak(p,foam).whitewater??0))foam=q;
 const inTube=(q:number)=>{
  const x=breakPosition(p,q);let lo=0,hi=200;
  for(let i=0;i<60;i++){const t=(lo+hi)/2;if(curl(t,s)<x+3)lo=t;else hi=t;}
  const b=createBarrelState();Object.assign(b,{inside:true,time:TUBE_MIN_TIME+3});
  const m={x,u:.19,course:0,reason:'',speed:15};stepBarrel(b,m,1/60,(lo+hi)/2,s);return {b,m};
 };
 const burst=inTube(foam);
 assert.equal(burst.m.reason,'');assert.equal(burst.b.inside,false);
 assert.match(burst.b.result,/^Clean barrel!/,`banked, not "Left barrel cover" (${burst.b.result})`);
 assert.ok(burst.b.lastExit&&burst.b.lastExit.points>0);
 const still=inTube(.3);
 assert.equal(still.b.inside,true,'in the barrel stretch the tube goes on');
});
