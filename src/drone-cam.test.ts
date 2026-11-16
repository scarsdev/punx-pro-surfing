import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {DRONE_CAM,DRONE_CAM_VIEW,DroneCam,columnCrossings,segmentCrossesColumn,type DroneCamInput,type DroneMoment,type DroneShotKind,type DroneWater} from './drone-cam';
import {GameCameraRig,GAME_CAMERA_PRESETS,keepsShotThroughTube,type GameCameraInput} from './game-camera';
import {filmedView} from './cine-lens';

// (The user, Nov 15 2026: "lets add SOTA drone optimal angled rotational camera angle ducking and weaving and rotating
// around the surfer showing the user/viewer the most exciting angle at all times".)
const C=DRONE_CAM,H=3;
/** A barrelling wave's cross-section (z, y up it, from the forewater: the face, up the back of the tube, out under the
 * lip to its tip, back over its top to the crown, down the back), the same all along the line. */
const BARREL=[16,0, 11,0, 8,.12*H, 6,.35*H, 4.6,.7*H, 4.3,1*H, 5.4,1.22*H, 7,1.3*H, 8.6,1.12*H, 9.5,.8*H, 9.3,1.02*H, 8,1.38*H, 6,1.5*H, 4,1.45*H, 1,1.05*H, -3,.4*H, -8,0, -16,0];
/** An open face: no lip over it. */
const FACE=[16,0, 11,0, 8,.12*H, 6,.35*H, 4.6,.7*H, 4,1*H, 2,1.05*H, -1,.6*H, -6,0, -16,0];
/** The wave's cross-section at x along the line. */
type Section=(x:number)=>readonly number[];
const along=(points:readonly number[]):Section=>()=>points;
/** A barrel with its mouth (where the lip starts to throw) `mouth.x` along the line: the open face down the line of it. */
const mouth={x:Infinity};
const TUBE:Section=x=>x<mouth.x?BARREL:FACE;
const surface=(section:Section|readonly number[]):DroneWater=>{const at=typeof section==='function'?section:along(section);return {column:(x,out)=>{out.length=0;out.push(...at(x));},ground:()=>undefined};};
const scratch:number[]=[];
/** Inside the water at a point (under an odd number of the section's heights), and the nearest sheet of water's distance. */
function water(section:Section|readonly number[],p:Vector3){
 const points=typeof section==='function'?section(p.x):section;
 columnCrossings(points,p.z,scratch);if(!scratch.length)scratch.push(0);
 let above=0,near=Infinity;for(const h of scratch){if(h>p.y)above++;near=Math.min(near,Math.abs(h-p.y));}
 return {inside:(above&1)===1,near,covered:above>=2};
}
const moment=(m:Partial<DroneMoment>={}):DroneMoment=>({entry:'riding',rideAge:5,along:10,wipeout:false,...m});
function input(points:Section|readonly number[],m:Partial<DroneMoment>={},extra:Partial<DroneCamInput>={}):DroneCamInput{
 return {rider:new Vector3(40,.3*H,6.6),crest:new Vector3(43,1.45*H,4),lip:new Vector3(43,1.12*H,8.6),height:H,aspect:16/9,time:20,moment:moment(m),water:surface(points),...extra};
}
/** The frame check (as __breakwaterDev.riderInView in the game): his head, hips and feet through the drone's lens
 * (normalized device coords), and his body's share of the frame's height. */
function lensOn(d:DroneCam,i:DroneCamInput,body=new Vector3()){
 const c=new PerspectiveCamera(d.fov,i.aspect,.1,1000);c.position.copy(d.position);c.up.copy(d.up);c.lookAt(d.target);c.updateMatrixWorld();
 const r=i.rider,pts=[1.6,.9,0].map(up=>body.set(r.x,r.y+up,r.z).clone().project(c));
 const share=1.8/(2*d.position.distanceTo(body.set(r.x,r.y+.9,r.z))*Math.tan(d.fov*Math.PI/360));
 return {inFrame:pts.every(p=>Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1),share};
}
/** Flies `seconds` at 60 fps, the rider going down the line at `along` m/s (loading a bottom turn, lipFocus up: coming
 * round from down the face to up it); `each` sees every frame. */
