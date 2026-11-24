import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {GameCameraRig,GAME_CAMERA_PRESETS,filmsFromWater,type GameCameraInput} from './game-camera';
import {DRONE_ANGLED,JETSKI_ANGLED,JETSKI_FILMER} from './jetski-filmer';
import {filmedView} from './cine-lens';

// (The player, Oct 21 2026: "a jetski filmer angle that is like this angle of this clip like a beach angle but as its
// moving on the jetski it never loses the angle entirely like beach zoom and beach filmer do".)
const J=JETSKI_FILMER;
function input(h=1,height=4,aspect=16/9):GameCameraInput{
 return {rider:new Vector3(40,2,50),crest:new Vector3(43,height,45),lip:new Vector3(43,height*.9,47),ahead:new Vector3(48,3,49),height,speed:12,course:0,airHeight:0,handedness:h,aspect,fov:48,
  shore:new Vector3(64,5,400),shoulder:new Vector3(54,.1,63),time:20};
}
/** Where a wave-local point lands in the rig's frame (NDC, mirrored to the world). */
function project(rig:GameCameraRig,i:GameCameraInput,p:Vector3){
 const c=new PerspectiveCamera(rig.fov,i.aspect,.1,10000);c.position.copy(rig.position);c.up.copy(rig.up);c.lookAt(rig.target);c.updateMatrixWorld();
 return p.clone().setX(p.x*i.handedness).project(c);
}
function inFrame(rig:GameCameraRig,i:GameCameraInput,p:Vector3,edge=.98){const q=project(rig,i,p);return Math.abs(q.x)<edge&&Math.abs(q.y)<edge&&q.z>-1&&q.z<1;}
const front=(i:GameCameraInput)=>Math.max(i.rider.z,i.crest.z,i.lip!.z);

test('Jetski filmer: a selectable view, filmed from the water through the cinematic lens',()=>{
 assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value==='jetski-filmer'&&/^Jetski filmer/.test(p.label)));
 assert.ok(filmsFromWater('jetski-filmer'),'keeps its own lens through a tube, as the other jetskis');
 assert.ok(filmedView('jetski-filmer'),'vignette and grain, as the other filmed views');
});

test('Jetski filmer sits low on the flats in front of the face, abreast to a little ahead, further off on a bigger wave',()=>{
 for(const h of [-1,1]){
  const at=(height:number)=>{const i=input(h,height),r=new GameCameraRig();r.update('jetski-filmer',i,0);return {i,r};};
  const {i,r}=at(4),big=at(8);
  // (Clear of the lip's landing and the whitewater: 2.5 wave heights in from the furthest in of rider, crest and lip.)
  assert.ok(r.position.z>front(i)+2.5*i.height,`out in front of the wave (${r.position.z.toFixed(1)})`);
  const eye=r.position.y-Math.max(i.shoulder.y,0);
  assert.ok(eye>1.5&&eye<2.7,`a seated filmer's eye over the water (${eye.toFixed(2)} m)`);
  const along=r.position.x*h-i.rider.x;
  assert.ok(along>=0&&along<(r.position.z-i.rider.z)*.4,`abreast to a little ahead down the line (${along.toFixed(1)} m)`);
  assert.ok(r.target.z<r.position.z,'looking back out at the face');
  assert.ok(r.target.x*h>i.rider.x,'the aim leads down the line');
  // Front-on: the view runs nearly straight out to sea.
  const yaw=Math.atan2(Math.abs(r.target.x-r.position.x),r.position.z-r.target.z)*180/Math.PI;
  assert.ok(yaw<20,`front-on (${yaw.toFixed(1)} deg off straight out)`);
  // The rider, the crest and the lip, and the wave either side of him, all in frame.
  for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.9,0)),i.crest,i.lip!,i.crest.clone().add(new Vector3(-8,0,0)),i.crest.clone().add(new Vector3(8,0,0))])
   assert.ok(inFrame(r,i,p,.95),JSON.stringify(project(r,i,p)));
  // A bigger wave: further off, so the whole face still fits.
  assert.ok(big.r.position.z-front(big.i)>(r.position.z-front(i))*1.5,'further off on an 8 m wave');
  assert.ok(inFrame(big.r,big.i,big.i.crest,.95)&&inFrame(big.r,big.i,big.i.lip!,.95));
 }
});

