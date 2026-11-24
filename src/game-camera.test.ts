import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Vector3} from 'three';
import {CARPARK,FILMED_NEAR,GameCameraRig,GAME_CAMERA_OPTIONS,GAME_CAMERA_PRESETS,SET_JETSKI,filmedNear,SHORE_DRONE,SHOULDER_JETSKI,filmsFromWater,keepsShotThroughTube,handheldSway,isGameCameraPreset,isPlayerCameraView,shoreDroneClimb,type GameCameraInput} from './game-camera';
import {POV_CAMERA} from './pov-camera';

function input(h=1,aspect=16/9):GameCameraInput{
 return {rider:new Vector3(40,2,50),crest:new Vector3(43,5,45),ahead:new Vector3(48,3,49),height:4,speed:12,course:0,airHeight:0,handedness:h,aspect,fov:48,shore:new Vector3(64,5,250),shoulder:new Vector3(54,.1,63),time:20};
}
function visible(rig:GameCameraRig,i:GameCameraInput,points:Vector3[]){
 const c=new PerspectiveCamera(rig.fov,i.aspect,.1,10000);c.position.copy(rig.position);c.lookAt(rig.target);c.updateMatrixWorld();
 for(const p of points){const q=p.clone();q.x*=i.handedness;q.project(c);assert.ok(Math.abs(q.x)<.98&&Math.abs(q.y)<.98&&q.z>-1&&q.z<1,JSON.stringify({q,position:rig.position,target:rig.target}));}
}
test('ten distinct selectable views mirror across left and right breaks',()=>{
 assert.equal(GAME_CAMERA_PRESETS.length,23); // + Paddling out, Shoreline drone, Lip follow, Shoulder jetski, Beach filmer, Down the line, Jetski on the wave ahead, then the broadcast's Judges' tower, Beach zoom and Drone into the barrel (Oct 2026), the Jetski filmer and Jetski angled (Oct 21), and Angourie's Carpark and Drone angled (Oct 24), and the Extreme trick cam (Nov 3), and the Skate cam (Nov 10); and the FPV drone (Nov 15 2026)
 assert(!isGameCameraPreset('invalid'));
 const positions=new Set<string>();
 for(const {value} of GAME_CAMERA_PRESETS){
  const a=new GameCameraRig(),b=new GameCameraRig();a.update(value,input(1),0);b.update(value,input(-1),0);
  assert.equal(a.position.x,-b.position.x);assert.equal(a.position.y,b.position.y);assert.equal(a.position.z,b.position.z);
  assert.equal(a.target.x,-b.target.x);assert.equal(a.fov,b.fov);positions.add(a.position.toArray().join(','));
 }
 assert.equal(positions.size,19); // (the Skate cam its own, Nov 10; the Extreme trick cam rides Jetski angled's spot between moves; the jetski on the wave ahead adds its own spot, Oct 13; the judges' tower and the drone into the barrel theirs, the beach zoom shares the filmer's; the jetski filmer, jetski angled and drone angled theirs; the Carpark stands where it is given, here the filmer's; the FPV drone its own, Nov 15)
});
test('Down the line: a low drone close behind the rider looking on down the line, the wall running away in frame',()=>{
 // (The user, Oct 2026, flying the camera to it: "see right down the line and also see the barrel ... focused on the surfer".)
 for(const h of [-1,1]){
  const i=input(h),r=new GameCameraRig();r.update('line-follow',i,0);
  assert.ok(r.position.x*h<i.rider.x-6,'behind the rider, up the line');
  assert.ok(r.position.y<8&&r.position.y>3,'low, about five metres over the water');
  assert.ok(r.position.distanceTo(new Vector3(i.rider.x*h,i.rider.y,i.rider.z))<14,'close: the surfer large in frame');
  assert.ok(r.target.x*h>i.rider.x,'looking on down the line');
  assert.ok(r.target.z<r.position.z,'turned toward the wave');
  visible(r,i,[i.rider,i.crest.clone().add(new Vector3(60,0,0)),i.crest.clone().add(new Vector3(-3,0,0))]);
  // The barrel just up the line of the rider (the user: "i cant see barrel at the same time as down the line"): the
  // barrel, the rider and the wall on down the line all in frame together.
  for(const behind of [2,8,16]){
   const b={...input(h),apex:new Vector3(40-behind,3.5,47)},c=new GameCameraRig();c.update('line-follow',b,0);
   visible(c,b,[b.rider,b.apex!,b.crest.clone().add(new Vector3(70,0,0))]);
   assert.ok(c.position.y<9,'still low');
  }
 }
});

