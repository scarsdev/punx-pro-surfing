import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {PovCameraRig,POV_CAMERA,POV_EYE_FORWARD,POV_AIR_EYE,POV_EYE_UP,POV_HEAD_SHARE,POV_ROLL_MAX,POV_WIDE_CAMERA,isPovCamera,povEyeLine,povLens,povPitch,type PovInput} from './pov-camera';
import {GAME_CAMERA_OPTIONS,isPlayerCameraView} from './game-camera';

const STEP=1/60;
function frame(over:Partial<PovInput>={}):PovInput{
 return {head:new Vector3(0,1.5,0),anchor:new Vector3(0,0,0),board:new Vector3(1,0,0),deck:new Vector3(0,1,0),speed:10,airborne:false,wipeout:false,tube:0,aspect:16/9,reducedMotion:false,...over};
}
/** Ride for `seconds` at velocity v (m/s), the head 1.5 m over the board. */
function ride(rig:PovCameraRig,v:Vector3,seconds:number,over:(t:number)=>Partial<PovInput>={}as never){
 const at=new Vector3();
 for(let t=0;t<seconds;t+=STEP){
  at.addScaledVector(v,STEP);
  const extra=typeof over==='function'?over(t):{};
  rig.update(frame({anchor:at.clone(),head:at.clone().add(new Vector3(0,1.5,0)),...extra}),STEP);
 }
 return at;
}
const yawOf=(rig:PovCameraRig)=>Math.atan2(rig.target.z-rig.position.z,rig.target.x-rig.position.x);
/** Like ride(), but `check` sees each frame's camera with the input it was made from. */
function fly(rig:PovCameraRig,v:Vector3,seconds:number,over:(t:number)=>Partial<PovInput>,check:(t:number,input:PovInput)=>void){
 const at=new Vector3();
 for(let t=0;t<seconds;t+=STEP){
  at.addScaledVector(v,STEP);
  const input=frame({anchor:at.clone(),head:at.clone().add(new Vector3(0,1.5,0)),...over(t)});
  rig.update(input,STEP);check(t,input);
 }
}

test('the camera is the eyes: at the head, looking along the ride, below the horizon',()=>{
 const rig=new PovCameraRig(),end=ride(rig,new Vector3(10,0,0),1.5);
 const head=end.clone().add(new Vector3(0,1.5,0));
 assert.ok(rig.position.distanceTo(head)<POV_EYE_FORWARD+POV_EYE_UP+.05,'eye stays at the head');
 assert.ok(Math.abs(yawOf(rig))<.05,'gaze along the line of travel');
 assert.ok(rig.target.y<rig.position.y,'eyes on the water ahead, so the board shows in the lower field');
});

test('popping up, the eyes follow the board nose even when the wave draws the board back out to sea',()=>{
 const rig=new PovCameraRig();
 // Travel points seaward (-x) while the nose points to shore (+x).
 ride(rig,new Vector3(-4,0,0),1,()=>({takeoff:true,board:new Vector3(1,0,0)}));
 assert.ok(Math.abs(yawOf(rig))<.1,`looking down the board, not backwards (yaw ${yawOf(rig)})`);
});

test('in the tube the gaze turns toward the exit and lifts to the lip',()=>{
 const open=new PovCameraRig(),tubed=new PovCameraRig(),v=new Vector3(8,0,6),exit=new Vector3(1,0,0);
 ride(open,v,1.5);ride(tubed,v,1.5,()=>({tube:1,exit}));
 assert.ok(Math.abs(yawOf(tubed))<Math.abs(yawOf(open)),'closer to the exit than the line of travel');
 assert.ok(povPitch(0,1,false)>povPitch(0,0,false),'eyes lift toward the lip and exit in the tube');
 assert.ok(povEyeLine(1)<povEyeLine(0)&&povEyeLine(1)>0,'less of the lower field in the tube, never none');
});

test('carving tilts the head a little, never past the limit, and not at all for reduced motion',()=>{
 const lean=new Vector3(0,Math.cos(1.2),Math.sin(1.2)); // deck rolled hard across the gaze
 const rig=new PovCameraRig(),calm=new PovCameraRig();
 ride(rig,new Vector3(10,0,0),1,()=>({deck:lean}));ride(calm,new Vector3(10,0,0),1,()=>({deck:lean,reducedMotion:true}));
 assert.ok(Math.abs(rig.roll)>.05&&Math.abs(rig.roll)<=POV_ROLL_MAX+1e-9);
 assert.equal(calm.roll,0);
 assert.ok(Math.abs(rig.up.length()-1)<1e-6&&rig.up.y>.9);
});