test('Jetski filmer fits the whole of a tall hollow wave, crest and all, with sky over it and sea under the rider',()=>{
 // Skeleton Bay at 4 m as the game samples it in a bottom turn: the crest 6.1 m up, the lip thrown 3 m out in front.
 for(const h of [-1,1])for(const aspect of [.55,16/9]){
  const i={...input(h,4,aspect),rider:new Vector3(30,-.6,53.6),crest:new Vector3(33,6.14,54.9),lip:new Vector3(33,2.42,57.8),shoulder:new Vector3(44,0,70)},r=new GameCameraRig();
  r.update('jetski-filmer',i,0);
  const crest=project(r,i,i.crest),feet=project(r,i,i.rider.clone().add(new Vector3(0,-.3,0)));
  assert.ok(crest.y<.8&&crest.y>.3,`the crest in the top of the frame, sky over it (${crest.y.toFixed(2)})`);
  assert.ok(feet.y>-.7&&feet.y<0,`the rider below the middle, sea under him (${feet.y.toFixed(2)})`);
 }
});

test('Jetski filmer keeps the beach angle all ride: keeps pace down the line, smooth, never behind or up the face',()=>{
 // The beach filmer and beach zoom stand on the sand and lose the angle as the rider runs past; the ski rides along.
 for(const h of [-1,1])for(const aspect of [.55,16/9]){
  const i=input(h,4,aspect),r=new GameCameraRig(),dt=1/60;r.update('jetski-filmer',i,0);
  let prev=r.position.clone(),prevV=new Vector3(),worstAccel=0,worstYaw=0;
  for(let n=1;n<=60*25;n++){
   const t=n*dt,pace=11+3*Math.sin(t*.7); // pumping and trimming: 8-14 m/s down the line
   i.rider.x+=pace*dt;i.time+=dt;
   // The wave rolls in at 6 m/s; the rider climbs and drops the face (bottom turns and top turns, a 2.5 s cycle).
   const z0=45+6*t,climb=Math.sin(t*2.5);
   i.rider.z=z0+4-3*climb;i.rider.y=2+1.6*climb;i.crest.set(i.rider.x+3,4,z0);i.lip!.set(i.rider.x+3,3.6,z0+2);
   i.shoulder.set(i.rider.x+14,.1,z0+18);i.shore.z=z0+400;
   r.update('jetski-filmer',i,dt);
   assert.ok(r.position.z>front(i)+1.5*i.height,`never overrun or up the face (frame ${n})`);
   assert.ok(inFrame(r,i,i.rider)&&inFrame(r,i,i.rider.clone().add(new Vector3(0,1.9,0))),`rider in frame (frame ${n})`);
   const v=r.position.clone().sub(prev).divideScalar(dt);
   if(n>3){worstAccel=Math.max(worstAccel,v.clone().sub(prevV).setY(0).length()/dt);}
   prev.copy(r.position);prevV.copy(v);
   // Seen from in front all the way: the line from the ski to the rider runs out to sea, not along the beach.
   if(t>2)worstYaw=Math.max(worstYaw,Math.atan2(Math.abs(i.rider.x*h-r.position.x),r.position.z-i.rider.z)*180/Math.PI);
  }
  assert.ok(worstYaw<25,`front-on the whole ride (at worst ${worstYaw.toFixed(1)} deg)`);
  // No jitter: the ski accelerates gently even as the rider pumps and turns (well inside what the ski is allowed).
  assert.ok(worstAccel<4,`smooth (${worstAccel.toFixed(2)} m/s^2 at most)`);
  // Kept pace: still abreast of the rider 275 m down the line, not left behind.
  const reach=Math.min(J.standoffMost,Math.max(J.standoff,J.standoffHeights*i.height));
  assert.ok(Math.abs(r.position.x*h-(i.rider.x+reach*J.ahead))<2.5,`kept pace (${(r.position.x*h-i.rider.x).toFixed(1)} m down the line of him)`);
 }
});