test('follow views stay behind, drones stay overhead, jetski looks back from the shoulder',()=>{
 const i=input();const poses=Object.fromEntries(GAME_CAMERA_PRESETS.map(({value})=>{const r=new GameCameraRig();r.update(value,i,0);return [value,r];}));
 for(const id of ['follow-close','follow-medium'])assert(poses[id].position.x<i.rider.x);
 assert(poses['follow-medium'].position.distanceTo(i.rider)>poses['follow-close'].position.distanceTo(i.rider)*1.4);
 assert(poses['drone-follow'].position.y>poses['drone-close'].position.y+10);
 assert(poses['drone-close'].position.y>i.crest.y+7);
 assert(poses.jetski.position.x>i.rider.x+10);assert(poses.jetski.position.y>i.shoulder.y+1.5);assert(poses.jetski.position.y<i.shoulder.y+2);
});
test('all views frame the rider and board at desktop and narrow aspect ratios',()=>{
 for(const {value} of GAME_CAMERA_PRESETS)for(const h of [-1,1])for(const aspect of [.55,1,16/9])for(const tube of [0,1]){
  const i={...input(h,aspect),tube},r=new GameCameraRig();r.update(value,i,0);
  visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0)),i.rider.clone().add(new Vector3(-1.5,0,0)),i.rider.clone().add(new Vector3(1.5,0,0))]);
 }
});
test('high airs remain framed while jetski stays on the ocean and beach camera stays on land',()=>{
 for(const {value} of GAME_CAMERA_PRESETS)for(const h of [-1,1])for(const aspect of [.55,16/9]){
  const i=input(h,aspect),r=new GameCameraRig();r.update(value,i,0);const original=r.position.clone();
  i.airborne=true;i.superAir=true;i.airHeight=30;i.rider.y+=30;
  i.airBounds=new Box3(i.rider.clone().add(new Vector3(-4,-1,-2)),i.rider.clone().add(new Vector3(4,3,2)));
  r.update(value,i,0,true);
  const points=[];for(let n=0;n<8;n++)points.push(new Vector3(n&1?i.airBounds.max.x:i.airBounds.min.x,n&2?i.airBounds.max.y:i.airBounds.min.y,n&4?i.airBounds.max.z:i.airBounds.min.z));
  visible(r,i,points);
  // The tripods (beach, beach filmer, paddling out) stay put and zoom; they do not rise with the air.
  // The jetskis stay on the water too (the shoulder jetski joined them, Oct 2026).
  // (The judges' tower and the beach zoom are tripods on the beach too: broadcast-director.ts.)
  // (Jetski angled too: on the water, filmed through the barrel camera in a tube, as the beach filmer it copies.)
  // (The Carpark too: a tripod up on the land.)
  // (The extreme trick cam too: Jetski angled's ski, zooming in on the air.)
  if(filmsFromWater(value)||value==='jetski-angled'||value==='trick-cam'||value==='drone-angled'||value==='beach-follow'||value==='beach-filmer'||value==='judges-tower'||value==='beach-zoom'||value==='carpark'||value==='paddle-out')assert.deepEqual(r.position,original);
  else if(value==='shore-drone')assert(r.position.y<4,'stays low over the shoreline; zooms instead');
  else if(value==='line-follow')assert(r.position.y<10,'Down the line stays low out in front of the wave; zooms instead');
  else assert(r.position.y>i.rider.y);
 }
});
test('beach camera is a filmer on foot: stands while the surfer is near, walks at a person\'s pace, resets next wave',()=>{
 // Fixed tripod ended up behind long rides; a 75% follow felt like a car. Walk at ~3 m/s after a 25 m stand.
 const i=input(),r=new GameCameraRig();r.update('beach-follow',i,0);const original=r.position.clone();
 for(let n=0;n<60;n++){i.rider.x+=.2;i.shore.x+=.2;r.update('beach-follow',i,1/60);}assert(r.position.distanceTo(original)<.5,'stands while the surfer is near');
 // 30 s ride at a realistic ~12 m/s along the shore.
 for(let n=0;n<1800;n++){i.rider.x+=.2;i.rider.z+=.02;i.shore.x+=.2;i.shore.z+=.02;i.time+=1/60;r.update('beach-follow',i,1/60);}
 const walked=r.position.distanceTo(original),shoreMoved=Math.hypot(360,36);
 assert(walked>40&&walked<95,String(walked)); // ~3 m/s for most of 30 s, far less than the 362 m ride
 assert(walked<shoreMoved*.3);
 assert(Math.abs(r.position.y-i.shore.y)<.01,'stays on the beach');
 visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0))]);
 r.reset();r.update('beach-follow',i,0);assert(r.position.distanceTo(i.shore)<1e-6);
});
test('moving follow views translate immediately instead of losing fast waves',()=>{
 // Fixed tripods (beach, beach filmer, paddling out) deliberately do not travel with the wave.
 // The shoreline drone keeps to the shoreline, so it only follows the along-shore part.
 for(const {value} of GAME_CAMERA_PRESETS.filter(p=>!['beach-follow','beach-filmer','judges-tower','beach-zoom','carpark','paddle-out','shore-drone'].includes(p.value))){
  const i=input(-1),r=new GameCameraRig();r.update(value,i,0);const initial=r.position.clone();
  for(const p of [i.rider,i.crest,i.ahead,i.shoulder])p.add(new Vector3(20,0,15));
  r.update(value,i,1/60);assert(r.position.distanceTo(initial.add(new Vector3(-20,0,15)))<1e-8);
 }
});

