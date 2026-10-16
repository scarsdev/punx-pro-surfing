import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {setRidePace} from './ride-pace';
import {SNAP_RELEASE,SNAP_RELEASE_PIVOT,REENTRY_PIVOT,FRONTSIDE_REENTRY,FRONTSIDE_SNAP_CLIP,FRONTSIDE_SNAP_DROP_CLIP,snapReleaseClip,snapReleaseMoveClip,snapReleasePathU,snapReleaseSwing,snapReleaseTopU} from './surf-frontside-snap';
import {sampleTravellingWave} from './wave';
import {faceContact} from './surf-contact';
import {createSurfScoring} from './surf-scoring';
import {readFileSync} from 'node:fs';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Climb steeply toward the lip, frontside, and steer by `steer(m)` (rail, + into the face). */
/** With `triangle` held it is the snap to tail release; with `square` instead, the frontside re-entry. */
/** `squareHold`: Square held only this long (s) from the move's start, then let go (the frontside re-entry's gauge);
 * `triangleHold` likewise Triangle (the snap's gauge; .4 s, perfect, by default). */
function ride(steer:(m:DynamicRide)=>number,o:{heading?:number;u?:number;seconds?:number;backside?:boolean;triangle?:boolean;square?:boolean;squareHold?:number;triangleHold?:number;before?:(m:DynamicRide)=>void}={}){
 setRidePace('tight');
 try{
  const m=startDynamicRide(t,s),h=o.heading??1.45,scoring=createSurfScoring(),backside=o.backside??false;
  Object.assign(m,{u:o.u??.235,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),backside});o.before?.(m);
  const r={m,headings:[] as {age:number;heading:number;phase:string;x:number;u:number;clip?:string;clipTime:number}[],start:NaN,maxExtra:0,landed:undefined as undefined|{heading:number;along:number;across:number;speed:number;age:number;reason:string},names:[] as string[],peak:NaN};
  for(let i=0;i<(o.seconds??2.5)*120&&!m.reason;i++){
   m.triangle=o.triangle??true;m.square=o.square??false;
   if(o.squareHold!==undefined&&!Number.isNaN(r.start))m.square=m.age-r.start<o.squareHold;
   // (The snap's Triangle let go after `triangleHold` s, perfect by default: held on it would be a Lame.)
   if((o.triangle??true)&&!Number.isNaN(r.start))m.triangle=m.age-r.start<(o.triangleHold??.4);
   stepDynamicRide(m,steer(m),dt,t+m.age,s);m.backside=backside;const f=m.tailFlair;
   if(f.mode==='release'&&f.phase!=='idle'){
    if(Number.isNaN(r.start))r.start=m.age;
    r.peak=f.peakU??NaN;
    r.headings.push({age:m.age-r.start,heading:m.heading,phase:f.phase,x:m.x,u:m.u,clip:snapReleaseMoveClip(f),clipTime:snapReleaseClip(f).time});r.maxExtra=Math.max(r.maxExtra,f.extra??0);
    if(f.phase==='landed'&&!r.landed)r.landed={heading:m.heading,along:m.velocityAlong,across:m.velocityAcross,speed:m.speed,age:m.age-r.start,reason:m.reason};
   }
   for(const e of scoring.step(m,dt,1))r.names.push(e.name);
  }
  return r;
 }finally{setRidePace('classic');}
}
const flick=(m:DynamicRide)=>m.tailFlair.mode==='release'?0:m.u>=.245?-1:0;
const hold=(m:DynamicRide)=>m.tailFlair.mode==='release'?(m.tailFlair.phase==='pivot'||m.tailFlair.phase==='slide'?-1:0):m.u>=.245?-1:0;

test('frontside, near vertical just under the lip, a flick into the top turn is the snap to tail release',()=>{
 const r=ride(flick);
 assert.ok(!Number.isNaN(r.start),'it starts');assert.equal(r.landed?.reason,'','rides it out');
 assert.ok(r.headings[0].u<.262,'just under the lip, not up in it');
 const back=ride(flick,{backside:true});
 assert.notEqual(back.m.tailFlair.mode,'release','backside it is the reo');
 // Triangle at the lip is the trigger on its own: no steer needed.
 const pressed=ride(()=>0,{triangle:true});
 assert.ok(!Number.isNaN(pressed.start)&&pressed.m.tailFlair.release===true,'Triangle alone at the lip throws the snap to tail release');
 assert.ok(Number.isNaN(ride(()=>0,{triangle:false}).start),'no button and no steer: no lip move');
});