test('Jetski filmer stays on the water: short of the sand and off the rocks',()=>{
 for(const h of [-1,1]){
  // The sand 30 m in from the wave: it keeps J.beach m off it, still in front of the face.
  const i={...input(h),beachZ:()=>80},r=new GameCameraRig();r.update('jetski-filmer',i,0);
  assert.ok(r.position.z<=80-J.beach+1e-9,`short of the sand (${r.position.z.toFixed(1)})`);
  assert.ok(r.position.z>front(i),'still in front of the wave');
  // Rocks where it would sit (a point's reef awash in front of the takeoff): it moves to water.
  const rocks=(x:number,z:number)=>z>66&&x<52?1:-4;
  const j={...input(h),seenGround:rocks},s=new GameCameraRig();s.update('jetski-filmer',j,0);
  assert.ok(rocks(s.position.x*h,s.position.z)<J.dry,`over water (${(s.position.x*h).toFixed(1)}, ${s.position.z.toFixed(1)})`);
  assert.ok(s.position.z>front(j),'and in front of the wave');
  // The wave reaching the beach at the end of a ride: it never goes up the sand, and stands up to see over the foam.
  const k={...input(h),beachZ:()=>60},q=new GameCameraRig();q.update('jetski-filmer',k,0);
  assert.ok(q.position.z<=60-J.beach+1e-9);
  assert.ok(q.position.y-Math.max(k.shoulder.y,0)>r.position.y-Math.max(i.shoulder.y,0),'stands up on the ski when squeezed');
 }
});

test('Jetski filmer waits off the paddler facing the incoming wave, then rides along through the takeoff',()=>{
 for(const h of [-1,1]){
  // The wave still 40 m out behind the paddler.
  const i={...input(h),crest:new Vector3(43,4,10),lip:new Vector3(43,3.6,11)},r=new GameCameraRig();r.update('jetski-filmer',i,0);
  assert.ok(r.position.z>i.rider.z+Math.max(J.nearest,J.nearestHeights*i.height),'in front of the paddler');
  assert.ok(r.target.z<r.position.z,'facing out to sea, the paddler and the wave behind him in view');
  assert.ok(inFrame(r,i,i.rider)&&inFrame(r,i,i.crest),'the incoming wave in frame behind him');
  // The wave arriving and the pop: the ski backs in smoothly as the wave's front passes the paddler.
  let prev=r.position.clone(),prevV=new Vector3(),worst=0;
  for(let n=1;n<=60*8;n++){const dt=1/60;i.time+=dt;i.crest.z+=6*dt;i.lip!.z+=6*dt;if(i.crest.z>i.rider.z-4){i.rider.z=i.crest.z+4;i.rider.x+=10*dt;}
   r.update('jetski-filmer',i,dt);const v=r.position.clone().sub(prev).divideScalar(dt);if(n>3)worst=Math.max(worst,v.clone().sub(prevV).setY(0).length()/dt);prev.copy(r.position);prevV.copy(v);
   assert.ok(inFrame(r,i,i.rider),`rider in frame (frame ${n})`);}
  assert.ok(worst<=Math.hypot(J.accel,J.accelIn)*1.02,`no lurch through the takeoff (${worst.toFixed(2)} m/s^2)`);
 }
});

test('Jetski filmer bobs and rolls gently on the swell, holds still while paused, and jumps to a new wave',()=>{
 const i=input(),r=new GameCameraRig();r.update('jetski-filmer',i,0);
 const ys:number[]=[],rolls:number[]=[];
 for(let n=0;n<600;n++){i.time+=1/60;r.update('jetski-filmer',i,1/60);ys.push(r.position.y);
  const f=r.target.clone().sub(r.position).normalize(),side=f.clone().cross(new Vector3(0,1,0)).normalize();rolls.push(Math.asin(r.up.dot(side))*180/Math.PI);}
 const span=Math.max(...ys)-Math.min(...ys),roll=Math.max(...rolls.map(Math.abs));
 assert.ok(span>.08&&span<.3,`a gentle bob (${span.toFixed(3)} m)`);
 assert.ok(roll>.3&&roll<1.5,`a gentle roll (${roll.toFixed(2)} deg)`);
 // Paused (no time passing, the game asking for a snap each frame): it holds where it is.
 i.rider.x+=3;const held=r.position.clone();r.update('jetski-filmer',i,0,true);assert.ok(r.position.distanceTo(held)<1e-9,'held while paused');
 // A new wave 200 m on: straight there.
 i.rider.x+=200;i.crest.x+=200;i.lip!.x+=200;r.update('jetski-filmer',i,1/60);
 assert.ok(Math.abs(r.position.x-(i.rider.x+Math.max(J.standoff,J.standoffHeights*i.height)*J.ahead))<1,`at the new wave (${(r.position.x-i.rider.x).toFixed(1)})`);
 // Other views keep the lens upright.
 const other=new GameCameraRig();other.update('jetski',input(),0);assert.deepEqual(other.up.toArray(),[0,1,0]);
});

