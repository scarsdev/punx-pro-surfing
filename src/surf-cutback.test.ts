import {test} from 'node:test';
import assert from 'node:assert/strict';
import {landingSnap,startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {peelPosition,ridingDefaults,waveLifecycle} from './wave';
import {setRidePace} from './ride-pace';
import {CUTBACK,cutbackClip,cutbackCurlGap,cutbackFrameWeight,cutbackPeelRate,cutbackShare} from './surf-cutback';
import {createSurfScoring} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Out on the face going along the line, `gap` m out ahead of the curl (on the
 * shoulder, with room to cut back). `circle` presses Circle on the first step,
 * held `hold` s (0: a tap); `redirect` is the rail steered once the ride is handed back. */
function ride(o:{circle?:boolean;hold?:number;rail?:number;backside?:boolean;u?:number;heading?:number;gap?:number;redirect?:number;seconds?:number}={}){
 setRidePace('tight');
 try{
  const m:DynamicRide=startDynamicRide(t,s),h=o.heading??.25,backside=o.backside??false,scoring=createSurfScoring();
  m.x=peelPosition(waveLifecycle(t,s).peelTime,s)+(o.gap??20);
  Object.assign(m,{u:o.u??.222,heading:h,course:h,speed:11,velocityAlong:11*Math.cos(h),velocityAcross:11*Math.sin(h),backside});
  type Sample={age:number;heading:number;phase:string;u:number;share:number;x:number;gap:number;bank:number};
  const r={m,path:[] as Sample[],after:[] as Sample[],start:NaN,names:[] as string[],snap:NaN};
  for(let i=0;i<(o.seconds??2.6)*120&&!m.reason;i++){
   // The game holds a press good 0.3 s (main.ts).
   m.circleBuffer=i===0&&o.circle?.3:Math.max(0,(m.circleBuffer??0)-dt);m.circle=!!o.circle&&i*dt<(o.hold??0);
   const f=m.tailFlair,handed=f.mode==='cutback'&&f.phase==='landed';
   stepDynamicRide(m,f.mode==='cutback'?handed?o.redirect??0:0:o.rail??0,dt,t+m.age,s);m.backside=backside;
   if(f.mode==='cutback'&&f.phase!=='idle'){
    if(Number.isNaN(r.start))r.start=m.age;
    const p={age:m.age-r.start,heading:m.heading,phase:f.phase,u:m.u,share:cutbackShare(m.x,t+m.age,s,m.u),x:m.x,gap:cutbackCurlGap(m,t+m.age,s),bank:m.bank};
    (f.phase==='landed'?r.after:r.path).push(p);
    // The ride's own first step after the hand-off arms the redirect.
    if(r.after.length===2)r.snap=landingSnap(m,0);
   }
   for(const e of scoring.step(m,dt,1))r.names.push(e.name);
  }
  return r;
 }finally{setRidePace('classic');}
}

test('Circle out on the shoulder is the cutback; a hard rail alone, low on the face or close to the curl is not',()=>{
 assert.ok(!Number.isNaN(ride({circle:true}).start),'Circle starts it');
 assert.ok(Number.isNaN(ride({rail:-1}).start),'a hard top-turn rail alone stays an ordinary turn');
 assert.ok(Number.isNaN(ride({circle:true,u:.15,heading:0}).start),'not low on the face');
 // Room to carve round and back to the curl, more on a faster wall.
 const room=CUTBACK.minGap+CUTBACK.minLead*cutbackPeelRate(t,s);
 // (A press stays good 0.3 s while he pulls away from the curl, ~2 m.)
 assert.ok(Number.isNaN(ride({circle:true,gap:room-3}).start),'not with the curl right there');
 assert.ok(!Number.isNaN(ride({circle:true,gap:room+.5}).start));
});

test('the arc follows the clips: over the top, round through straight down, mid-face pointing back at the curl',()=>{
 const r=ride({circle:true}),arc=r.path.filter(p=>p.phase==='pivot');
 for(let i=1;i<arc.length;i++)assert.ok(wrap(arc[i].heading-arc[i-1].heading)<=1e-9,'always the top-turn way');
 const end=arc.at(-1)!;
 assert.ok(Math.cos(end.heading)<-.97,`pointing back at the curl by the end of the arc (${end.heading.toFixed(2)})`);
 // Mid-face now, not the bottom: the player (Oct 7) cut the drive down to the flats.
 assert.ok(end.share>CUTBACK.arcEnd[0]-.03&&end.share<CUTBACK.arcEnd[1]+.03,`mid-face (${end.share.toFixed(2)})`);
 const down=arc.find(p=>p.heading<-Math.PI/2)!;
 // Paced to FS tube to cutback.mp4 (Oct 12): a slow draw over the top, then whipped round, straight down at ~.85 s.
 assert.ok(down.age>.7&&down.age<.95,`straight down the face once the draw over the top gives way to the whip (${down.age.toFixed(2)} s)`);
 const drawn=arc.find(p=>p.age>=CUTBACK.arc*CUTBACK.drawShare*.9)!,whip=arc.find(p=>p.age>=CUTBACK.arc*(CUTBACK.drawShare+.5*(1-CUTBACK.drawShare)))!;
 assert.ok(wrap(arc[0].heading-drawn.heading)<1.6,`the draw comes only part way round over the top (${drawn.heading.toFixed(2)})`);
 assert.ok(wrap(drawn.heading-whip.heading)>1.2,`then the whip, quickly through the rest (${drawn.heading.toFixed(2)} -> ${whip.heading.toFixed(2)})`);
 assert.ok(arc[Math.floor(arc.length*.2)].share>arc[0].share-.03,'still up on the shoulder while the rail bites');
});

test('let go in the arc, the ride is his as it comes round; held on, the drive slings him back at the curl, into the barrel held too long',()=>{
 // The player (Oct 7) cut the rebound into the lip: the old automatic second
 // loop off the foam that left him in the flats or in the whitewater. The
 // player (Oct 12): the automatic drive back to the curl took him too far into it.
 for(const gap of [20,35]){
  const tap=ride({circle:true,gap}),held=ride({circle:true,gap,hold:CUTBACK.arc+.3}),slung=ride({circle:true,gap,hold:9,seconds:4});
  assert.ok(tap.path.every(p=>p.phase==='pivot'||p.phase==='slide'),'only the arc and its roll-out');
  const hand=tap.after[0],heldHand=held.after[0],slungHand=slung.after[0];
  assert.ok(hand&&heldHand&&slungHand,'handed back');
  assert.ok(hand.age<=CUTBACK.arc+CUTBACK.letGo+2*dt,`let go: as the arc comes round (${hand.age.toFixed(2)} s)`);
  assert.ok(Math.cos(hand.heading)<-.95,`pointing at the curl (${hand.heading.toFixed(2)})`);
  assert.ok(hand.share>.25&&hand.share<.55,`mid-face (${hand.share.toFixed(2)})`);
  assert.ok(hand.gap>gap/2,`well off the curl (${hand.gap.toFixed(1)} m)`);
  assert.ok(Math.abs(heldHand.age-(CUTBACK.arc+.3+CUTBACK.letGo))<.05,`held on, the drive runs while held (${heldHand.age.toFixed(2)} s)`);
  assert.ok(heldHand.gap<hand.gap-2,`and takes him back toward the curl (${heldHand.gap.toFixed(1)} < ${hand.gap.toFixed(1)} m)`);
  assert.ok(slungHand.gap<1||slungHand.age>=CUTBACK.arc+CUTBACK.driveMax-2*dt,`held too long, slung back to the curl (${slungHand.gap.toFixed(1)} m)`);
 }
 assert.ok(ride({circle:true,gap:20,hold:9,seconds:4}).after[0].gap<1,'from 20 m out, right into it');
 const r=ride({circle:true,seconds:2.6});
 const later=r.after.find(p=>p.age>=r.after[0].age+.3)!;
 assert.ok(Math.cos(later.heading)<-.9,'no turn back of its own: that is the player\'s');
});

test('handed back, the turn back down the line bites hard, frontside and backside, and makes it',()=>{
 for(const backside of [false,true])for(const gap of [CUTBACK.minGap+CUTBACK.minLead*cutbackPeelRate(t,s)+.5,20,35]){
  const r=ride({circle:true,backside,gap,redirect:1,seconds:4.5});
  assert.equal(r.m.reason,'',`gap ${gap.toFixed(1)}: not caught by the curl`);
  assert.ok(r.snap>.95,'the redirect bites like the bottom turn out of an air');
  const hand=r.after[0],back=r.after.find(p=>Math.cos(p.heading)>.8);
  assert.ok(back&&back.age-hand.age<1.1,`back down the line in ${back?(back.age-hand.age).toFixed(2):'never'} s`);
  // The rail rolls on from the drive's, no pop at the hand-off.
  const last=r.path.at(-1)!;
  assert.ok(Math.abs(hand.bank-last.bank)<.08,`bank ${last.bank.toFixed(2)} -> ${hand.bank.toFixed(2)}`);
 }
});

test('the room it takes grows with how fast the wave peels',()=>{
 // (The drive no longer hands back at a set gap from the curl: it runs while Circle is held.)
 const fast={...s,speed:8};
 assert.ok(cutbackPeelRate(t,fast)>cutbackPeelRate(t,s)+2);
});

test('the trick feed names it frontside and backside',()=>{
 // No rebound off the foam, so no longer the roundhouse.
 const fs=ride({circle:true}),bs=ride({circle:true,backside:true});
 assert.ok(fs.names.includes('Frontside cutback'),fs.names.join());
 assert.ok(bs.names.includes('Backside cutback'),bs.names.join());
});

test('clip timeline and the board frame are continuous through the phases',()=>{
 const f={phase:'pivot',time:CUTBACK.arc,slideTime:0} as Parameters<typeof cutbackClip>[0];
 assert.deepEqual(cutbackClip(f),cutbackClip({...f,phase:'slide',time:0}));
 // The drive's pose holds once the ride is his again.
 assert.deepEqual(cutbackClip({...f,phase:'slide',slideTime:1}),cutbackClip({...f,phase:'landed',time:0}));
 assert.equal(cutbackFrameWeight({...f,time:1}),1);
 assert.equal(cutbackFrameWeight({...f,phase:'slide',driveLeft:5}),1);
 assert.equal(cutbackFrameWeight({...f,phase:'slide',driveLeft:0}),0);
 // Let go in the arc: the roll-out eases the board frame off, no pop at the hand-off.
 const letGo={...f,phase:'slide',held:.4,letGo:true,driveLeft:5} as typeof f;
 assert.equal(cutbackFrameWeight(letGo),1);
 assert.ok(cutbackFrameWeight({...letGo,slideTime:CUTBACK.letGo/2})>.3);
 assert.equal(cutbackFrameWeight({...letGo,slideTime:CUTBACK.letGo}),0);
 assert.equal(cutbackFrameWeight({...f,phase:'landed'}),0);
});
