import test from 'node:test';
import assert from 'node:assert/strict';
import {BROADCAST,createBroadcastDirector,isSnapMove,type BroadcastMoment,type BroadcastShot} from './broadcast-director';
import {GAME_CAMERA_PRESETS} from './game-camera';

const calm=(o:Partial<BroadcastMoment>={}):BroadcastMoment=>({entry:'riding',rideAge:10,airborne:false,airHeight:0,tube:false,lipMove:false,bigTurn:false,section:false,wipeout:false,finished:false,...o});
/** Run `seconds` of a moment at 60 Hz; the shots seen, in order, with when each was cut to. */
function play(d:ReturnType<typeof createBroadcastDirector>,seconds:number,m:BroadcastMoment|((t:number)=>BroadcastMoment),log:{shot:BroadcastShot;at:number}[]=[],start=0){
 for(let i=0;i<seconds*60;i++){const t=start+i/60,shot=d.step(typeof m==='function'?m(t):m,1/60);if(log.at(-1)?.shot!==shot)log.push({shot,at:t});}
 return log;
}

test('every broadcast shot is a real camera view',()=>{
 const views=new Set(GAME_CAMERA_PRESETS.map(v=>v.value as string));
 for(const shot of [...BROADCAST.opening.map(s=>s[0]),...BROADCAST.cruise.map(s=>s[0]),...BROADCAST.launch,'jetski','beach-zoom','shoulder-jetski','line-follow'])assert.ok(views.has(shot),shot);
});

test('before the takeoff: a wide from the beach and a glimpse from the shoulder jetski with the land behind; the jetski as the wave stands up',()=>{
 const d=createBroadcastDirector(),log=play(d,16,calm({entry:'paddling',rideAge:0}));
 const shots=log.map(l=>l.shot);
 assert.equal(shots[0],'beach-filmer');assert.ok(shots.includes('shoulder-jetski'));assert.ok(shots.includes('judges-tower'));
 play(d,.1,calm({entry:'paddling',rideAge:0,takeoffNear:true}));assert.equal(d.shot,'jetski','the takeoff from the jetski');
 play(d,1,calm({entry:'popup',rideAge:0}));assert.equal(d.shot,'jetski');
 play(d,2,calm({entry:'riding',rideAge:1}));assert.equal(d.shot,'jetski','held into the ride');
 play(d,1,calm({entry:'riding',rideAge:BROADCAST.takeoff+.5}));assert.equal(d.shot,'beach-filmer','then the beach filmer');
});

test('a big turn or lip move crash-zooms in from the beach, then back out to the wide',()=>{
 const d=createBroadcastDirector();play(d,4,calm());assert.equal(d.shot,'beach-filmer');
 play(d,.8,calm({bigTurn:true}));assert.equal(d.shot,'beach-zoom');
 play(d,.3,calm());assert.equal(d.shot,'beach-zoom','held a beat after the turn');
 play(d,3,calm());assert.notEqual(d.shot,'beach-zoom');
 play(d,.8,calm({lipMove:true}));assert.equal(d.shot,'beach-zoom','a cutback or floater: the crash zoom');
});

// (User, Oct 2026: "re-entries and snaps are always from down the line or kelly follow".)
test('re-entries and snaps are always from down the line or Kelly follow, in turn, cut to at once',()=>{
 assert.ok(['release','snap','reo','blast'].every(isSnapMove));assert.ok(!['cutback','floater','carve360'].some(isSnapMove));
 const d=createBroadcastDirector(),angles:BroadcastShot[]=[];play(d,4,calm());
 for(let n=0;n<4;n++){
  // Straight after a cut (a bottom turn's zoom 0.1 s before) the snap still cuts at once.
  play(d,.1,calm({bigTurn:true}));play(d,1/60,calm({snap:true}));angles.push(d.shot);
  play(d,.7,calm({snap:true}));assert.equal(d.shot,angles.at(-1),'held through the snap');
  play(d,.5,calm());assert.equal(d.shot,angles.at(-1),'and a beat after');play(d,4,calm());
 }
 assert.deepEqual(angles,['line-follow','kelly-follow','line-follow','kelly-follow']);
 // Even in the seconds after the takeoff, where the jetski otherwise holds.
 const e=createBroadcastDirector();play(e,.1,calm({entry:'paddling',rideAge:0,takeoffNear:true}));play(e,1,calm({entry:'riding',rideAge:.5}));assert.equal(e.shot,'jetski');
 play(e,1/60,calm({entry:'riding',rideAge:1.5,snap:true}));assert.ok((BROADCAST.snapShots as readonly string[]).includes(e.shot),e.shot);
 // And where the beach is far off: these views are the rider's own, never swapped.
 const f=createBroadcastDirector();play(f,4,calm({beachFar:true}));play(f,.5,calm({snap:true,beachFar:true}));assert.equal(f.shot,'line-follow');
});