test('Jetski filmer slides on down the line in a tube to see into the mouth, and frames an air without whipping',()=>{
 for(const h of [-1,1]){
  const i=input(h),r=new GameCameraRig();r.update('jetski-filmer',i,0);const open=r.position.x*h-i.rider.x;
  i.tube=1;for(let n=0;n<240;n++){i.time+=1/60;r.update('jetski-filmer',i,1/60);}
  assert.ok(r.position.x*h-i.rider.x>open+6,`further down the line in the tube (${open.toFixed(1)} to ${(r.position.x*h-i.rider.x).toFixed(1)} m)`);
  assert.ok(inFrame(r,i,i.rider));
  // An air: up 6 m and down over 1.6 s. The rider stays in frame; the view turns slowly.
  i.tube=0;for(let n=0;n<240;n++){i.time+=1/60;r.update('jetski-filmer',i,1/60);}
  let prev=r.target.clone().sub(r.position).normalize(),fastest=0;
  for(let n=1;n<=96;n++){const t=n/60,air=6*Math.sin(t/1.6*Math.PI);
   i.airborne=air>0;i.airHeight=air;i.rider.y=2+air;i.time+=1/60;r.update('jetski-filmer',i,1/60);
   assert.ok(inFrame(r,i,i.rider)&&inFrame(r,i,i.rider.clone().add(new Vector3(0,1.9,0))),`in frame in the air (frame ${n})`);
   assert.ok(inFrame(r,i,i.lip!),'the lip it came off still in frame');
   const d=r.target.clone().sub(r.position).normalize();fastest=Math.max(fastest,Math.acos(Math.min(1,d.dot(prev)))*60*180/Math.PI);prev=d;}
  assert.ok(fastest<25,`no whip (${fastest.toFixed(1)} deg/s at most)`);
 }
});

// Jetski angled (the player, Oct 21 2026, of the jetski filmer: "isnt quite angled enough ... its too front on .... but i
// like it as another view, so keep that view please and add another ... called it jetski angled so it matches that angle
// i gave you earlier"): the beach filmer's angle in the clip, from a ski that rides along.
/** Degrees the sightline from the ski to the rider stands off the face's normal (wave-local; negative: from up the line). */
const offNormal=(r:GameCameraRig,i:GameCameraInput)=>Math.atan2(r.position.x*i.handedness-i.rider.x,r.position.z-i.rider.z)*180/Math.PI;

test('Jetski angled: its own view beside the jetski filmer, filmed through the cinematic lens, the tube left to the barrel camera',()=>{
 assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value==='jetski-angled'&&/^Jetski angled/.test(p.label)));
 assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value==='jetski-filmer'),'the jetski filmer stays');
 assert.ok(filmedView('jetski-angled'));
 assert.ok(!filmsFromWater('jetski-angled'),'in a tube the barrel camera takes over, as from the beach filmer it copies');
});

