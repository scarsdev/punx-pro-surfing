import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Quaternion,Vector3} from 'three';
import {SurfCameraRig,surfCameraViewport,surfCameraShot,type SurfCameraInput} from './surf-camera';
import {defaults,ridingDefaults,sampleTravellingWave,waveLifecycle} from './wave';
import {createBreakProfile,breakPosition,breakPeelTime} from './break-profile';
function input(height=4.2,u=.19,speed=8,handedness=-1,airHeight=0):SurfCameraInput{
 const settings={...defaults,height},time=26,x=12;
 return {rider:new Vector3(...sampleTravellingWave(x,u,time,settings)).add(new Vector3(0,airHeight,0)),
  crest:new Vector3(...sampleTravellingWave(x+3,5/7,time,settings)),ahead:new Vector3(...sampleTravellingWave(x+8,.24,time,settings)),height,speed,course:0,airHeight,handedness,aspect:1.1,fov:48,style:'planning'};
}
test('planning view fits board, head, lip and eight metres ahead for both wave directions',()=>{
 for(const height of [2,4.2,6])for(const u of [.14,.19,.27])for(const h of [-1,1])for(const air of [0,3,6]){
  const i=input(height,u,15,h,air),rig=new SurfCameraRig();rig.update(i,0,true);
  const camera=new PerspectiveCamera(i.fov,i.aspect,.1,2000);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
  for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.85,0)),i.crest,i.ahead]){
   const projected=new Vector3(p.x*h,p.y,p.z).project(camera);
   assert.ok(Math.abs(projected.x)<=.83&&Math.abs(projected.y)<=.77&&projected.z<1,JSON.stringify({height,u,h,air,projected}));
  }
  assert.ok(rig.position.z>i.crest.z+4,'camera remains shoreward of the lip');
  assert.ok(rig.target.x*h>i.rider.x,'look-ahead never points at the wake');
 }
});
test('dynamic shots dolly, orbit and change elevation rather than repeating the wide angle',()=>{
 const shots=[{course:-1,line:.21,yawRate:0,pressure:0},{course:.1,line:.15,yawRate:1.5,pressure:1},{course:1.1,line:.22,yawRate:.5,pressure:.2},{course:-.5,line:.255,yawRate:-1.5,pressure:-1}];
 const views=shots.map(s=>{const i={...input(),...s,style:'action' as const},rig=new SurfCameraRig();rig.update(i,0,true);return {yaw:Math.atan2((rig.position.x-rig.target.x)*i.handedness,rig.position.z-rig.target.z),distance:rig.position.distanceTo(rig.target),lift:rig.position.y-rig.target.y};});
 const range=(key:keyof typeof views[number])=>Math.max(...views.map(v=>v[key]))-Math.min(...views.map(v=>v[key]));
 assert.ok(range('yaw')>.8&&range('yaw')<1.2,'retain a bounded orbit while looking down the face earlier');
 assert.ok(views[1].yaw<-.5,'bottom turn already looks down the line before climbing');
 assert.ok(range('distance')>2,'more than 2 metres of actual dolly, not only a FOV change');
 assert.ok(range('lift')>2,'low carves and elevated drops must differ');
 assert.ok(views[3].distance<views[2].distance,'carve pushes in from climbing view');
});
test('action camera keeps the rider visible and mirrors through extreme turns',()=>{
 for(const course of [-Math.PI,-1.2,0,1.2,Math.PI])for(const line of [.15,.255])for(const height of [2,6]){
  const i={...input(height,line),course,line,pressure:1,yawRate:2,style:'action' as const},rig=new SurfCameraRig();rig.update(i,0,true);
  const c=new PerspectiveCamera(i.fov,i.aspect,.1,2000);c.position.copy(rig.position);c.lookAt(rig.target);c.updateMatrixWorld();
  for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.85,0))]){const q=new Vector3(-p.x,p.y,p.z).project(c);assert.ok(Math.abs(q.x)<.83&&Math.abs(q.y)<.77);}
  assert.ok(rig.position.z>i.crest.z+1.5);
  const mirror=new SurfCameraRig();mirror.update({...i,handedness:1},0,true);assert.equal(mirror.position.x,-rig.position.x);assert.equal(mirror.position.z,rig.position.z);
 }
 const a=surfCameraShot({course:Math.PI-.001,airHeight:0}),b=surfCameraShot({course:-Math.PI+.001,airHeight:0});assert.ok(Math.abs(a.yaw-b.yaw)<.01,'no 360-degree orbit at angle wrap');
});
test('smoothed moving action sequence retains rider framing through reversals',()=>{
 for(const handedness of [-1,1])for(const hz of [30,120]){
  const rig=new SurfCameraRig();
  for(let frame=0;frame<hz*8;frame++){
   const t=frame/hz,line=.2+.045*Math.sin(t*2),i={...input(4.2,line,12,handedness),line,course:1.3*Math.sin(t*2.4),yawRate:3.12*Math.cos(t*2.4),pressure:Math.sin(t*2.4),style:'action' as const};
   const shift=new Vector3(t*8,0,t*3);for(const p of [i.rider,i.crest,i.ahead])p.add(shift);
   rig.update(i,1/hz);
   const c=new PerspectiveCamera(i.fov,i.aspect,.1,2000);c.position.copy(rig.position);c.lookAt(rig.target);c.updateMatrixWorld();
   for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.85,0))]){
    const q=new Vector3(p.x*handedness,p.y,p.z).project(c);
    assert.ok(Math.abs(q.x)<.95&&Math.abs(q.y)<.95&&q.z<1,JSON.stringify({hz,frame,handedness,q}));
   }
  }
 }
});
test('left/right views mirror exactly without using rider stance or bank',()=>{
 const a=new SurfCameraRig(),b=new SurfCameraRig();a.update(input(4.2,.2,8,-1),0,true);b.update(input(4.2,.2,8,1),0,true);
 assert.equal(a.position.x,-b.position.x);assert.equal(a.position.y,b.position.y);assert.equal(a.position.z,b.position.z);
 assert.equal(a.target.x,-b.target.x);assert.equal(a.target.y,b.target.y);
});
test('barrel camera is behind the surfer and looks along the exit in either wave direction',()=>{
 for(const handedness of [-1,1]){
  const i={...input(),handedness,style:'action' as const,tube:1},rig=new SurfCameraRig();rig.update(i,0,true);
  assert.ok(rig.position.x*handedness<i.rider.x-3);
  assert.ok(rig.target.x*handedness>i.rider.x);
  assert.ok(rig.position.z-i.rider.z<2,'lens is inside the curtain');
  const c=new PerspectiveCamera(i.fov,i.aspect,.1,2000);c.position.copy(rig.position);c.lookAt(rig.target);c.updateMatrixWorld();
  for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.85,0))]){const q=new Vector3(p.x*handedness,p.y,p.z).project(c);assert.ok(Math.abs(q.x)<.9&&Math.abs(q.y)<.9);}
 }
});
test('wave translation is followed immediately while turn reframing is damped',()=>{
 const rig=new SurfCameraRig(),i=input();rig.update(i,0,true);const initial=rig.position.clone();
 const delta=new Vector3(2,0,5);for(const p of [i.rider,i.crest,i.ahead])p.add(delta);
 rig.update(i,1/60);assert.ok(rig.position.distanceTo(initial.add(new Vector3(-2,0,5)))<1e-10);
 const before=rig.position.clone();i.course=Math.PI/2;rig.update(i,1/60);
 assert.ok(rig.position.distanceTo(before)<.1);assert.ok(rig.position.distanceTo(rig.desiredPosition)>0);
 i.course=-Math.PI/2;rig.update(i,1/60);assert.ok(rig.position.z>i.rider.z+8);
});
test('stationary smoothing agrees at 30 and 120 Hz and reset snaps without a long catch-up',()=>{
 const i=input(),a=new SurfCameraRig(),b=new SurfCameraRig();a.update(i,0,true);b.update(i,0,true);i.speed=20;
 for(let n=0;n<30;n++)a.update(i,1/30);for(let n=0;n<120;n++)b.update(i,1/120);
 assert.ok(a.position.distanceTo(b.position)<1e-9);a.reset();i.rider.x+=100;a.update(i,0);assert.deepEqual(a.position,a.desiredPosition);
});
test('panel-aware projection keeps the rider out of tall and bottom-docked panels',()=>{
 for(const [width,height,panel] of [[1440,900,{left:1151,top:24,height:852}],[600,850,{left:368,top:36,height:802}],[600,850,{left:368,top:450,height:388}]] as const){
  const free=surfCameraViewport(width,height,panel),i=input(),rig=new SurfCameraRig();
  const camera=new PerspectiveCamera(48,width/height,.1,2000);
  camera.setViewOffset(width,height,(width-free.width)/2,(height-free.height)/2,width,height);
  i.aspect=free.width/free.height;i.fov=2*Math.atan(Math.tan(48*Math.PI/360)*free.height/height)*180/Math.PI;
  rig.update(i,0,true);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
  for(const p of [i.rider,i.crest,i.ahead]){
   const ndc=new Vector3(p.x*i.handedness,p.y,p.z).project(camera),x=(ndc.x+1)*width/2,y=(1-ndc.y)*height/2;
   assert.ok(x>0&&x<free.width&&y>0&&y<free.height,JSON.stringify({x,y,free}));
  }
 }
});