test('selected views retain the complete animated surfer through moving Super Air flights',()=>{
 for(const {value} of GAME_CAMERA_PRESETS)for(const hz of [30,120])for(const aspect of [.55,16/9]){
  const base=input(-1,aspect),r=new GameCameraRig();r.update(value,base,0);
  for(let n=0;n<=hz*4;n++){
   const t=n/hz,shift=new Vector3(t*12,0,t*4),airHeight=30*Math.sin(t/4*Math.PI);
   const rider=base.rider.clone().add(shift);rider.y+=airHeight;
   const i={...base,rider,airHeight,airborne:true,superAir:true,shoulder:base.shoulder.clone().add(shift),crest:base.crest.clone().add(shift),time:base.time+t,
    airBounds:new Box3(rider.clone().add(new Vector3(-4,-1,-2)),rider.clone().add(new Vector3(4,3,2)))};
   r.update(value,i,1/hz);
   const points=[];for(let c=0;c<8;c++)points.push(new Vector3(c&1?i.airBounds.max.x:i.airBounds.min.x,c&2?i.airBounds.max.y:i.airBounds.min.y,c&4?i.airBounds.max.z:i.airBounds.min.z));
   try{visible(r,i,points);}catch(e){throw new Error(value+' '+hz+'Hz '+aspect+' frame '+n+': '+e);}
  }
 }
});

test('paddling out starts half as far as the beach view at water level, bobs, and follows only slightly',()=>{
 const i=input(),beach=new GameCameraRig(),paddle=new GameCameraRig();beach.update('beach-follow',i,0);paddle.update('paddle-out',i,0);
 const flat=(v:Vector3)=>new Vector3(v.x,0,v.z),rider=flat(i.rider);
 const ratio=flat(paddle.position).distanceTo(rider)/flat(beach.position).distanceTo(rider);
 assert(Math.abs(ratio-.5)<.02,String(ratio));
 assert(paddle.position.y<beach.position.y+3&&paddle.position.y>0);
 visible(paddle,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0))]);
 // Slight follow: over a long ride it drifts with the surfer, but much less than the surfer travels.
 const start=paddle.position.clone();for(let n=0;n<240;n++){i.rider.x+=.25;i.time+=1/60;paddle.update('paddle-out',i,1/60);}
 const moved=Math.hypot(paddle.position.x-start.x,paddle.position.z-start.z);assert(moved>60*.25&&moved<60*.6,String(moved)); // rider travelled 60 m
 visible(paddle,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0))]);
 // Bobbing on the swell.
 const ys=new Set<number>();for(let n=0;n<60;n++){i.time+=.05;paddle.update('paddle-out',i,1/60);ys.add(+paddle.position.y.toFixed(3));}assert(ys.size>10);
});