test('Jetski angled films obliquely from up the line, further out, higher and through a longer lens than the jetski filmer',()=>{
 for(const h of [-1,1])for(const aspect of [.55,16/9]){
  const i=input(h,4,aspect),a=new GameCameraRig(),f=new GameCameraRig();a.update('jetski-angled',i,0);f.update('jetski-filmer',i,0);
  const angle=offNormal(a,i),straight=offNormal(f,i);
  assert.ok(angle<-42&&angle>-54,`the beach filmer's angle (a tad more), from up the line (${angle.toFixed(1)} deg off the face's normal)`);
  assert.ok(Math.abs(straight)<15,`(the jetski filmer near square-on: ${straight.toFixed(1)} deg)`);
  const rider=new Vector3(i.rider.x*h,i.rider.y,i.rider.z);
  assert.ok(a.position.distanceTo(rider)>f.position.distanceTo(rider)*2,'further out');
  assert.ok(a.position.y>f.position.y+1,'higher (stood up on the ski)');
  assert.ok(a.fov<f.fov,'a longer lens');
  assert.ok(a.position.z>front(i)+3*i.height,'out on the flats in front of the wave');
  // The rider small to mid-size, the wave a band across the frame with the curl up the line of him in it too.
  const half=Math.tan(a.fov*Math.PI/360)*a.position.distanceTo(a.target);
  assert.ok(half>10&&half<18,`${half.toFixed(1)} m of frame either side of him`);
  // (On a narrow portrait screen the wave either side is cropped, the rider, the crest and the lip still in.)
  for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.9,0)),i.crest,i.lip!,...aspect>1?[i.crest.clone().add(new Vector3(-10,0,0)),i.crest.clone().add(new Vector3(10,0,0))]:[]])
   assert.ok(inFrame(a,i,p,.95),JSON.stringify(project(a,i,p)));
  // A little up the line of the middle: the rider just right of it on a right, the curl toward the edge.
  const q=project(a,i,i.rider);assert.ok(q.x*h>0&&q.x*h<.35,`rider just off the middle, down the line side (${q.x.toFixed(2)})`);
 }
});

test('Jetski angled holds the angle all ride, smoothly, and when the beach pulls it in',()=>{
 for(const h of [-1,1]){
  const i=input(h),r=new GameCameraRig(),dt=1/60;r.update('jetski-angled',i,0);
  const angles:number[]=[];let prev=r.position.clone(),prevV=new Vector3(),worstAccel=0;
  for(let n=1;n<=60*20;n++){
   const t=n*dt,pace=11+3*Math.sin(t*.7);i.rider.x+=pace*dt;i.time+=dt;
   const z0=45+6*t,climb=Math.sin(t*2.5);
   i.rider.z=z0+4-3*climb;i.rider.y=2+1.6*climb;i.crest.set(i.rider.x+3,4,z0);i.lip!.set(i.rider.x+3,3.6,z0+2);
   i.shoulder.set(i.rider.x+14,.1,z0+18);i.shore.z=z0+400;
   r.update('jetski-angled',i,dt);
   assert.ok(inFrame(r,i,i.rider)&&inFrame(r,i,i.rider.clone().add(new Vector3(0,1.9,0))),`rider in frame (frame ${n})`);
   assert.ok(r.position.z>front(i)+2*i.height,`never up the face (frame ${n})`);
   const v=r.position.clone().sub(prev).divideScalar(dt);if(n>3)worstAccel=Math.max(worstAccel,v.clone().sub(prevV).setY(0).length()/dt);prev.copy(r.position);prevV.copy(v);
   if(t>3)angles.push(offNormal(r,i));
  }
  const lo=Math.min(...angles),hi=Math.max(...angles);
  assert.ok(lo>-55&&hi<-38&&hi-lo<9,`the angle held (${lo.toFixed(1)} to ${hi.toFixed(1)} deg)`);
  assert.ok(worstAccel<4,`smooth (${worstAccel.toFixed(2)} m/s^2)`);
  // The beach only 40 m in from the wave: the ski comes in, but along the same line of sight.
  const j={...input(h),beachZ:()=>110},s=new GameCameraRig(),open=new GameCameraRig();s.update('jetski-angled',j,0);open.update('jetski-angled',input(h),0);
  assert.ok(s.position.z<=110-JETSKI_ANGLED.beach+1e-9,'short of the sand');
  assert.ok(Math.abs(offNormal(s,j)-offNormal(open,input(h)))<6,`the angle kept (${offNormal(s,j).toFixed(1)} vs ${offNormal(open,input(h)).toFixed(1)})`);
  assert.ok(inFrame(s,j,j.rider));
 }
});