// The board's path tracked off the player's clip (surf-frontside-snap.ts SNAP_RELEASE).
/** The move's headings unwrapped (pivot to the fins grabbing; after that the ride's own steering). */
const unwrap=(hs:{heading:number;phase:string}[])=>{const move=hs.filter(h=>h.phase!=='landed'),out=[move[0].heading];for(let i=1;i<move.length;i++)out.push(out[i-1]+wrap(move[i].heading-move[i-1].heading));return out;};
// (user, Oct 2026: "it doesnt look right and isnt great functionality for down the line combo surfing. can we chop off the
// part that propels the surfer back to the barrel direction and just keep the first half of the move?")
// Then (user, Oct 2026): "if going up the face is 12 oclock the baord after the snap finishes at 7-8 oclock but the nose
// should be pointing more towards 4-5 oclock from a good snap fully exerting the tail into the lip as the surfer pivots in
// the lip". (12 up the face, 9 along the crest, 6 straight down, 3 back at the curl.)
const clock=(heading:number)=>((9+heading/(Math.PI/6))%12+12)%12;
test('thrown 12 -> 9 o\'clock, pivoted on to 4-5 o\'clock in the lip, then down the face: never back toward the curl',()=>{
 const r=ride(flick),turning=r.headings.filter(h=>h.phase==='pivot'||h.phase==='slide'),raw=unwrap(turning);
 for(let i=1;i<raw.length;i++)assert.ok(raw[i]-raw[i-1]<=1e-9,'the top-turn way all through the snap and pivot');
 const along=r.headings.find(h=>h.heading<=0)!;
 assert.ok(Math.abs(along.age-SNAP_RELEASE.snap)<.03,`along the crest (9 o'clock) at the hit, ~.2 s in (${along.age.toFixed(2)} s)`);
 const pivoted=clock(turning.at(-1)!.heading);
 assert.ok(pivoted>=4&&pivoted<=5,`the nose pivoted round to 4-5 o'clock (${pivoted.toFixed(1)})`);
 const turned=raw[0]-raw[raw.length-1];
 assert.ok(turned>Math.PI*1.05&&turned<Math.PI*1.35,`~200 deg through the snap, not the old ~280 (${(turned*180/Math.PI).toFixed(0)})`);
 // The fins grab: back round toward straight down, the way the next bottom turn goes, and he drives down the face.
 const regrab=r.headings.filter(h=>h.phase==='reentry');
 for(let i=1;i<regrab.length;i++)assert.ok(wrap(regrab[i].heading-regrab[i-1].heading)>=-1e-9,'coming back round the bottom-turn way');
 const out=clock(r.landed!.heading);assert.ok(out>5.5&&out<6.5,`riding out straight down the face (${out.toFixed(1)} o'clock)`);
 const hitX=r.headings.find(h=>h.heading<=0)!.x;
 assert.ok(r.headings.every(h=>h.x>hitX-.3),'never travelling back toward the curl');
 const pushed=ride(hold),praw=unwrap(pushed.headings.filter(h=>h.phase==='pivot'||h.phase==='slide'));
 assert.ok(Math.abs((praw[0]-praw[praw.length-1])-turned)<.05,'the push no longer takes it on round');
});