test('camera reveals the down-line face before reaching the top carve',()=>{
 const climb=surfCameraShot({course:.9,line:.20,pressure:.15,yawRate:.1,airHeight:0});
 assert.ok(climb.yaw<-.7,'camera must already be behind the rider on the climb');
 assert.ok(climb.lead>1.7,'target looks ahead into the next section');
 const loaded=surfCameraShot({course:0,line:.12,pressure:.36,yawRate:.8,airHeight:0});
 assert.ok(loaded.distance<7,'held bottom turn must be close enough to read arms and stance');
});

test('committed face carve retains a low down-line view as the board redirects down the face',()=>{
 for(const [course,line] of [[.7,.24],[0,.235],[-.7,.205],[-1.4,.175],[-2,.15]]){
  const shot=surfCameraShot({course,line,power:1,yawRate:-2,pressure:-.32,airHeight:0});
  assert.ok(shot.yaw<-.6&&shot.yaw>-.85,'do not orbit around the rider during the loaded turn');
  assert.ok(shot.lift<2.5,'avoid climbing overhead at the decisive silhouette');
  assert.ok(shot.lead>1.5,'keep the coming face in view');
 }
});

function faceInput(height:number,u:number,handedness:number,aspect=1.1):SurfCameraInput{
 const i:SurfCameraInput={...input(height,u,15,handedness),style:'action',line:u,aspect};
 const s={...defaults,height};
 i.ahead=new Vector3(...sampleTravellingWave(i.rider.x+8,2/7,26,s));
 i.lip=new Vector3(...sampleTravellingWave(i.rider.x+3,3/7,26,s));
 return i;
}
function assertFaceVisible(i:SurfCameraInput,rig:SurfCameraRig,margin=.9){
 const camera=new PerspectiveCamera(i.fov,i.aspect,.1,2000);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
 for(const [label,p] of [['board',i.rider],['head',i.rider.clone().add(new Vector3(0,1.85,0))],['crest',i.crest],['next lip',i.ahead],['lip edge',i.lip!]] as const){
  const q=new Vector3(p.x*i.handedness,p.y,p.z).project(camera);
  assert.ok(Math.abs(q.x)<=margin&&Math.abs(q.y)<=margin&&q.z<1&&q.z>-1,JSON.stringify({label,height:i.height,line:i.line,course:i.course,aspect:i.aspect,q}));
 }
}
test('dynamic bottom turn keeps the full lip and next section inside the frame',()=>{
 for(const height of [2,4.2,6])for(const u of [.10,.15,.19,.24])for(const h of [-1,1])for(const aspect of [.6,1.1,1.8])for(const course of [-1.4,-.6,0,.7,1.2]){
  const i={...faceInput(height,u,h,aspect),course,yawRate:.9,pressure:.5},rig=new SurfCameraRig();rig.update(i,0,true);
  assertFaceVisible(i,rig,.83);
 }
});
test('lip remains framed during moving bottom-turn reversals, climbs and power carves',()=>{
 for(const hz of [30,60,120])for(const h of [-1,1]){
  const rig=new SurfCameraRig();
  for(let frame=0;frame<hz*8;frame++){
   const t=frame/hz,u=.175+.075*Math.sin(t*2),i={...faceInput(6,u,h,.8),course:1.4*Math.sin(t*2.4),yawRate:3.36*Math.cos(t*2.4),pressure:Math.sin(t*2.4),power:u>.22?1:0};
   for(const p of [i.rider,i.crest,i.ahead,i.lip!])p.add(new Vector3(t*14,0,t*5));
   rig.update(i,1/hz);assertFaceVisible(i,rig,.93);
  }
 }
});

