import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,ridingDefaults,breakDistance,barrelDimensions,localWaveSettings,peelPosition,sampleTravellingWave,waveLifecycle,type WaveSettings} from './wave';
import {SURF_STEP} from './surf-motion';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {setPhysicsModel} from './ksps-modes';
import {KSPS_B,kspsLandingBand} from './surf-ksps-physics';
import {createBreakProfile} from './break-profile';

// Physics B (?physics=b): Kelly Slater's Pro Surfer's riding model in place of STAB's (surf-ksps-physics.ts).
afterEach(()=>setPhysicsModel('stab'));
const s:WaveSettings=ridingDefaults,T0=40;
type Input={rail?:number;crouch?:number;foreAft?:number;power?:number;grab?:number;held?:boolean;spin?:number;stall?:number;drive?:number};
function ride(o:Partial<DynamicRide>,settings=s,t0=T0){
 const m=startDynamicRide(t0,settings);Object.assign(m,o);
 m.velocityAlong=m.speed*Math.cos(m.course);m.velocityAcross=m.speed*Math.sin(m.course);
 return m;
}
function step(m:DynamicRide,i:Input={},settings=s,t0=T0){
 stepDynamicRide(m,i.rail??0,SURF_STEP,t0+m.age,settings,i.crouch??0,i.foreAft??0,i.power??0,i.grab??0,0,{held:!!i.held,spin:i.spin??0,grab:null},{stall:i.stall??0,drive:i.drive??0,armDrag:0});
}
const height=(m:DynamicRide,settings=s,t0=T0)=>sampleTravellingWave(m.x,m.u,t0+m.age,settings)[1];
const behindCurl=(m:DynamicRide,settings=s,t0=T0)=>breakDistance(m.x,waveLifecycle(t0+m.age,settings).peelTime,settings);
const seconds=(n:number)=>Math.round(n/SURF_STEP);

test("STAB's physics stays STAB's: no KSPS state, and switching B on for another ride leaks nothing",()=>{
 const trace=()=>{const m=startDynamicRide(26,defaults);const out:number[]=[];
  for(let i=0;i<240;i++){stepDynamicRide(m,Math.sin(i/30)*.7,SURF_STEP,26+m.age,defaults,.3,0);out.push(m.x,m.u,m.heading,m.speed);}
  return {m,out};};
 const before=trace();
 assert.equal(before.m.ksps,undefined);
 setPhysicsModel('b');const other=startDynamicRide(26,defaults);for(let i=0;i<120;i++)stepDynamicRide(other,.5,SURF_STEP,26+other.age,defaults);
 assert.ok(other.ksps,'B keeps its own state on the ride');
 setPhysicsModel('stab');
 assert.deepEqual(trace().out,before.out);
});

test('a board on the face stays glued to it: within the face, grounded, finite, whatever the stick does',()=>{
 setPhysicsModel('b');
 for(const settings of [s,defaults]){
  const t0=settings===s?T0:26,m=startDynamicRide(t0,settings);
  for(let i=0;i<seconds(6)&&!m.reason;i++){
   step(m,{rail:Math.sin(i/37)*(i%300<150?1:.4),crouch:i%200<60?1:0,power:i%500<100?1:0},settings,t0);
   assert.equal(m.aerial.phase,'grounded');
   assert.ok([m.x,m.u,m.velocityAlong,m.velocityAcross,m.heading].every(Number.isFinite));
   assert.ok(m.u>=KSPS_B.floorU-1e-9&&m.u<=m.ksps!.lipU+1e-9,`u ${m.u} left the face`);
  }
 }
});

test('trimming across the face holds its height: the fins ride the water flowing up the face',()=>{
 setPhysicsModel('b');
 const m=ride({u:.215,heading:0,course:0,speed:7}),start=height(m);
 let lowest=start;
 for(let i=0;i<seconds(1.5);i++){step(m);lowest=Math.min(lowest,height(m));}
 assert.equal(m.reason,'');
 assert.ok(lowest>start-.1,`dropped ${start-lowest} m while trimming`);
 assert.ok(height(m)>=start,'trim carries the board up toward the lip');
});

test('pointing down the face lets go of the flow and gravity takes the board down',()=>{
 setPhysicsModel('b');
 const trim=ride({u:.235,heading:0,course:0,speed:6}),down=ride({u:.235,heading:-1.4,course:0,speed:6});
 const start=height(down);
 for(let i=0;i<seconds(.8);i++){step(trim);step(down);}
 assert.ok(height(down)<start-1.5,'dropped down the face');
 assert.ok(down.velocityAcross<-4,'moving down the face');
 assert.ok(down.speed>trim.speed+1,'gaining speed on the way down');
 assert.ok(height(down)<height(trim)-1);
});