test('hit at the top of the face, hung at the apex of the lip while it pivots, then he drops down the face',()=>{
 for(const steer of [flick,hold]){
  const r=ride(steer),snap=r.headings.filter(h=>h.phase==='pivot'),release=r.headings.filter(h=>h.phase==='slide'),regrab=r.headings.filter(h=>h.phase==='reentry');
  const hit=snap.find(h=>h.age>=SNAP_RELEASE.snap)!;
  assert.ok(Math.abs(hit.u-r.peak)<.004,`up at the top of the standing face for the hit (${hit.u.toFixed(3)} vs ${r.peak.toFixed(3)})`);
  // Hung at the apex of the lip while it pivots: sinking only a little (SNAP_RELEASE.hangSink), not pushed down the face.
  const apex=snap.filter(h=>h.age>=SNAP_RELEASE.snap);
  assert.ok(apex.every(h=>h.u>hit.u-.012),`hung at the apex through the pivot (lowest ${Math.min(...apex.map(h=>h.u)).toFixed(3)} vs ${hit.u.toFixed(3)})`);
  assert.ok(Math.abs(snap.at(-1)!.x-hit.x)<.3,'hardly moving along the line: projection all but halted');
  assert.ok(release.at(-1)!.u<snap.at(-1)!.u-.02,'then he drops down the face');
  const drift=Math.max(...release.map(h=>Math.abs(h.x-release[0].x)));
  assert.ok(drift<1,`pivoting in the lip, hardly moving along the line (${drift.toFixed(2)} m)`);
  assert.ok(release.at(-1)!.age-release[0].age<.5,'the tail is only loose for a moment');
  assert.ok(regrab.every((h,i)=>i===0||wrap(h.heading-regrab[i-1].heading)>=-1e-9),'the fins grab and it comes round to down the face, the bottom-turn way');
  assert.ok(r.landed&&r.landed.across<0&&r.landed.along>-.5,'riding out down the face, not back toward the curl: ready to bottom turn');
  assert.ok(r.landed!.speed>10,`projection back up (${r.landed!.speed.toFixed(1)} m/s)`);
  assert.equal(r.landed!.reason,'');
 }
});

test('the fall follows the clip in shares of the face height, whatever the wave',()=>{
 for(const x of [0,10,20]){
  const top=snapReleaseTopU(x,t,s,.22),path=snapReleasePathU(x,t,s,top),y=(u:number)=>faceContact(x,u,t,s).position.y,h=(u:number)=>(y(u)-y(1/7))/(y(2/7)-y(1/7));
  assert.ok(faceContact(x,top,t,s).normal.y>=SNAP_RELEASE.overhang-1e-9,'the top is not on the curling lip');
  path.forEach((u,i)=>assert.ok(Math.abs(h(top)-h(u)-SNAP_RELEASE.fall[i])<.04,`x ${x}: ${SNAP_RELEASE.fall[i]} of the face below the top (${(h(top)-h(u)).toFixed(2)})`));
 }
});

// The player's mapping (Oct 6): the re-entry is on Square (it was steering in with no button, which
// blocked airs off the lip).
test('with Square (not Triangle) the same lip hit is the frontside re-entry: straight back down the face, ready to link',()=>{
 const r=ride(flick,{triangle:false,square:true,squareHold:.35}),hs=r.headings.filter(h=>h.phase!=='landed');
 assert.ok(!Number.isNaN(r.start),'it starts');assert.equal(r.landed?.reason,'');
 // The hit: along the crest, up at the top of the face (or a touch above it, the tail going through the lip).
 const hit=hs.find(h=>h.heading<=0)!;
 assert.ok(hit.u>=r.peak-.004&&Math.abs(hit.heading)<.15,`the hit: up at the top of the face, along the crest (u ${hit.u.toFixed(3)}, peak ${r.peak.toFixed(3)})`);
 const raw=unwrap(r.headings);for(let i=1;i<raw.length;i++)assert.ok(raw[i]-raw[i-1]<=1e-9,'the top-turn way only');
 const lowest=Math.min(...raw);
 assert.ok(lowest>=-Math.PI/2+SNAP_RELEASE.reo.exitLine-.02,`no tail release past straight down (${lowest.toFixed(2)})`);
 const drop=r.headings.filter(h=>h.phase==='reentry');
 assert.ok(drop.every(h=>Math.abs(wrap(h.heading-drop[0].heading))<.02),'no more rotation once off the lip');
 assert.ok(r.landed!.across<0&&r.landed!.along>0,`drives off down the face toward the line (${r.landed!.heading.toFixed(2)})`);
 assert.ok(r.landed!.speed>10,`with speed to link the next move (${r.landed!.speed.toFixed(1)} m/s)`);
 assert.ok(r.names.includes('Frontside re-entry'));
 assert.ok(!r.names.includes('Frontside snap to tail release'));
});

test('the trick feed names the release',()=>{
 assert.ok(ride(hold).names.includes('Frontside snap to tail release'));
});

