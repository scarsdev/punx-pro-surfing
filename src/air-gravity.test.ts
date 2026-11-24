import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AIR_FALL_G,AIR_G,PLAIN_AIR,airApexHeight,airGravity,airProfile,airTimeToDrop,profiledLandingSpeed,profiledLaunchSpeed,stepAirVertical,type AirProfile} from './air-gravity';

const fly=(v0:number,p:AirProfile,scale=1,dt=1/240)=>{let y=0,v=profiledLaunchSpeed(v0,p,scale),t=0,apex=0,apexT=0;const samples:[number,number,number][]=[];
 while(t<12){[y,v]=stepAirVertical(y,v,dt,p,scale);t+=dt;samples.push([t,y,v]);if(y>apex){apex=y;apexT=t;}if(y<0&&v<0)break;}
 return {apex,apexT,time:t,samples};};
/** Seconds spent within `band` metres of the apex. */
const nearApex=(f:ReturnType<typeof fly>,band=.25)=>f.samples.filter(([,y])=>y>f.apex-band).length/240;

for(const v0 of [4,8.2,9.4,10.6,16,24])for(const float of [1,0])test(`a ${v0} m/s air (${float?'learner':'pro'}) keeps the plain arc's apex and airtime`,()=>{
 const p=airProfile(v0,float),f=fly(v0,p);
 assert(Math.abs(f.apex/(v0*v0/(2*AIR_G))-1)<.01,`apex ${f.apex}`);
 assert(Math.abs(f.time/(2*v0/AIR_G)-1)<.012,`airtime ${f.time} vs ${2*v0/AIR_G}`);
 // (A pro's towering air rises at about the plain arc's pace under the steady fall: its time goes to his firmer top.)
 if(v0>=8)assert(p.hang<AIR_G&&(p.strong>AIR_G||float===0&&v0>12),'lip airs get the quick-out, soft-top, heavy-fall shape');
});
test('gravity is smooth: heavier the faster he moves, with no step anywhere (no plateau at the apex)',()=>{
 for(const float of [1,0]){const p=airProfile(9.4,float);
  for(const sign of [1,-1]){let last=airGravity(0,p);
   for(let v=.01;v<20;v+=.01){const g=airGravity(sign*v,p);assert(g>=last-1e-9,`never lighter going faster (${(sign*v).toFixed(2)})`);assert(g-last<.05*AIR_G,`no jump at ${(sign*v).toFixed(2)} m/s`);last=g;}}
  // (Down, it settles into one steady, heavy pull and holds it to the face, never a late "magnetic pull": the user,
  // Nov 1 2026, "mimic skate 4's gravity to realistic skater slam back to the concrete".)
  for(let v=6;v<40;v+=.5)assert(Math.abs(airGravity(-v,p)/(AIR_FALL_G*AIR_G)-1)<1e-9,`steady at ${v} m/s`);
  for(let v=0;v<40;v+=.25)assert(airGravity(-v,p)<=AIR_FALL_G*AIR_G+1e-9);}
});
test('an ordinary air: quick off the lip, slowing to a stop at the apex, falling gently and then ever faster',()=>{
 const v0=9.4,p=airProfile(v0),f=fly(v0,p),plain=fly(v0,PLAIN_AIR);
 assert(profiledLaunchSpeed(v0,p)>v0*1.2,'leaves the lip faster');
 // Softer over the top than a plain lob, never the old stall there (it spent 1.7x as long within 25 cm).
 // (A modest hang: the slow top is the air clock's (surf-carve-time.ts airPeak), not a stall in the physics.)
 const near=nearApex(f)/nearApex(plain);assert(near>1.1&&near<1.6,`${near.toFixed(2)}x the plain arc's time at the top`);
 assert(f.samples.find(([,y])=>y>=f.apex/2)![0]<.8*plain.samples.find(([,y])=>y>=plain.apex/2)![0],'quicker halfway up than a plain lob');
 const falling=f.samples.filter(([t,,v])=>t>f.apexT&&v<0).map(([,,v])=>-v);
 for(let i=1;i<falling.length;i++)assert(falling[i]>falling[i-1],'falls faster and faster');
 const accel=falling.slice(1).map((v,i)=>v-falling[i]);
 assert(accel.at(-1)!>accel[2]*2,'and pulls harder the faster he falls (the slam into the face)');
 assert(falling.at(-1)!>v0*1.2,'lands faster than a plain lob');
 // Quick out of the lip, a moment over the top past the apex, then a heavy, honest drop: harder than a plain lob, not a
 // pull onto the face.
 const dropped=f.samples.find(([t,y])=>t>f.apexT&&y<f.apex*.9)![0]-f.apexT;
 assert(dropped>.33,`still near the top ${dropped.toFixed(2)} s past the apex`);
 assert(falling.at(-1)!>v0*1.25&&falling.at(-1)!<v0*1.6,`lands at ${(falling.at(-1)!/v0).toFixed(2)}x the plain lob's speed`);
 assert(Math.abs(profiledLandingSpeed(v0,p)/falling.at(-1)!-1)<.005,'the landing speed is known at launch');
});
test('a learner floats: softer over the top than a pro, whose flight is firmer (and quicker with his time scale)',()=>{
 const v0=9.4,learner=airProfile(v0,1),pro=airProfile(v0,0);
 assert(learner.hang<pro.hang);
 assert(nearApex(fly(v0,learner))>nearApex(fly(v0,pro))*1.05,'more time at the top');
 assert(Math.abs(fly(v0,pro,.85).time/fly(v0,pro).time-.85)<.02,'a pro\'s time scale shortens the flight');
});
test('tiny hops stay plain; super-air stretch lengthens airtime by its scale',()=>{
 assert.deepEqual(airProfile(1.5),PLAIN_AIR);
 const p=airProfile(9.4);assert(airGravity(0,p)<airGravity(5,p)&&airGravity(-5,p)>airGravity(5,p));
 assert(Math.abs(fly(9.4,p,1.3).time/fly(9.4,p).time-1.3)<.02);
});
test('time-to-drop and apex height agree with the stepped flight',()=>{
 const p=airProfile(9.4);
 for(const [v,h] of [[9,0],[3,1.5],[0,2],[-4,.5],[1,0]] as [number,number][])for(const scale of [1,1.3,.85]){
  let y=0,vy=v,t=0;while(y>-h-1e-9||t===0){[y,vy]=stepAirVertical(y,vy,1/2400,p,scale);t+=1/2400;if(t>8)break;}
  assert(Math.abs(airTimeToDrop(v,h,p,scale)-t)<.01,`${v},${h} at ${scale}`);
 }
 for(const v0 of [.8,3,9.4,14])for(const scale of [1,1.3]){const q=airProfile(v0);assert(Math.abs(airApexHeight(profiledLaunchSpeed(v0,q,scale),q,scale)-v0*v0/(2*AIR_G/scale))<1e-3);}
});