test('paddling out backs in ahead of the wave instead of letting it roll over the camera',()=>{
 const i=input(),r=new GameCameraRig();r.update('paddle-out',i,0);
 const gap=r.position.z-i.rider.z;
 for(let n=0;n<600;n++){i.rider.z+=.15;i.crest.z+=.15;i.rider.x+=.1;i.time+=1/60;r.update('paddle-out',i,1/60);}
 assert(r.position.z-Math.max(i.rider.z,i.crest.z)>gap*.7,String(r.position.z-i.rider.z));
 visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0))]);
});

// It used to hover 6 m off the sand: at Pipeline 320 m from the rider, behind the set rolling in (Oct 2026).
test('shoreline drone hovers at 2 m in the flat water inshore of the ride, keeps pace along the shore and frames the rider',()=>{
 for(const h of [-1,1]){
  const i=input(h),r=new GameCameraRig();r.update('shore-drone',i,0);
  assert(Math.abs(r.position.y-(i.shoulder.y+2))<1e-9);assert(Math.abs(r.position.z-(Math.max(i.rider.z,i.crest.z)+SHORE_DRONE.standoff))<1e-9,String(r.position.z));
  // Never further in than the beach; halfway to the next wave in when that is closer than the standoff.
  const j={...input(h),shore:new Vector3(64,5,80)},near=new GameCameraRig();near.update('shore-drone',j,0);assert(Math.abs(near.position.z-74)<1e-9);
  const k={...input(h),foreground:[110,3]},gap=new GameCameraRig();gap.update('shore-drone',k,0);assert(Math.abs(gap.position.z-80)<1e-9,String(gap.position.z));
  for(let n=0;n<600;n++){i.rider.x+=.2;i.shoulder.x+=.2;i.crest.x+=.2;i.time+=1/60;r.update('shore-drone',i,1/60);}
  assert(Math.abs(r.position.x-(i.rider.x+SHORE_DRONE.ahead)*h)<1,String(r.position.x));
  visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0))]);
 }
});
test('shoreline drone climbs over the set rolling in between it and the rider, then settles back to the water',()=>{
 // From 2 m up and 200 m off, any wave between was a wall in front of the rider (Oct 2026).
 const sightlineClears=(r:GameCameraRig,crests:number[])=>{
  for(let k=0;k<crests.length;k+=2){const f=(r.position.z-crests[k])/(r.position.z-r.target.z);
   if(f>0&&f<.75)assert(r.position.y+(r.target.y-r.position.y)*f>crests[k+1]+SHORE_DRONE.clearance-1e-6,JSON.stringify({f,crest:crests[k+1],y:r.position.y}));}
 };
 for(const h of [-1,1]){
  const i=input(h),r=new GameCameraRig();
  // A tight set (Snapper's lines are 63 m apart): a 4 m wave rolling in 20 m off the drone, between it and the rider.
  i.shore.z=95;const crests=[69,4];i.foreground=crests;r.update('shore-drone',i,0);
  assert(r.position.y>i.shoulder.y+SHORE_DRONE.eye+1,String(r.position.y));sightlineClears(r,crests);
  visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0))]);
  // Right under the drone it has to clear the crest itself.
  i.foreground=[r.position.z-1,3];r.update('shore-drone',i,0,true);assert(r.position.y>3+SHORE_DRONE.clearance,String(r.position.y));
  // Passed beneath, toward the beach: it eases back down to 2 m (slowly, not in one frame).
  i.foreground=[];r.update('shore-drone',i,1/60);const after=r.position.y;assert(after>i.shoulder.y+SHORE_DRONE.eye+1,'no drop in one frame');
  for(let n=0;n<600;n++){i.time+=1/60;r.update('shore-drone',i,1/60);}
  assert(Math.abs(r.position.y-(i.shoulder.y+SHORE_DRONE.eye))<.05,String(r.position.y));
 }
 // Waves in the last quarter of the way are the rider's own: no climb; the climb is capped.
 assert.equal(shoreDroneClimb(2,244,2.85,50,4,[60,6]),0);
 assert.equal(shoreDroneClimb(2,244,2.85,50,4,[243,40]),SHORE_DRONE.maxLiftHeights*4);
 assert.equal(shoreDroneClimb(2,244,2.85,50,4,undefined),0);
});
test('beach camera sways like a handheld shot, gently and at any zoom; other views aim true',()=>{
 let peak=0,moved=0;
 for(let t=0;t<120;t+=.05){const [x,y]=handheldSway(t);peak=Math.max(peak,Math.abs(x),Math.abs(y));}
 assert(peak<.05&&peak>.02,String(peak));
 const i=input(),r=new GameCameraRig();r.update('beach-follow',i,0);
 const half=()=>r.position.distanceTo(r.target)*Math.tan(r.fov*Math.PI/360);
 for(let n=0;n<120;n++){i.time+=1/30;r.update('beach-follow',i,1/30);
  const d=r.aim.distanceTo(r.target);assert(d<=half()*.075,'surfer stays near centre frame');moved=Math.max(moved,d/half());}
 assert(moved>.01,'the aim does move');
 // (The beach filmer is handheld too.)
 for(const {value} of GAME_CAMERA_PRESETS)if(!['beach-follow','beach-filmer','judges-tower','beach-zoom','carpark'].includes(value)){const c=new GameCameraRig();c.update(value,input(),0);assert.deepEqual(c.aim,c.target);}
});
test('Carpark: a tripod up on the land through a long lens, zooming in on each move and back out a little between',()=>{
 // The user, Oct 24: "a carpark view that zooms in from a telephoto 600m lens when the surfer does a move and zooms out a
 // little between moves".
 for(const h of [-1,1]){
  const i={...input(h),shore:new Vector3(-200,32,420)},r=new GameCameraRig();r.update('carpark',i,0);
  const spot=r.position.clone(),between=r.fov;
  assert.ok(between<8,`a long lens on the lineup: ${between} deg`);
  // (Smoothly: it eases in from rest rather than jumping, the user: "have the zoom in and out smoothened".)
  const steps:number[]=[];
  i.move=true;for(let n=0;n<90;n++){i.time+=1/60;const was=r.fov;r.update('carpark',i,1/60);steps.push(was-r.fov);}
  assert.ok(steps[0]<Math.max(...steps)*.25,`eases in: ${steps[0]} then up to ${Math.max(...steps)} a frame`);
  const tight=r.fov;assert.ok(Math.abs(tight/between-CARPARK.tight)<.03,`in on the move: ${tight} of ${between}`);
  i.move=false;for(let n=0;n<30;n++){i.time+=1/60;r.update('carpark',i,1/60);}
  assert.ok(Math.abs(r.fov-tight)<tight*.03,'held a moment after it');
  for(let n=0;n<240;n++){i.time+=1/60;r.update('carpark',i,1/60);}
  assert.ok(Math.abs(r.fov-between)<between*.03,'then back out a little');
  assert.deepEqual(r.position,spot,'it never moves');
  visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,2,0))]);
  // Paused, the zoom holds.
  i.move=true;r.update('carpark',i,0,true);assert.ok(Math.abs(r.fov-between)<between*.03);
 }
});
test('in a bottom turn the follow lens swings its aim up toward the lip; the camera itself stays put',()=>{
 for(const preset of ['follow-close','follow-medium'] as const){
  const base={...input(),lip:new Vector3(43,5.5,46)};
  const plain=new GameCameraRig(),eyeing=new GameCameraRig();
  plain.update(preset,{...base,lipFocus:0},0);eyeing.update(preset,{...base,lipFocus:1},0);
  assert.deepEqual(eyeing.position.toArray(),plain.position.toArray(),'position unchanged');
  const lip=base.lip.clone();
  assert(eyeing.target.distanceTo(lip)<plain.target.distanceTo(lip)*.7,'aim moves toward the lip');
  const drone=new GameCameraRig(),drone0=new GameCameraRig();drone.update('drone-follow',{...base,lipFocus:1},0);drone0.update('drone-follow',{...base,lipFocus:0},0);
  assert.deepEqual(drone.target.toArray(),drone0.target.toArray(),'only the follow views do this');
 }
});
test('during a loaded turn the follow camera pulls in closer and lower',()=>{
 for(const preset of ['follow-close','follow-medium'] as const){
  const a=new GameCameraRig(),b=new GameCameraRig(),i=input();
  a.update(preset,{...i,carveFocus:0},0);b.update(preset,{...i,carveFocus:1},0);
  assert(b.position.distanceTo(b.target)<a.position.distanceTo(a.target)*.85);
  assert(b.position.y<a.position.y);
 }
});
test('pulled in for a carve, the lip glance never pushes the rider out of frame',()=>{
 const r=new GameCameraRig(),i={...input(),lip:new Vector3(43,5.5,46),lipFocus:1,carveFocus:1};r.update('follow-close',i,0);
 visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,1.8,0))]);
});