test('the eyes turn with the body: all of the board\'s turn at once, part of the head\'s look off it',()=>{
 const rig=new PovCameraRig();ride(rig,new Vector3(10,0,0),1,()=>({face:new Vector3(1,0,0)}));
 // The body carves 70 degrees round while the travel still runs along the line: the view goes with it.
 const turned=new Vector3(Math.cos(1.2),0,Math.sin(1.2));
 ride(rig,new Vector3(10,0,0),.3,()=>({face:turned,board:turned}));
 assert.ok(Math.abs(yawOf(rig)-1.2)<.05,`view turns with the body, not the line of travel (yaw ${yawOf(rig).toFixed(3)})`);
 assert.ok(Math.abs(rig.faceYaw-1.2)<1e-9);
 // The head alone looks 70 degrees off the nose: the eyes take a share, so the board stays in view.
 const look=new PovCameraRig();ride(look,new Vector3(10,0,0),1,()=>({face:turned}));
 assert.ok(Math.abs(yawOf(look)-1.2*POV_HEAD_SHARE)<.05,`share of the head's look (yaw ${yawOf(look).toFixed(3)})`);
 // The tube's exit and the glance down the line no longer pull the eyes off the body.
 ride(rig,new Vector3(10,0,0),.5,()=>({face:turned,board:turned,tube:1,exit:new Vector3(1,0,0),glance:new Vector3(40,0,0),glanceWeight:.45}));
 assert.ok(Math.abs(yawOf(rig)-1.2)<.05);
});

/** The camera's look and up as seen from the body (its nose, deck and side). */
function inBody(rig:PovCameraRig,board:Vector3,deck:Vector3){
 const look=rig.target.clone().sub(rig.position).normalize(),side=board.clone().cross(deck);
 return [look.dot(board),look.dot(deck),look.dot(side),rig.up.dot(board),rig.up.dot(deck),rig.up.dot(side)];
}
/** Sideways tilt of the horizon in the view (0 = level). */
const horizonTilt=(rig:PovCameraRig)=>{const look=rig.target.clone().sub(rig.position).normalize(),right=look.clone().cross(new Vector3(0,1,0)).normalize();return Math.abs(rig.up.dot(right));};

test('in the air the eyes are locked to the body: a 360 turns the view right round with it, horizon level',()=>{
 for(const head of [true,false]){
  const rig=new PovCameraRig(),face=head?new Vector3(1,0,0):undefined;ride(rig,new Vector3(10,0,0),1,()=>({face}));
  let unwound=0,last=yawOf(rig),lag=0,tilt=0;
  // A 360 in .7 s, frontside then backside.
  for(const dir of [1,-1]){
   fly(rig,new Vector3(10,0,0),.7,t=>{
    const a=dir*Math.min(1,t/.6)*Math.PI*2,d=new Vector3(Math.cos(a),0,Math.sin(a));return {airborne:true,face:head?d:undefined,board:d};
   },(t,input)=>{
    const y=yawOf(rig),a=Math.atan2(input.board.z,input.board.x);unwound+=Math.atan2(Math.sin(y-last),Math.cos(y-last));last=y;tilt=Math.max(tilt,horizonTilt(rig));
    if(t>.05)lag=Math.max(lag,Math.abs(Math.atan2(Math.sin(y-a),Math.cos(y-a))));
   });
   assert.ok(Math.abs(Math.abs(unwound)-Math.PI*2)<.3,`${head?'head':'no head'}: the view went round once (${unwound.toFixed(2)} rad)`);
   assert.ok(lag<.15,`within a few degrees of the body all the way (worst ${lag.toFixed(3)} rad)`);
   assert.ok(tilt<.02,`horizon level (${tilt.toFixed(3)})`);
   assert.equal(rig.airLock,1);
   unwound=0;ride(rig,new Vector3(10,0,0),.6);last=yawOf(rig);
  }
 }
 // The head swung out over the rail in a tuck: the eye keeps mostly over the board, so it stays under the feet.
 const swung=new Vector3(0,1.2,.6),still=new PovCameraRig();
 for(let i=0;i<60;i++)still.update(frame({airborne:true,head:swung,anchor:new Vector3(),face:new Vector3(1,0,0)}),STEP);
 const over=swung.clone().lerp(new Vector3(0,1.2,0),POV_AIR_EYE);
 assert.ok(still.position.distanceTo(over)<POV_EYE_FORWARD+POV_EYE_UP+.01,'eye over the board');
 assert.ok(Math.abs(still.position.z)<.3,'not out over the rail with the head');
});

