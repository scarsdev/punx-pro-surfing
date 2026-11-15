import type {BoardId} from './surf-quiver';
import test from 'node:test';
import {reefThrowLead} from './reef-draw';
import assert from 'node:assert/strict';
import {Vector3,Mesh} from 'three';
import {createHiddenPathVisual} from './hidden-path-visual';
import {createLightingUniforms} from './water';
import {barrelOpticsBounds} from './barrel-optics';
import {SurfCameraRig} from './surf-camera';
import {sweptBarrelLipContact} from './surf-water-contact';
import {barrelImpactCloud,createBarrelImpactClouds} from './barrel-impact-clouds';
import {Color} from 'three';
import {barrelSpitEvent,giantBarrelBreath,giantMistParticle,giantImpactBirth,giantImpactParticle,createBarrelSpit} from './crest-spray';
import {barrelDimensions,sampleWave,giantLipAngle,GIANT_LIP_LEAD,giantShoulderScale,giantShoulderDrift} from './wave';
import {createHiddenPath,hiddenEntrance,hiddenPracticeSetup,HIDDEN_RIDE_SECONDS,HIDDEN_RETURN_SECONDS,HIDDEN_ENTRY_RADIUS,hiddenBackwashCut,hiddenWaveOffset,HIDDEN_WAVE_HEIGHT} from './surf-hidden-path';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {BREAK_IDS,createBreakProfile,sampleBreak,breakProgress,type BreakId} from './break-profile';
import {ridingDefaults,sampleTravellingWave,localWaveSettings,peelPosition,waveLifecycle} from './wave';
import {faceContact} from './surf-contact';
import {isAirborne} from './surf-aerial';
import {hiddenPreviewInput} from './hidden-path-preview';
import {hasBreakPacing} from './break-pacing';
import {performanceWave} from './initial-breaks';
import {createSurfScoring,hiddenPathScore,scoreAir,scoreBarrel,scoreTurn} from './surf-scoring';
import {SHOREBREAK} from './break-pacing';
const dt=1/120;
test('the visible channel never changes the main ridden face, roof or out-of-range backing',()=>{
 for(let u=0;u<=5/7;u+=.001)assert.equal(hiddenBackwashCut(100,u,100,1),0);
 assert.equal(hiddenBackwashCut(100,.82,100,0),0);
 assert.equal(hiddenBackwashCut(0,.82,100,1),0);
 assert.equal(hiddenBackwashCut(300,.82,100,1),0);
 assert.equal(hiddenBackwashCut(100,.82,100,1),1);
 assert.ok(hiddenBackwashCut(100,.75,100,.5)>0&&hiddenBackwashCut(100,.75,100,.5)<1);
});
function fixture(id:BreakId='jbay',seed=1,height=ridingDefaults.height,equipment?:BoardId){
 const settings={...ridingDefaults,height,equipment,profile:createBreakProfile(id,seed)},setup=hiddenPracticeSetup(settings)!,m=startDynamicRide(setup.time,settings),path=createHiddenPath({enabled:true});
 const {time,...start}=setup;Object.assign(m,start);
 let discoveries=0;
 function step(toward=true,spin=0){
  const t=time+m.age;
  if(path.before(m,dt,t,settings))discoveries++;
  const target=path.phase==='riding'?Math.max(-.65,Math.min(.8,(.195-m.u)*17)):m.x<path.entrance-9?.1:1.05;
  const rail=isAirborne(m.aerial)?spin:Math.max(-.7,Math.min(.7,(target-m.heading)*1.4-m.yawRate*.55));
  stepDynamicRide(m,path.cinematic?0:rail,dt,t,path.settings(settings),.35,0,0,0,0,{held:(path.phase==='forming'||path.phase==='open')&&m.u<.242&&m.aerial.armed,grab:null});
  path.after(m,t+dt,settings,toward);
 }
 return {settings,m,path,time,step,get discoveries(){return discoveries;}};
}
for(const id of BREAK_IDS)test(`${id}: lip air in, exactly 30 seconds, return air under two seconds`,{todo:id==='skeleton-bay'||id==='beran'||id==='waimea'||id==='nias'||id==='g-land'?'KI-4 hidden practice starts inside the tube at fast/hollow breaks. See KNOWN_ISSUES.md':id==='teahupoo'?'KI-10 hidden-wave return into the bending West Bowl. See KNOWN_ISSUES.md':undefined},()=>{
 const f=fixture(id),original=JSON.stringify(f.settings);let launchAge=0,entryAge=0,returnAge=0,oldPhase=f.path.phase,maxStep=0,maxTransition=0,prior:Vector3|undefined,launchHeight=0,airPeak=0;
 for(let i=0;i<120*70;i++){
  f.step();const t=f.time+f.m.age;
  const p=isAirborne(f.m.aerial)?new Vector3(...f.m.aerial.position):faceContact(f.m.x,f.m.u,t,f.path.settings(f.settings)).position;
  if(prior){const step=p.distanceTo(prior);if(oldPhase!=='returning')maxStep=Math.max(maxStep,step);if(f.path.phase!==oldPhase)maxTransition=Math.max(maxTransition,step);}prior=p;
  if(f.path.phase==='transfer'){
   airPeak=Math.max(airPeak,p.y);
   if(oldPhase!=='transfer'){
    launchAge=f.m.age;launchHeight=p.y;
    assert.equal(f.m.aerial.phase,'launch');assert.ok(f.m.u>=.235&&f.m.u<=.255);
    assert.ok(Math.abs(f.m.x-f.path.entrance)<=HIDDEN_ENTRY_RADIUS,'air leaves the marked lip');
   }
  }
  if(f.path.phase==='riding'&&oldPhase!=='riding')entryAge=f.m.age;
  if(f.path.phase==='returning'&&oldPhase!=='returning')returnAge=f.m.age;
  oldPhase=f.path.phase;
  assert.equal(f.m.reason,'');assert.notEqual(f.path.phase,'failed');
  if(f.path.phase==='complete')break;
 }
 assert.equal(f.path.entries,1);assert.equal(f.path.returns,1);assert.equal(f.discoveries,1);
 assert.ok(Math.abs(returnAge-entryAge-HIDDEN_RIDE_SECONDS)<=dt*2);
 assert.ok(entryAge-launchAge<=2.05,'entry stays a quick air');
 assert.ok(airPeak>launchHeight+1,'transfer visibly rises off the lip');
 assert.ok(f.m.age-returnAge>=1&&f.m.age-returnAge<=2,'return never stretches with the gap');
 assert.ok(Math.abs(f.m.age-returnAge-HIDDEN_RETURN_SECONDS)<dt*2);
 assert.ok(maxTransition<.35,`no transfer/return snap: ${maxTransition}`);
 assert.ok(maxStep<.55,`normal surfing and entry remain continuous: ${maxStep/dt}`);
 assert.equal(f.m.aerial.returnArc,undefined);
 const pocket=peelPosition(waveLifecycle(f.time+f.m.age,f.settings).peelTime,f.settings);
 // 18 m ahead of the pocket, or just clear of a long pitching lip (Teahupoʻo, Skeleton Bay: reef-draw.ts).
 const ahead=Math.max(18,reefThrowLead(f.settings.profile)+2);
 assert.ok(Math.abs(f.m.x-pocket-ahead)<1,`return to useful main pocket: ${f.m.x-pocket}`);
 assert.equal(f.path.settings(f.settings),f.settings);assert.equal(JSON.stringify(f.settings),original);
 assert.equal(f.path.bonus,1);assert.ok(f.m.aerial.landingAngle<Math.PI/3);
});
test('passing the marked section on the face cannot silently enter the secret wave',()=>{
 const f=fixture();for(let i=0;i<150;i++)f.step();assert.equal(f.path.phase,'open');
 f.m.x=f.path.entrance;f.m.u=.242;f.m.aerial.releaseCharge=1;
 f.path.before(f.m,dt,f.time+f.m.age,f.settings);
 f.path.after(f.m,f.time+f.m.age+dt,f.settings,true);
 assert.equal(f.m.aerial.phase,'grounded');assert.equal(f.path.phase,'open');assert.equal(f.path.entries,0);
});
test('lip arrows mark the real launch face and disappear during the air',()=>{
 const f=fixture('hts',1,5);for(let i=0;i<150;i++)f.step();
 const view=createHiddenPathVisual(createLightingUniforms()),t=f.time+f.m.age;
 view.update(t,f.path,f.m.x,f.settings);assert.ok(view.marker.visible);
 const vertices=view.marker.geometry.attributes.position;
 for(let i=0;i<vertices.count;i++){
  assert.ok(Math.abs(vertices.getX(i)-f.path.entrance)<HIDDEN_ENTRY_RADIUS);
  assert.ok(Number.isFinite(vertices.getY(i)));
 }
 for(let i=0;i<180&&f.path.phase==='open';i++)f.step();
 assert.equal(f.path.phase,'transfer');view.update(f.time+f.m.age,f.path,f.m.x,f.settings);assert.equal(view.marker.visible,false);
 view.dispose();
});
test('holding Up is a deliberate branch choice; ordinary charged airs remain on main wave',()=>{
 const f=fixture();for(let i=0;i<120*6;i++)f.step(false);
 assert.equal(f.path.entries,0);assert.equal(f.path.phase,'missed');assert.equal(f.path.settings(f.settings),f.settings);
 assert.equal(f.m.aerial.landings,1);assert.equal(f.m.reason,'');
});
test('discovery is once per ride, pause freezes formation/countdown, reset clears branch',()=>{
 const f=fixture();for(let i=0;i<120*5;i++)f.step();assert.equal(f.path.phase,'riding');
 const remaining=f.path.remaining,branch=f.path.branch;
 for(let i=0;i<100;i++)assert.equal(f.path.before(f.m,0,f.time+f.m.age,f.settings),false);
 assert.equal(f.path.remaining,remaining);assert.equal(f.path.branch,branch);assert.equal(f.discoveries,1);
 f.path.reset();assert.equal(f.path.phase,'dormant');assert.equal(f.path.branch,undefined);assert.equal(f.path.entries,0);assert.equal(f.path.visibility,0);
});
test('failed transfer loses the route and keeps failure contact on receiving face',()=>{
 const f=fixture();for(let i=0;i<120*6;i++){
  if(f.path.phase==='transfer'){f.m.aerial.phase='wipeout';f.m.aerial.failure='Test sideways landing';}
  f.step();if(f.path.phase==='failed')break;
 }
 assert.equal(f.path.phase,'failed');assert.equal(f.path.entries,0);assert.equal(f.path.bonus,1);assert.equal(f.path.settings(f.settings),f.path.branch);
});
test('branch is offshore, has spatial shape variation and shares contact sampling',()=>{
 const f=fixture();f.step();const s=f.path.branch!,x=f.path.entrance,t=f.time+4;
 for(const offset of [0,40,80,120]){
  const p=sampleTravellingWave(x+offset,.21,t,s),main=sampleTravellingWave(x+offset,.21,t,f.settings),contact=faceContact(x+offset,.21,t,s);
  assert.ok(p[2]<main[2]-5);assert.ok(contact.position.distanceTo(new Vector3(...p))<1e-8);assert.ok(contact.normal.y>0);
 }
 assert.notEqual(localWaveSettings(s,x).height,localWaveSettings(s,x+480).height);
 assert.equal(hiddenEntrance({...ridingDefaults}),null);
 assert.equal(hiddenEntrance(f.settings),hiddenEntrance({...f.settings}));
 assert.notEqual(hiddenEntrance(f.settings),hiddenEntrance({...f.settings,profile:createBreakProfile('jbay',2)}));
});
test('12 metre sets keep the location profile and reserve faster board drive above peel speed',()=>{
 for(const speed of [5,8.4,10.5,14]){
  const settings={...ridingDefaults,speed,profile:createBreakProfile('jbay',2)},setup=hiddenPracticeSetup(settings)!;
  const m=startDynamicRide(setup.time,settings);Object.assign(m,setup);
  const path=createHiddenPath({enabled:true});path.before(m,dt,setup.time,settings);
  assert.ok(path.branch);assert.equal(path.branch.height,HIDDEN_WAVE_HEIGHT);
  assert.equal(path.branch.profile,settings.profile);
  const scale=path.branch.secret!.boardSpeedScale!;
  assert.ok(scale>=1.35&&scale<=1.65);
  assert.equal(path.branch.speed,Math.max(speed,16*scale*.65));
  assert.ok(16*scale>path.branch.speed);
  assert.equal(path.branch.waveSpeed,settings.waveSpeed);
 }
});
test('the entire secret bottom-turn apron stays clear of the main face and barrel across both breaks',()=>{
 for(const id of ['jbay','cloudbreak'] as const)for(const height of [3,4.2,6]){
  const f=fixture(id);f.settings.height=height;f.step();const branch=f.path.branch!;
  assert.equal(branch.secret!.offset,hiddenWaveOffset(height));
  for(let seconds=0;seconds<=HIDDEN_RIDE_SECONDS;seconds+=2){
   const t=f.time+4+seconds,x=f.path.entrance+seconds*branch.speed;
   let mainOffshore=Infinity,secretInshore=-Infinity;
   for(let i=0;i<=180;i++)mainOffshore=Math.min(mainOffshore,sampleTravellingWave(x,i/180*5/7,t,f.settings)[2]);
   for(let i=0;i<=90;i++)secretInshore=Math.max(secretInshore,sampleTravellingWave(x,.075+i/90*(2/7-.075),t,branch)[2]);
   assert.ok(mainOffshore-secretInshore>8,`${id}, ${height}m, ${seconds}s: only ${mainOffshore-secretInshore}m clear`);
  }
 }
});
test('all maneuver types receive ×3 without modifying base scores; no idle points',()=>{
 const cards=[scoreAir({duration:2,height:4,spin:Math.PI,holds:{indy:.8},landingAngle:0,impact:5,landed:true}),scoreBarrel({duration:3,danger:.1,slip:0,exitSpeed:13,clean:true}),scoreTurn({duration:1.5,arc:2,bank:.6,slip:0,entrySpeed:13,exitSpeed:12,power:1,grab:0,minU:.18,maxU:.25})];
 for(const card of cards){const base=card.points,result=hiddenPathScore(card,3);assert.equal(result.points,base*3);assert.equal(card.points,base);assert.equal(result.hiddenPath,true);assert.equal(hiddenPathScore(card,1),card);}
 const score=createSurfScoring(),f=fixture();
 for(let i=0;i<100;i++){f.m.age+=dt;score.step(f.m,dt,3);}
 assert.equal(score.total,0);
});
test('a maneuver retains its route multiplier after leaving the bonus surface',()=>{
 const score=createSurfScoring(),f=fixture();
 f.m.aerial.phase='flight';f.m.aerial.height=3;
 for(let i=0;i<120;i++){f.m.age+=dt;f.m.aerial.flightTime+=dt;score.step(f.m,dt,3);}
 f.m.aerial.phase='landing';f.m.aerial.landingAngle=0;f.m.aerial.impact=5;f.m.age+=dt;
 const events=score.step(f.m,dt,1);assert.equal(events.length,1);assert.equal(events[0].hiddenPath,true);assert.equal(events[0].status,'banked');assert.equal(score.total,events[0].points);
 f.m.age+=dt;assert.equal(score.step(f.m,dt,1).length,0);
});
test('the real preview banks a clean triple-point barrel and no points for the return current',()=>{
 const f=fixture(),score=createSurfScoring();let beforeReturn=0,barrelBonus=0;
 for(let i=0;i<120*70;i++){
  const t=f.time+f.m.age,phase=f.path.phase;
  f.path.before(f.m,dt,t,f.settings);
  if(phase==='riding'&&f.path.cinematic){score.endSection();beforeReturn=score.total;}
  const input=hiddenPreviewInput(f.m,f.path,t,f.path.settings(f.settings));
  stepDynamicRide(f.m,f.path.cinematic?0:input.rail,dt,t,f.path.settings(f.settings),input.crouch,0,0,0,0,{held:input.held,grab:null},{stall:input.stall,drive:input.drive,armDrag:0});
  f.path.after(f.m,t+dt,f.settings,true);
  if(!f.path.cinematic){
   const events=score.step(f.m,dt,f.path.bonus);
   // J-Bay's own narrow barrels (break-pacing.ts) may bank on the way in; the bonus is the hidden one.
   for(const e of events)if(e.kind==='barrel'&&e.status==='banked'&&e.hiddenPath){assert.equal(e.multiplier,3);barrelBonus=e.points;}
  }
  if(f.path.phase==='complete')break;
 }
 assert.equal(f.path.returns,1);assert.ok(barrelBonus>1000);assert.equal(score.total,beforeReturn);
 assert.equal(f.m.reason,'');
});