test('swing and clip timeline are continuous',()=>{
 assert.equal(snapReleaseSwing(0),0);assert.ok(Math.abs(snapReleaseSwing(1)-1)<1e-12);
 for(let g=0;g<1;g+=.01)assert.ok(snapReleaseSwing(g+.01)>=snapReleaseSwing(g));
 const f={phase:'pivot',time:SNAP_RELEASE_PIVOT,slideTime:0,extra:0,pushMax:0} as Parameters<typeof snapReleaseClip>[0];
 assert.deepEqual(snapReleaseClip(f),snapReleaseClip({...f,phase:'slide',time:0}));
 assert.deepEqual(snapReleaseClip({...f,phase:'slide',slideTime:SNAP_RELEASE.drop}),snapReleaseClip({...f,phase:'reentry',time:0}));
});

test('hit from up in the lip already, it never climbs past the crest line',()=>{
 const r=ride(m=>m.tailFlair.mode==='release'?0:-1,{u:.283,heading:1.5});
 assert.ok(!Number.isNaN(r.start),'it starts');
 assert.ok(Math.max(...r.headings.map(h=>h.u))<=.284,`stays under the crest (${Math.max(...r.headings.map(h=>h.u)).toFixed(3)})`);
});

// (user, Oct 2026: "the move isnt pushing the tail into and through the top of the lip it does more of a one-two; nose
// high-then-back down"; "if the tail (rear 25% of the board) breaches the top of the wave thats even better"; "staying
// centred over the board ready to complete the move and go into the next bottom turn with momentum".)
test('the frontside re-entry is one swing: the tail goes up through the top of the lip as the nose comes down, then he rolls down with speed',()=>{
 const r=ride(flick,{triangle:false,square:true,squareHold:.35}),L=1.8,exit=-Math.PI/2+FRONTSIDE_REENTRY.exitLine;
 assert.equal(r.landed?.reason,'');
 // One continuous swing: from the climb to the nose down, never stalling at the crest (the old hang).
 const swing=r.headings.filter(h=>h.phase==='pivot'&&h.age<=FRONTSIDE_REENTRY.swing+dt);
 const turned=swing.findIndex(h=>h.heading<=exit+.01);
 assert.ok(turned>0,'comes round to the nose pointing down the face within the swing');
 for(let i=2;i<turned;i++){const rate=(swing[i-1].heading-swing[i].heading)/dt;assert.ok(rate>1.2,`still turning at ${swing[i].age.toFixed(2)} s (${rate.toFixed(1)} rad/s)`);}
 // The tail through the top: with the nose down the board's rear quarter stands clear above the top of the wave.
 let best=-Infinity;
 for(const h of r.headings.filter(h=>h.phase==='pivot'&&h.heading<=exit+.05)){
  const time=t+r.start+h.age,c=faceContact(h.x,h.u,time,s);
  const fwd=c.along.clone().multiplyScalar(Math.cos(h.heading)).addScaledVector(c.across,Math.sin(h.heading));
  let top=-Infinity;for(let u=.12;u<=.5;u+=.004)top=Math.max(top,sampleTravellingWave(h.x,u,time,s)[1]);
  best=Math.max(best,c.position.clone().addScaledVector(fwd,-L/4).y-top);
 }
 assert.ok(best>0,`the board's rear quarter breaks through the top of the wave (${best.toFixed(2)} m)`);
 // Then he rolls back down from the crest, faster and faster, with no more rotation.
 const drop=r.headings.filter(h=>h.phase==='slide');
 for(let i=1;i<drop.length;i++)assert.ok(drop[i].u<=drop[i-1].u+1e-9,'rolling down the face');
 assert.ok(r.landed!.speed>10,`into the next bottom turn with speed (${r.landed!.speed.toFixed(1)} m/s)`);
 assert.ok(REENTRY_PIVOT>FRONTSIDE_REENTRY.swing,'hung a beat with the tail in the lip');
});

test('the backside re-entry and the snap to tail release keep their own timing (only the frontside re-entry changed)',()=>{
 // (user, Oct 2026: "backside was already perfect".) Backside, Square: the snap and the hang as before, along the crest at the snap.
 const back=ride(flick,{triangle:false,square:true,backside:true}),hit=back.headings.find(h=>h.age>=SNAP_RELEASE.snap)!;
 assert.ok(Math.abs(hit.heading)<.12&&Math.abs(hit.u-back.peak)<.004,'backside: the same hit at the top of the face, along the crest, at the snap');
 assert.ok(back.headings.some(h=>h.phase==='slide'&&h.age>=SNAP_RELEASE_PIVOT-dt),'backside: its pivot lasts the snap and the hang');
});