test('a flip turns the view over with the body; the board stays under the feet in the frame',()=>{
 const rig=new PovCameraRig();ride(rig,new Vector3(10,0,0),1);
 const board=(a:number)=>new Vector3(Math.cos(a),Math.sin(a),0),deck=(a:number)=>new Vector3(-Math.sin(a),Math.cos(a),0);
 let upright=1,below=-1,upsideDown=1;
 // A backflip in .8 s: nose up, over the top, round to level.
 fly(rig,new Vector3(10,4,0),.9,t=>{
  const a=Math.min(1,t/.8)*Math.PI*2;
  return {airborne:true,board:board(a),deck:deck(a)};
 },(t,input)=>{
  const [,lookUp,,,upUp]=inBody(rig,input.board,input.deck);upright=Math.min(upright,upUp);below=Math.max(below,lookUp);
  upsideDown=Math.min(upsideDown,rig.up.y);
 });
 assert.ok(upsideDown<-.9,`went over with the body (lowest up ${upsideDown.toFixed(2)})`);
 assert.ok(upright>.95,`upright on the body all the way over (lowest ${upright.toFixed(3)})`);
 assert.ok(below<-.1,`eyes below the body's horizon, so the board stays in the lower field (highest ${below.toFixed(3)})`);
 // Reduced motion keeps only the heading in the air: through the same flip the horizon stays level.
 const calm=new PovCameraRig();ride(calm,new Vector3(10,0,0),1,()=>({reducedMotion:true}));
 let lowest=1,swung=0;
 fly(calm,new Vector3(10,4,0),.9,t=>{const a=Math.min(1,t/.8)*Math.PI*2;return {airborne:true,board:board(a),deck:deck(a),reducedMotion:true};},
  ()=>{lowest=Math.min(lowest,calm.up.y);swung=Math.max(swung,Math.abs(yawOf(calm)));});
 assert.ok(lowest>.9,`level for reduced motion (lowest up ${lowest.toFixed(2)})`);
 assert.ok(swung<.05,`and the heading holds through the flip (${swung.toFixed(3)} rad)`);
 // ... but a spin still turns it.
 let spun=0,last=yawOf(calm);ride(calm,new Vector3(10,0,0),.5);last=yawOf(calm);
 fly(calm,new Vector3(10,0,0),.7,t=>{const a=Math.min(1,t/.6)*Math.PI;const d=new Vector3(Math.cos(a),0,Math.sin(a));return {airborne:true,board:d,reducedMotion:true};},
  ()=>{const y=yawOf(calm);spun+=Math.atan2(Math.sin(y-last),Math.cos(y-last));last=y;});
 assert.ok(Math.abs(spun-Math.PI)<.15,`reduced motion still goes round with a spin (${spun.toFixed(2)} rad)`);
});

test('back on the water the eyes ease from the body into the riding view, with no jump',()=>{
 const rig=new PovCameraRig();ride(rig,new Vector3(10,0,0),1,()=>({face:new Vector3(1,0,0)}));
 assert.equal(rig.airLock,0,'riding: no lock');
 // A 180 that lands with the nose a little off the line, pitched down to the landing.
 const land=new Vector3(Math.cos(Math.PI+.3),-.2,Math.sin(Math.PI+.3)).normalize();
 ride(rig,new Vector3(10,0,0),.7,t=>{const a=Math.min(1,t/.5)*(Math.PI+.3);const d=new Vector3(Math.cos(a),-.2*Math.min(1,t/.5),Math.sin(a)).normalize();return {airborne:true,board:d,face:d};});
 let last=rig.target.clone().sub(rig.position).normalize(),worst=0;
 const flat=new Vector3(land.x,0,land.z).normalize();
 ride(rig,new Vector3(-10,0,0),.8,t=>{
  const look=rig.target.clone().sub(rig.position).normalize();worst=Math.max(worst,look.angleTo(last));last=look;
  return {board:t<.1?land:flat,face:flat};
 });
 assert.ok(worst<.12,`no jump at touchdown (worst step ${worst.toFixed(3)} rad)`);
 assert.equal(rig.airLock,0,'all the riding view again');
 assert.ok(Math.abs(Math.atan2(Math.sin(yawOf(rig)-(Math.PI+.3)),Math.cos(yawOf(rig)-(Math.PI+.3))))<.05,'eyes along the landing');
 assert.ok(rig.up.y>.95&&rig.target.y<rig.position.y,'level again, eyes on the water ahead');
});