test('each hidden set samples its own break shape throughout the extended runout',()=>{
 for(const id of BREAK_IDS){
  const f=fixture(id);f.step();const s=f.path.branch!,route=s.secret!;
  for(const distance of [0,80,240,480,720]){
   // Map x exactly as localSection does: (origin+distance)-origin is not always bit-identical to distance at the new break origins.
   const x=route.origin+distance,sourceX=route.origin+(x-route.origin)*route.sectionScale!;
   const expected=localWaveSettings({...f.settings,height:HIDDEN_WAVE_HEIGHT,throw:f.settings.throw*1.28,speed:s.speed},sourceX);
   // barrel-camera-risk (27 Sep) thickens only Skeleton Bay's main-wave outer lip (x2.2, `!s.secret` in wave.ts); the hidden set keeps the unthickened section.
   const {thickness,...shape}=localWaveSettings(s,x),{thickness:parentThickness,...parentShape}=expected;
   // Breaks with authored pacing soften their own waves into open walls and
   // whitewater (break-pacing.ts), a performance wave (Lowers) its walls under
   // the tube; the secret set keeps only the strengthening.
   if(hasBreakPacing(id)||performanceWave(id)){
    for(const k of ['height','waveSpeed'] as const)assert.equal(shape[k],parentShape[k],`${id}: ${k} at ${distance}m`);
    for(const k of ['hollow','steepness','incomingSteepness','throw','speed'] as const)assert.ok(shape[k]>=parentShape[k]-1e-12,`${id}: ${k} at ${distance}m`);
   }else assert.deepEqual(shape,parentShape,`${id}: section at ${distance}m`);
   // ... nor the shorebreak's thick lip (Waimea's, wave.ts: main wave only).
   const shoreK=1+(SHOREBREAK.thickness-1)*(sampleBreak(f.settings.profile!,breakProgress(f.settings.profile!,sourceX)).shorebreak??0);
   assert.ok(Math.abs(thickness*(id==='skeleton-bay'?2.2:1)*shoreK-parentThickness)<1e-9,`${id}: thickness at ${distance}m`);
   // Waimea's middle is foam, then it backs off as it reforms (break-pacing.ts): no big face there, on any wave.
   const section=sampleBreak(f.settings.profile!,breakProgress(f.settings.profile!,sourceX));
   if(!section.whitewater&&section.height>=.9)assert.ok(expected.height>10,`${id}: must retain a big face all the way along the bonus ride`);
  }
 }
});
test('faster board drive is continuous and scoped to the hidden ride',()=>{
 const f=fixture('hts',1,5);f.step();const fast=f.path.branch!;
 const regular={...fast,secret:{...fast.secret!,boardSpeedScale:1}};
 const results=[regular,fast].map(s=>{
  const time=f.time+10,m=startDynamicRide(time,s);Object.assign(m,{x:f.path.entrance+100,u:.20,heading:0,course:0,speed:12,velocityAlong:12,velocityAcross:0});
  let maxChange=0;
  for(let i=0;i<360;i++){
   const old=m.speed,target=Math.max(-.65,Math.min(.8,(.195-m.u)*17));
   stepDynamicRide(m,Math.max(-.7,Math.min(.7,(target-m.heading)*1.4-m.yawRate*.55)),dt,time+i*dt,s,.35);
   maxChange=Math.max(maxChange,Math.abs(m.speed-old));assert.equal(m.reason,'');
  }
  assert.ok(maxChange<.15,`no instantaneous speed jump: ${maxChange}`);return m.speed;
 });
 assert.ok(results[1]>results[0]*1.35,`hidden board ${results[1]} vs ordinary drive ${results[0]}`);
 assert.equal(f.path.settings(f.settings),f.settings);
});
for(const id of BREAK_IDS)test(`${id}: 5m parent reaches the giant wave and returns through real contact`,{todo:id==='skeleton-bay'||id==='temae'||id==='beran'||id==='waimea'||id==='nias'||id==='g-land'||id==='desert-point'||id==='angourie'||id==='sunset'?'KI-4 hidden practice starts inside the tube at fast/hollow breaks. See KNOWN_ISSUES.md':id==='teahupoo'?'KI-10 hidden-wave return into the bending West Bowl. See KNOWN_ISSUES.md':undefined},()=>{
 // (A 5 m parent rides the step-up, the board made for it: a shortboard there runs short of drive, surf-quiver.ts boardFit.)
 const f=fixture(id,1,5,'stepup');let top=0;
 for(let i=0;i<120*70;i++){
  const t=f.time+f.m.age;f.path.before(f.m,dt,t,f.settings);
  const s=f.path.settings(f.settings),input=hiddenPreviewInput(f.m,f.path,t,s);
  stepDynamicRide(f.m,f.path.cinematic?0:input.rail,dt,t,s,input.crouch,0,0,0,0,{held:input.held,grab:null},{stall:input.stall,drive:input.drive,armDrag:0});
  f.path.after(f.m,t+dt,f.settings,true);
  if(f.path.phase==='riding')top=Math.max(top,f.m.speed);
  assert.equal(f.m.reason,'');if(f.path.phase==='complete')break;
 }
 assert.equal(f.path.entries,1);assert.equal(f.path.returns,1);assert.ok(top>21);
 assert.equal(f.path.settings(f.settings),f.settings);
});