test('Lip follow eases into the apex view: no whip when the bottom-turn signal snaps on and off',()=>{
 const rig=new GameCameraRig(),dt=1/60;let prev:Vector3|undefined,maxRate=0;
 for(let i=0;i<300;i++){
  const t=i*dt,turn=t>1&&t<2.6?1:0,rider=new Vector3(20+t*10,1,0);
  rig.update('lip-follow',{...input(1),rider,crest:new Vector3(rider.x+3,4,-2),lip:new Vector3(rider.x+3,3.5,-1.5),apex:new Vector3(rider.x-12,3.5,-1.5),course:turn?.6:0,lipFocus:turn,carveFocus:turn?.8:0,time:t} as never,dt);
  const d=rig.target.clone().sub(rig.position).normalize();
  if(prev)maxRate=Math.max(maxRate,Math.acos(Math.min(1,d.dot(prev)))/dt*180/Math.PI);prev=d;
 }
 assert(maxRate<60,`camera turned at ${maxRate.toFixed(0)} deg/s`);
});
test('the surfer POV is offered with the views, without joining the framed third-person rigs',()=>{
 assert.ok(GAME_CAMERA_OPTIONS.some(o=>o.value===POV_CAMERA));
 assert.ok(!GAME_CAMERA_PRESETS.some(p=>(p.value as string)===POV_CAMERA));
 assert.ok(isPlayerCameraView(POV_CAMERA)&&GAME_CAMERA_PRESETS.every(p=>isPlayerCameraView(p.value)));
 assert.ok(!isPlayerCameraView('surf')&&!isPlayerCameraView('overview'));
});