test('J-Bay and Cloudbreak crest edges fit through their different wave sections',()=>{
 for(const id of ['jbay','cloudbreak'] as const)for(const progress of [.05,.3,.55,.8,.95])for(const h of [-1,1])for(const u of [.12,.18,.24]){
  const profile=createBreakProfile(id),s={...ridingDefaults,profile},x=breakPosition(profile,progress);
  // Sample just ahead of the peeling section, using the actual travelling wave clock.
  const time=breakPeelTime(profile,x-3,s.speed)-waveLifecycle(0,s).peelTime;
  const i:SurfCameraInput={...faceInput(s.height,u,h,.8),
   rider:new Vector3(...sampleTravellingWave(x,u,time,s)),
   crest:new Vector3(...sampleTravellingWave(x+3,5/7,time,s)),
   lip:new Vector3(...sampleTravellingWave(x+3,3/7,time,s)),
   ahead:new Vector3(...sampleTravellingWave(x+8,2/7,time,s)),course:.3,yawRate:1,pressure:.6};
  const rig=new SurfCameraRig();rig.update(i,0,true);assertFaceVisible(i,rig,.83);
 }
});


test('launch camera is close from lip to apex and fits the surfer, board spins and extended poses',()=>{
 for(const handedness of [-1,1])for(const airHeight of [0,.1,3,8])for(const aspect of [.6,1.1,16/9])for(const style of ['action','planning'] as const){
  const i={...input(4.2,.24,12,handedness,airHeight),airborne:true,aspect,style},rig=new SurfCameraRig();rig.update(i,0,true);
  assert.equal(rig.shot.phase,'Air · close-up');
  if(aspect>=1.1)assert.ok(rig.position.distanceTo(rig.target)<7,'full body close-up, not the wide ocean shot');
  assert.ok(rig.target.distanceTo(new Vector3(i.rider.x*handedness,i.rider.y+.75,i.rider.z))<1e-10);
  const camera=new PerspectiveCamera(i.fov,aspect,.1,2000);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
  for(const offset of [[0,2.1,0],[1.55,-.35,0],[-1.55,-.35,0],[0,-.35,1.55],[0,-.35,-1.55],[2,.85,0],[-2,.85,0],[0,.85,1],[0,.85,-1]]){
   const p=i.rider.clone().add(new Vector3(...offset));p.x*=handedness;p.project(camera);
   assert.ok(Math.abs(p.x)<.91&&Math.abs(p.y)<.87&&p.z<1,JSON.stringify({aspect,airHeight,offset,p}));
  }
 }
});