test('giant face removes centimetre-scale cross-crest ribs and throws wider than the local standard set',()=>{
 const f=fixture('hts',1,5);f.step();const s=f.path.branch!;
 assert.ok(barrelDimensions(s,s.secret!.origin).projection>barrelDimensions({...s,throw:f.settings.throw},s.secret!.origin).projection*1.25);
 const uniform={...s,profile:undefined},pocket=peelPosition(0,uniform);
 const z=Array.from({length:301},(_,i)=>sampleWave(pocket+80+i*.1,2/7,0,uniform)[2]);
 for(let i=1;i<z.length-1;i++)assert.ok(Math.abs(z[i-1]-2*z[i]+z[i+1])<.003,'broad variation without short repeating ribs');
 assert.ok(Math.max(...z)-Math.min(...z)>.3,'the shoulder is no longer ruler straight');
});
test('the giant shoulder keeps its scale beyond the lip and loses height in one smooth long taper',()=>{
 const f=fixture('hts',1,5);f.step();const s={...f.path.branch!,profile:undefined},pocket=peelPosition(0,s);
 const crown=(ahead:number)=>sampleWave(pocket+ahead,2/7,0,s)[1];
 assert.ok(crown(100)>10.5,'a 12 m wall must not turn into a 3 m shoulder beside the barrel');
 assert.ok(crown(200)>7&&crown(200)<10);
 assert.ok(crown(420)>3&&crown(420)<4);
 // Average across the small surface ripples, without hiding a shoulder step.
 for(let ahead=20;ahead<410;ahead++){
  const drop=(crown(ahead)-crown(ahead+10))/10;
  assert.ok(drop>-.04&&drop<.08,`continuous height at ${ahead} m: ${drop}`);
 }
 for(const edge of [-420,-20]){
  const slope=(giantShoulderScale(edge+.01)-giantShoulderScale(edge-.01))/.02;
  assert.ok(Math.abs(slope)<1e-6,'no slope kink at either end of the shoulder');
 }
 assert.equal(giantLipAngle(-55),0,'long height taper must not extend the throwing lip');
});
test('giant tube breath draws inward then spits outward and is deterministic when paused',()=>{
 const inhale=giantBarrelBreath(4.8*.3),exhale=giantBarrelBreath(4.8*.75);
 assert.ok(inhale.velocity<0);assert.ok(exhale.velocity>20);
 const f=fixture('hts',1,5);f.step();const s=f.path.branch!,t=f.time+5;
 for(let i=0;i<40;i++){
  const p=giantMistParticle(i,t,s);assert.deepEqual(p,giantMistParticle(i,t,s));
  const moved=giantMistParticle(i,t,{...s,secret:{...s.secret!,offset:s.secret!.offset-30}});
  assert.ok(Math.abs(moved.z-p.z+30)<1e-8,'mist stays with the actual offshore tube');
  assert.ok([p.x,p.y,p.z,p.size,p.alpha].every(Number.isFinite));
  assert.ok(p.alpha>=0&&p.alpha<=(p.layer==='drop'?.38:.125));
  if(p.layer==='drop')assert.ok(p.size<.13,'roof spray stays fine, not large beads');
  if(p.layer==='floor')assert.ok(p.y<1.6,'floor mist stays below the surfer silhouette');
 }
 const spray=createBarrelSpit();spray.update(t,s,900,[0,0],true);
 const before=Array.from(spray.mesh.geometry.attributes.position.array);
 assert.equal(spray.mesh.geometry.drawRange.count,9200);
 assert.ok(spray.mesh.visible);assert.ok(Array.from(spray.mesh.geometry.attributes.sprayAlpha.array).some(a=>a>0));
 spray.update(t,s,900,[0,0],true);assert.deepEqual(Array.from(spray.mesh.geometry.attributes.position.array),before);
 spray.update(t,s,900,[4,-3],true);assert.notDeepEqual(Array.from(spray.mesh.geometry.attributes.position.array),before);
 spray.update(t,{...s,secret:undefined},900,[0,0],true);
 assert.equal(spray.mesh.geometry.drawRange.count,barrelSpitEvent(t).strength>0?1800:0,'ordinary spit retains its budget only while its event is active');
 assert.ok(spray.mesh.children[0].visible,'continuous interior wash remains available between spit events');
 spray.mesh.geometry.dispose();spray.mesh.material.dispose();
});

