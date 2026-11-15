import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Matrix4,Quaternion,Vector3} from 'three';
import {oceanSwell,ridingDefaults,sampleTravellingWave,waveLifecycle} from './wave';
import {createBreakProfile,breakPeelTime} from './break-profile';
import {entryZone} from './surf-entry-zones';
import {aerialSurface} from './surf-aerial';
import {faceContact} from './surf-contact';
import {createRenderedFaceProjector} from './surf-rendered-contact';
import {renderedBoardSupport,renderedSurfaceContact} from './surf-water-contact';
import {BOARD,boardBottom,boardWidth} from './surf-board';
import {createSurferLab} from './surfer-lab';
import {startV4Ride} from './surf-line-demo';
import {beginPaddleEntry,paddleLocalWaveState,stepPaddleEntry,takeoffWindow} from './surf-takeoff';
import {planingBoardContact} from './surf-planing-contact';
import {paddleBoardDraft} from './surf-paddle-pose';
function grid(stride:number,time=12,settings=ridingDefaults){
 const nx=40,nu=280,g=new BufferGeometry(),p=new Float32Array((nx+1)*(nu+1)*3),indices:number[]=[];
 for(let i=0;i<=nx;i+=stride)for(let j=0;j<=nu;j+=stride)p.set(sampleTravellingWave(14+i*.5,j/nu,time,settings),(i*(nu+1)+j)*3);
 for(let i=0;i<nx;i+=stride)for(let j=0;j<nu;j+=stride){const a=i*(nu+1)+j,b=a+stride*(nu+1);indices.push(a,b,a+stride,b,b+stride,a+stride);}
 g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(indices);return {g,project:createRenderedFaceProjector(g,nx,nu)};
}
test('working rail stays immersed against both rendered water resolutions',()=>{
 for(const stride of [1,2]){
 const {g,project}=grid(stride);
 for(const u of [.10,.14,.18,.22,.25])for(const bank of [-.65,0,.65]){
 const c=faceContact(24,u,12,ridingDefaults),up=c.normal.clone().applyAxisAngle(c.along,bank),side=new Vector3().crossVectors(c.along,up),q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(c.along,up,side));
 const result=planingBoardContact(c,q,12,ridingDefaults,Math.abs(bank)/.65,project);
 assert(result.railGap<0&&result.railGap>-.16,`stride ${stride}, u ${u}, bank ${bank}: ${result.railGap}`);assert(result.noseGap>.001);
 const point=project(c.position,u)!;assert(point.normal.dot(c.normal)>.9);assert(point.position.distanceTo(c.position)<.05);
 }
 g.dispose();
 }
});

test('waiting board follows the rendered backside root through wave arrival and leaves the calm miss afloat',()=>{
 const profile=createBreakProfile('snapper',1,420,0),settings={...ridingDefaults,profile},zone=entryZone(profile,'runner');
 const entryClock=40/(settings.waveSpeed/3.6)+29/settings.speed+breakPeelTime(profile,zone.x-16,settings.speed);
 const approachTime=entryClock-8,worldZ=waveLifecycle(approachTime,settings).z+26;
 // wave-pacing (21 Sep) raised shoreward travel 18->24 km/h, so the packet reaches and passes the drop line proportionally sooner.
 const pace=18/settings.waveSpeed;
 for(const age of [0,2,4,5.5,7,10].map(a=>a*pace)){
  const contact=renderedSurfaceContact(zone.x,worldZ,approachTime+age,settings);
  assert(contact,`full rendered profile should have a contact root at age ${age}`);
  assert.ok(contact.normal.y>.05,`contact normal should face the air at age ${age}`);
  assert.ok(contact.distance<.001,`root Z error at age ${age}: ${contact.distance}`);
 }
 // Once the folded packet has travelled past the fixed drop line, there is no
 // wave root. The waiting renderer must then use its calm ocean fallback.
 const passed=approachTime+12*pace;
 assert.equal(aerialSurface(zone.x,worldZ,approachTime+5.5*pace,settings),undefined,'front query intentionally loses the backside root');
 assert.equal(renderedSurfaceContact(zone.x,worldZ,passed,settings),undefined,'calm miss has no stale wave contact');
 const fallback={position:new Vector3(zone.x,oceanSwell(zone.x,worldZ,passed)*.5,worldZ),normal:new Vector3(0,1,0),along:new Vector3(1,0,0),across:new Vector3(0,0,-1),u:0,distance:0,valid:true};
 const support=renderedBoardSupport(fallback,new Quaternion(),passed,settings);
 assert.ok(Number.isFinite(support.minGap)&&support.minGap>=.004,'calm fallback keeps the hull above ocean swell');
});

