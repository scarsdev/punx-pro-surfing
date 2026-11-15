import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,PerspectiveCamera,Vector3} from 'three';
import {GameCameraRig,GAME_CAMERA_PRESETS,type GameCameraInput} from './game-camera';
import {TRICK_CAM,TRICK_CAM_VIEW,TrickCamZoom,trickCamFocus,trickCamLens,type TrickCamRide} from './trick-cam';
import {FACE_TRICKS} from './surf-face-trick';
import {filmedView} from './cine-lens';

// (The player, Nov 3 2026: "an extreme trick cam ... like angled filmer but then itll crash zoom and slow down time
// durign the middle section of the trick and then resume normal time as it zooms out again".)
const grounded={phase:'grounded',flightTime:0,trick:{phase:'idle'}};
const ride=(o:Partial<TrickCamRide>&{flair?:Partial<TrickCamRide['tailFlair']>}={}):TrickCamRide=>({tailFlair:{phase:'idle',time:0,...o.flair},aerial:o.aerial??grounded,wipeout:o.wipeout});
const focus=(r:TrickCamRide)=>trickCamFocus(r)?.focus;

test('turns: wide for the set-up, in through the hit and the hang, out for the way back down',()=>{
 for(const mode of ['reo','release','floater','closeout'] as const){
  assert.equal(focus(ride({flair:{mode,phase:'pivot',time:0}})),false,`${mode}: its start seen wide`);
  assert.equal(focus(ride({flair:{mode,phase:'pivot',time:TRICK_CAM.lead+.01}})),true,`${mode}: crash zoom into the hit`);
  if(mode!=='closeout')assert.equal(focus(ride({flair:{mode,phase:'slide',time:.2}})),true,`${mode}: held through the hang`);
  assert.equal(focus(ride({flair:{mode,phase:'reentry',time:0}})),false,`${mode}: out as it comes back down`);
  assert.equal(trickCamFocus(ride({flair:{mode,phase:'pivot',time:.2}}))?.kind,'turn');
 }
 // Off a floater's roof and a closeout turn's hit (its projection off the lip is the way down): the fall at real time.
 for(const flair of [{mode:'floater',phase:'reentry',time:0},{mode:'closeout',phase:'slide',time:.1},{mode:'closeout',phase:'reentry',time:0}] as const)
  assert.deepEqual(trickCamFocus(ride({flair})),{kind:'turn',focus:false,down:true},`${flair.mode} ${flair.phase}`);
 assert.equal(trickCamFocus(ride({flair:{mode:'reo',phase:'reentry',time:0}}))?.down,undefined,'a re-entry\'s way down eases out with the zoom');
 // A cutback: the arc round is its middle; the drive back out of it zooms out.
 assert.equal(focus(ride({flair:{mode:'cutback',phase:'pivot',time:.3}})),true);
 assert.equal(focus(ride({flair:{mode:'cutback',phase:'slide',time:0}})),false);
 // Between moves: nothing to frame.
 assert.equal(trickCamFocus(ride()),undefined);
 assert.equal(trickCamFocus(ride({flair:{mode:'snap',phase:'landed',time:1}})),undefined);
 // (The chord tail flair, R1 + Circle at the lip, is a button move: the full treatment.)
 assert.equal(focus(ride({flair:{phase:'slide',time:.2}})),true);
});

test('misfires: the lip moves the game makes on its own (vertical snap, blast, the 360 either turns into) stay wide at real time',()=>{
 // (The player, Nov 4 2026: "misfire a button and not carve or mistime and air and the surfer does a wiggle around ina.
 // circle in the lip".)
 for(const mode of ['snap','blast','carve360'] as const)for(const [phase,time] of [['pivot',0],['pivot',.3],['slide',.2],['reentry',.1]] as const)
  assert.deepEqual(trickCamFocus(ride({flair:{mode,phase,time}})),{kind:'turn',focus:false,down:true},`${mode} ${phase}`);
 // Straight after a move it was zoomed in on: real time again at once, the zoom easing out.
 const z=new TrickCamZoom(),dt=1/60;
 for(let n=0;n<40;n++)z.step(true,dt,'turn');
 for(let n=0;n<20;n++)z.step(false,dt,'turn',true);
 assert.ok(z.timeScale(1)>.97,`real time within a third of a second (${z.timeScale(1).toFixed(3)})`);assert.ok(z.zoom>.3,'the zoom still easing out');
});