test('the shoulder jetski rides up the shoulder ahead and swings shoreward, so the beach fills the background',()=>{
 for(const h of [-1,1])for(const aspect of [.55,16/9]){
  const i:GameCameraInput={...input(h,aspect),shoulderFace:new Vector3(56,2,54)},shoulder=new GameCameraRig(),jetski=new GameCameraRig();
  shoulder.update('shoulder-jetski',i,0);jetski.update('jetski',i,0);
  assert(shoulder.position.x*h>i.rider.x+10,'ahead, down the line');
  assert(Math.abs(shoulder.position.y-(i.shoulderFace!.y+SHOULDER_JETSKI.eye))<.1,'eye height above the shoulder\'s face');
  assert(shoulder.position.y>jetski.position.y+1,'up on the shoulder, above the jetski on the flats');
  const look=(r:GameCameraRig)=>r.target.clone().sub(r.position).normalize().z;
  assert(look(shoulder)>look(jetski)+.1,'looks further toward the shore');
  // The surfer to the sea side of frame, well inside it; shoreward of him is toward the middle.
  const c=new PerspectiveCamera(shoulder.fov,aspect,.1,10000);c.position.copy(shoulder.position);c.lookAt(shoulder.target);c.updateMatrixWorld();
  const at=(p:Vector3)=>p.clone().setX(p.x*h).project(c);
  const rider=at(i.rider),inshore=at(i.rider.clone().add(new Vector3(0,0,3)));
  assert(Math.abs(rider.x)>.25&&Math.abs(rider.x)<.6,String(rider.x));
  assert(Math.abs(inshore.x)<Math.abs(rider.x),'the beach side is the open side');
 }
 assert(filmsFromWater('shoulder-jetski')&&filmsFromWater('jetski')&&!filmsFromWater('follow-close'));
});