test('air framing no longer pulls away with height or spins with trick rotation; landing restores normal framing',()=>{
 const low={...input(4.2,.24,12,1,.1),style:'action' as const,airborne:true},high={...input(4.2,.24,12,1,8),style:'action' as const,airborne:true};
 const a=new SurfCameraRig(),b=new SurfCameraRig();a.update(low,0,true);b.update({...high,course:Math.PI,power:1,yawRate:9},0,true);
 assert.ok(Math.abs(a.position.distanceTo(a.target)-b.position.distanceTo(b.target))<1e-10);
 const i={...high,airborne:false,airHeight:0};a.update(i,0,true);assert.notEqual(a.shot.phase,'Air · close-up');
});


test('launch, inversion and spinning board remain framed while the close camera eases in',()=>{
 for(const hz of [15,60,144])for(const handedness of [-1,1])for(const aspect of [.6,1.1,1.8]){
  const rig=new SurfCameraRig(),ground={...faceInput(6,.23,handedness,aspect),course:1.1};
  rig.update(ground,0,true);
  for(let frame=0;frame<hz*3;frame++){
   const t=frame/hz,orientation=new Quaternion().setFromAxisAngle(new Vector3(.4,.3,1).normalize(),1.3+t*4);
   const i={...ground,rider:ground.rider.clone().add(new Vector3(t*12,Math.sin(t/3*Math.PI)*6,t*3)),airHeight:Math.sin(t/3*Math.PI)*6,airborne:true,airOrientation:orientation};
   rig.update(i,1/hz);
   const camera=new PerspectiveCamera(i.fov,aspect,.1,2000);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
   for(const offset of [[0,2.1,0],[0,1,0],[0,0,0],[1.55,0,0],[-1.55,0,0],[0,0,1.55],[0,0,-1.55],[-2,.5,0],[.3,1,.65],[.3,1,-.65]]){
    const p=new Vector3(...offset).applyQuaternion(orientation).add(i.rider);p.x*=handedness;p.project(camera);
    assert.ok(Math.abs(p.x)<.97&&Math.abs(p.y)<.95&&p.z>-1&&p.z<1,JSON.stringify({hz,handedness,aspect,frame,offset,p}));
   }
  }
 }
});

