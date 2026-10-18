import test from 'node:test';import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';import {defaults,sampleTravellingWave,type WaveSettings} from './wave';
import {aerialSurface,isAirborne,tryAerialLaunch,stepAerial} from './surf-aerial';import {stepAirVertical} from './air-gravity';
const DT=1/120,TIME=26.125;
function approach(s:WaveSettings=defaults){const m=startDynamicRide(TIME,s);m.u=.202;m.heading=m.course=1.05;m.speed=8.8;m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);return m;}
function run(steer:(m:ReturnType<typeof approach>)=>number=()=>0,s:WaveSettings=defaults){const m=approach(s),phases=new Set<string>(),samples=[];for(let i=0;i<650&&!m.reason;i++){stepDynamicRide(m,steer(m),DT,TIME+m.age,s,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});phases.add(m.aerial.phase);samples.push({age:m.age,phase:m.aerial.phase,p:[...m.aerial.position],v:[...m.aerial.velocity],progress:m.aerial.progress,spin:m.aerial.spin,speed:m.speed,along:m.velocityAlong});}return {m,phases,samples};}

test('real approach launches once, clears the wave, prepares before contact and rides out',()=>{
 const {m,phases,samples}=run();for(const phase of ['launch','flight','landing','grounded'])assert.ok(phases.has(phase),phase);
 assert.equal(m.reason,'');assert.equal(m.aerial.landings,1);
 const flight=samples.filter(s=>s.phase==='flight');assert.ok(Math.max(...flight.map(s=>s.p[1]))>5,'Visible clearance above4.2mcrest');
 assert.ok(m.aerial.flightTime>1.2&&m.aerial.flightTime<2.3);assert.ok(flight.at(-1)!.progress>.95,'Extend before impact');
 const landed=samples.find(s=>s.phase==='landing')!;assert.ok(landed.along>0&&landed.speed>2,'Landing retains usable forward momentum');
 // Stepped with the air-gravity profile (rocket/hang/fall), not the plain arc.
 let [y,vy]=[flight[0].p[1],flight[0].v[1]];for(let k=0;k<10;k++)[y,vy]=stepAirVertical(y,vy,flight[k+1].age-flight[k].age,m.aerial.airProfile!);assert.ok(Math.abs(flight[10].p[1]-y)<1e-8,'Air translation follows gravity, not the animation');
});
test('no flatwater hop, stalled jump, downface jump, or uncommanded aerial',()=>{
 for(const [u,speed,heading,held] of [[.15,9,1,true],[.236,2,1,true],[.236,9,-1,true],[.236,9,1,false]] as const){
  const m=approach();m.u=u;m.speed=speed;m.heading=heading;m.velocityAcross=speed*Math.sin(heading);m.aerial.charge=.6;
  assert.equal(tryAerialLaunch(m,held,DT,TIME,defaults),false);
 }
});
test('pause is exact and fixed-step launch/landing is independent of display frame rate',()=>{
 const simulate=(hz:number)=>{const m=approach();let accumulator=0;for(let f=0;f<hz*3;f++){accumulator+=1/hz;while(accumulator+1e-10>=DT){stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});accumulator-=DT;}}return m;};
 const a=simulate(30),b=simulate(60),c=simulate(144);assert.deepEqual(a,b);assert.deepEqual(a,c);
 const m=approach();for(let i=0;i<70;i++)stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});const before=structuredClone(m);stepDynamicRide(m,1,0,TIME+m.age,defaults,1,1,1,1,1,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});assert.deepEqual(m,before);
});
test('air ignores water rail, boost, and grounded grab forces',()=>{
 const m=approach();for(let i=0;i<80;i++)stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});assert.ok(isAirborne(m.aerial));
 const b=structuredClone(m);stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0);stepDynamicRide(b,0,DT,TIME+b.age,defaults,1,1,1,1,1);assert.deepEqual(m.aerial.position,b.aerial.position);assert.deepEqual(m.aerial.velocity,b.aerial.velocity);assert.equal(b.grab,0);
});
test('rotation is controllable, release aligns, and a forced sideways landing wipes out with restart reason',()=>{
 const rotated=run(m=>m.aerial.phase==='flight'&&m.aerial.flightTime<.8?1:0);assert.equal(rotated.m.aerial.landings,1);assert.ok(Math.max(...rotated.samples.map(s=>Math.abs(s.spin)))>1,'Input rotates during flight even when release later aligns the landing');
 const m=approach();for(let i=0;i<400;i++){stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});if(m.aerial.phase==='flight'&&m.aerial.velocity[1]<0&&m.aerial.height<.25)break;}
 assert.equal(m.aerial.phase,'flight');
 // World yaw and the sloping face angle differ: a 120-degree world turn
 // from the aligned descent is approximately broadside at this contact.
 m.aerial.yaw+=2*Math.PI/3;m.aerial.yawRate=0;
 for(let i=0;i<150&&!m.reason;i++)stepDynamicRide(m,-1,DT,TIME+m.age,defaults);
 assert.equal(m.aerial.phase,'wipeout');assert.ok(m.aerial.landingAngle>80*Math.PI/180,'physically sideways at contact');assert.match(m.reason,/landing|face/);assert.equal(approach().aerial.phase,'grounded');
});
test('surface query rejects roof/underside and returns a front face at the expected x/z',()=>{
 const hit=aerialSurface(10,83.5,TIME,defaults);assert.ok(hit&&hit.normal.y>.08);assert.ok(Math.abs(hit.position.z-83.5)<1e-4);
 assert.equal(aerialSurface(10,70,TIME,defaults),undefined);
});
test('missing the face ends in a bounded wipeout rather than teleport or endless falling',()=>{
 const m=approach();m.aerial.phase='flight';m.aerial.position=[10,4,65];m.aerial.velocity=[0,-2,0];m.aerial.launchVy=5;
 for(let i=0;i<600&&!m.reason;i++)stepAerial(m,0,DT,TIME+m.age,defaults);
 assert.match(m.reason,/Missed/);assert.equal(m.aerial.landings,0);assert.ok(m.age<4.5);
});