test('the giant surface supplies continuous water coordinates and delays the opaque foam coat',()=>{
 const f=fixture('hts',1,5);for(let i=0;i<600;i++)f.step();
 const view=createHiddenPathVisual(createLightingUniforms());view.update(f.time+f.m.age,f.path,f.m.x);
 const mesh=view.root.children[0] as Mesh,geometry=mesh.geometry;
 for(const name of ['position','normal','surfaceDistance','foamWeight','surfaceFlow']){
  assert.ok(geometry.attributes[name],name);assert.ok(Array.from(geometry.attributes[name].array).every(Number.isFinite),name);
 }
 const coords=geometry.attributes.surfaceDistance;
 assert.ok(Math.abs(coords.getX(0)-coords.getX(140))>40,'texture is unwrapped through the complete giant section');
 const bounds=barrelOpticsBounds({...localWaveSettings(f.path.branch!,f.m.x),secret:f.path.branch!.secret});
 assert.ok(bounds[0]>15&&bounds[2]>40,'clear water inside the hollow; foam grows behind the mouth');
 view.dispose();
});
test('giant barrel camera looks through the open mouth from either handedness',()=>{
 for(const hand of [-1,1]){
  const camera=new SurfCameraRig(),rider=new Vector3(100,2,150);
  const input={rider,crest:new Vector3(103,14,149),ahead:new Vector3(108,14,149),lip:new Vector3(103,2,166),height:12,speed:22,course:0,airHeight:0,handedness:hand,aspect:1.5,fov:58,giantBarrel:true};
  camera.update(input,1/60,true);
  assert.ok(camera.position.x*hand<rider.x-6,'camera behind the rider looks toward the clean exit');
  assert.ok(camera.target.x*hand>rider.x,'look down the line rather than into collapsing foam');
  assert.ok(camera.position.z<rider.z+20,'camera remains inside the wider curtain');
  assert.ok(camera.target.y>rider.y+2,'include the throwing roof above the surfer');
 }
});