test('air zoom eases in, stays close, then eases out on touchdown at different frame rates',()=>{
 for(const hz of [30,60,120]){
  const ground={...faceInput(4.2,.23,1,1.8),course:1.1},rig=new SurfCameraRig();rig.update(ground,0,true);
  const start=rig.position.clone(),air={...ground,airborne:true,airHeight:0,airOrientation:new Quaternion()};
  rig.update(air,1/hz);
  assert(rig.position.distanceTo(start)<rig.desiredPosition.distanceTo(start)*.3,'launch dollies in rather than cutting');
  for(let n=1;n<hz;n++)rig.update(air,1/hz);
  assert(rig.position.distanceTo(rig.target)<5.9,'closer aerial framing');
  const close=rig.position.clone();rig.update(ground,1/hz);
  const fullReturn=rig.desiredPosition.distanceTo(close);
  assert(rig.position.distanceTo(close)<fullReturn*.3,'first landing frame must not jump to the full-wave safety fit');
  for(let n=0;n<hz*2;n++)rig.update(ground,1/hz);
  assert(rig.position.distanceTo(rig.desiredPosition)<.1,'normal framing returns after the landing');
 }
});


test('Super Air original angle follows high flights and zooms out to contain extended animated poses',()=>{
 for(const hz of [30,60,120])for(const handedness of [-1,1])for(const aspect of [.6,1.1,16/9]){
  const ground={...faceInput(6,.23,handedness,aspect),course:1.1},rig=new SurfCameraRig();rig.update(ground,0,true);
  for(let frame=0;frame<=hz*4;frame++){
   const t=frame/hz,airHeight=24*Math.sin(t/4*Math.PI),rider=ground.rider.clone().add(new Vector3(t*14,airHeight,t*4));
   const airOrientation=new Quaternion().setFromAxisAngle(new Vector3(.4,.3,1).normalize(),t*7);
   const reach=1+2*Math.sin(t*Math.PI)**2;
   const airBounds=new Box3(rider.clone().add(new Vector3(-reach,-1,-1.1)),rider.clone().add(new Vector3(reach,2.4,1.1)));
   const i={...ground,rider,airHeight,airborne:true,superAir:true,airOrientation,airBounds};rig.update(i,1/hz);
   assert.equal(rig.shot.yaw,-.55);assert.equal(rig.shot.lift,.65);assert.equal(rig.shot.phase,'Air · close-up');
   const camera=new PerspectiveCamera(i.fov,aspect,.1,2000);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
   for(let n=0;n<8;n++){
    const p=new Vector3(n&1?airBounds.max.x:airBounds.min.x,n&2?airBounds.max.y:airBounds.min.y,n&4?airBounds.max.z:airBounds.min.z);
    p.x*=handedness;p.project(camera);
    assert.ok(Math.abs(p.x)<=.961&&Math.abs(p.y)<=.941&&p.z>-1&&p.z<1,JSON.stringify({hz,handedness,aspect,t,p}));
   }
  }
 }
});