test('face and tube tricks: the middle of the clip, a held tube trick while held',()=>{
 const d=FACE_TRICKS['hang-ten'].duration;
 assert.deepEqual(trickCamFocus(ride({flair:{mode:'face',faceTrick:'hang-ten',phase:'pivot',time:.05*d}})),{kind:'face',focus:false});
 assert.deepEqual(trickCamFocus(ride({flair:{mode:'face',faceTrick:'hang-ten',phase:'pivot',time:.5*d}})),{kind:'face',focus:true});
 assert.equal(focus(ride({flair:{mode:'face',faceTrick:'hang-ten',phase:'pivot',time:.9*d}})),false,'out before the clip ends');
 assert.deepEqual(trickCamFocus(ride({flair:{mode:'face',faceTrick:'coffin',phase:'pivot',time:.5*FACE_TRICKS.coffin.duration}})),{kind:'tube',focus:true});
 assert.equal(focus(ride({flair:{mode:'face',faceTrick:'one-hand-drag',phase:'pivot',time:.1}})),false);
 assert.equal(focus(ride({flair:{mode:'face',faceTrick:'one-hand-drag',phase:'pivot',time:5}})),true,'held on: still in');
 // The □ + △ turn moves too.
 assert.equal(focus(ride({flair:{mode:'arc',arcMove:'tail-chuck',phase:'pivot',time:.01}})),false);
 assert.equal(focus(ride({flair:{mode:'arc',arcMove:'tail-chuck',phase:'pivot',time:FACE_TRICKS['tail-chuck'].duration*.5}})),true);
});

test('airs, grabs and flips: in through the middle of the flight, out for the landing; no hop off the chop, no Super Wedge',()=>{
 const air=(t:number,left:number,trick='idle',grab=0)=>ride({aerial:{phase:'flight',flightTime:t,remainingTime:left,trick:{phase:trick},grab:{weight:grab}}});
 assert.deepEqual(trickCamFocus(air(.1,1.1)),{kind:'air',focus:false},'off the lip: wide');
 assert.equal(focus(air(.6,.6)),true,'the top of it');
 assert.equal(focus(air(1.1,.1)),false,'the landing: zooming out');
 assert.equal(focus(air(.95,.3,'executing')),true,'a flip still turning over: held in');
 assert.equal(focus(air(.95,.3,'idle',1)),true,'a grab held on: held in');
 assert.equal(focus(air(1.1,.1,'executing')),false,'but out for the touchdown');
 assert.equal(focus(air(.1,.15)),false,'a hop off the chop');
 assert.equal(trickCamFocus(ride({aerial:{phase:'flight',flightTime:.6,remainingTime:2,wedge:{},trick:{phase:'idle'}}})),undefined);
 assert.equal(focus(ride({aerial:{phase:'launch',flightTime:.4,trick:{phase:'idle'}}})),true,'touchdown not known yet: in once up a moment');
});

test('bails: in as he goes, through the hit on the water, out for the hold-down; a bail over anything else',()=>{
 const bail=(elapsed:number,impactAge:number)=>ride({wipeout:{active:true,elapsed,impactAge},aerial:{phase:'flight',flightTime:.1,remainingTime:1,trick:{phase:'idle'}}});
 assert.deepEqual(trickCamFocus(bail(.02,-1)),{kind:'bail',focus:false});
 assert.equal(focus(bail(.3,-1)),true,'losing it');
 assert.equal(focus(bail(.6,.2)),true,'the splash');
 assert.equal(focus(bail(1,TRICK_CAM.bailTo+.05)),false,'under: the hold-down camera takes it');
 assert.equal(trickCamFocus(ride({wipeout:{active:true,finished:true,elapsed:4,impactAge:3}})),undefined,'back on the board');
});