test('Jetski angled frames a waiting paddler tighter, but not a rider carving fast out on the flats',()=>{
 const at=(speed:number)=>{const i={...input(),crest:new Vector3(43,4,10),lip:new Vector3(43,3.6,11),speed},r=new GameCameraRig();r.update('jetski-angled',i,0);return Math.tan(r.fov*Math.PI/360)*r.position.distanceTo(r.target);};
 const paddling=at(1.5),riding=at(12);
 assert.ok(paddling<riding*.6,`tighter on the paddler (${paddling.toFixed(1)} vs ${riding.toFixed(1)} m)`);
 // (The jetski filmer keeps its own rule: unchanged.)
 assert.equal(JETSKI_FILMER.waitSpeed,0);assert.equal(JETSKI_FILMER.keepAngle,false);
});

test('Jetski angled works the zoom with the action: out a little on the bottom turn, in on the lip, further in on an air',()=>{
 // (The player, Oct 21 2026: "its almost as if it was zooming in a tad more for the airs and zooming out a bit when just
 // surfing the wave and bottom turning which looked great can we alter the new view to do that more often".)
 const settle=(y:number,airborne=false)=>{
  const i={...input(),airborne},r=new GameCameraRig(),dt=1/60;i.rider.y=y;r.update('jetski-angled',i,0);
  for(let n=0;n<60*4;n++){i.time+=dt;r.update('jetski-angled',i,dt);}
  assert.ok(inFrame(r,i,i.rider)&&inFrame(r,i,i.rider.clone().add(new Vector3(0,1.9,0))),'the rider in frame');
  return Math.tan(r.fov*Math.PI/360)*r.position.distanceTo(r.target);
 };
 const bottom=settle(.3),lip=settle(3.7),air=settle(6,true);
 assert.ok(lip<bottom*.9,`in on the lip (${lip.toFixed(1)} vs ${bottom.toFixed(1)} m either side)`);
 assert.ok(air<lip*.95,`further in on the air (${air.toFixed(1)} vs ${lip.toFixed(1)} m)`);
 assert.ok(air<bottom*.7,`the air punched in hard (${air.toFixed(1)} vs ${bottom.toFixed(1)} m)`);
 assert.ok(air>bottom*.5,'not a crash zoom');
 // (The jetski filmer keeps its framing: unchanged.)
 assert.equal(JETSKI_FILMER.punchLip,0);assert.equal(JETSKI_FILMER.punchAir,0);assert.equal(JETSKI_FILMER.punchLow,0);
});

// (The player, Oct 24 2026, for Angourie, where jetski angled ran up onto the headland: "lets try use the fly around view
// that the screen is on now", a little closer: from the shore side, on down the line of the rider, high, looking back.)
test('Drone angled: up high on down the line, looking back up it at the rider and the wave, over the rock if it must',()=>{
 assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value==='drone-angled'&&/^Drone angled/.test(p.label)));
 assert.ok(filmedView('drone-angled'));
 for(const h of [-1,1]){
  const i=input(h),d=new GameCameraRig();d.update('drone-angled',i,0);
  const angle=offNormal(d,i);
  assert.ok(angle>55&&angle<70,`from on down the line (${angle.toFixed(1)} deg off the face's normal)`);
  assert.ok(Math.abs(d.position.y-(i.shoulder.y+DRONE_ANGLED.eye))<.2,`up high (${d.position.y.toFixed(2)} m)`);
  assert.ok(d.position.z>front(i)+20,'in from the wave, on the shore side');
  for(const p of [i.rider,i.rider.clone().add(new Vector3(0,1.9,0)),i.crest,i.lip!])assert.ok(inFrame(d,i,p,.95),JSON.stringify(project(d,i,p)));
  // The headland under it, 20 m high: it keeps its place, its clearance over the ground.
  const hill={...input(h),seenGround:(_x:number,z:number)=>z>front(input(h))+8?20:undefined},over=new GameCameraRig();over.update('drone-angled',hill,0);
  assert.ok(over.position.y>=20+DRONE_ANGLED.clearance-1e-9,`over the headland (${over.position.y.toFixed(2)})`);
  assert.ok(Math.abs(offNormal(over,hill)-angle)<3,`its angle kept (${offNormal(over,hill).toFixed(1)})`);
 }
});