test('the longer giant lip windup still collides before reaching the original 16m zone',()=>{
 const f=fixture('hts',1,5);f.step();const s=f.path.branch!,t=f.time+8;
 const x=peelPosition(waveLifecycle(t,s).peelTime,s)+40;
 const a=new Vector3(...sampleTravellingWave(x,3.5/7,t,s));
 const b=new Vector3(...sampleTravellingWave(x,3.5/7,t+dt,s));
 const hit=sweptBarrelLipContact(a.clone().add(new Vector3(0,1,0)),b.clone().add(new Vector3(0,-1,0)),t,dt,s);
 assert.ok(hit,'an air cannot pass through the newly extended throwing sheet');
});


test('giant cavity rounds continuously from the lower face through the roof',()=>{
 const f=fixture('hts',1,5);f.step();const branch=f.path.branch!;
 const s={...branch,profile:undefined},x=s.secret!.origin-4,time=0;
 // Remove only the tiny shared ocean ripples from the curve check.
 const at=(u:number)=>sampleWave(x,u,time,s);
 const floor=at(1/7),crown=at(2/7),mid=at(1.5/7),roof=at(2.5/7);
 assert.ok(Math.abs(crown[2]-floor[2])<.05,'crown sits above the oval floor');
 assert.ok(mid[2]<floor[2]-6,'lower wall bows away to form the back of the tube');
 assert.ok(roof[2]>crown[2]+5,'roof continues over the open cavity');
 assert.ok(roof[1]<crown[1]-2,'the roof falls continuously instead of forming a flat shelf');
 const before=at(2/7-.0001),after=at(2/7+.0001);
 const left=new Vector3(...crown).sub(new Vector3(...before)).normalize();
 const right=new Vector3(...after).sub(new Vector3(...crown)).normalize();
 assert.ok(left.dot(right)>.999,'no tangent kink between face and roof');
 const lip=at(3/7);assert.ok(lip[1]<s.height*.25,'heavy sheet curls down toward the trough');
});
test('giant lip tapers toward a clean shoulder at 35, 45 and 55 metres',()=>{
 const angles=Array.from({length:GIANT_LIP_LEAD+5},(_,i)=>giantLipAngle(-GIANT_LIP_LEAD+i));
 assert.equal(angles[0],0);
 assert.ok(giantLipAngle(-35)>.3&&giantLipAngle(-35)<.5,'modest curl 35m ahead');
 assert.ok(giantLipAngle(-45)>0&&giantLipAngle(-45)<.12,'only a hint of pitch 45m ahead');
 assert.equal(giantLipAngle(-55),0,'no throwing lip 55m ahead');
 assert.equal(giantLipAngle(-80),0,'far shoulder does not overhang');
 assert.ok(angles.at(-1)!>2.3,'full barrel still curls past vertical');
 for(let i=1;i<angles.length;i++){
  assert.ok(angles[i]>angles[i-1]);assert.ok(angles[i]-angles[i-1]<.065,'continuous pitch without a step');
 }
 assert.equal(giantLipAngle(20),angles.at(-1));
});