function fly(d:DroneCam,i:DroneCamInput,seconds:number,each?:(t:number)=>void){
 const along=i.moment?.along??0;
 for(let n=0;n<Math.round(seconds*60);n++){
  i.time+=1/60;i.rider.x+=along/60;i.crest.x+=along/60;if(i.lip)i.lip.x+=along/60;
  // (A barrel's mouth keeps 7 m down the line of him.)
  mouth.x=i.rider.x+7;if(i.apex)i.apex.x=mouth.x;
  if(i.moment)i.moment.across=(i.lipFocus??0)>.5?Math.min(8,14*n/60):0;
  d.update(i,1/60);each?.(n/60);
 }
}

test('FPV drone: a selectable view (?camera=drone) that flies its own tube shot and is played from (no film lens)',()=>{
 assert.equal(DRONE_CAM_VIEW,'drone');
 assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value===DRONE_CAM_VIEW&&/^FPV drone/.test(p.label)));
 assert.ok(keepsShotThroughTube(DRONE_CAM_VIEW),'the barrel camera does not take the tube from it');
 assert.ok(!filmedView(DRONE_CAM_VIEW));
});

test('FPV drone picks its angle by the moment, and holds an after-shot when one ends',()=>{
 const d=new DroneCam(),i=input(FACE);d.update(i,0,true);
 const shot=(m:Partial<DroneMoment>,extra:Partial<DroneCamInput>={},seconds=.2):DroneShotKind=>{Object.assign(i,{airborne:false,tube:0,lipFocus:0,sectionCue:0},extra);i.moment=moment(m);fly(d,i,seconds);return d.shot;};
 assert.equal(shot({entry:'paddling',along:0}),'paddle');
 assert.equal(shot({entry:'popup'}),'drop');
 assert.equal(shot({rideAge:.5}),'drop');
 assert.equal(shot({},{},1),'trim','trimming: low and fast down the line');
 assert.equal(shot({},{lipFocus:.9}),'bottom');
 assert.equal(shot({},{lipFocus:.1},1),'trim');
 const first=shot({move:'snap'}),second=(shot({},{},1.5),shot({move:'reo'}));
 assert.deepEqual([first,second].sort(),['lip','over-lip'],'lip hits alternate: the spray from in front, then over the lip');
 assert.equal(shot({},{},.3),second,'held a beat after the hit');
 assert.equal(shot({move:'cutback'}),'cutback');
 assert.equal(shot({},{airborne:true}),'air');
 assert.equal(shot({}),'landing');
 assert.equal(shot({},{tube:1}),'tube');
 assert.equal(shot({}),'exit','pulls back as he comes out');
 assert.equal(shot({},{sectionAt:new Vector3(80,2,6),sectionCue:.8},1.5),'section');
 assert.equal(shot({wipeout:true}),'wipeout');
});

test('FPV drone trims low ahead down the line looking back at him, in front of the face, mirrored for a rider going the other way',()=>{
 for(const along of [10,-10]){
  const d=new DroneCam(),i=input(FACE,{along});d.update(i,0,true);fly(d,i,2);
  const P=d.position,r=i.rider,ahead=(P.x-r.x)*Math.sign(along);
  assert.ok(ahead>3,`ahead of him down his line: ${ahead.toFixed(2)} m`);
  assert.ok(P.z>r.z+1,'in front of the face, not behind the wave');
  columnCrossings(FACE,P.z,scratch);const top=Math.max(0,...scratch);
  assert.ok(P.y-top<3&&P.y-top>C.clear*.9,`low over the water: ${(P.y-top).toFixed(2)} m`);
  const look=d.target.clone().sub(P).normalize(),toRider=r.clone().setY(r.y+.9).sub(P).normalize();
  assert.ok(look.dot(toRider)>Math.cos(.35),'looking back at him');
 }
});

