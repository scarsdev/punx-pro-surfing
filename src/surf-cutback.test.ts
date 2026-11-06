import {test} from 'node:test';
import assert from 'node:assert/strict';
import {landingSnap,startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {peelPosition,ridingDefaults,waveLifecycle} from './wave';
import {setRidePace} from './ride-pace';
import {CUTBACK,CUTBACK_HELD_TOO_LONG,CUTBACK_HOLD,cutbackArcHeading,cutbackClip,cutbackCurlGap,cutbackFrameWeight,cutbackHoldGauge,cutbackLetGoTime,cutbackHoldMeter,cutbackPeelRate,cutbackRefusal,cutbackRoom,cutbackShare,cutbackShareU,cutbackTimingAt} from './surf-cutback';
import {reoLipU} from './surf-backside-reo';
import {faceContact} from './surf-contact';
import {createSurfScoring,type TrickScore} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Where the full cutback's turn comes to rest as it runs out (Nov 7): back toward the curl, a touch down the face. */
const rest=-Math.PI+CUTBACK.rest;
/** Out on the face going along the line, `gap` m out ahead of the curl (on the
 * shoulder, with room to cut back). `circle` presses Circle on the first step,
 * held until the hold gauge reads `gauge` (CUTBACK_HOLD; 100, a perfect hold, unless `hold`), or held `hold` s
 * (9: never let go); `redirect` is the rail steered once the ride is handed back. */
/** `throughSpin`: holding for the gauge, hold on into the spin-out too (past the last sloppy: a Lame); `startTotal`: points already on the ride. */
function ride(o:{circle?:boolean;double?:boolean;hold?:number;gauge?:number;rail?:number;backside?:boolean;u?:number;share?:number;heading?:number;gap?:number;redirect?:number;seconds?:number;throughSpin?:boolean;startTotal?:number}={}){
 setRidePace('tight');
 try{
  const m:DynamicRide=startDynamicRide(t,s),h=o.heading??.25,backside=o.backside??false,scoring=createSurfScoring();
  m.x=peelPosition(waveLifecycle(t,s).peelTime,s)+(o.gap??20);
  Object.assign(m,{u:o.share!==undefined?cutbackShareU(m.x,t,s,o.share):o.u??.222,heading:h,course:h,speed:11,velocityAlong:11*Math.cos(h),velocityAcross:11*Math.sin(h),backside});
  type Sample={age:number;heading:number;phase:string;u:number;share:number;x:number;y:number;gap:number;bank:number;speed:number};
  const r={m,path:[] as Sample[],after:[] as Sample[],start:NaN,names:[] as string[],scores:[] as TrickScore[],snap:NaN,scoring};
  if(o.startTotal)scoring.awardWaveBonus(o.startTotal);
  const gauge=o.gauge??(o.hold===undefined?100:undefined);let released=false;
  for(let i=0;i<(o.seconds??2.6)*120&&!m.reason;i++){
   // The game holds a press good 0.3 s (main.ts).
   m.circleBuffer=i===0&&o.circle?.3:Math.max(0,(m.circleBuffer??0)-dt);
   // (Holding for the gauge, it lets go as soon as it is held too long; `hold` keeps holding on through it.)
   if(gauge!==undefined){const f=m.tailFlair;if(f.mode==='cutback'&&f.phase!=='idle'&&(cutbackHoldGauge(f)>=gauge||f.timing==='spun'&&!o.throughSpin))released=true;m.circle=!!o.circle&&!released;}
   else m.circle=!!o.circle&&i*dt<(o.hold??0);
   // A double tap: the second press a tenth of a second after the first (main.ts sets this the same way).
   m.circleDouble=o.double&&i===12?.3:Math.max(0,(m.circleDouble??0)-dt);
   const f=m.tailFlair,handed=f.mode==='cutback'&&f.phase==='landed';
   stepDynamicRide(m,f.mode==='cutback'?handed?o.redirect??0:0:o.rail??0,dt,t+m.age,s);m.backside=backside;
   if(f.mode==='cutback'&&f.phase!=='idle'){
    if(Number.isNaN(r.start))r.start=m.age;
    const p={age:m.age-r.start,heading:m.heading,phase:f.phase,u:m.u,share:cutbackShare(m.x,t+m.age,s,m.u),x:m.x,y:faceContact(m.x,m.u,t+m.age,s).position.y,gap:cutbackCurlGap(m,t+m.age,s),bank:m.bank,speed:m.speed};
    (f.phase==='landed'?r.after:r.path).push(p);
    // The ride's own first step after the hand-off arms the redirect.
    if(r.after.length===2)r.snap=landingSnap(m,0);
   }
   for(const e of scoring.step(m,dt,1)){r.names.push(e.name);r.scores.push(e);}
  }
  return r;
 }finally{setRidePace('classic');}
}

test('Circle out on the shoulder is the cutback; a hard rail alone, low on the face or close to the curl is not',()=>{
 assert.ok(!Number.isNaN(ride({circle:true}).start),'Circle starts it');
 assert.ok(Number.isNaN(ride({rail:-1}).start),'a hard top-turn rail alone stays an ordinary turn');
 assert.ok(Number.isNaN(ride({circle:true,u:.15,heading:0}).start),'not low on the face');
 // Room to carve round and back to the curl, more on a faster wall.
 const room=cutbackRoom(t,s);
 // (A press stays good 0.3 s while he pulls away from the curl, ~2 m.)
 assert.ok(Number.isNaN(ride({circle:true,gap:room-3}).start),'not with the curl right there');
 assert.ok(!Number.isNaN(ride({circle:true,gap:room+.5}).start));
});

test('the arc follows the clip: laid over from the top of the projection, one big rounded carve down and round to the curl',()=>{
 // ~/Downloads/FS tube to cutback.mp4 (Oct 12), read frame by frame: up off the bottom turn to just
 // under the lip (.9 of the face), then the board goes where it points, through straight down to its low
 // point about half the face under the top (.33), pointing back at the curl ~1 s after the top, ~7 m/s.
 // The player (Oct 12): the old arc slid along the top and hooked round, two parallel lines in and out.
 const r=ride({circle:true,share:.3,heading:.55,gap:30}),arc=r.path.filter(p=>p.phase==='pivot');
 assert.ok(arc[0].share>.7,`pressed low on the way up, it waits and lays over from the top (${arc[0].share.toFixed(2)})`);
 for(let i=1;i<arc.length;i++)assert.ok(wrap(arc[i].heading-arc[i-1].heading)<=1e-9,'always the top-turn way');
 const top=arc.reduce((a,b)=>b.share>a.share?b:a),low=arc.reduce((a,b)=>b.share<a.share?b:a),end=arc.at(-1)!;
 assert.ok(top.share>.82,`from the top of the face (${top.share.toFixed(2)})`);
 // (Its turn running out a touch down the face, Nov 7, it falls a little further than the arc alone would.)
 assert.ok(top.share-low.share>.45&&top.share-low.share<.76,`down about half the face (${top.share.toFixed(2)} -> ${low.share.toFixed(2)})`);
 assert.ok(Math.cos(end.heading)<-.9&&Math.sin(end.heading)<0,`pointing back toward the curl by the end of the arc, a touch down the face (${end.heading.toFixed(2)})`);
 assert.ok(end.age-top.age>.8&&end.age-top.age<1.15,`round in about a second from the top (${(end.age-top.age).toFixed(2)} s)`);
 // A carve: pointing down the face, it is going down the face.
 for(let i=1;i<arc.length;i++)if(Math.sin(arc[i].heading)<-.3)assert.ok(arc[i].y<arc[i-1].y+1e-3,`falling while pointing down (${arc[i].heading.toFixed(2)})`);
 // One rounded arc, not a hairpin: it reaches out down the line about as far as (up to a couple of times) it falls.
 const reach=Math.max(...arc.map(p=>p.x))-top.x,fall=top.y-low.y;
 assert.ok(reach>fall&&reach<2.5*fall,`reach ${reach.toFixed(1)} m against a fall of ${fall.toFixed(1)} m`);
 const down=arc.find(p=>p.heading<-Math.PI/2)!;
 assert.ok((down.age-top.age)/(end.age-top.age)>.55&&(down.age-top.age)/(end.age-top.age)<.85,'straight down most of the way round (the clip: ~.7 of it)');
});

test('let go as it comes round, the ride is his where the turn runs out, a touch down the face; held on a little, the drive takes him back toward the curl first',()=>{
 // The player (Oct 7) cut the rebound into the lip: the old automatic second
 // loop off the foam that left him in the flats or in the whitewater. The
 // player (Oct 12): the automatic drive back to the curl took him too far into it.
 // (Oct 13: held on past the power end now spins him out, not on into the barrel: the hold gauge test.)
 for(const gap of [20,35]){
  const perfect=ride({circle:true,gap}),late=ride({circle:true,gap,gauge:118});
  assert.ok(perfect.path.every(p=>p.phase==='pivot'||p.phase==='slide'),'only the arc and its run-out');
  const hand=perfect.after[0],lateHand=late.after[0];
  assert.ok(hand&&lateHand,'handed back');
  // Let go, it is his as the turn runs out (the player, Nov 7: no hook back down toward the beach at the end, as
  // from Oct 13), dropping down the face away from the lip (Oct 13: saving him from the curl got tiring).
  assert.ok(hand.age<=CUTBACK.arc+CUTBACK.glide+2*dt,`let go: as the arc comes round and runs out (${hand.age.toFixed(2)} s)`);
  assert.ok(Math.abs(wrap(hand.heading-rest))<.08&&Math.sin(hand.heading)<-.2,`back toward the curl, a touch down the face (${hand.heading.toFixed(2)})`);
  // Carved down the face as in the clip: handed back low, where the next bottom turn starts, but still on the
  // face, clear of its floor (~.005), not pinned on the flats.
  assert.ok(hand.share>.02&&hand.share<.4,`low on the face (${hand.share.toFixed(3)})`);
  assert.ok(hand.gap>gap/2,`well off the curl (${hand.gap.toFixed(1)} m)`);
  // Held on past the arc: it drives back toward the curl while held, then he is let go.
  assert.ok(lateHand.age>hand.age+.1,`held on, the drive runs while held (${lateHand.age.toFixed(2)} s against ${hand.age.toFixed(2)} s)`);
  assert.ok(lateHand.gap<hand.gap-1,`and takes him back toward the curl (${lateHand.gap.toFixed(1)} < ${hand.gap.toFixed(1)} m)`);
 }
 const r=ride({circle:true,seconds:2.6});
 const later=r.after.find(p=>p.age>=r.after[0].age+.3)!;
 // No turn back down the line of its own: that is the player's.
 assert.ok(Math.cos(later.heading)<.3,`no turn back of its own: that is the player's (${later.heading.toFixed(2)})`);
});

test('the hold gauge: let go too soon a sloppy cutback, about as it comes round a perfect one, held on too long graded down',()=>{
 // The player (Oct 13): a single press has no skill; the hold is timed, and the timing boosts or costs the combo.
 const card=(r:ReturnType<typeof ride>)=>r.scores.find(e=>/cutback|speed carve/i.test(e.name))!;
 for(const gap of [20,35]){
  const sloppy=ride({circle:true,gap,gauge:CUTBACK_HOLD.good/2}),good=ride({circle:true,gap,gauge:(CUTBACK_HOLD.good+CUTBACK_HOLD.perfect[0])/2});
  // (Spun: held past the power end, then let go, a late release; held on after that is the wipeout below.)
  const perfect=ride({circle:true,gap}),spun=ride({circle:true,gap,gauge:999,seconds:4});
  for(const [r,timing,name] of [[sloppy,'sloppy','Frontside cutback'],[good,'good','Frontside cutback'],[perfect,'perfect','Frontside cutback'],[spun,'spun','Frontside cutback']] as const){
   assert.ok(card(r),`${timing}: banked`);
   assert.equal(card(r).timing,timing);assert.equal(card(r).name,name,timing);
  }
  // Too soon: still the whole carve round toward the curl (cut short to the speed carve it read as a misfire to the
  // player, Oct 14), scored low and slower out of it.
  assert.ok(Math.min(...sloppy.path.map(p=>p.heading))<-2.6,'the sloppy one still carves round toward the curl');
  assert.ok(sloppy.after[0].speed<perfect.after[0].speed,`and comes out slower (${sloppy.after[0].speed.toFixed(1)} against ${perfect.after[0].speed.toFixed(1)} m/s)`);
  // The timing is a booster or a deduction on the move's points.
  assert.ok(card(perfect).multiplier!>card(good).multiplier!&&card(good).multiplier!>1,'perfect boosts most, good a little');
  assert.ok(card(sloppy).multiplier!<1&&card(spun).multiplier!<card(sloppy).multiplier!,'sloppy costs, holding on too long costs more');
  // The card says what happened: held too long, a late release (nothing spins out since Nov 6).
  assert.match(card(spun).detail,/^Held too long · late release · /);assert.doesNotMatch(card(spun).detail,/spun|spin/i);
  assert.ok(card(perfect).points>card(good).points&&card(good).points>card(spun).points&&card(good).points>card(sloppy).points,
   `points: perfect ${card(perfect).points}, good ${card(good).points}, sloppy ${card(sloppy).points}, spun ${card(spun).points}`);
  // Held too long (the player, Nov 6): graded down, but no extra kick at the end; it never goes on round past
  // pointing at the curl and glides on as if let go there, keeping its speed.
  const slide=spun.path.filter(p=>p.phase==='slide');
  assert.ok(Math.min(...slide.map(p=>wrap(p.heading+Math.PI)))>-.1,'never on round past pointing at the curl');
  const hand=spun.after[0];
  assert.ok(hand.speed>=perfect.after[0].speed-.05,`no speed lost to it (${hand.speed.toFixed(1)} against ${perfect.after[0].speed.toFixed(1)} m/s)`);
  assert.ok(Math.abs(wrap(hand.heading-rest))<.08,`then on along where its turn ran out (${hand.heading.toFixed(2)})`);
 }
});

test('held on CUTBACK.spinTime past the power end, he loses it: a wipeout (the player, Oct 13: punish holding Circle too long)',()=>{
 for(const gap of [20,35]){
  const r=ride({circle:true,gap,hold:9,seconds:4});
  assert.equal(r.m.reason,CUTBACK_HELD_TOO_LONG,`gap ${gap}`);
  assert.ok(r.after.length===0,'never handed back');
  assert.ok(!r.scores.some(e=>/cutback/i.test(e.name)&&e.status==='banked'),'not banked');
  // Let go once past the power end, he rides it out: the late release of the gauge test.
  assert.equal(ride({circle:true,gap,gauge:999,seconds:4}).m.reason,'');
 }
});

test('held on past the power end, no extra kick: it finishes on its own arc and flows on at the speed it carried, frontside and backside (the player, Nov 6)',()=>{
 // The player (Nov 6, backside): "the last part the surfer pushes a bit further and through the turn arc and it
 // actually hinders the surfers momentum". Held past the gauge's late good it used to spin on round another ~50 deg
 // and scrub off to under half its speed.
 const round=(r:ReturnType<typeof ride>)=>{let h=0,most=0;for(let i=1;i<r.path.length;i++){h+=wrap(r.path[i].heading-r.path[i-1].heading);most=Math.min(most,h);}return -most;};
 for(const backside of [false,true])for(const gap of [20,35]){
  const side=`${backside?'backside':'frontside'}, ${gap} m`;
  const late=ride({circle:true,backside,gap,gauge:CUTBACK_HOLD.spin-1}),held=ride({circle:true,backside,gap,gauge:999,seconds:4});
  assert.equal(held.m.tailFlair.timing,'spun',`still graded held too long (${side})`);
  assert.ok(round(held)<=round(late)+.02,`no further round than let go just before it (${(round(held)*180/Math.PI).toFixed(0)} against ${(round(late)*180/Math.PI).toFixed(0)} deg, ${side})`);
  const slide=held.path.filter(p=>p.phase==='slide');
  for(let i=1;i<slide.length;i++)assert.ok(wrap(slide[i].heading-slide[i-1].heading)>-.02,`once round, only its turn running out (${side})`);
  assert.ok(Math.min(...slide.map(p=>p.speed))>=Math.min(...held.path.filter(p=>p.phase==='pivot').map(p=>p.speed))-.05,`never slower than through the arc (${side})`);
  const hand=held.after[0];
  assert.ok(hand.speed>=late.after[0].speed-.05,`handed back at the speed it carried (${hand.speed.toFixed(1)} against ${late.after[0].speed.toFixed(1)} m/s, ${side})`);
  assert.ok(Math.abs(wrap(hand.heading-rest))<.08,`on along where its turn ran out (${hand.heading.toFixed(2)}, ${side})`);
  // (Held too long it keeps the board through the time to let go before he loses it, CUTBACK.spinTime.)
  assert.ok(hand.age<=late.after[0].age+CUTBACK.exitTime-CUTBACK.glide+.05,`and no later than that asks (${hand.age.toFixed(2)} s, ${side})`);
 }
});

test('the hold gauge on the turn-timing dial: its perfect window on the dial\'s perfect band, shown while Circle is held',()=>{
 const f={phase:'pivot',mode:'cutback',time:0,slideTime:0,arcTime:1,held:0,letGo:false} as unknown as Parameters<typeof cutbackHoldMeter>[0];
 const at=(gauge:number)=>cutbackHoldMeter({...f,held:gauge/100});
 assert.equal(at(50).timing,'sloppy');assert.equal(at(75).timing,'good');assert.equal(at(100).timing,'perfect');assert.equal(at(120).timing,'good');
 assert.equal(cutbackTimingAt(CUTBACK_HOLD.spin),'spun');
 assert.ok(at(CUTBACK_HOLD.perfect[0]).degrees<at(CUTBACK_HOLD.perfect[1]).degrees,'it fills as he holds');
 assert.ok(at(50).active&&!cutbackHoldMeter({...f,held:.5,letGo:true}).active&&!cutbackHoldMeter({...f,held:.5,speedCarve:true}).active,'only while held, and not on a speed carve');
 assert.equal(at(100).kind,'cutback');assert.equal(at(100).readout,'100%');
 // Spun out: it stays up, warning, through the slide-out (let go now or wipe out), then goes.
 const spun={...f,phase:'slide',held:1.25,letGo:true,timing:'spun',spinAt:0,slideTime:CUTBACK.spinTime/2} as typeof f;
 assert.ok(cutbackHoldMeter(spun).active&&cutbackHoldMeter(spun).timing==='spun','TOO LONG warning while there is still time to let go');
 assert.ok(!cutbackHoldMeter({...spun,slideTime:CUTBACK.spinTime+.01}).active,'gone once it has');
 assert.ok(Math.abs(cutbackHoldGauge({...f,held:.5})-50)<1e-9);
});

test('the turn runs out on its own line: no kink, no hook back the other way at the end, no rail flip, frontside and backside (the player, Nov 7)',()=>{
 // The player (Nov 7, backside): "you can see the turn curve in the wake it doesnt need that last hook at the end as
 // that forces a dulling of the surfers momentum". From Oct 13 the nose came on round to pointing straight back at
 // the curl and then flicked back down the face toward the beach at up to ~6 rad/s, the rail flipped: a hook the
 // other way at the end of the turn. Let go too soon, as it comes round, held on, and held too long.
 for(const backside of [false,true])for(const gap of [20,35])for(const gauge of [CUTBACK_HOLD.good/2,100,118,999]){
  const side=`${backside?'backside':'frontside'}, ${gap} m, held to ${gauge}%`;
  const r=ride({circle:true,backside,gap,gauge,seconds:4}),moves=r.path,hand=r.after[0];
  assert.ok(hand,`handed back (${side})`);
  const rate=(i:number)=>wrap(moves[i].heading-moves[i-1].heading)/(moves[i].age-moves[i-1].age);
  // One turn, the top-turn way all through it, to the hand-off...
  for(let i=1;i<moves.length;i++)assert.ok(rate(i)<=1e-6,`never turning back the other way (${rate(i).toFixed(2)} rad/s at ${moves[i].age.toFixed(2)} s, ${side})`);
  // ...easing off once past its hardest, with no step out of the arc, and settled by the hand-off.
  let peak=1;for(let i=2;i<moves.length;i++)if(rate(i)<rate(peak))peak=i;
  for(let i=peak+1;i<moves.length;i++)assert.ok(rate(i)>=rate(i-1)-1e-6,`easing off once past its hardest (${rate(i-1).toFixed(2)} -> ${rate(i).toFixed(2)} rad/s, ${side})`);
  const first=moves.findIndex(p=>p.phase==='slide');
  assert.ok(Math.abs(rate(first)-rate(first-1))<.3,`no step in the turn rate out of the arc (${rate(first-1).toFixed(2)} -> ${rate(first).toFixed(2)} rad/s, ${side})`);
  assert.ok(Math.abs(rate(moves.length-1))<.2,`settled by the hand-off (${rate(moves.length-1).toFixed(2)} rad/s, ${side})`);
  // On the rail it carved, rolling flat: never flipped onto the other one.
  for(const p of moves)assert.ok(p.bank<=1e-6,`never on the other rail (${p.bank.toFixed(2)} at ${p.age.toFixed(2)} s, ${side})`);
  // And handed back on the line its turn ran out to: back toward the curl, a touch down the face.
  assert.ok(Math.abs(wrap(hand.heading-rest))<.08,`on along where its turn ran out (${hand.heading.toFixed(2)}, ${side})`);
  assert.ok(Math.min(...moves.filter(p=>p.phase==='slide').map(p=>p.speed))>=Math.min(...moves.filter(p=>p.phase==='pivot').map(p=>p.speed))-.05,`never slower than through the arc (${side})`);
 }
});

test('a double tap is the speed carve: the same arc, cut short as it comes round toward the beach',()=>{
 // The player (Oct 13): not every carve wraps all the way round into a full cutback.
 for(const gap of [20,35]){
  // (A double tap: pressed, let go and pressed again within a few tenths of a second.)
  const full=ride({circle:true,gap}),speed=ride({circle:true,double:true,gap,gauge:5});
  const hand=speed.after[0];
  assert.ok(hand,'handed back');
  const cut=speed.path.filter(p=>p.phase==='pivot');
  for(const p of cut){const same=full.path.find(q=>Math.abs(q.age-p.age)<1e-6);assert.ok(same&&Math.abs(wrap(same.heading-p.heading))<1e-6,'the same arc as the cutback, up to the cut');}
  assert.ok(Math.min(...speed.path.map(p=>p.heading))>CUTBACK.exit-.25,'never wraps round toward the curl');
  assert.ok(Math.abs(wrap(hand.heading-CUTBACK.exit))<.12,`handed back pointing down the face toward the beach (${hand.heading.toFixed(2)})`);
  // (The full cutback hands back sooner since Nov 7, as its turn runs out, CUTBACK.glide.)
  assert.ok(hand.age<full.after[0].age-.1,`and sooner than the full cutback (${hand.age.toFixed(2)} s against ${full.after[0].age.toFixed(2)} s)`);
  assert.ok(speed.names.includes('Frontside speed carve'),speed.names.join());
  assert.equal(speed.scores.find(e=>e.name==='Frontside speed carve')!.timing,undefined,'on purpose: not graded as a sloppy cutback');
 }
});

test('handed back, the turn back down the line bites hard, frontside and backside, and makes it',()=>{
 for(const backside of [false,true])for(const gap of [cutbackRoom(t,s)+.5,20,35]){
  const r=ride({circle:true,backside,gap,redirect:1,seconds:4.5});
  assert.equal(r.m.reason,'',`gap ${gap.toFixed(1)}: not caught by the curl`);
  assert.ok(r.snap>.95,'the redirect bites like the bottom turn out of an air');
  const hand=r.after[0],back=r.after.find(p=>Math.cos(p.heading)>.8);
  assert.ok(back,'back down the line');
  // The rail rolls on from the drive's, no pop at the hand-off.
  const last=r.path.at(-1)!;
  assert.ok(Math.abs(hand.bank-last.bank)<.08,`bank ${last.bank.toFixed(2)} -> ${hand.bank.toFixed(2)}`);
 }
});

test('the turn back down the line is as quick as it was from mid-face',{todo:'KI-9 the clip-matched carve hands back lower and slower, so the turn back takes ~1.3 s, not 1.1. See KNOWN_ISSUES.md'},()=>{
 for(const backside of [false,true])for(const gap of [cutbackRoom(t,s)+.5,20,35]){
  const r=ride({circle:true,backside,gap,redirect:1,seconds:4.5}),hand=r.after[0],back=r.after.find(p=>Math.cos(p.heading)>.8);
  assert.ok(back&&back.age-hand.age<1.1,`back down the line in ${back?(back.age-hand.age).toFixed(2):'never'} s`);
 }
});

test('the room it takes grows with how fast the wave peels',()=>{
 // (The drive no longer hands back at a set gap from the curl: it runs while Circle is held.)
 const fast={...s,speed:8};
 assert.ok(cutbackPeelRate(t,fast)>cutbackPeelRate(t,s)+2);
 assert.ok(cutbackRoom(t,fast)>cutbackRoom(t,s)+8,'and the room with it');
});

test('a cutback from the room it asks for, at any peel, turns back down the line clear of the curl',()=>{
 // Measured Oct 14: the old room (5 m + 2.7 s of peel) let him in to be caught by the lip from 8 m/s of peel.
 for(const speed of [5,8,11]){
  const ss={...s,speed};Object.assign(s,ss);
  try{
   for(const backside of [false,true]){
    const r=ride({circle:true,backside,gap:cutbackRoom(t,s)+.5,redirect:1,seconds:4.5});
    assert.ok(!Number.isNaN(r.start),`peel ${speed}: started`);assert.equal(r.m.reason,'',`peel ${speed} ${backside?'backside':'frontside'}: clear of the curl`);
   }
  }finally{Object.assign(s,ridingDefaults);}
 }
});

test('coming to the top for it, a Circle press is taken: right up at the lip, climbing hard into it, or riding it',()=>{
 // The player (Oct 14): "many times when i approach the top of the wave to draw a big arcing cutback it either
 // misfires or the game doesnt allow it". A press that topped out too close to the lip was refused there.
 const lipShare=(gap:number)=>{const x=peelPosition(waveLifecycle(t,s).peelTime,s)+gap;return cutbackShare(x,t,s,reoLipU(x,t,s,.25));};
 for(const backside of [false,true]){
  // Right up at the lip, going along it.
  const atLip=ride({circle:true,backside,share:Math.min(.99,lipShare(30)),heading:.1,gap:30});
  assert.ok(!Number.isNaN(atLip.start),'taken right up at the lip');
  assert.equal(atLip.m.reason,'');
  // Climbing hard into the lip (steeper than it can lay over from): it waits for the top, then lays over.
  const climb=ride({circle:true,backside,share:.6,heading:1.2,gap:30});
  assert.ok(!Number.isNaN(climb.start),'taken once the climb tops out');
  assert.equal(climb.m.reason,'');
  assert.ok(climb.path[0].share>.7,`laid over from the top (${climb.path[0].share.toFixed(2)})`);
 }
});

test('why a press is refused is named (the dev log of refused presses)',()=>{
 setRidePace('tight');
 try{
  const m:DynamicRide=startDynamicRide(t,s);m.x=peelPosition(waveLifecycle(t,s).peelTime,s)+30;
  Object.assign(m,{u:cutbackShareU(m.x,t,s,.7),heading:.2,course:.2,speed:11,velocityAlong:11*Math.cos(.2),velocityAcross:11*Math.sin(.2)});
  assert.equal(cutbackRefusal(m,t,s),undefined);
  assert.equal(cutbackRefusal({...m,speed:5},t,s),'slow');
  assert.equal(cutbackRefusal({...m,x:m.x-25},t,s),'near curl');
  assert.equal(cutbackRefusal({...m,u:cutbackShareU(m.x,t,s,.2)},t,s),'too low');
  assert.equal(cutbackRefusal({...m,heading:-1},t,s),'heading down');
 }finally{setRidePace('classic');}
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
 // Let go in the arc: the board frame eases off as the turn runs out, no pop at the hand-off.
 const letGo={...f,phase:'slide',held:.4,letGo:true,driveLeft:5} as typeof f;
 assert.equal(cutbackLetGoTime(letGo),CUTBACK.glide);
 assert.equal(cutbackFrameWeight(letGo),1);
 assert.ok(cutbackFrameWeight({...letGo,slideTime:cutbackLetGoTime(letGo)/2})>.3);
 assert.equal(cutbackFrameWeight({...letGo,slideTime:cutbackLetGoTime(letGo)}),0);
 // Held too long, it keeps the board through the time to let go before he loses it.
 assert.ok(cutbackLetGoTime({...letGo,timing:'spun'})>CUTBACK.spinTime);
 // A speed carve, cut short: its clip runs on from where the arc was cut.
 const cut={...f,phase:'pivot',time:.6,entryHeading:.3,speedCarve:true} as typeof f;
 const at=cutbackClip(cut).time,heading=cutbackArcHeading(.3,.6/CUTBACK.arc);
 assert.ok(Math.abs(cutbackClip({...cut,phase:'slide',time:0,slideTime:0,exitFrom:heading}).time-at)<1e-9,'no jump in the body where the carve is cut');
 assert.equal(cutbackFrameWeight({...f,phase:'landed'}),0);
});

// (user, Oct 2026: "if a user holds it past the last sloppy it can become a new 'Lame' move which deducts points and ends
// combo run. Add Lame to the all gauged moves".)
test('held on past the last sloppy, let go before he loses it: a Lame, points off and the combo over',()=>{
 for(const backside of [false,true]){
  const gap=35;
  const r=ride({circle:true,backside,gap,gauge:CUTBACK_HOLD.lame+5,throughSpin:true,seconds:4,startTotal:1000});
  assert.equal(r.m.reason,'',`no wipeout: let go in time (${backside?'backside':'frontside'})`);
  assert.equal(r.m.tailFlair.timing,'lame');
  const lame=r.scores.find(e=>e.lame);
  assert.ok(lame&&lame.name==='Lame'&&lame.points<0,`a Lame card, points off (${lame?.points})`);
  assert.equal(r.scoring.total,1000+lame!.points,'taken off the ride');
  assert.equal(r.scoring.combo.count,0,'the combo run ended');
 }
 // Let go past the power end before the last sloppy ends, it is still only sloppy (spun).
 assert.equal(ride({circle:true,gap:35,gauge:CUTBACK_HOLD.spin+5,throughSpin:true,seconds:4}).m.tailFlair.timing,"spun");
});
