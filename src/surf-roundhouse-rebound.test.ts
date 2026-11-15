import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {peelPosition,ridingDefaults,waveLifecycle} from './wave';
import {setRidePace} from './ride-pace';
import {backsideRebound,createTailFlair} from './surf-tail-flair';
import {snapReleaseRail,snapReleaseStand,snapReleaseTop} from './surf-frontside-snap';
import {lipMoveFrame} from './surf-backside-reo-frame';
import {faceContact} from './surf-contact';
import {createSurfScoring,scoreTailFlair} from './surf-scoring';

// The roundhouse rebound (the player, Oct 2026): carved round to the curl and
// back up into the lip, a backside rider is facing the wave, so the hit off it
// is a frontside re-entry (heels, chest to the lip) that closes the figure 8,
// never a backside re-entry or fin blast.
const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
type Button='square'|'triangle';

/** A freestyle roundhouse: a Square power carve the top-turn way round to
 * pointing back at the curl, then steered up into the lip at `climb`
 * (heading, past vertical toward the curl), the button pressed on the way up. */
function roundhouse(backside:boolean,button:Button,climb:number){
 setRidePace('tight');
 try{
  const m=startDynamicRide(t,s),h=.25,scoring=createSurfScoring(),names:string[]=[];
  m.x=peelPosition(waveLifecycle(t,s).peelTime,s)+20;
  Object.assign(m,{u:.222,heading:h,course:h,speed:12,velocityAlong:12*Math.cos(h),velocityAcross:12*Math.sin(h),backside});
  let carving=true,arc=0,move:{mode?:string;yawDir?:number;name:string}|undefined;
  for(let i=0;i<4*120&&!m.reason;i++){
   if(carving&&Math.cos(m.heading)<-.9)carving=false;
   const rail=carving?-1:Math.max(-1,Math.min(1,wrap(climb-m.heading)*3-m.yawRate*.4));
   m.square=carving;m.triangle=!carving&&button==='triangle';
   m.squareBuffer=!carving&&button==='square'&&m.u>.2?.3:0;
   const before=m.heading,id=m.tailFlair.id;
   stepDynamicRide(m,rail,dt,t+m.age,s,0,0,carving?1:0);m.backside=backside;
   if(carving)arc+=wrap(m.heading-before);
   if(m.tailFlair.id!==id&&!move)move={mode:m.tailFlair.mode,yawDir:m.tailFlair.yawDir,name:scoreTailFlair(m.tailFlair).name};
   for(const e of scoring.step(m,dt,1))names.push(e.name);
  }
  return {m,move,names,arc};
 }finally{setRidePace('classic');}
}

/** At the lip, climbing at `heading`, the button held: the lip move from there to riding out. `roundhouse`: a backside
 * rider who carved round to the curl to get there (the rebound); without it the hit is backside whatever the heading. */
function hit(backside:boolean,button:Button,heading:number,roundhouse=false){
 setRidePace('tight');
 try{
  const m=startDynamicRide(t,s);m.x=peelPosition(waveLifecycle(t,s).peelTime,s)+20;
  Object.assign(m,{u:.24,heading,course:heading,speed:13,velocityAlong:13*Math.cos(heading),velocityAcross:13*Math.sin(heading),backside,roundhouse});
  const path:{phase:string;heading:number;u:number;along:number;across:number;bank:number}[]=[];
  for(let i=0;i<2.5*120&&!m.reason;i++){
   m.square=button==='square';m.triangle=button==='triangle';
   stepDynamicRide(m,0,dt,t+m.age,s);m.backside=backside;
   const f=m.tailFlair;
   if(f.mode==='release'&&f.phase!=='idle')path.push({phase:f.phase,heading:m.heading,u:m.u,along:m.velocityAlong,across:m.velocityAcross,bank:m.bank});
   if(f.phase==='landed')break;
  }
  return {m,path};
 }finally{setRidePace('classic');}
}

test('the rebound is only a backside rider pointing back at the curl past vertical',()=>{
 assert.equal(backsideRebound({backside:true,heading:2,roundhouse:true}),true);
 assert.equal(backsideRebound({backside:true,heading:-2.6,roundhouse:true}),true,'whichever way the angle is wrapped');
 assert.equal(backsideRebound({backside:true,heading:2}),false,'past 12 o\'clock without a roundhouse it is still a backside hit');
 assert.equal(backsideRebound({backside:true,heading:1.45}),false,'near vertical it is still a backside hit');
 assert.equal(backsideRebound({backside:true,heading:.6}),false,'climbing down the line it is still a backside hit');
 assert.equal(backsideRebound({backside:false,heading:2}),false,'frontside riders already hit it frontside');
});

test('out of a freestyle roundhouse, a backside rider rebounds off the lip frontside, never backside',()=>{
 for(const button of ['square','triangle'] as const)for(const climb of [1.9,2.2]){
  const label=`${button}, climbing at ${climb}`;
  const back=roundhouse(true,button,climb),front=roundhouse(false,button,climb);
  assert.ok(back.arc<-2.6,`${label}: carved round past 150 deg to the curl (${back.arc.toFixed(2)})`);
  assert.equal(back.move?.mode,'release',`${label}: the frontside lip move, not the backside reo`);
  assert.equal(back.move?.yawDir,1,`${label}: turning the other way round from a backside hit`);
  assert.match(back.move!.name,/^Frontside /,label);
  assert.ok(!back.names.some(n=>/^Backside (re-entry|fin blast)/.test(n)),`${label}: ${back.names.join(', ')}`);
  // A frontside rider's rebound was already right: the ordinary frontside hit.
  assert.equal(front.move?.mode,'release',label);assert.equal(front.move?.yawDir,-1,label);
  assert.equal(front.move!.name,back.move!.name,`${label}: both stances rebound with the same move`);
 }
});