test('giant shoulder imperfections are broad, seeded and fade clear of the throwing tube',()=>{
 for(const d of [-10,0,30]){const a=giantShoulderDrift(120,d,3,1);assert.ok(Math.abs(a.height)+Math.abs(a.shore)===0);}
 const a=giantShoulderDrift(130,-100,3,1),b=giantShoulderDrift(130,-100,3,2);
 assert.notDeepEqual(a,b);
 for(let x=0;x<600;x++){
  const a=giantShoulderDrift(x,-100,3,1),b=giantShoulderDrift(x+.1,-100,3,1);
  assert.ok(Math.abs(a.height)<=.04&&Math.abs(a.shore)<=.107);
  assert.ok(Math.abs(a.height-b.height)<.0002&&Math.abs(a.shore-b.shore)<.0004,'gentle continuous contours');
 }
});
test('lip impacts throw visible jets both beachward and into the hollow without changing wave contact',()=>{
 const f=fixture('hts',1,5);f.step();const s=f.path.branch!,t=f.time+9;
 const x=peelPosition(waveLifecycle(t,s).peelTime,s),before=sampleTravellingWave(x,.2,t,s);
 let inside=0,outside=0,high=0;
 for(let i=0;i<600;i++){
  const birth=giantImpactBirth(i,t,s),p=giantImpactParticle(i,t+.4,s,birth);
  assert.ok([p.x,p.y,p.z,p.size,p.alpha].every(Number.isFinite));
  assert.deepEqual(p,giantImpactParticle(i,t+.4,s,birth),'replay and pause stay deterministic');
  if(p.alpha>.1){if(p.inside)inside++;else outside++;if(p.y>2)high++;}
  const moved=giantImpactBirth(i,t,{...s,secret:{...s.secret!,offset:s.secret!.offset-30}});
  assert.ok(Math.abs(moved.z-birth.z+30)<1e-8,'spray anchored to the secret wave waterline');
 }
 assert.ok(inside>80&&outside>40&&high>70,'two substantial, rising impact fans');
 assert.deepEqual(sampleTravellingWave(x,.2,t,s),before,'render-only explosions cannot alter collision or cause wipeouts');
});


