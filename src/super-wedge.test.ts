import test from 'node:test';
// The Super Wedge is switched off for now (user, Oct 10 2026; super-wedge.ts SUPER_WEDGE.breaks): these wait for it.
import assert from 'node:assert/strict';
import {breakProgress,createBreakProfile,sampleBreak,setBreakVariant,type BreakId} from './break-profile';
import {breakTravel} from './break-pacing';
import {ridingDefaults,peelPosition,waveLifecycle,type WaveSettings} from './wave';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {SUPER_WEDGE,superWedgePad,stepSuperWedge,superWedgeArmed,superWedgeFlight,sampleSuperWedgeFlight} from './super-wedge';
import type {AirTrickInput} from './surf-air-tricks';

const waimea=(variant=1):WaveSettings=>{const p=createBreakProfile('waimea',1);setBreakVariant(p,variant);return {...ridingDefaults,height:5,profile:p,waveSpeed:breakTravel('waimea')!};};
/** On the wedge's face 14 m ahead of the curl, at the start of its pad (or `from` metres past it), trimming down the line. */
function onPad(s:WaveSettings,from=1){
 const pad=superWedgePad(s)!,x=pad.x0+from;let t=0;
 while(peelPosition(waveLifecycle(t,s).peelTime,s)<x-14)t+=.02;
 const m=startDynamicRide(t,s),h=.35,v=13;
 Object.assign(m,{x,u:.2,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
 return {m,t};
}
/** Climb to the lip and pop (as the air tests do), then ride the flight out. */
function ride(m:DynamicRide,t:number,s:WaveSettings,trick?:(m:DynamicRide)=>AirTrickInput|undefined,until=(m:DynamicRide)=>!!m.aerial.wedge?.splash&&m.aerial.wedge.splash.age>.5){
 const heights:[number,number][]=[];
 for(let i=0;i<60*14&&!m.reason&&!until(m);i++){
  const climb=m.aerial.phase==='grounded'&&m.heading<1?.8:0;
  stepDynamicRide(m,climb,1/60,t+m.age,s,0,0,0,0,0,{held:m.aerial.phase==='grounded'&&m.u<.234,trick:trick?.(m)});
  if(m.aerial.wedge)heights.push([m.aerial.position[0],m.aerial.position[1]]);
 }
 return heights;
}

test.skip('the speed pad sits on the Super Wedge\'s face just before its launch ramp, at Waimea only',()=>{
 for(let variant=0;variant<10;variant++){
  const s=waimea(variant),pad=superWedgePad(s)!,p=s.profile!;
  assert.ok(pad&&pad.x1<pad.ramp&&pad.ramp-pad.x0<=SUPER_WEDGE.before[0]+1e-9);
  assert.ok((sampleBreak(p,breakProgress(p,(pad.x0+pad.x1)/2)).shorebreak??0)>.9,'on the wedge itself');
  assert.ok(pad.u0>=.15&&pad.u1<=.255,'on the upper face, where a rider trims before hitting the lip');
 }
 for(const id of ['pipeline','beran','snapper'] as BreakId[])assert.equal(superWedgePad({...ridingDefaults,profile:createBreakProfile(id,1)}),undefined);
 assert.equal(superWedgePad({...waimea(),secret:{seed:1}} as unknown as WaveSettings),undefined);
});

test.skip('riding over the pad gives one burst of speed and arms the next air',()=>{
 const s=waimea(),pad=superWedgePad(s)!;
 const m={x:pad.x0+2,u:.2,age:10,speed:14,velocityAlong:14,velocityAcross:0,aerial:{phase:'grounded'}} as Parameters<typeof stepSuperWedge>[0];
 assert.equal(stepSuperWedge(m,s,1/60),true);
 for(let i=0;i<60;i++){m.age+=1/60;assert.equal(stepSuperWedge(m,s,1/60),false,'only once a wave');}
 assert.ok(Math.abs(m.speed-14-SUPER_WEDGE.boost)<.02,`+${SUPER_WEDGE.boost} m/s (${m.speed.toFixed(2)})`);
 assert.ok(superWedgeArmed(m));m.age+=SUPER_WEDGE.lingers;assert.ok(!superWedgeArmed(m),'a later air is an ordinary one');
 const off={x:pad.x0-5,u:.2,age:0,speed:14,velocityAlong:14,velocityAcross:0,aerial:{phase:'grounded'}} as Parameters<typeof stepSuperWedge>[0];
 assert.equal(stepSuperWedge(off,s,1/60),false);assert.equal(off.speed,14,'off the pad, nothing');
});

test.skip('off the pad the air flies across the bay, high over the Rock, and splashes down clean beyond it',()=>{
 for(const variant of [0,1,5]){
  const s=waimea(variant),{m,t}=onPad(s);
  const heights=ride(m,t,s);
  assert.ok(m.superWedge?.launched&&m.superWedge.landed,`launched and landed (${m.reason||m.aerial.lastResult})`);
  assert.equal(m.reason,'');assert.match(m.aerial.lastResult,/past the Rock/);
  const w=m.aerial.wedge!;
  assert.ok(w.to[0]>=SUPER_WEDGE.landing.waimea!.x&&w.to[0]>536+15,'it lands past the Rock (x 516-536)');
  assert.ok(w.duration>=SUPER_WEDGE.duration[0]&&w.duration<=SUPER_WEDGE.duration[1]);
  const overRock=heights.filter(([x])=>x>=516&&x<=536);
  assert.ok(overRock.length&&Math.min(...overRock.map(([,y])=>y))>10,'high as it passes the Rock');
  assert.ok(Math.max(...heights.map(([,y])=>y))>30,'a huge launch');
  assert.ok(Math.abs(m.aerial.position[1]-SUPER_WEDGE.sea)<1e-9,'on the water');
 }
});

test.skip('an air off the lip without riding the pad is an ordinary one',()=>{
 const s=waimea(),{m,t}=onPad(s,-24); // launching before the pad
 ride(m,t,s,undefined,m=>m.aerial.phase==='landing'||m.aerial.landings>0);
 assert.equal(m.superWedge,undefined);assert.equal(m.aerial.wedge,undefined);
});

test.skip('still mid-trick at the splashdown, it is a wipeout past the Rock',()=>{
 const s=waimea(),{m,t}=onPad(s);m.aerial.trick.catchMode='manual';
 ride(m,t,s,m=>m.aerial.wedge&&(m.aerial.remainingTime??9)<.45?{held:true,id:'backflip'}:{held:false,id:null},m=>!!m.reason);
 assert.ok(m.superWedge?.launched&&!m.superWedge.landed);
 assert.match(m.reason,/Super Wedge/);
});

test.skip('the flight samples are continuous: its velocity is the rate of its position',()=>{
 const f=superWedgeFlight([250,7,370],waimea())!,p:[number,number,number]=[0,0,0],v:[number,number,number]=[0,0,0],q:[number,number,number]=[0,0,0];
 for(let t=.01;t<f.duration-.01;t+=.37){
  sampleSuperWedgeFlight(f,t,p,v);sampleSuperWedgeFlight(f,t+1e-4,q,[0,0,0]);
  for(let i=0;i<3;i++)assert.ok(Math.abs((q[i]-p[i])/1e-4-v[i])<.05,`axis ${i} at ${t.toFixed(2)} s`);
 }
 sampleSuperWedgeFlight(f,f.duration,p,v);assert.deepEqual(p,f.to);
});