// (user, Oct 2026: "give it some variance by holding SQUARE button too short or too long"; "the board should tweak above
// the lip less and more as per button hold time"; held past the last sloppy, a Lame.)
test('the frontside re-entry\'s Square hold: graded tap to Lame, the tail further out the top the longer it is held',()=>{
 const L=1.8,exit=-Math.PI/2+FRONTSIDE_REENTRY.exitLine;
 const tail=(hold:number)=>{
  const r=ride(flick,{triangle:false,square:true,squareHold:hold});let best=-Infinity;
  for(const h of r.headings.filter(h=>h.phase==='pivot'&&h.heading<=exit+.05)){
   const time=t+r.start+h.age,c=faceContact(h.x,h.u,time,s),fwd=c.along.clone().multiplyScalar(Math.cos(h.heading)).addScaledVector(c.across,Math.sin(h.heading));
   let top=-Infinity;for(let u=.12;u<=.5;u+=.004)top=Math.max(top,sampleTravellingWave(h.x,u,time,s)[1]);
   // How much of the board is out above the top of the wave (share of its length).
   let out=0;for(let k=0;k<=20;k++)if(c.position.clone().addScaledVector(fwd,L*(k/20-.5)).y>top)out++;
   best=Math.max(best,out/21);
  }
  return {r,best,timing:r.m.tailFlair.timing,speed:r.landed?.speed??0};
 };
 const tap=tail(.05),perfect=tail(.35),long=tail(.6),lame=tail(2);
 assert.equal(tap.timing,'sloppy');assert.equal(perfect.timing,'perfect');assert.equal(long.timing,'sloppy');assert.equal(lame.timing,'lame');
 assert.equal(tail(.22).timing,'good');assert.equal(tail(.47).timing,'good');
 assert.ok(perfect.best>=.25,`held to perfect its rear quarter is out the top (${Math.round(perfect.best*100)}% of the board)`);
 assert.ok(tap.best<perfect.best-.1,`a tap leaves less of it out (${Math.round(tap.best*100)}% vs ${Math.round(perfect.best*100)}%)`);
 assert.ok(long.best>perfect.best+.04,`held long more of it goes out the top (${Math.round(long.best*100)}%)`);
 assert.ok(perfect.speed>10&&lame.speed<perfect.speed*.75,`a Lame comes out slow (${lame.speed.toFixed(1)} vs ${perfect.speed.toFixed(1)} m/s)`);
});

// (user, Oct 2026: "feel like the rentry gauge isnt showing itself quick enough as the re-entry is a much shorter held
// button move"; then "the re-entry gauge rarely shows even if i hold square it doesnt show".) Pressed low on the climb,
// the gauge is up from the press and the hold counts from it; a tap let go on the way up still shows its result.
/** Climb from `u` with Square down for `hold` s from the first step (the game's press buffer kept as main.ts does), the
 * scorer's gauge read each step until the re-entry has gone. `heldBefore`: Square already held this long (a power carve). */