test('an air: a launch angle, a different one each air; the jetski as the rider comes down onto the face to land',()=>{
 const d=createBroadcastDirector();play(d,4,calm());const launches:BroadcastShot[]=[];
 for(let n=0;n<4;n++){
  const air=(t:number)=>calm({airborne:true,airHeight:Math.max(0,3*Math.sin(Math.PI*t/1.4))});
  play(d,.05,air(.05));launches.push(d.shot);assert.notEqual(d.shot,'jetski');
  const log=play(d,1.35,t=>air(.05+t),[],.05);assert.equal(log.at(-1)!.shot,'jetski','cut to the jetski for the landing');
  play(d,1,calm());assert.equal(d.shot,'jetski','held through the landing');
  play(d,4,calm());assert.notEqual(d.shot,'jetski');
 }
 assert.equal(new Set(launches).size,4,'a new launch angle each air');
});

test('tubes from the shoulder looking into the barrel; wipeouts from the jetski; the end on the beach filmer',()=>{
 const d=createBroadcastDirector();play(d,4,calm());
 play(d,1,calm({tube:true}));assert.equal(d.shot,'shoulder-jetski');assert.equal(d.insideTube,false,'the channel angle first');
 play(d,BROADCAST.tubeWater,calm({tube:true}));assert.equal(d.tubeShot,'behind','then the standard barrel view from behind the rider');
 play(d,.5,calm());assert.equal(d.shot,'shoulder-jetski','cut back out to the channel for the exit');assert.equal(d.insideTube,false);
 play(d,4,calm());play(d,1,calm({wipeout:true}));assert.equal(d.shot,'jetski');
 const e=createBroadcastDirector();play(e,4,calm());play(e,3,calm({finished:true}));assert.equal(e.shot,'beach-filmer');
});

test('it never flickers: routine cuts hold their shot, only the big moments cut in sooner, and never within a jump',()=>{
 const d=createBroadcastDirector(),log:{shot:BroadcastShot;at:number}[]=[];
 // A busy ride: turns, a section, an air, a tube, toggling every few frames.
 play(d,60,t=>calm({bigTurn:Math.sin(t*3)>.6,lipMove:Math.sin(t*1.7)>.95,section:Math.sin(t*.4)>.7,airborne:t%14>12&&t%14<13.3,airHeight:t%14>12?2*Math.sin(Math.PI*((t%14)-12)/1.3):0,tube:t%23>18&&t%23<21}),log);
 for(let i=1;i<log.length;i++)assert.ok(log[i].at-log[i-1].at>=BROADCAST.jump-1e-9,`${log[i-1].shot} → ${log[i].shot} after ${(log[i].at-log[i-1].at).toFixed(2)} s`);
 assert.ok(log.length/60<1.2,`${log.length} cuts in a minute`);
});

test('where the beach is far off (Teahupoʻo) the beach shots give way to shots from the water',()=>{
 const d=createBroadcastDirector(),seen=new Set(play(d,30,t=>calm({entry:t<14?'paddling':'riding',rideAge:t<14?0:t-14,bigTurn:t>24&&t<25,beachFar:true})).map(l=>l.shot));
 for(const beach of ['beach-filmer','judges-tower','beach-follow','beach-zoom'] as const)assert.ok(!seen.has(beach),`no ${beach}`);
 assert.ok(seen.has('set-jetski')&&seen.has('shoulder-jetski'));
 // Found far only once a beach shot is live: it gives way within a jump.
 const e=createBroadcastDirector();play(e,1,calm({entry:'paddling',rideAge:0}));assert.equal(e.shot,'beach-filmer');
 play(e,BROADCAST.jump+.05,calm({entry:'paddling',rideAge:0,beachFar:true}));assert.equal(e.shot,'set-jetski');
});

test('a judges\u2019 tower out on the reef (Cloudbreak, Teahupo\u02bbo) keeps its shot where the beach is far off; the other beach shots still go to the water',()=>{
 const d=createBroadcastDirector(),seen=new Set(play(d,30,t=>calm({entry:t<14?'paddling':'riding',rideAge:t<14?0:t-14,bigTurn:t>24&&t<25,beachFar:true,tower:true})).map(l=>l.shot));
 assert.ok(seen.has('judges-tower'),'the tower shot');
 for(const beach of ['beach-filmer','beach-follow','beach-zoom'] as const)assert.ok(!seen.has(beach),`no ${beach}`);
});