test('extra body clearance changes distance, not the restored air-camera angle',()=>{
 const i={...input(4.2,.24,12,1,20),airborne:true,style:'action' as const},normal=new SurfCameraRig(),extended=new SurfCameraRig();
 normal.update(i,0,true);
 extended.update({...i,superAir:true,airBounds:new Box3(i.rider.clone().add(new Vector3(-4,-1,-2)),i.rider.clone().add(new Vector3(4,3,2)))},0,true);
 assert(extended.position.distanceTo(extended.target)>normal.position.distanceTo(normal.target));
 const a=normal.position.clone().sub(normal.target).normalize(),b=extended.position.clone().sub(extended.target).normalize();
 assert(a.distanceTo(b)<1e-10);assert(normal.target.distanceTo(extended.target)<1e-10);
});


test('ordinary airs ignore extra pose bounds and match their original framing after Super Air',()=>{
 for(const handedness of [-1,1])for(const aspect of [.6,1.1,16/9]){
  const i={...input(4.2,.24,12,handedness,4),airborne:true,aspect,style:'action' as const};
  const bounds=new Box3(i.rider.clone().add(new Vector3(-5,-2,-3)),i.rider.clone().add(new Vector3(5,4,3)));
  const original=new SurfCameraRig(),guarded=new SurfCameraRig();original.update(i,0,true);
  guarded.update({...i,superAir:true,airBounds:bounds},0,true);
  assert(guarded.position.distanceTo(guarded.target)>original.position.distanceTo(original.target));
  // Even stale bounds cannot change an ordinary air; main also clears them.
  guarded.update({...i,superAir:false,airBounds:bounds},0,true);
  assert.deepEqual(guarded.position,original.position);assert.deepEqual(guarded.target,original.target);
 }
});


test('Super Air chase target climbs with the carrier without following trick rotation',()=>{
 const i={...input(4.2,.24,12,1,20),airborne:true,superAir:true,airOrientation:new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.PI)},rig=new SurfCameraRig();
 rig.update(i,0,true);
 assert.ok(rig.target.distanceTo(i.rider.clone().add(new Vector3(0,.75,0)))<1e-10);
 const before=rig.position.clone();i.rider.y+=15;rig.update(i,1/60);
 assert.ok(Math.abs(rig.position.y-before.y-15)<1e-10);
});