test('turning ramps the yaw in, then holds the move\'s carve rate; the travel follows the nose only through the fins',()=>{
 setPhysicsModel('b');
 const m=ride({u:.2,heading:-.6,course:-.6,speed:9});
 step(m,{rail:1});
 assert.ok(Math.abs(m.yawRate)<KSPS_B.rampLimit,'starts in the ramp');
 for(let i=0;i<seconds(.45);i++)step(m,{rail:1});
 const carve=KSPS_B.carveRate*KSPS_B.moves.turn.rate*KSPS_B.fastBoost;
 assert.ok(Math.abs(m.yawRate-carve)<1e-9,'then the crouch turn\'s carve rate');
 while(m.heading<.6)step(m,{rail:1});
 const lag=m.heading-m.course,course=m.course;
 assert.ok(lag>.3,'the velocity lags the turning nose');
 step(m);
 assert.equal(m.yawRate,0,'no stick, no yaw');
 for(let i=0;i<seconds(.5);i++)step(m);
 assert.ok(m.course>course+.2,'the fins keep bending the travel round after the nose stops');
 assert.ok(m.heading-m.course<lag,'closing on the nose');
});

test('pumping turns keep their speed but cannot run off the wave: the shoulder drag holds the rider on it',()=>{
 setPhysicsModel('b');
 const m=ride({u:.2,heading:0,course:0,speed:9});
 let sum=0,n=0;
 for(let i=0;i<seconds(20)&&!m.reason;i++){step(m,{rail:m.heading>.6?-1:m.heading<-.6?1:((m.ksps?.yawRate??0)>=0?1:-1)});sum+=m.speed;n++;}
 assert.equal(m.reason,'');
 assert.ok(sum/n>localWaveSettings(s,m.x).speed,'turning drives the board faster than the curl peels');
 const ahead=-behindCurl(m);
 assert.ok(ahead>0,'still ahead of the curl');
 assert.ok(ahead<KSPS_B.shoulderStart+KSPS_B.shoulderLength,`ran ${ahead.toFixed(1)} m out past the shoulder`);
});

test('from the takeoff a rider turns up the face and reaches the lip within two seconds',()=>{
 setPhysicsModel('b');
 // The ride as the game hands it over, then down to the bottom, then a turn up the face held to ~35° and trimmed.
 const m=startDynamicRide(T0,s);
 let turned=-1,lip=-1;
 for(let i=0;i<seconds(5)&&lip<0&&!m.reason;i++){
  const low=m.u<(m.ksps?.baseU??.17)+.01;
  if(turned<0&&low)turned=m.age;
  step(m,{rail:turned<0?0:m.heading<.6?1:0});
  if(turned>=0&&m.ksps!.region==='lip')lip=m.age;
 }
 assert.equal(m.reason,'');
 assert.ok(turned>=0,'dropped to the bottom first');
 assert.ok(lip>=0&&lip-turned<2,`reached the lip ${lip<0?'never':(lip-turned).toFixed(2)+' s'} after turning up`);
});

function lipAir(spin:(m:DynamicRide)=>number=()=>0){
 const m=ride({u:.16,heading:.6,course:0,speed:14}),lip0=height(m);
 let peak=-Infinity,left=false,flight=0,lipY=0;
 for(let i=0;i<seconds(4)&&!m.reason;i++){
  const air=m.aerial.phase==='launch'||m.aerial.phase==='flight';
  if(!left&&air){left=true;lipY=m.aerial.position[1];}
  if(air){peak=Math.max(peak,m.aerial.position[1]);flight=m.aerial.flightTime;}
  step(m,{held:m.aerial.phase==='grounded'&&!left&&m.ksps?.region!=='lip',spin:air?spin(m):0});
  if(left&&m.aerial.phase==='grounded')break;
 }
 return {m,left,peak,lipY,flight,lip0};
}
test('a lip air leaves the wave, rises well above the lip and comes back down onto the face',()=>{
 setPhysicsModel('b');
 const {m,left,peak,lipY,flight}=lipAir(),H=localWaveSettings(s,m.x).height;
 assert.ok(left,'released Cross at the lip and left the wave');
 assert.ok(peak-lipY>.3*H,`rose ${(peak-lipY).toFixed(2)} m above the lip`);
 assert.ok(flight>.8,'with real hang time');
 assert.equal(m.reason,'');
 assert.equal(m.aerial.phase,'grounded','back on the face, riding');
 assert.ok(m.ksps!.lastLanding==='clean'||m.ksps!.lastLanding==='solid','a straight air comes down near the mirrored heading');
 assert.ok(m.velocityAcross<0,'riding away down the face');
});