test('FPV drone never goes into the water, the lip or under the land, nor flies through them, never jumps, and always sees him, through a whole ride',()=>{
 // A ride: takeoff, trim, bottom turn, lip hit, trim, air, landing, tube, exit, cutback, section, wipeout; open face, then barrel.
 const plan:[number,Partial<DroneMoment>,Partial<DroneCamInput>,Section|readonly number[]][]=[
  [1.5,{entry:'paddling',along:0},{},FACE],[1.5,{entry:'popup',along:6},{},FACE],[3,{},{},FACE],[1.2,{},{lipFocus:.9},FACE],[.9,{move:'snap'},{},FACE],
  [2,{},{},FACE],[1.4,{},{airborne:true},FACE],[1.5,{},{},FACE],[1,{move:'reo'},{},FACE],[3,{tubeDepth:.6},{tube:1,apex:new Vector3(0,1.2*H,8)},TUBE],[2,{},{},FACE],[1.2,{move:'cutback',along:-6},{},FACE],
  [2,{along:10},{},FACE],[2.5,{},{sectionAt:new Vector3(0,2,6),sectionCue:.9},FACE],[2,{wipeout:true},{},FACE],
 ];
 const d=new DroneCam(),i=input(FACE);d.update(i,0,true);
 let worstNear=Infinity,frames=0,blind=0,out=0,small=0,worstJolt=0;const seen:string[]=[],last=d.position.clone(),lastStep=new Vector3(),step=new Vector3();
 for(const [seconds,m,extra,points] of plan){
  i.moment=moment(m);Object.assign(i,{airborne:false,tube:0,lipFocus:0,sectionCue:0,sectionAt:undefined,apex:undefined},extra,{water:surface(points)});
  fly(d,i,seconds,t=>{
   // In the air he rises and falls over the lip.
   if(i.airborne)i.rider.y=.3*H+(.6*H+5)*Math.sin(Math.PI*Math.min(1,t/1.4));else i.rider.y=.3*H;
   if(extra.sectionAt)extra.sectionAt.x=i.rider.x+25;
   const P=d.position,w=water(points,P);frames++;
   assert.ok(!w.inside,`${d.shot}: inside the water at ${P.toArray().map(n=>n.toFixed(2))}`);
   // (Its way from the last frame: never through the face or the lip, by the sections where it was and is.)
   const at=(x:number)=>typeof points==='function'?points(x):points;
   assert.ok(!segmentCrossesColumn(at(last.x),last.z,last.y,P.z,P.y)&&!segmentCrossesColumn(at(P.x),last.z,last.y,P.z,P.y),`${d.shot}: flew through the water from ${last.toArray().map(n=>n.toFixed(2))} to ${P.toArray().map(n=>n.toFixed(2))}`);
   // One shot: never a jump nor a jolt (its speed changed from one frame to the next, m/s).
   step.subVectors(P,last);if(frames>1)worstJolt=Math.max(worstJolt,step.distanceTo(lastStep)*60);lastStep.copy(step);
   last.copy(P);
   worstNear=Math.min(worstNear,w.near);
   // The sightline to his middle: no water across it (but for a moment as it flies into the tube's mouth: barrelled with
   // it over the lip, at most .6 s on round down the line to the mouth, flown, never cut).
   const R=new Vector3(i.rider.x,i.rider.y+.95,i.rider.z);
   let hidden=false;for(let k=1;k<10;k++)if(water(points,P.clone().lerp(R,k/10)).inside)hidden=true;
   if(hidden){blind++;assert.ok(d.shot==='tube'&&blind<=36,`${d.shot}: water between it and him (${blind} frames)`);}else blind=0;
   // In frame, head to feet, and a good share of it, but for a moment (a fast swing, an air's launch, a wipeout).
   const view=lensOn(d,i);
   if(!view.inFrame)out++;else out=0;
   if(d.shot!=='air'&&d.shot!=='wipeout'&&view.share<.12)small++;else small=0;
   assert.ok(out<=18,`${d.shot}: out of the frame for ${out} frames`);
   assert.ok(small<=18,`${d.shot}: only ${(view.share*100).toFixed(0)}% of the frame for ${small} frames`);
   if(!seen.includes(d.shot))seen.push(d.shot);
  });
 }
 assert.ok(frames>1500);
 assert.ok(worstJolt<3,`never a jump nor a jolt: its speed changes at most ${worstJolt.toFixed(2)} m/s in a frame`);
 assert.ok(worstNear>.3,`kept off the water: ${worstNear.toFixed(2)} m at the nearest`);
 for(const s of ['paddle','drop','trim','bottom','lip','over-lip','air','landing','tube','exit','cutback','section','wipeout'])assert.ok(seen.includes(s),`flew the ${s} shot (${seen.join(', ')})`);
});