test('outer giant shoulder never cuts through the upper inner wall as the lip unfurls',()=>{
 const f=fixture('hts',1,5);f.step();const s={...f.path.branch!,profile:undefined},pocket=peelPosition(0,s);
 for(const ahead of [0,15,25,35,45,55,70,80,100,140]){
  const x=pocket+ahead,outer=Array.from({length:801},(_,i)=>sampleWave(x,(5+i/800)/7,0,s));
  for(let i=60;i<98;i++){
   const face=sampleWave(x,(1+i/100)/7,0,s);
   const back=outer.reduce((best,p)=>Math.abs(p[1]-face[1])<Math.abs(best[1]-face[1])?p:best);
   assert.ok(back[2]<face[2]-.015,`outer sheet remains behind inner wall at ${ahead}m, u=${(1+i/100)/7}`);
  }
 }
});


test('rolling impact clouds stay anchored to the wave and dilute without changing contact',()=>{
 const f=fixture('hts',1,5);f.step();const s=f.path.branch!,t=f.time+9;
 const x=peelPosition(waveLifecycle(t,s).peelTime,s),contact=sampleTravellingWave(x,.2,t,s);
 let rebound=0,outward=0;
 for(let i=0;i<144;i++){
  const p=barrelImpactCloud(i,t,s),next=barrelImpactCloud(i,t+.001,s);
  assert.deepEqual(p,barrelImpactCloud(i,t,s));
  assert.ok([p.x,p.y,p.z,p.width,p.height,p.alpha].every(Number.isFinite));
  assert.ok(p.alpha>=0&&p.alpha<=.3);
  assert.ok(p.height>2&&p.width>3,'connected water mass has metre-scale volume');
  if(Math.abs(p.age-next.age)<.01)assert.ok(Math.abs(p.x-next.x)<.1&&Math.abs(p.z-next.z)<.1,'motion is continuous between births');
  const shifted=barrelImpactCloud(i,t,{...s,secret:{...s.secret!,offset:s.secret!.offset-30}});
  assert.ok(Math.abs(shifted.z-p.z+30)<1e-8);
  if(p.rebound)rebound++;else outward++;
 }
 assert.ok(rebound>outward&&outward>30);
 assert.deepEqual(sampleTravellingWave(x,.2,t,s),contact);
 const cloud=createBarrelImpactClouds({value:new Color(0xffffff)});
 cloud.update(t,s,[0,0]);assert.ok(cloud.mesh.visible);
 cloud.update(t,{...s,secret:undefined},[0,0]);assert.equal(cloud.mesh.visible,true,'ordinary barrels share the detailed interior wash');
 assert.equal(cloud.material.depthWrite,false);assert.equal(cloud.material.depthTest,true);
 cloud.dispose();
});