test('the crash zoom: in fast, out slower; the clock slows with it and comes back with it, never quicker than it was',()=>{
 const z=new TrickCamZoom(),dt=1/60;
 assert.equal(z.timeScale(1),1,'out: real time');
 let t=0;while(z.zoom<.9){z.step(true,dt,'air');t+=dt;assert.ok(t<.4,'a crash zoom');}
 assert.ok(t>.12,`not a cut (${t.toFixed(2)} s)`);
 for(let n=0;n<60;n++)z.step(true,dt);
 assert.ok(Math.abs(z.timeScale(1)-TRICK_CAM.slow)<.01,'all the way in: slow motion');
 assert.equal(z.timeScale(.2),.2,'already slower (a snap\'s hit stop): left as it is');
 assert.equal(z.half,TRICK_CAM.airHalf,'framed for the air it is on');
 z.step(false,.3);assert.ok(z.zoom>.5,`zooms out slower than it went in (${z.zoom.toFixed(2)})`);
 for(let n=0;n<180;n++)z.step(false,dt);
 assert.equal(z.zoom,0);assert.equal(z.timeScale(1),1,'real time again');
 // Paused (no time passing): held.
 z.step(true,.1);const held=z.zoom;z.step(false,0);assert.equal(z.zoom,held);
});

test('off a floater or a closeout turn the fall is at real time at once, the zoom easing out after it',()=>{
 const z=new TrickCamZoom(),dt=1/60;
 for(let n=0;n<60;n++)z.step(true,dt);
 assert.ok(Math.abs(z.timeScale(1)-TRICK_CAM.slow)<.01,'the hit in slow motion');
 let t=0;while(z.timeScale(1)<.95){z.step(false,dt,'turn',true);t+=dt;assert.ok(t<.3,'real time within a moment');}
 assert.ok(z.zoom>.5,`still zoomed in as it falls (${z.zoom.toFixed(2)})`);
 z.step(false,dt,'turn',false);assert.ok(z.timeScale(1)>.95,'landed: the clock stays at real time as the zoom eases out');
 z.step(true,dt);assert.ok(z.timeScale(1)<.95,'the next move\'s middle: slow motion again');
});

test('the lens zooms by its tangent from the filmer\'s to the crash zoom\'s, never wider than the filmer\'s',()=>{
 assert.ok(Math.abs(trickCamLens(12,3,0)-12)<1e-9);assert.ok(Math.abs(trickCamLens(12,3,1)-3)<1e-9);
 const mid=trickCamLens(12,3,.5);assert.ok(mid>3&&mid<7.5,`half way by ratio (${mid.toFixed(2)})`);
 assert.ok(Math.abs(trickCamLens(12,20,1)-12)<1e-9,'a tight frame wider than the filmer\'s: the filmer\'s');
});

function input(h=1,height=4,aspect=16/9):GameCameraInput{
 return {rider:new Vector3(40,2,50),crest:new Vector3(43,height,45),lip:new Vector3(43,height*.9,47),ahead:new Vector3(48,3,49),height,speed:12,course:0,airHeight:0,handedness:h,aspect,fov:48,
  shore:new Vector3(64,5,400),shoulder:new Vector3(54,.1,63),time:20};
}
function project(rig:GameCameraRig,i:GameCameraInput,p:Vector3){
 const c=new PerspectiveCamera(rig.fov,i.aspect,.1,10000);c.position.copy(rig.position);c.up.copy(rig.up);c.lookAt(rig.aim);c.updateMatrixWorld();
 return p.clone().setX(p.x*i.handedness).project(c);
}