test('FPV drone films the tube from inside it, ahead of him looking back up into it, and weaves',()=>{
 const d=new DroneCam(),i=input(BARREL,{tubeDepth:.5},{tube:1});d.update(i,0,true);
 const heights:number[]=[];
 fly(d,i,4,()=>{heights.push(d.position.y);});
 const P=d.position,r=i.rider,w=water(BARREL,P);
 assert.ok(w.covered&&!w.inside,'in the barrel\'s open air, under the lip');
 assert.ok(P.x-r.x>1.5&&P.x-r.x<6,`ahead of him down the tube: ${(P.x-r.x).toFixed(2)} m`);
 const look=d.target.clone().sub(P).normalize();assert.ok(look.x<-.8,'looking back up the tube at him');
 assert.ok(Math.max(...heights)-Math.min(...heights)>.15,'weaving with the lip');
});

test('FPV drone gets into a long tube from over the lip: down the line to its mouth and in, never sitting on top of the barrel',()=>{
 // (The user, Nov 16 2026: "fpv view shows above the barrel and you cant see where the surfer is". Its spot outside the
 // tube was kept within 12.5 m of him: under the lip of a longer tube, where it is held up over the lip's top, so it sat
 // on top of the barrel and never lined up. Now its spot is in the open, on down the line past the lip.)
 const d=new DroneCam(),i=input(FACE);d.update(i,0,true);
 const run=(seconds:number,section:Section,m:Partial<DroneMoment>,extra:Partial<DroneCamInput>,each?:(n:number)=>void)=>{
  i.moment=moment(m);Object.assign(i,{airborne:false,tube:0,lipFocus:0,apex:undefined},extra,{water:surface(section)});
  for(let n=0;n<Math.round(seconds*60);n++){
   const a=10/60;i.time+=1/60;i.rider.x+=a;i.crest.x+=a;if(i.lip)i.lip.x+=a;mouth.x=i.rider.x+22;if(i.apex)i.apex.x=mouth.x;
   d.update(i,1/60);each?.(n);
  }
 };
 run(2,along(FACE),{},{});run(.9,along(FACE),{move:'snap'},{});
 let blind=0,most=0,inAir=-1;const last=d.position.clone();
 run(5,TUBE,{tubeDepth:.6},{tube:1,apex:new Vector3(0,1.2*H,8)},n=>{
  const P=d.position,R=new Vector3(i.rider.x,i.rider.y+.95,i.rider.z),w=water(TUBE,P);
  assert.ok(!w.inside,`inside the water at ${P.toArray().map(v=>v.toFixed(2))}`);
  assert.ok(!segmentCrossesColumn(TUBE(last.x),last.z,last.y,P.z,P.y)&&!segmentCrossesColumn(TUBE(P.x),last.z,last.y,P.z,P.y),'flew through the water');last.copy(P);
  let hidden=false;for(let k=1;k<10;k++)if(water(TUBE,P.clone().lerp(R,k/10)).inside)hidden=true;
  blind=hidden?blind+1:0;most=Math.max(most,blind);
  if(inAir<0&&w.covered)inAir=n/60;
 });
 assert.ok(most<=96,`hidden from him ${(most/60).toFixed(2)} s at most, flying round to the mouth`);
 assert.ok(inAir>=0&&inAir<3,`in the tube's air ${(inAir).toFixed(2)} s after it formed`);
 assert.equal(d.shot,'tube');
});

test('FPV drone flies, never cuts: capped orbit, capped turn, smooth through every change of shot',()=>{
 const d=new DroneCam(),i=input(FACE);d.update(i,0,true);
 let last=d.position.clone(),look=d.target.clone().sub(d.position).normalize(),worstTurn=0,worstJump=0;
 const watch=()=>{
  const step=d.position.distanceTo(last)-Math.abs(i.moment!.along)/60;worstJump=Math.max(worstJump,step);last.copy(d.position);
  const now=d.target.clone().sub(d.position).normalize();worstTurn=Math.max(worstTurn,Math.acos(Math.min(1,now.dot(look))));look=now;
 };
 for(const [seconds,extra,m] of [[2,{},{}],[1,{lipFocus:.9},{}],[.8,{},{move:'reo'}],[2,{},{}],[1.2,{airborne:true},{}],[2,{},{}],[2,{sectionAt:new Vector3(0,2,6),sectionCue:.9},{}],[1.5,{},{}]] as const){
  Object.assign(i,{airborne:false,lipFocus:0,sectionCue:0,sectionAt:undefined},extra);i.moment=moment(m);
  fly(d,i,seconds,()=>{if(i.sectionAt)i.sectionAt.x=i.rider.x+25;watch();});
 }
 assert.ok(worstTurn<=C.turnMost/60+1e-6,`the view turns at most ${C.turnMost} rad/s: ${(worstTurn*60).toFixed(2)}`);
 assert.ok(worstJump<.4,`no cut: at most ${(worstJump*60).toFixed(1)} m/s off his pace`);
});

