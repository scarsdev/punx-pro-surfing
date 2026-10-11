import {test} from 'node:test';
import assert from 'node:assert/strict';
import {physicsModel,setPhysicsModel,type PhysicsModel} from './ksps-modes';
import {setRidePace} from './ride-pace';
import {SNAP_U,startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {hullAndFins} from './surf-hydrodynamics';
import {faceContact} from './surf-contact';
import {CUTBACK} from './surf-cutback';
import {TUBE_LINE_MAX,TUBE_LINE_MIN} from './surf-barrel-line';
import {PHYSICS_A,faceFlow,flowSide,physicsAState,powerSlide,shoulderDrag,stepPhysicsA} from './surf-physics-a';
import {createBreakProfile,breakPeelTime,breakPosition} from './break-profile';
import {breakDistance,localWaveSettings,peelPosition,ridingDefaults,waveLifecycle,type WaveSettings} from './wave';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
const plain:WaveSettings={...ridingDefaults},snapper:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile('snapper',1)};
const peeling=(s:WaveSettings)=>40/(s.waveSpeed/3.6)+29/s.speed+4;
/** Run under a physics model at the game's riding pace, restoring both after. */
function under<T>(model:PhysicsModel,run:()=>T):T{
 const was=physicsModel();setPhysicsModel(model);setRidePace('tight');
 try{return run();}finally{setPhysicsModel(was);setRidePace('classic');}
}
/** A rider `gap` m ahead of the curl at face height u, heading `heading` at `speed`, steering to hold that
 * heading (or by `rail`) for `seconds` at `hz` (60). */
function ride(s:WaveSettings,o:{heading:number;u?:number;gap?:number;speed?:number;seconds:number;hz?:number;triangle?:boolean;rail?:(m:DynamicRide)=>number;each?:(m:DynamicRide,time:number)=>void}){
 const t=peeling(s),m=startDynamicRide(t,s),h=o.heading,v=o.speed??12,hz=o.hz??60;
 Object.assign(m,{x:peelPosition(waveLifecycle(t,s).peelTime,s)+(o.gap??6),u:o.u??.205,heading:h,course:h,speed:v,velocityAlong:v*Math.cos(h),velocityAcross:v*Math.sin(h)});
 for(let i=0;i<o.seconds*hz&&!m.reason;i++){
  m.triangle=o.triangle??false;
  stepDynamicRide(m,o.rail?o.rail(m):clamp((h-m.heading)*3-m.yawRate*.6,-1,1),1/hz,t+m.age,s);
  o.each?.(m,t+m.age);
 }
 return m;
}

test("'stab' is untouched: still water and full grip are hullAndFins' defaults, and a STAB ride never steps Physics A",()=>{
 for(const forward of [-6,0,3,12])for(const side of [-2,0,1.5])for(const yaw of [-1,0,.8])for(const bank of [-.5,0,.4])
  assert.deepEqual(hullAndFins(forward,side,yaw,bank,.6,.3,.2,.21,0,1),hullAndFins(forward,side,yaw,bank,.6,.3,.2,.21));
 const trace=(model:PhysicsModel)=>under(model,()=>{const path:number[]=[];const m=ride(snapper,{heading:0,seconds:3,each:r=>path.push(r.x,r.u,r.heading,r.speed)});return {m,path};});
 const before=trace('stab'),a=trace('a'),after=trace('stab');
 assert.deepEqual(after.path,before.path,'a Physics A ride leaves nothing behind for the next STAB ride');
 assert.notDeepEqual(a.path,before.path,'Physics A does change the ride');
 assert.equal(physicsAState(after.m).drag,0,'STAB never steps the flow');
});

test('the water streams up the face and drifts down the line at the felt share of the peel; weak on the flats, gone in the tube',()=>under('a',()=>{
 const t=peeling(snapper),m=startDynamicRide(t,snapper);m.u=.21;
 const local=localWaveSettings(snapper,m.x),c=faceContact(m.x,m.u,t,snapper);
 const st=stepPhysicsA(m,c.across,local,0,1/60,t,snapper);
 assert.ok(st.across>0,'up the face');
 assert.equal(st.along,(1-PHYSICS_A.currentFelt)*local.speed,'the rider feels only part of the peel\'s along-shore current');
 const face=st.across;
 m.u=.1;assert.ok(stepPhysicsA(m,faceContact(m.x,m.u,t,snapper).across,local,0,1/60,t,snapper).across<=face*PHYSICS_A.flats*1.6+1e-9,'weak on the flats');
 m.u=.21;m.barrel.inside=true;for(let i=0;i<120;i++)stepPhysicsA(m,c.across,local,0,1/60,t,snapper);
 assert.ok(st.across<face*.01&&st.drag<PHYSICS_A.waterDrag*.01,'the tube owns the line: the flow fades out');
 // The flow follows the surface: faster up a steeper face, capped at a wall.
 assert.ok(faceFlow(1,-1)<faceFlow(1,-.7)&&faceFlow(1,-.7)<=faceFlow(1,0));
 assert.equal(faceFlow(1,0),PHYSICS_A.slopeGainMax);assert.equal(faceFlow(1,.3),PHYSICS_A.slopeGainMax);
 // The fins feel it across a board trimming along the line, and not at all on a board pointing down the face.
 assert.equal(flowSide(st,0),st.across);assert.ok(Math.abs(flowSide(st,-Math.PI/2))<1e-12);
}));