function climbWithSquare(u:number,hold:number,heldBefore=0){
 setRidePace('tight');
 try{
  const m=startDynamicRide(t,s),h=1.3,scoring=createSurfScoring();
  Object.assign(m,{u,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),backside:false,squareHeld:heldBefore});
  const r={firstShownU:NaN,heldAtArm:NaN,before:[] as {active:boolean;released:boolean;timing:string|null}[],atStart:undefined as undefined|{active:boolean;released:boolean;timing:string|null},letGo:false,held:NaN};
  let was=heldBefore>0,age=0;
  for(let i=0;i<240&&!m.reason;i++){
   const down=age<hold;m.square=down;m.triangle=false;m.squareBuffer=down&&!was?.5:Math.max(0,(m.squareBuffer??0)-dt);was=down;
   const going=m.tailFlair.mode==='release'&&m.tailFlair.phase!=='idle';
   stepDynamicRide(m,flick(m),dt,t+m.age,s);m.backside=false;scoring.step(m,dt,1,{squareHeld:down});age+=dt;
   const started=m.tailFlair.mode==='release'&&m.tailFlair.phase!=='idle',a=scoring.arcMeter,g={active:a.active,released:!!a.released,timing:a.timing??null};
   if(a.kind==='reentry'&&(a.active||a.released)&&Number.isNaN(r.firstShownU)){r.firstShownU=m.u;r.heldAtArm=m.squareHeld??0;}
   if(!started&&a.kind==='reentry')r.before.push(g);
   if(started&&!going){r.atStart=a.kind==='reentry'?g:undefined;r.letGo=!!m.tailFlair.letGo;r.held=m.tailFlair.held??0;break;}
  }
  return r;
 }finally{setRidePace('classic');}
}
test('Square pressed low on the climb: the re-entry\'s gauge is up from the press, before the hit, and its hold counts from it',()=>{
 const r=climbWithSquare(.15,.45);
 assert.ok(r.firstShownU<.16,`the gauge is up low on the climb (u ${r.firstShownU.toFixed(3)})`);
 assert.ok(r.before.some(g=>g.active),'live before the hit');
 assert.ok(r.atStart?.active,'still live as the move starts');
 assert.ok(r.held>dt*4,`the hold carried into the move from the press (${r.held.toFixed(3)} s)`);
});
test('A Square tap let go on the way up: the re-entry still goes, and its gauge shows the tap\'s result',()=>{
 const r=climbWithSquare(.15,.05);
 assert.ok(r.atStart,'the re-entry went from the pending press');
 assert.ok(r.letGo,'let go before the hit');
 assert.ok(r.before.some(g=>g.released&&g.timing==='sloppy'),'the tap\'s result shows on the way up');
 assert.equal(r.atStart?.released,true,'and as the move starts');assert.equal(r.atStart?.timing,'sloppy');
});
test('Square held already through a power carve: the re-entry\'s gauge starts its hold fresh when it comes up',()=>{
 const r=climbWithSquare(.13,1.2,.6);
 assert.ok(r.heldAtArm<=.1+dt,`the hold restarts at the climb (${r.heldAtArm.toFixed(3)} s, not 0.6)`);
 assert.notEqual(r.atStart?.timing,'lame','not Lame from the carve before it');
});

// (user, Oct 2026: "slightly hung at the apex of the lip with ability to push the tail out at times - this needs to be a
// hold to perfect or sloppy snap also".)
test('the snap is held: a tap snaps it round to straight down, perfect pivots it on to 4-5 o\'clock, held on the tail goes out further, and past that a Lame',()=>{
 const pivotEnd=(r:ReturnType<typeof ride>)=>clock(r.headings.filter(h=>h.phase==='pivot').at(-1)!.heading);
 const tap=ride(flick,{triangleHold:.06}),perfect=ride(flick,{triangleHold:.4}),long=ride(flick,{triangleHold:.66}),lame=ride(flick,{triangleHold:2});
 assert.equal(tap.m.tailFlair.timing,'sloppy');assert.equal(perfect.m.tailFlair.timing,'perfect');assert.equal(long.m.tailFlair.timing,'sloppy');assert.equal(lame.m.tailFlair.timing,'lame');
 assert.equal(ride(flick,{triangleHold:.26}).m.tailFlair.timing,'good');
 const t=pivotEnd(tap),p=pivotEnd(perfect),l=pivotEnd(long),x=pivotEnd(lame);
 assert.ok(t>5.4&&t<6.2,`a tap: snapped round to about straight down (${t.toFixed(1)} o'clock)`);
 assert.ok(p>=4&&p<=5,`perfect: pivoted on to 4-5 o'clock (${p.toFixed(1)})`);
 assert.ok(l<p-.3&&x<=l+1e-6&&x>3,`held on, the tail goes further out (${l.toFixed(1)}, then ${x.toFixed(1)} o'clock)`);
 // Each hung at the apex as long as it pivots, then down; a Lame comes out slow.
 for(const r of [tap,perfect,long,lame])assert.ok(r.landed&&r.landed.across<0&&r.landed.reason==='',`rides it out down the face`);
 assert.ok(lame.landed!.speed<perfect.landed!.speed*.8,`a Lame comes out slow (${lame.landed!.speed.toFixed(1)} vs ${perfect.landed!.speed.toFixed(1)} m/s)`);
});