test('early lip window waits for Cross release; expired releases fail and the brief buffer accepts crest timing',()=>{
 const m=approach();m.u=.236;
 for(let i=0;i<50;i++)assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults),false);
 assert.equal(tryAerialLaunch(m,false,DT,TIME,defaults),true);
 const early=approach();early.u=.20;for(let i=0;i<50;i++)tryAerialLaunch(early,true,DT,TIME,defaults);
 for(let i=0;i<30;i++)assert.equal(tryAerialLaunch(early,false,DT,TIME,defaults),false);
 early.u=.236;assert.equal(tryAerialLaunch(early,false,DT,TIME,defaults),false);
 const buffered=approach();buffered.u=.23;for(let i=0;i<50;i++)tryAerialLaunch(buffered,true,DT,TIME,defaults);
 assert.equal(tryAerialLaunch(buffered,false,DT,TIME,defaults),false);buffered.u=.236;
 assert.equal(tryAerialLaunch(buffered,false,DT,TIME,defaults),true);
});


test('airs rise high over the moving lip with no beachward projection, including while spinning',t=>{
 let maxError=0,minClearance=Infinity;
 for(const waveSpeed of [12,18,24])for(const heading of [.7,1.05,1.35]){
  const s={...defaults,waveSpeed};const m=approach(s);m.u=.236;m.heading=m.course=heading;m.velocityAlong=9*Math.cos(heading);m.velocityAcross=9*Math.sin(heading);m.speed=9;
  m.aerial.charge=.4;m.aerial.wasHeld=true;assert.ok(tryAerialLaunch(m,false,DT,TIME,s));
  let peak=-Infinity;
  for(let i=0;i<350&&isAirborne(m.aerial);i++){
   stepAerial(m,i<90?.8:0,DT,TIME+m.age,s);
   if(!isAirborne(m.aerial)||m.aerial.phase==='wipeout')break;
   const [x,y,z]=m.aerial.position;
   const line=sampleTravellingWave(x,m.aerial.lipU!,TIME+m.age,s);
   maxError=Math.max(maxError,Math.abs(z-line[2]-m.aerial.lipOffsetZ));
   let crest=-Infinity;for(let j=0;j<=32;j++)crest=Math.max(crest,sampleTravellingWave(x,.20+j*(2/7-.20)/32,TIME+m.age,s)[1]);
   peak=Math.max(peak,y-crest);
  }
  minClearance=Math.min(minClearance,peak);
  if(heading===1.05){
   assert.equal(m.aerial.phase,'wipeout');assert.match(m.reason,/barrel lip/);assert.equal(m.aerial.landings,0);
   continue; // This trajectory intersects the throwing roof before reaching the face.
  }
  assert.equal(m.aerial.phase,'landing','A clear release-aligned air returns to the upper face');
  assert.ok(m.u>.22&&m.u<.245,'Land near the launch line rather than far downface');
 }
 assert.ok(maxError<1e-8,'No cumulative drift toward the beach relative to the lip');
 assert.ok(minClearance>3,'At least 3m above the actual crest across these approaches');
 t.diagnostic(JSON.stringify({maxBeachwardDrift:maxError,minCrestClearance:minClearance}));
});

test('a long drop (over a closeout section, down to the flats) lands with at most a little more than the take-off speed',()=>{
 // The user (Oct 2026): after an air over a closeout section and landing through it, "the game seems to over-speed up
 // the surfer which makes it really hard to control him - it only lasts for 1-2 seconds". Raise him 4 m mid-flight so
 // the fall is much longer than the climb, as when he lands well below where he took off.
 const m=approach();let launch=NaN,raised=false,landed=NaN;
 for(let i=0;i<650&&!m.reason&&Number.isNaN(landed);i++){
  stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});
  if(Number.isNaN(launch)&&m.aerial.phase==='launch')launch=m.aerial.launchSpeed!;
  if(!raised&&m.aerial.phase==='flight'&&m.aerial.flightTime>.4){m.aerial.position[1]+=4;raised=true;}
  if(m.aerial.phase==='landing')landed=m.speed;
 }
 assert.ok(raised&&Number.isFinite(launch),'it flew');
 assert.ok(Number.isFinite(landed),`it landed (${m.reason})`);
 assert.ok(landed<=launch*1.1+1e-6,`landing ${landed.toFixed(2)} m/s from a ${launch.toFixed(2)} m/s take-off`);
});