test('the rebound turns on round through pointing at the curl and comes down aimed down the line',()=>{
 for(const button of ['square','triangle'] as const)for(const heading of [1.8,2,2.2]){
  const label=`${button} from ${heading}`,{m,path}=hit(true,button,heading,true);
  assert.equal(m.reason,'',`${label}: rides it out`);
  assert.equal(path.at(-1)?.phase,'landed',label);
  const turning=path.filter(p=>p.phase==='pivot'||p.phase==='slide');
  for(let i=1;i<turning.length;i++)assert.ok(wrap(turning[i].heading-turning[i-1].heading)>=-1e-9,`${label}: one way round, the heels`);
  assert.ok(turning.some(p=>Math.cos(p.heading)<-.95),`${label}: through pointing along the lip at the curl`);
  const out=path.at(-1)!;
  if(button==='square'){
   // The re-entry: straight back down the face, aimed down the line, as the frontside rider's does.
   const front=hit(false,'square',heading).path.at(-1)!;
   assert.ok(out.across<0&&out.along>0,`${label}: down the face toward the shoulder`);
   assert.ok(Math.abs(wrap(out.heading-front.heading))<1e-6,`${label}: the same exit as the frontside rebound`);
  }else assert.ok(Math.cos(out.heading)>.9,`${label}: the tail released round, riding on down the line (${out.heading.toFixed(2)})`);
 }
});

test('the rebound is the frontside move reflected along the line',()=>{
 for(const heading of [1.8,2.2]){
  // Through the snap and the hang (the pivot), the same climb, travel and rail: the frontside snap turns in one swing on
  // round past straight down, the rebound keeps its whole release, round to down the line (surf-frontside-snap.ts).
  // Up to the top of the face for the hit (the first ~.14 s at 120 Hz): the same climb, on the other rail. Past it the
  // frontside snap pivots hung in the lip as long as Triangle holds (its gauge) and the rebound keeps its snap, hang and
  // whole release.
  const back=hit(true,'triangle',heading,true).path.filter(p=>p.phase==='pivot').slice(0,16),front=hit(false,'triangle',Math.PI-heading).path.filter(p=>p.phase==='pivot').slice(0,16);
  assert.equal(back.length,front.length);
  for(let i=0;i<back.length;i++){
   assert.ok(Math.abs(back[i].u-front[i].u)<1e-4,'the same height on the face');assert.ok(Math.abs(back[i].bank+front[i].bank)<1e-9,'on the other rail of the board');
  }
  // The re-entry too, up to the hit (along the crest): past it each swings on round to its own exit, the rebound's
  // aimed down the line as the frontside one's is (the frontside re-entry's swing runs on down in its pivot, Oct 2026).
  const reBack=hit(true,'square',heading,true).path,reFront=hit(false,'square',Math.PI-heading).path;
  for(const [i,p] of reBack.entries())if(p.phase==='pivot'&&reFront[i]?.heading>=0)assert.ok(Math.abs(wrap(p.heading-(Math.PI-reFront[i].heading)))<1e-9);
 }
});

test('its board frame is the frontside frame reflected: nose and deck mirrored, the other edge set',()=>{
 const axis=(q:Quaternion,v:[number,number,number])=>new Vector3(...v).applyQuaternion(q);
 for(const u of [.22,.24])for(const heading of [1.8,2.4,3,-2.6])for(const phase of ['pivot','slide','reentry'] as const)for(const time of [.05,.15,.25]){
  const c=faceContact(60,u,t,s),along=c.along.clone().normalize(),reflect=(v:Vector3)=>v.clone().addScaledVector(along,-2*v.dot(along));
  const front={...createTailFlair(),mode:'release' as const,phase,time,slideTime:time,yawDir:-1,heading:Math.PI-heading},back={...front,yawDir:1,heading};
  const frame=(f:typeof front)=>lipMoveFrame(c,f,t,s,undefined,snapReleaseRail(f),snapReleaseTop(f),snapReleaseStand(f)).orientation;
  const a=frame(front),b=frame(back);
  // Within the real lip's own unevenness along the line (the hull-clearance solve samples it).
  assert.ok(axis(b,[1,0,0]).distanceTo(reflect(axis(a,[1,0,0])))<.1,'nose');
  assert.ok(axis(b,[0,1,0]).distanceTo(reflect(axis(a,[0,1,0])))<.1,'deck: the rail rolled the reflected way');
 }
});

test('a backside rider climbing into the lip past 12 o\'clock (no roundhouse) gets the backside snap and re-entry, never the frontside ones',()=>{
 // (User, Oct 2026: "the surfer can go past twelve oclock and still bring the turn to be a very high risk backside
 // snap/re-entry... it shouldnt be converted into a frontside turn if the surfer is on their backside ever".)
 for(const heading of [1.62,1.85,2.1]){
  const snap=hit(true,'triangle',heading).m.tailFlair,reentry=hit(true,'square',heading).m.tailFlair;
  assert.equal(snap.mode,'reo',`Triangle at ${heading}: the backside snap (reo), not ${snap.mode}`);
  assert.equal(snap.yawDir,-1,`Triangle at ${heading}: turning the backside way round`);
  assert.equal(reentry.mode,'release',`Square at ${heading}: the re-entry`);
  assert.equal(reentry.backside,true,`Square at ${heading}: the backside re-entry`);
  assert.match(scoreTailFlair(reentry).name,/^Backside /,`Square at ${heading}`);
 }
});