test('the snap\'s body follows the board: the ride\'s top turn to the hit, the hit along the crest, deep by straight down the face, then from the let go its drop, through the fins grabbing',()=>{
 const {clips}=JSON.parse(readFileSync(new URL('../public/assets/surfer-moves/clips.json',import.meta.url),'utf8')) as {clips:{name:string;duration:number}[]};
 assert.ok((clips.find(c=>c.name==='FrontsideSnap')?.duration??0)>=FRONTSIDE_SNAP_CLIP.end-1e-6,'the snap clip ships, long enough');
 assert.ok((clips.find(c=>c.name==='FrontsideSnapDrop')?.duration??0)>=FRONTSIDE_SNAP_DROP_CLIP.drop+FRONTSIDE_SNAP_DROP_CLIP.regrab-.05,'the drop clip ships, long enough');
 for(const hold of [.06,.4,.7]){
  const r=ride(m=>m.tailFlair.mode==='release'?0:m.u>=.245?-1:0,{triangleHold:hold});
  const climb=r.headings.filter(h=>h.phase==='pivot'&&h.age<SNAP_RELEASE.snap-1e-9),pivot=r.headings.filter(h=>h.phase==='pivot'&&h.age>=SNAP_RELEASE.snap),drop=r.headings.filter(h=>h.phase==='slide'||h.phase==='reentry');
  assert.ok(climb.length>5&&climb.every(h=>h.clip===undefined),`${hold}: the ride's own top turn up to the hit`);
  assert.ok(pivot.length>10&&pivot.every(h=>h.clip==='FrontsideSnap'),`${hold}: its own clip from the hit through the pivot`);
  assert.ok(drop.length>20&&drop.every(h=>h.clip==='FrontsideSnapDrop'),`${hold}: the drop's clip from the let go through the fins grabbing`);
  for(const run of [pivot,drop])for(let i=1;i<run.length;i++){const step=run[i].clipTime-run[i-1].clipTime;assert.ok(step>=-1e-9&&step<.06,`${hold}: no jump at ${run[i].age.toFixed(3)} s (${step.toFixed(3)})`);}
  assert.ok(drop[0].clipTime<.02,`${hold}: the drop from its start`);
  const crest=pivot[0],down=pivot.find(h=>h.age>=SNAP_RELEASE.whip)!;
  assert.ok(Math.abs(crest.clipTime-FRONTSIDE_SNAP_CLIP.hit)<.05,`${hold}: the hit as it lies along the crest (${crest.clipTime.toFixed(3)})`);
  assert.ok(Math.abs(down.clipTime-FRONTSIDE_SNAP_CLIP.deep)<.03,`${hold}: deep by straight down the face (${down.clipTime.toFixed(3)})`);
 }
});

test('a snap after another move holds from fresh: the last move\'s hold, let-go, grade and crest heights are not carried in',()=>{
 // (As the last snap leaves them, landed: a one-frame tap, let go, sloppy.)
 const stale=(m:DynamicRide)=>Object.assign(m.tailFlair,{phase:'landed',mode:'release',held:.117,letGo:true,timing:'sloppy',stopAt:.1,pivotHeading:-1.8,holdU:.9,holdOverU:.9,holdTapU:.9});
 const r=ride(m=>m.tailFlair.mode==='release'&&m.tailFlair.phase!=='landed'?0:m.u>=.245?-1:0,{before:stale,triangleHold:.4});
 assert.ok(!Number.isNaN(r.start),'it starts');
 const f=r.m.tailFlair;
 assert.ok(Math.abs((f.held??0)-.4)<.02,`held its own .4 s (${(f.held??0).toFixed(3)})`);
 assert.equal(f.timing,'perfect');
 const tap=ride(m=>m.tailFlair.mode==='release'&&m.tailFlair.phase!=='landed'?0:m.u>=.245?-1:0,{before:m=>{stale(m);m.tailFlair.timing='perfect';},triangleHold:.06});
 assert.equal(tap.m.tailFlair.timing,'sloppy','a tap after a perfect one is its own sloppy');
 const re=ride(m=>m.tailFlair.mode==='release'&&m.tailFlair.phase!=='landed'?0:m.u>=.245?-1:0,{before:stale,triangle:false,square:true,squareHold:.4});
 assert.ok((re.m.tailFlair.held??0)>.3,`the re-entry after it holds too (${(re.m.tailFlair.held??0).toFixed(3)})`);
});