test('a wipeout tumble leaves the body; a board straight up the deck line never breaks the view',()=>{
 const tumble=new PovCameraRig();ride(tumble,new Vector3(10,0,0),1,()=>({face:new Vector3(1,0,0)}));
 ride(tumble,new Vector3(10,0,0),.4,t=>({airborne:true,wipeout:true,face:new Vector3(Math.cos(t*20),0,Math.sin(t*20)),board:new Vector3(Math.cos(t*20),0,Math.sin(t*20))}));
 assert.ok(Math.abs(yawOf(tumble))<.1,'eyes on the travel, not the spinning body');
 const odd=new PovCameraRig();ride(odd,new Vector3(10,0,0),.5);
 ride(odd,new Vector3(10,0,0),.3,()=>({airborne:true,board:new Vector3(0,1,0),deck:new Vector3(0,1,0)}));
 assert.ok([...odd.position.toArray(),...odd.target.toArray(),...odd.up.toArray()].every(Number.isFinite));
});

test('the head\'s up and down moves the eyes halfway; a level head still leaves the board in the lower field',()=>{
 const level=new PovCameraRig(),up=new PovCameraRig();
 ride(level,new Vector3(10,0,0),1,()=>({face:new Vector3(1,0,0)}));
 ride(up,new Vector3(10,0,0),1,()=>({face:new Vector3(Math.cos(.4),Math.sin(.4),0)}));
 assert.ok(level.pitch<0&&level.pitch>povPitch(0,0,false),`level head: eyes just below the horizon (${level.pitch.toFixed(3)})`);
 assert.ok(up.pitch>level.pitch+.15,'looking up at the lip lifts the view');
});

test('portrait screens widen the lens to keep peripheral vision; the lens stays in a sane range',()=>{
 const rig=new PovCameraRig(),landscape=new PovCameraRig();rig.update(frame({aspect:.5}),0,true);landscape.update(frame(),0,true);
 const across=2*Math.atan(Math.tan(rig.fov*Math.PI/360)*.5)*180/Math.PI;
 assert.ok(rig.fov>landscape.fov&&across>=70,`horizontal view ${across}`);
 const wide=new PovCameraRig();wide.update(frame({speed:30,tube:1}),0,true);
 assert.ok(wide.fov<=110&&wide.fov>=40);
});

test('the wide surfer\'s-eyes view: a player view whose lens is wider riding and opens right up in the tube',()=>{
 assert.ok(isPlayerCameraView(POV_WIDE_CAMERA)&&isPovCamera(POV_WIDE_CAMERA)&&isPovCamera(POV_CAMERA));
 assert.ok(GAME_CAMERA_OPTIONS.some(o=>o.value===POV_WIDE_CAMERA),'listed in the pause menu\'s game views');
 const settle=(view:string,tube:number)=>{const rig=new PovCameraRig();for(let i=0;i<180;i++)rig.update(frame({tube,lens:povLens(view)}),STEP);return rig.fov;};
 const riding=[settle(POV_CAMERA,0),settle(POV_WIDE_CAMERA,0)],tubed=[settle(POV_CAMERA,1),settle(POV_WIDE_CAMERA,1)];
 assert.ok(riding[1]>riding[0]+8,`riding: ${riding.map(v=>v.toFixed(1))}`);
 assert.ok(tubed[1]-riding[1]>tubed[0]-riding[0]+10,`the tube opens it up more: ${tubed.map(v=>v.toFixed(1))}`);
 assert.ok(tubed[1]<=110,'within the rig\'s widest lens');
});
