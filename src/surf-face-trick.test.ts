import test from 'node:test';
import assert from 'node:assert/strict';
import {FACE_TRICKS,faceTrickEligible,selectFaceTrick,selectPoseTrick,startFaceTrick,stepFaceTrick,FACE_TRICK_U,type FaceTrickId} from './surf-face-trick';
import {ARC_MOVES,arcMoveDuration,arcMoveRefusal,type ArcMoveId} from './surf-arc-moves';
import {SUPER_STALL_BRAKE} from './surf-dynamics';
import {AIR_TRICKS,isChordAirTrick,type AirTrickId} from './surf-air-tricks';
import {readFileSync} from 'node:fs';
import {createSurfGamepad} from './surf-gamepad';
import {createSurfScoring} from './surf-scoring';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {defaults} from './wave';

// (Face and tube tricks: the user, 12 Oct 2026, "add all the missing tricks".)
const riding=()=>{const m=startDynamicRide(26.125,defaults);Object.assign(m,{u:.205,speed:10,heading:.2,course:.2,velocityAlong:10*Math.cos(.2),velocityAcross:10*Math.sin(.2)});if(m.takeoff)m.takeoff.phase='riding';return m;};
test('each direction picks one face trick',()=>{
 const dirs=(Object.keys(FACE_TRICKS) as FaceTrickId[]).filter(id=>FACE_TRICKS[id].where==='face'&&FACE_TRICKS[id].family==='circle-triangle').map(id=>FACE_TRICKS[id].direction);
 assert.equal(new Set(dirs).size,8);
 assert.equal(selectFaceTrick(0,-1),'hang-ten');assert.equal(selectFaceTrick(-1,0),'head-stand');assert.equal(selectFaceTrick(0,1),'sitter');
 assert.equal(selectFaceTrick(.1,.1),null,'no direction, no trick');
});
test('a face trick starts only trimming on the face, and is a lip-move mode',()=>{
 const m=riding();assert.ok(faceTrickEligible(m));
 assert.ok(startFaceTrick(m,'hang-ten'));assert.equal(m.tailFlair.mode,'face');assert.equal(m.tailFlair.faceTrick,'hang-ten');
 const high=riding();high.u=FACE_TRICK_U[1]+.01;assert.equal(startFaceTrick(high,'sitter'),false,'not up in the lip');
 const air=riding();air.aerial.phase='flight';assert.equal(startFaceTrick(air,'sitter'),false,'not in the air');
});
test('held for its animation, a face trick banks under its own name, and the board keeps riding meanwhile',()=>{
 const m=riding(),score=createSurfScoring(),dt=1/60;let banked:string|undefined;
 m.faceTrickRequest='head-stand';
 for(let i=0;i<Math.ceil(3.4/dt)&&!m.reason;i++){
  stepDynamicRide(m,0,dt,26.125+m.age,defaults,0,0,0,0,0,undefined,{stall:0,armDrag:0});m.faceTrickRequest=null;
  for(const e of score.step(m,dt))if(e.status==='banked')banked=e.name;
 }
 assert.equal(m.reason,'');assert.equal(m.tailFlair.phase,'landed');assert.equal(banked,'Head Stand');
});
test('on the face ○ + △ together is a face trick, not the rail grab or a △ move (unless the chords are off)',()=>{
 const pad={index:0,id:'face',connected:true,mapping:'standard',axes:[0,-1,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===1||i===3,value:i===1||i===3?1:0}))};
 const on=createSurfGamepad({chords:true}).read([pad],true,false);
 assert.deepEqual(on.poseChord?.family,'circle-triangle');assert.equal(on.triangle,0);assert.equal(on.grab,0);
 const off=createSurfGamepad({chords:false}).read([pad],true,false);
 assert.equal(off.poseChord,null);assert.equal(off.triangle,1);assert.equal(off.grab,1);
});
test('in the tube the chords pick tube tricks: ○ + △ the showpieces and stances, ✕ + ○ the drags and cuts',()=>{
 assert.equal(selectPoseTrick('tube','circle-triangle',0,-1),'caveman');assert.equal(selectPoseTrick('tube','circle-triangle',0,1),'coffin');
 assert.equal(selectPoseTrick('tube','cross-circle',-1,0),'one-hand-drag');assert.equal(selectPoseTrick('face','cross-circle',-1,0),null,'✕ + ○ is nothing on the face');
 for(const [where,family] of [['face','circle-triangle'],['tube','circle-triangle'],['tube','cross-circle']] as const){
  const dirs=(Object.keys(FACE_TRICKS) as FaceTrickId[]).filter(id=>FACE_TRICKS[id].where===where&&FACE_TRICKS[id].family===family).map(id=>FACE_TRICKS[id].direction);
  assert.equal(new Set(dirs).size,dirs.length,`${where} ${family}: one trick per direction`);
 }
});
test('a held tube trick lasts while the chord is held in the tube, banking on release only if held long enough',()=>{
 const tube=()=>{const m=riding();m.barrel.inside=true;return m;};
 const run=(seconds:number,inside=true)=>{const m=tube(),f=m.tailFlair;assert.ok(startFaceTrick(m,'two-hand-drag'));
  for(let t=0;t<seconds;t+=1/60){f.time+=1/60;stepFaceTrick(m,f,'two-hand-drag');if(!inside)m.barrel.inside=false;}
  stepFaceTrick(m,f,null);return f.phase;};
 assert.equal(run(1.2),'landed');assert.equal(run(.3),'idle','too short to bank');
 const out=tube(),f=out.tailFlair;startFaceTrick(out,'two-hand-drag');f.time=.8;out.barrel.inside=false;stepFaceTrick(out,f,'two-hand-drag');
 assert.equal(f.phase,'landed','out of the tube, a long enough drag banks');
 const face=riding();assert.equal(startFaceTrick(face,'caveman'),false,'tube tricks need the tube');
});
test('✕ + ○ riding is a tube chord only in the tube (a crouch with the rail grab stays a rail grab on the face)',()=>{
 const pad={index:0,id:'tube',connected:true,mapping:'standard',axes:[-1,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===0||i===1,value:i===0||i===1?1:0}))};
 const inTube=createSurfGamepad({chords:true}).read([pad],true,false,'classic',true);
 assert.equal(inTube.poseChord?.family,'cross-circle');assert.equal(inTube.grab,0);
 const face=createSurfGamepad({chords:true}).read([pad],true,false,'classic',false);
 assert.equal(face.poseChord,null);assert.equal(face.grab,1);
});