test('the beach filmer zooms in from wide on a new spot, then creeps tighter, through a longer lens than the beach camera',()=>{
 const i=input(),r=new GameCameraRig();i.lensFloor=1.2;
 r.update('beach-filmer',i,0);const opening=r.fov;
 for(let n=0;n<120;n++){i.time+=1/60;r.update('beach-filmer',i,1/60);}const zoomed=r.fov;
 for(let n=0;n<600;n++){i.time+=1/60;r.update('beach-filmer',i,1/60);}const crept=r.fov;
 assert.ok(opening>zoomed*1.8,`opens wide and zooms in (${opening.toFixed(2)} -> ${zoomed.toFixed(2)})`);
 assert.ok(crept<zoomed*.95,'then creeps in tighter');
 const b=new GameCameraRig();b.update('beach-follow',input(),0);
 assert.ok(crept<b.fov,'a longer lens than From the beach');
 // Headroom: the rider sits below the middle of the frame.
 assert.ok(r.target.y>i.rider.y+.85,'aimed above the rider: the far coast in the top of the frame');
});
test('the beach filmer keeps the far coast behind the rider in the top of its frame',()=>{
 // Raised 16 m and 700 m off, a 0.7 deg lens would look down on the rider with the far coast above the frame.
 const frame=(backdrop?:Vector3)=>{
  const i=input(),r=new GameCameraRig();i.lensFloor=.7;i.shore=new Vector3(40,18,750);i.backdrop=backdrop;
  for(let n=0;n<720;n++){i.time+=1/60;r.update('beach-filmer',i,n?1/60:0);}
  const c=new PerspectiveCamera(r.fov,i.aspect,.1,1e6);c.position.copy(r.position);c.lookAt(r.target);c.updateMatrixWorld();
  return {fov:r.fov,rider:i.rider.clone().setY(i.rider.y+.85).project(c).y,coast:new Vector3(40,0,40000).project(c).y};
 };
 const without=frame(),coast=frame(new Vector3(40,0,40000));
 assert.ok(without.coast>1,`(without it, the coast is above the frame: ${without.coast.toFixed(2)})`);
 assert.ok(coast.coast<1&&coast.coast>.2,`the coast's waterline in the top of the frame (${coast.coast.toFixed(2)})`);
 assert.ok(coast.rider<0&&coast.rider>-.8,`the rider below the middle (${coast.rider.toFixed(2)})`);
 assert.ok(coast.fov>without.fov,'by opening the lens');
});