test('Extreme trick cam: a filmed view, Jetski angled between moves, crash-zoomed right in on the rider through one',()=>{
 assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value===TRICK_CAM_VIEW&&/^Extreme trick cam/.test(p.label)));
 assert.ok(filmedView(TRICK_CAM_VIEW),'vignette and grain, as Jetski angled');
 for(const h of [-1,1])for(const aspect of [16/9,.55]){
  const angled=new GameCameraRig(),trick=new GameCameraRig(),zoomed=new GameCameraRig();
  angled.update('jetski-angled',input(h,4,aspect),0);trick.update(TRICK_CAM_VIEW,{...input(h,4,aspect),trickZoom:0},0);
  zoomed.update(TRICK_CAM_VIEW,{...input(h,4,aspect),trickZoom:1,trickHalf:TRICK_CAM.half},0);
  assert.deepEqual(trick.position.toArray(),angled.position.toArray(),'between moves: Jetski angled');assert.equal(trick.fov,angled.fov);
  assert.deepEqual(zoomed.position.toArray(),angled.position.toArray(),'the ski stays where it is: the lens zooms');
  assert.ok(zoomed.fov<angled.fov/2.5,`crash-zoomed right in (${angled.fov.toFixed(1)} to ${zoomed.fov.toFixed(1)} degrees)`);
  const i=input(h,4,aspect),mid=project(zoomed,i,i.rider.clone().setY(i.rider.y+.85));
  assert.ok(Math.abs(mid.x)<.15&&Math.abs(mid.y)<.15,`the rider in the middle of the frame (${mid.x.toFixed(2)}, ${mid.y.toFixed(2)})`);
  for(const p of [i.rider.clone(),i.rider.clone().setY(i.rider.y+1.8)]){const q=project(zoomed,i,p);assert.ok(Math.abs(q.x)<.98&&Math.abs(q.y)<.98,'all of him in frame, feet to head');}
 }
});

test('Extreme trick cam in the air: zoomed in on the middle of his turning pose, all of it in frame',()=>{
 for(const h of [-1,1]){
  const i={...input(h),airborne:true,airHeight:3,trickZoom:1,trickHalf:TRICK_CAM.airHalf};i.rider.y+=3;
  i.airBounds=new Box3(i.rider.clone().add(new Vector3(-.9,-.3,-.5)),i.rider.clone().add(new Vector3(.9,1.9,.5)));
  const wide=new GameCameraRig(),r=new GameCameraRig();wide.update(TRICK_CAM_VIEW,{...i,trickZoom:0},0);r.update(TRICK_CAM_VIEW,i,0);
  assert.ok(r.fov<wide.fov/2,`zoomed in on the air (${wide.fov.toFixed(1)} to ${r.fov.toFixed(1)} degrees)`);
  for(let n=0;n<8;n++){
   const b=i.airBounds,q=project(r,i,new Vector3(n&1?b.max.x:b.min.x,n&2?b.max.y:b.min.y,n&4?b.max.z:b.min.z));
   assert.ok(Math.abs(q.x)<.98&&Math.abs(q.y)<.98,`corner ${n} of his pose in frame (${q.x.toFixed(2)}, ${q.y.toFixed(2)})`);
  }
 }
});

test('Extreme trick cam: stands up over a rock between it and the rider (zoomed in, a rock is all the frame would hold)',()=>{
 for(const h of [-1,1]){
  const open=new GameCameraRig(),angled=new GameCameraRig(),rock=new GameCameraRig();
  open.update(TRICK_CAM_VIEW,input(h),0);
  // A rock 6 m high across the middle of the sightline, wherever it falls (the ski stays on the water).
  const mid=(open.position.z+50)/2,seenGround=(_x:number,z:number)=>Math.abs(z-mid)<4?6:undefined;
  angled.update('jetski-angled',{...input(h),seenGround},0);rock.update(TRICK_CAM_VIEW,{...input(h),seenGround,trickZoom:1},0);
  assert.ok(rock.position.y>open.position.y+5,`up over the rock (${open.position.y.toFixed(1)} to ${rock.position.y.toFixed(1)} m)`);
  assert.ok(angled.position.y<open.position.y+.5,'Jetski angled itself stays sat on its ski');
  const R=new Vector3(40*h,2.9,50),P=rock.position,at=(mid-P.z)/(R.z-P.z),y=P.y+(R.y-P.y)*at;
  assert.ok(y>6+1,`its sightline clears the rock (${y.toFixed(2)} m at the rock)`);
 }
});

test('the slow motion runs at 45% (the player: 30% was too much)',()=>{
 assert.equal(TRICK_CAM.slow,.45);
});