test('trimming across the face holds height under Physics A, where STAB\'s board sinks; the wave lifts it a little, never into the lip',()=>{
 for(const s of [plain,snapper]){
  const rise=(model:PhysicsModel,hz=60)=>under(model,()=>{const m=ride(s,{heading:0,u:.205,seconds:3,hz});assert.equal(m.reason,'');return m.u-.205;});
  const stab=rise('stab'),a=rise('a');
  assert.ok(stab<0,`STAB's trimming board sinks (${stab.toFixed(4)})`);
  assert.ok(a>=0,`the flow holds it up (${a.toFixed(4)})`);
  assert.ok(.205+a<SNAP_U,'a gentle lift, not a climb into the lip');
  for(const hz of [30,120])assert.ok(Math.abs(rise('a',hz)-a)<.003,`the same at ${hz} Hz`);
 }
});

test('pointing down the face releases the grip: the board drops nearly as fast as under STAB',()=>{
 for(const s of [plain,snapper]){
  const drop=(model:PhysicsModel,heading:number)=>under(model,()=>.225-ride(s,{heading,u:.225,seconds:.5}).u);
  assert.ok(drop('a',-1.1)>.85*drop('stab',-1.1),'pointing down, the flow runs along the nose and gives no lift');
  assert.ok(drop('a',0)<=0&&drop('stab',0)>0,'trimming, the same flow holds the board up');
 }
});

test('Triangle with the stick turning down the open face is a power slide: the tail lets go and the board slides; let go and the fins bite again',()=>under('a',()=>{
 const turn=(triangle:boolean)=>{let slip=0;const m=ride(snapper,{gap:8,u:.23,heading:-.1,speed:13,seconds:.4,triangle,rail:()=>-1,each:r=>{slip=Math.max(slip,Math.abs(wrap(r.course-r.heading)));}});return {m,slip};};
 const carve=turn(false),slide=turn(true);
 assert.equal(slide.m.reason,'');
 assert.ok(slide.slip>2*carve.slip,`slides: ${(slide.slip*57.3).toFixed(0)} vs ${(carve.slip*57.3).toFixed(0)} deg`);
 assert.equal(physicsAState(slide.m).grip,PHYSICS_A.finRelease,'held: the tail stays loose');
 // Let go of Triangle: the fins re-bite and pull the board back in line with its nose.
 const t=peeling(snapper),grips:number[]=[];
 for(let i=0;i<45;i++){slide.m.triangle=false;stepDynamicRide(slide.m,0,1/60,t+slide.m.age,snapper);grips.push(physicsAState(slide.m).grip);}
 for(let i=1;i<grips.length;i++)assert.ok(grips[i]>=grips[i-1]);
 assert.ok(grips[0]<.5&&grips.at(-1)===1,'re-bites over a moment, not at once');
 assert.ok(Math.abs(wrap(slide.m.course-slide.m.heading))<slide.slip/2,'back in line');
 // It starts only on a turn down the open face: the bottom of the face, a turn up it, the climb to a lip move
 // (or a floater) and a turn without Triangle keep the fins. Once on, it holds while Triangle and the stick do.
 const m=startDynamicRide(t,snapper),at=(u:number,heading:number,speed=12)=>Object.assign(m,{u,heading,velocityAlong:speed*Math.cos(heading),velocityAcross:speed*Math.sin(heading),speed,triangle:true});
 at(.23,-.1);assert.equal(powerSlide(m,-1),-1);assert.equal(powerSlide(m,-.5),-1);
 at(.23,Math.PI-.1);assert.equal(powerSlide(m,1),1,'going back toward the curl, positive rail turns down');
 at(.17,-.4);assert.equal(powerSlide(m,-1),0,'the bottom of the face');assert.equal(powerSlide(m,-1,-1),-1,'a slide started higher holds');
 assert.equal(powerSlide(m,1,-1),0,'the other rail ends it');assert.equal(powerSlide(m,-.2,-1),0,'so does letting the stick go');
 at(.23,-.1);assert.equal(powerSlide(m,1),0,'turning up the face');
 at(.24,1.2);assert.equal(powerSlide(m,-1),0,'climbing to the lip');
 at(.23,-.1);m.triangle=false;assert.equal(powerSlide(m,-1),0,'no Triangle');assert.equal(powerSlide(m,-1,-1),0,'letting Triangle go ends it');
}));