test('landings are judged against the mirrored takeoff heading: near it lands, sideways falls, reversed is a fakie, level always lands',()=>{
 const up:[number,number,number]=[Math.cos(1),Math.sin(1),0];
 const at=(deg:number):[number,number,number]=>{const r=deg*Math.PI/180,x=Math.cos(1),y=-Math.sin(1);return [x*Math.cos(r),y,x*Math.sin(r)];};
 assert.equal(kspsLandingBand([Math.cos(1),-Math.sin(1),0],up,.5).band,'clean');
 assert.ok(kspsLandingBand(at(40),up,.5).lands);
 const side=kspsLandingBand([0,0,1],up,.5);
 assert.equal(side.band,'sideways');assert.equal(side.lands,false);
 const back=kspsLandingBand([-Math.cos(1),Math.sin(1),0],up,.5);
 assert.ok(back.lands&&(back.band==='fakie'||back.band==='clean-fakie'));
 assert.equal(kspsLandingBand([0,0,1],up,.95).band,'level','a nearly level board always lands');
});

test('in play: spun a quarter turn the air lands sideways and wipes out; a full turn lands',()=>{
 setPhysicsModel('b');
 const quarter=lipAir(m=>Math.abs(m.aerial.spin)<Math.PI/2?1:0);
 assert.match(quarter.m.reason,/Sideways landing/);
 const full=lipAir(m=>Math.abs(m.aerial.spin)<2*Math.PI-.15?1:0);
 assert.equal(full.m.reason,'');assert.equal(full.m.aerial.phase,'grounded');
});

test('stalling draws the rider back toward the curl and into the tube; no input then holds the depth; forward drives out',()=>{
 setPhysicsModel('b');
 const stalled=ride({u:.215,heading:0,course:0,speed:7}),free=ride({u:.215,heading:0,course:0,speed:7});
 const start=behindCurl(stalled);
 let inTube=false;
 for(let i=0;i<seconds(6)&&!inTube;i++){step(stalled,{stall:1});step(free);inTube=stalled.ksps!.mode==='tube';}
 assert.ok(inTube,'stalled into the tube');
 assert.ok(stalled.barrel.inside,'covered by the lip');
 assert.ok(behindCurl(stalled)>start+3,'drawn back toward the curl');
 assert.ok(behindCurl(free)<start,'without the stall the rider runs on ahead');
 const held=behindCurl(stalled);
 for(let i=0;i<seconds(.5)&&!stalled.reason;i++)step(stalled,{rail:-stalled.ksps!.balance*3});
 assert.ok(Math.abs(behindCurl(stalled)-held)<.3,'no input holds the depth');
 const before=behindCurl(stalled);
 for(let i=0;i<seconds(.5)&&!stalled.reason;i++)step(stalled,{drive:1,rail:-stalled.ksps!.balance*3});
 assert.ok(behindCurl(stalled)<before-.5,'forward drives toward the exit');
});

function intoTube(){
 const m=ride({u:.215,heading:0,course:0,speed:7});
 for(let i=0;i<seconds(6)&&m.ksps?.mode!=='tube';i++)step(m,{stall:1});
 assert.equal(m.ksps!.mode,'tube');
 return m;
}
test('the tube balance meter throws a rider who ignores it, and steering against it keeps them in',()=>{
 setPhysicsModel('b');
 const ignore=intoTube(),fight=intoTube();
 let ignored=0,fought=0;
 for(let i=0;i<seconds(10);i++){
  if(!ignore.reason){step(ignore);ignored+=SURF_STEP;}
  if(!fight.reason){const k=fight.ksps!;step(fight,{rail:Math.max(-1,Math.min(1,-(k.balance+9*k.balanceVel)*3))});fought+=SURF_STEP;}
 }
 assert.match(ignore.reason,/balance/);
 assert.ok(fought>2*ignored,`steering kept the rider in ${fought.toFixed(1)} s against ${ignored.toFixed(1)} s`);
});

test('wipeouts by where you are: behind the curl, and sliding backwards too long',()=>{
 setPhysicsModel('b');
 const shape=barrelDimensions(s),peel=peelPosition(waveLifecycle(T0,s).peelTime,s);
 const behind=ride({x:peel-(shape.closure+shape.closureLength),u:.2,heading:0,course:0,speed:4});
 step(behind);
 assert.match(behind.reason,/behind the curl/);
 const backwards=ride({u:.24,heading:Math.PI,course:0,speed:5});
 let t=0;
 for(;t<6&&!backwards.reason;t+=SURF_STEP)step(backwards);
 assert.match(backwards.reason,/backwards/);
 assert.ok(t>KSPS_B.backslide.wobble,'only after a wobble the rider could have recovered from');
});

test('the curl: up by the lip just behind it, a hard-tube break takes the rider; elsewhere they bust through',()=>{
 setPhysicsModel('b');
 const inCurl=(settings:WaveSettings)=>{
  const peel=peelPosition(waveLifecycle(T0,settings).peelTime,settings),m=ride({x:peel-1.5,u:.24,heading:0,course:0,speed:5},settings);
  step(m,{},settings);return m.reason;
 };
 assert.match(inCurl({...ridingDefaults,profile:createBreakProfile('g-land',1)}),/curl/);
 assert.doesNotMatch(inCurl(s),/curl/);
 assert.doesNotMatch(inCurl({...ridingDefaults,profile:createBreakProfile('pipeline',1)}),/curl/);
});