test('FPV drone holds through a glitch in where he is (a frame far under the sea, or nowhere): no cut; a real placement starts afresh',()=>{
 const d=new DroneCam(),i=input(FACE);d.update(i,0,true);fly(d,i,1);
 const before=d.position.clone(),r=i.rider.clone();
 for(const [x,y,z] of [[-5e6,-1e9,7e8],[-151.9,-1613,1193]]){i.rider.set(x,y,z);d.update(i,1/60);assert.ok(d.position.distanceTo(before)<1e-9,'held');}
 i.rider.copy(r);i.rider.x+=10/60;d.update(i,1/60);assert.ok(d.position.distanceTo(before)<.5,'on as before');
 i.rider.set(NaN,0,0);d.update(i,1/60);assert.ok(Number.isFinite(d.position.x));
 // Placed on a new wave (still there next frame): it starts there.
 i.rider.copy(r).x+=300;d.update(i,1/60);d.update(i,1/60);assert.ok(Math.abs(d.position.x-i.rider.x)<15,'a new start by him');
});

test('FPV drone pulls up and back from a wipeout',()=>{
 const d=new DroneCam(),i=input(FACE);d.update(i,0,true);fly(d,i,2);
 const before=d.position.clone(),r=i.rider.clone(),gap=Math.hypot(before.x-r.x,before.z-r.z);
 i.moment=moment({wipeout:true,along:0});fly(d,i,2);
 assert.ok(d.position.y>before.y+3,'up');
 assert.ok(Math.hypot(d.position.x-i.rider.x,d.position.z-i.rider.z)>gap+3,'and back');
});

test('FPV drone never tilts: the horizon level through every turn (the user, Nov 15 2026: "lets remove the tilting")',()=>{
 const d=new DroneCam(),i=input(FACE);d.update(i,0,true);
 let most=0;const watch=()=>{assert.deepEqual(d.up.toArray(),[0,1,0]);const f=d.target.clone().sub(d.position).normalize(),level=new Vector3(0,1,0).addScaledVector(f,-f.y).normalize(),side=new Vector3().crossVectors(f,level);most=Math.max(most,Math.abs(side.dot(d.up)));};
 fly(d,i,2,watch);
 // Swinging round to the bottom turn's angle, a lip hit, a cutback: no roll.
 i.lipFocus=.9;fly(d,i,1,watch);i.lipFocus=0;i.moment=moment({move:'snap'});fly(d,i,1,watch);i.moment=moment({move:'cutback',along:-6});fly(d,i,1.5,watch);
 assert.ok(most<1e-9,`rolled ${most} rad`);
});

test('FPV drone mirrors to a left: the same flight, x reflected',()=>{
 const view=(h:number)=>{
  const r=new GameCameraRig(),i:GameCameraInput={rider:new Vector3(40,.9,6.6),crest:new Vector3(43,4.35,4),ahead:new Vector3(48,1,6),lip:new Vector3(43,3.4,8.6),height:H,speed:10,course:0,airHeight:0,handedness:h,aspect:16/9,fov:48,
   shore:new Vector3(64,5,250),shoulder:new Vector3(54,.1,63),time:20,drone:moment(),droneWater:surface(FACE)};
  r.update(DRONE_CAM_VIEW,i,0);for(let n=0;n<90;n++){i.time+=1/60;r.update(DRONE_CAM_VIEW,i,1/60);}
  return r;
 };
 const right=view(1),left=view(-1);
 assert.ok(Math.abs(right.position.x+left.position.x)<1e-9&&Math.abs(right.position.z-left.position.z)<1e-9);
 assert.ok(Math.abs(right.up.x+left.up.x)<1e-9&&Math.abs(right.fov-left.fov)<1e-9);
});