test('Jetski on the wave ahead: on the back of the next wave in, near its crest, zooming in on the rider\'s face; it stays on that wave',()=>{
 // The player (Oct 13): "a camera man that rides on a jetski on the crest (near the lip to barrel apex) of the wave
 // prior", with the zoom lens, staying on the wave ahead.
 for(const h of [-1,1]){
  const i={...input(h),foreground:[170,3,110,3.5]},r=new GameCameraRig();r.update('set-jetski',i,0);
  assert.ok(Math.abs(r.position.z-(110-SET_JETSKI.back))<1e-6,`on the back of the nearest wave in, just behind its crest (${r.position.z})`);
  assert.ok(r.position.z>i.rider.z,'inshore of the rider, looking back at the face');
  assert.ok(Math.abs(r.position.y-(3.5+SET_JETSKI.eye))<.1,`up at that wave's crest (${r.position.y.toFixed(2)} m)`);
  assert.ok(Math.abs(r.position.x-(i.rider.x+SET_JETSKI.ahead)*h)<1e-6,'level with the rider, just down the line');
  assert.ok(r.target.z<r.position.z,'facing out to sea, at the rider');
  visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,1.8,0))]);
  // The zoom: opens wide, zooms in on the rider and creeps tighter.
  const opening=r.fov;for(let n=0;n<180;n++){i.time+=1/60;r.update('set-jetski',i,1/60);}
  assert.ok(r.fov<opening/1.6,`zoomed in (${opening.toFixed(1)} to ${r.fov.toFixed(1)} degrees)`);
  // ...to the rider with the wave round him (SET_JETSKI.half / halfHeights each side), not the whole bay.
  const halfAt=Math.tan(r.fov*Math.PI/360)*r.position.distanceTo(r.target),want=Math.max(SET_JETSKI.half,i.height*SET_JETSKI.halfHeights);
  assert.ok(halfAt>want*(1-SET_JETSKI.creep)*.95&&halfAt<want*1.05,`${halfAt.toFixed(1)} m of frame either side of him`);
  visible(r,i,[i.rider,i.rider.clone().add(new Vector3(0,1.8,0))]);
  // The set's waves travel in together: it rides along on the same wave.
  for(let n=0;n<60;n++){i.rider.z+=.2;i.crest.z+=.2;i.foreground=[170+.2*(n+1),3,110+.2*(n+1),3.5];i.time+=1/60;r.update('set-jetski',i,1/60);}
  assert.ok(Math.abs(r.position.z-(122-SET_JETSKI.back))<.2,`still on that wave (${r.position.z.toFixed(1)})`);
  // Gone short of the beach: it holds its place in from the rider's wave, on the flat water.
  const gap=r.position.z-i.crest.z;i.foreground=[];
  for(let n=0;n<120;n++){i.rider.z+=.2;i.crest.z+=.2;i.time+=1/60;r.update('set-jetski',i,1/60);}
  assert.ok(Math.abs(r.position.z-i.crest.z-gap)<.2,'the same gap to the rider\'s wave');
  assert.ok(r.position.y<i.shoulder.y+SET_JETSKI.eye+.5,'down on the water');
 }
 assert.ok(filmsFromWater('set-jetski'),'its own lens through the barrel, as the other jetskis');
});

test('filmed views draw from further out, so the far coast resolves, but never clip what is in their frame',()=>{
 // The player (Oct 14): Papeete's houses at Temae striped with the hill behind them (depth precision at 20 km).
 const at=(eye:number,riderAt:Vector3,fov:number)=>{const p=new Vector3(0,eye,0),d=riderAt.clone().sub(p).normalize();return {p,d,near:filmedNear(p,d,fov,0,riderAt)};};
 // The beach filmer: a long lens from the sand at a rider 200 m out.
 const filmer=at(2,new Vector3(0,1.5,-200),5);
 assert.ok(filmer.near>=10,`well out (${filmer.near.toFixed(1)} m): 100x the precision of 0.1 m`);
 // Never past where the bottom of the frame meets the water, nor past the rider's share.
 for(const [eye,dist,fov] of [[2,200,5],[1.8,40,48],[1.8,60,6],[3,120,15]] as const){
  const {p,d,near}=at(eye,new Vector3(0,1,-dist),fov),half=fov*Math.PI/360;
  const bottom=Math.asin(-d.y)+half,hit=Math.min(eye,FILMED_NEAR.eye)/Math.sin(bottom)*Math.cos(half);
  assert.ok(near<=hit*FILMED_NEAR.share+1e-9&&near<hit,`clear of the water at the frame's foot (${near.toFixed(1)} of ${hit.toFixed(1)} m)`);
  assert.ok(near<=dist*FILMED_NEAR.rider+1e-9,'well short of the rider');assert.ok(near>=FILMED_NEAR.least&&near<=FILMED_NEAR.most);
  void p;
 }
 // A wide, low shot keeps a short near plane.
 assert.ok(at(1.8,new Vector3(0,1,-40),48).near<3);
});
test("the judges' tower keeps its shot through the tube, as the jetskis do; the other views hand it to the barrel camera",()=>{
 for(const v of ['judges-tower','jetski','shoulder-jetski','set-jetski'])assert.ok(keepsShotThroughTube(v),v);
 for(const v of ['beach-filmer','beach-follow','follow-medium','line-follow','barrel-drone'])assert.ok(!keepsShotThroughTube(v),v);
 assert.ok(!filmsFromWater('judges-tower'),'it films from the reef tower, not the water');
});