test('paddle carrier clears the rendered hull at nose, centre, tail and rails while the crest rises',t=>{
 const profile=createBreakProfile('snapper',1,420,0),settings={...ridingDefaults,profile},zone=entryZone(profile,'runner');
 const entryClock=40/(settings.waveSpeed/3.6)+29/settings.speed+breakPeelTime(profile,zone.x-16,settings.speed);
 const approachTime=entryClock-8,worldZ=waveLifecycle(approachTime,settings).z+26;
 const ages=[3.5,4,4.5,5,5.5,6,7];
 for(const waterStyle of [1,5]){
  let worstBefore=Infinity,worstAfter=Infinity,maxLift=0;
  for(const age of ages){
   const time=approachTime+age,packet=renderedSurfaceContact(zone.x,worldZ,time,settings);
   assert(packet,`water${waterStyle}: rendered packet at age ${age}`);
   // This is the waiting branch's corrected transform: a real root owns the
   // visible height and normal. The ocean fallback is only used when no root
   // exists, so the footprint test must not reintroduce the old downward lerp.
   const position=packet.position.clone();position.z=worldZ;
   const normal=packet.normal.clone();
   const forward=packet.along.clone().normalize(),side=new Vector3().crossVectors(forward,normal).normalize();
   const orientation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,normal,side));
   const centre=new Vector3(0,boardBottom(0),0).applyQuaternion(orientation).add(position);
   const centreWater=renderedSurfaceContact(centre.x,centre.z,time,settings);
   assert(centreWater,`water${waterStyle}: centre water at age ${age}`);
   const before=centre.clone().sub(centreWater.position).dot(centreWater.normal);worstBefore=Math.min(worstBefore,before);
   const support=renderedBoardSupport({position,normal,along:packet.along,across:packet.across,u:packet.u,distance:0,valid:true},orientation,time,settings);
   maxLift=Math.max(maxLift,support.lift);worstAfter=Math.min(worstAfter,support.minGap);
   for(const [name,gap] of [['tail',support.tailGap],['center',support.centerGap],['nose',support.noseGap],['rails',support.railGap]] as const)
    assert.ok(gap>=.004,`water${waterStyle} age ${age} ${name} gap ${gap}`);
  }
  t.diagnostic(JSON.stringify({waterStyle,worstBefore,worstAfter,maxLift}));
  assert.ok(worstBefore<-.02,`water${waterStyle}: regression must exercise the buried hull pose`);
  assert.ok(worstAfter>=.004,`water${waterStyle}: support leaves the whole hull clear`);
  assert.ok(maxLift<.24,`water${waterStyle}: bounded lift`);
 }
});

test('paddle footprint stays above the actual water1 and water5 meshes through heading and tilt changes',()=>{
 const settings={...ridingDefaults,profile:createBreakProfile('snapper',1,420,0)},x=24,time=12,u=.20;
 const stations=[['tail' as const,BOARD.tail+.055],['centre' as const,0],['nose' as const,BOARD.nose-.055]] as const;
 for(const [waterStyle,stride] of [[1,1],[5,2]] as const){
  const {g,project}=grid(stride,time,settings);
  for(const heading of [-.28,-.8,-1.2]){
   const c=faceContact(x,u,time,settings),forward=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading)).normalize();
   const up=c.normal.clone().applyAxisAngle(forward,-.65),side=new Vector3().crossVectors(forward,up).normalize();
   const orientation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,up,side)),support=renderedBoardSupport(c,orientation,time,settings);
   for(const [name,station] of stations){
    const rail=boardWidth((station-BOARD.tail)/BOARD.length)*.88;
    for(const z of [0,rail,-rail]){
     const point=new Vector3(station,boardBottom(station,z),z).applyQuaternion(orientation).add(c.position).addScaledVector(c.normal,support.lift);
     const visible=project(point,c.u);
     assert(visible,`water${waterStyle} heading ${heading} ${name} visible hull sample`);
     const gap=point.clone().sub(visible.position).dot(visible.normal);
     assert.ok(gap>=-.003,`water${waterStyle} heading ${heading} ${name} z ${z}: mesh gap ${gap}`);
    }
   }
  }
  g.dispose();
 }
});