test('a tail-release lip move hands back with the tail loose and the fins re-bite; a re-entry, cutback or floater keeps its grip',()=>under('a',()=>{
 const cases:[DynamicRide['tailFlair']['mode'],boolean|undefined,boolean][]=[['release',true,true],['reo',undefined,true],['snap',undefined,true],['blast',undefined,true],['release',false,false],['cutback',undefined,false],['floater',undefined,false],['carve360',undefined,false]];
 for(const [mode,release,loose] of cases){
  const t=peeling(snapper),m=startDynamicRide(t,snapper);
  Object.assign(m,{x:peelPosition(waveLifecycle(t,snapper).peelTime,snapper)+8,u:.215,heading:-.6,course:-.6,speed:11,velocityAlong:11*Math.cos(-.6),velocityAcross:11*Math.sin(-.6)});
  Object.assign(m.tailFlair,{phase:'landed',mode,release,id:3});
  const grips:number[]=[];
  for(let i=0;i<60;i++){stepDynamicRide(m,0,1/60,t+m.age,snapper);grips.push(physicsAState(m).grip);}
  if(loose){
   assert.ok(grips[0]<PHYSICS_A.finRelease+.05,`${mode}: the tail comes back loose`);
   for(let i=1;i<grips.length;i++)assert.ok(grips[i]>=grips[i-1]);
   assert.equal(grips.at(-1),1,`${mode}: the fins have bitten again`);
  }else assert.ok(grips.every(g=>g===1),`${mode}: comes off on a biting rail`);
 }
}));

test('running out onto the shoulder ramps the water drag up: the rider slows and stays nearer the curl, and can still cut back',()=>{
 assert.equal(shoulderDrag(6,4),1,'behind the curl');assert.equal(shoulderDrag(-PHYSICS_A.shoulderStart*4,4),1,'in the pocket');
 for(let d=0;d>-60;d-=2)assert.ok(shoulderDrag(d-2,4)>=shoulderDrag(d,4));
 assert.equal(shoulderDrag(-PHYSICS_A.shoulderFull*4-1,4),PHYSICS_A.shoulderDrag,'full on the far shoulder');
 for(const s of [plain,snapper]){
  const run=(model:PhysicsModel)=>under(model,()=>{
   let pocket=0,slowest=Infinity,gap=0;
   const m=ride(s,{heading:0,seconds:8,each:(r,time)=>{gap=-breakDistance(r.x,waveLifecycle(time,s).peelTime,s);if(r.age<1.5)pocket=Math.max(pocket,r.speed);else slowest=Math.min(slowest,r.speed);}});
   assert.equal(m.reason,'');return {gap,pocket,slowest,end:m.speed};
  });
  const stab=run('stab'),a=run('a');
  assert.ok(a.gap<.75*stab.gap,`nearer the curl: ${a.gap.toFixed(0)} m vs ${stab.gap.toFixed(0)} m`);
  assert.ok(a.end<a.pocket-3,`slowed on the shoulder: ${a.end.toFixed(1)} vs ${a.pocket.toFixed(1)} m/s in the pocket`);
  assert.ok(a.slowest>=CUTBACK.minSpeed,`still fast enough to cut back: ${a.slowest.toFixed(1)} m/s`);
 }
});

test('tube steering stays under Physics A: in the barrel the stick moves the held line within its band',()=>under('a',()=>{
 // (The same ride as surf-barrel-line.test.ts: Snapper's tube at the peel's pace, hands on the wall.)
 const s={...ridingDefaults,height:4,profile:createBreakProfile('snapper',1)},x=breakPosition(s.profile,.15);
 const start=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x+5,s.speed);
 const tube=(rail:number,drive=0,seconds=2.5)=>{
  const m=startDynamicRide(start,s);Object.assign(m,{x,u:.195,heading:0,course:0,velocityAlong:4.3,velocityAcross:0,pigdog:true});
  for(let n=0;n<seconds*60&&!m.reason&&!m.barrel.completed;n++)stepDynamicRide(m,rail,1/60,start+n/60,s,0,0,0,1,0,undefined,{stall:0,drive,armDrag:0,handContact:1});
  return m;
 };
 const held=tube(0),down=tube(-1),up=tube(1);
 for(const m of [held,down,up]){assert.equal(m.reason,'');assert.ok(m.barrel.inside);}
 assert.ok(Math.abs(held.u-.195)<.002,'hands off holds the line');
 assert.ok(down.u<.175&&down.u>=TUBE_LINE_MIN-.002,`rail down lowers it: ${down.u}`);
 assert.ok(up.u>.23&&up.u<=TUBE_LINE_MAX+.002,`rail up raises it: ${up.u}`);
 for(const rail of [-1,1]){const m=tube(rail,1,4);assert.equal(m.reason,'');assert.equal(m.barrel.completed,1,'steering with drive rides out');}
}));