// (□ + △ riding: the user, Oct 18 2026, KSPS's moves STAB never had.)
const step=(m:ReturnType<typeof riding>,seconds:number,each?:()=>void)=>{const dt=1/60;for(let i=0;i<Math.round(seconds/dt)&&!m.reason;i++){stepDynamicRide(m,0,dt,26.125+m.age,defaults,0,0,0,0,0,undefined,{stall:0,armDrag:0});each?.();}};
test('□ + △ riding picks the turn moves and the Chop Hop on the face, the Super Stall anywhere in the tube',()=>{
 assert.equal(selectPoseTrick('face','square-triangle',0,-1),'tail-chuck');assert.equal(selectPoseTrick('face','square-triangle',1,-1),'layback-slide');
 assert.equal(selectPoseTrick('face','square-triangle',1,0),'chop-hop');assert.equal(selectPoseTrick('face','square-triangle',1,1),'gouge');
 assert.equal(selectPoseTrick('face','square-triangle',-1,0),'revert-cutback');assert.equal(selectPoseTrick('face','square-triangle',-1,1),'rebound');
 assert.equal(selectPoseTrick('tube','square-triangle',0,0),'super-stall','no direction needed');assert.equal(selectPoseTrick('tube','square-triangle',-1,1),'super-stall');
 const dirs=(Object.keys(FACE_TRICKS) as FaceTrickId[]).filter(id=>FACE_TRICKS[id].where==='face'&&FACE_TRICKS[id].family==='square-triangle').map(id=>FACE_TRICKS[id].direction);
 assert.equal(new Set(dirs).size,dirs.length,'one move per direction');
 for(const id of Object.keys(ARC_MOVES) as ArcMoveId[])assert.ok(Math.abs(FACE_TRICKS[id].duration-arcMoveDuration(id))<1e-9,`${id}: the clip runs the whole move`);
});
test('riding, □ + △ on the pad is a move chord: no power turn, no △ move with it; in the air it stays the exits',()=>{
 const pad={index:0,id:'moves',connected:true,mapping:'standard',axes:[1,1,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===2||i===3,value:i===2||i===3?1:0}))};
 const riding=createSurfGamepad({chords:true}).read([pad],true,false);
 assert.equal(riding.poseChord?.family,'square-triangle');assert.equal(riding.power,0);assert.equal(riding.triangle,0);
 const air=createSurfGamepad({chords:true}).read([pad],true,true);
 assert.equal(air.poseChord,null);assert.equal(air.trick.id,'flapper','□ + △ ↘ in the air: an exit');
});
test('each turn move owns the board through its legs, the top-turn way round, and hands the ride back',()=>{
 const expect:Record<ArcMoveId,[number,number]>={gouge:[.6,1.2],'revert-cutback':[6.2,7.1],rebound:[6.7,7.8],'tail-chuck':[2.2,3.4],'layback-slide':[2.0,3.0]};
 for(const id of Object.keys(ARC_MOVES) as ArcMoveId[]){
  const m=riding();
  if(ARC_MOVES[id].from==='lip')Object.assign(m,{u:.228,heading:1.1,course:1.1,velocityAlong:11*Math.cos(1.1),velocityAcross:11*Math.sin(1.1),speed:11});
  if(ARC_MOVES[id].from==='cutback')Object.assign(m,{x:60});
  const why=arcMoveRefusal(m,id,26.125+m.age,defaults);
  if(why!==undefined){assert.ok(ARC_MOVES[id].from==='cutback',`${id} refused: ${why}`);continue;}
  let turned=0,last=m.heading;
  m.faceTrickRequest=id;
  step(m,arcMoveDuration(id)+.1,()=>{const d=Math.atan2(Math.sin(m.heading-last),Math.cos(m.heading-last));if(m.tailFlair.mode==='arc'&&m.tailFlair.phase==='pivot')turned-=d;last=m.heading;m.faceTrickRequest=null;});
  assert.equal(m.reason,'',id);assert.equal(m.tailFlair.mode,'arc',id);assert.equal(m.tailFlair.phase,'landed',`${id} ends`);
  assert.ok(turned>expect[id][0]&&turned<expect[id][1],`${id} turned ${turned.toFixed(2)} rad the top-turn way`);
 }
});
test('a turn move banks as itself, graded by its own band',()=>{
 const m=riding(),score=createSurfScoring();let banked:{name:string;maneuver?:string}|undefined;
 m.faceTrickRequest='gouge';
 step(m,1.4,()=>{for(const e of score.step(m,1/60))if(e.status==='banked')banked=e;m.faceTrickRequest=null;});
 assert.equal(banked?.name,'Gouge');assert.equal(banked?.maneuver,'gouge');
});
test('a turn move waits for where it can go: the lip moves need the lip, none in the tube or the air',()=>{
 const low=riding();assert.equal(arcMoveRefusal(low,'tail-chuck',26.125,defaults),'not up at the lip');
 const tube=riding();tube.barrel.inside=true;assert.equal(arcMoveRefusal(tube,'gouge',26.125,defaults),'in the tube');
 const air=riding();air.aerial.phase='flight';assert.equal(startFaceTrick(air,'gouge',26.125,defaults),false);
});
test('the Super Stall brakes him harder than the tube stall, held in the tube',()=>{
 const run=(trick:boolean)=>{const m=riding();m.barrel.inside=true;Object.assign(m,{speed:12,velocityAlong:12,velocityAcross:0,heading:0,course:0});
  if(trick)assert.ok(startFaceTrick(m,'super-stall'));
  const dt=1/60;for(let i=0;i<30;i++){if(trick)m.faceTrickRequest='super-stall';m.barrel.inside=true;stepDynamicRide(m,0,dt,26.125+m.age,defaults,0,0,0,0,0,undefined,{stall:trick?0:1,armDrag:0});}
  return Math.hypot(m.velocityAlong,m.velocityAcross);};
 assert.ok(SUPER_STALL_BRAKE>0);assert.ok(run(true)<run(false),'slower than the plain stall');
});
test('every chord trick has STAB\'s own clip in the shipped pack, frontside and the backside ones it names',()=>{
 const names=new Set((JSON.parse(readFileSync(new URL('../public/assets/surfer-tricks/clips.json',import.meta.url),'utf8')).clips as {name:string}[]).map(c=>c.name));
 for(const id of (Object.keys(AIR_TRICKS) as AirTrickId[]).filter(isChordAirTrick))assert.ok(names.has('AirTrick_'+id),'AirTrick_'+id);
 for(const id of Object.keys(FACE_TRICKS) as FaceTrickId[])assert.ok(names.has('FaceTrick_'+id),'FaceTrick_'+id);
 for(const id of [...Object.keys(ARC_MOVES),'super-stall'])assert.ok(names.has(`FaceTrick_${id}_bs`),`FaceTrick_${id}_bs`);
 for(const n of names)assert.match(n,/^(AirTrick|FaceTrick)_[a-z-]+(_bs)?$/);
});