test('moving W paddle world-Z keeps the live board footprint clear, and the pop-up rides on',()=>{
 const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 // createElementNS: the wake's rail-curl atlas (wake-rail-exit, 27 Sep) now loads through THREE.TextureLoader.
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillStyle:''})}),createElementNS:()=>({addEventListener(){},removeEventListener(){}})}});
 let lab:ReturnType<typeof createSurferLab>|undefined;
 try{
  const settings={...ridingDefaults,profile:createBreakProfile('snapper',1,700,0)},zone=entryZone(settings.profile,'runner');
  const origin=40/(settings.waveSpeed/3.6)+29/settings.speed,start=origin+breakPeelTime(settings.profile,zone.x-16,settings.speed),time0=start-8;
  const motion=startV4Ride(start,settings);motion.x=zone.x;beginPaddleEntry(motion,zone,waveLifecycle(time0,settings).z+26);
  lab=createSurferLab();lab.visual='procedural';lab.enabled=true;const board=lab.root.children[0];
  let time=time0,attempted=false,minGap=Infinity,samples=0,minHeading=Infinity,maxHeading=-Infinity,popupSeen=false;
  for(let i=0;i<10*60&&!motion.reason&&motion.takeoff?.phase!=='riding';i++){
   const dt=1/60,entry=motion.takeoff!,local=paddleLocalWaveState(motion.x,entry.worldZ!,time,settings);
   const pop=!attempted&&entry.speed>=takeoffWindow(settings).minSpeed&&local.catchable;if(pop)attempted=true;
   // (The nose no longer swings itself across the range with speed: paddling is steered freely, so steer it there. Nor
   // does the pop-up swing it on toward the shoulder (surf-takeoff POPUP_TURN_RATE), so the paddle covers the range.)
   stepPaddleEntry(motion,dt,time,settings,{effort:1,crossShore:.45,rail:i<60?-.3:i<150?.6:0,pop});time+=dt;
   lab.update(time,settings,6,.2,0,false,motion);
   if(entry.phase==='paddling'){minHeading=Math.min(minHeading,motion.heading);maxHeading=Math.max(maxHeading,motion.heading);}
   if(entry.phase==='popup')popupSeen=true;
   // (Up off the deck the board planes in the water, as it rides: surf-popup-board-water.test.ts.)
   if(entry.phase==='paddling'){
    samples++;
    // (Lying on it he sinks the board its paddling draft, surf-paddle-pose.ts: the footprint clears that waterline.)
    const draft=paddleBoardDraft(entry);
    for(const [x,rail] of [[BOARD.tail+.055,0],[BOARD.tail+.055,1],[0,0],[0,1],[BOARD.nose-.055,0],[BOARD.nose-.055,1]] as const){
     const width=boardWidth((x-BOARD.tail)/BOARD.length)*.88;
     for(const z of rail?[-width,width]:[0]){
      const point=new Vector3(x,boardBottom(x,z),z).applyQuaternion(board.quaternion).add(board.position),water=renderedSurfaceContact(point.x,point.z,time,settings);
      if(water)minGap=Math.min(minGap,point.clone().sub(water.position).dot(water.normal)+draft);
     }
    }
   }
  }
  assert.equal(motion.reason,'');assert.equal(motion.takeoff?.phase,'riding');assert.equal(attempted,true);assert.equal(popupSeen,true);
  assert.ok(motion.takeoff!.worldZ!>motion.takeoff!.initialWorldZ!+1,'W paddle must move the board shoreward');assert.ok(samples>20);
  assert.ok(maxHeading>-.5&&minHeading<-.9,`live paddle heading range ${minHeading}..${maxHeading}`);assert.ok(minGap>=.004,`live board footprint gap ${minGap}`);
 }finally{
  lab?.dispose();
  if(oldDocument)Object.defineProperty(globalThis,'document',oldDocument);else Reflect.deleteProperty(globalThis,'document');
 }
});
