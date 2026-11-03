import {test} from 'node:test';
import {reoUprightShare} from './surf-backside-reo-frame';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {faceContact} from './surf-contact';
import {SNAP_RELEASE,snapReleaseClip} from './surf-frontside-snap';
import {createTailFlair,type TailFlairState} from './surf-tail-flair';
import {setRidePace} from './ride-pace';
import {REO,backsideReoClip,reoSwing} from './surf-backside-reo';
import {createSurfScoring} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/120;
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
interface Trace {m:DynamicRide;started:number;headings:{age:number;heading:number;phase:string}[];maxExtra:number;maxWeight:number;maxPitch:number;landed?:{age:number;along:number;across:number;speed:number;heading:number};names:string[]}
/** Climb steeply at the lip and steer by `steer(m)` (rail, + into the face). */
// The player's mapping (Oct 6): this move is the backside fin blast and tailslide, on Triangle at the
// lip (it started from a plain steer into the top turn before); Square is the re-entry.
function ride(o:{backside:boolean;heading?:number;steer:(m:DynamicRide,age:number)=>number;seconds?:number;start?:Partial<DynamicRide>;triangle?:boolean;square?:boolean}){
 setRidePace('tight');
 try{
  const m=startDynamicRide(t,s),h=o.heading??1.45,scoring=createSurfScoring();
  Object.assign(m,{u:.24,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),backside:o.backside},o.start??{});
  const r:Trace={m,started:NaN,headings:[],maxExtra:0,maxWeight:0,maxPitch:0,names:[]};
  for(let i=0;i<(o.seconds??2.5)*120&&!m.reason;i++){
   m.triangle=o.triangle??true;m.square=o.square??false;stepDynamicRide(m,o.steer(m,m.age),dt,t+m.age,s);m.backside=o.backside;
   const f=m.tailFlair;
   if(f.mode==='reo'&&f.phase!=='idle'){
    if(Number.isNaN(r.started))r.started=m.age;
    r.headings.push({age:m.age-r.started,heading:m.heading,phase:f.phase});
    r.maxExtra=Math.max(r.maxExtra,f.extra??0);r.maxWeight=Math.max(r.maxWeight,f.weight);r.maxPitch=Math.max(r.maxPitch,f.pitch);
    if(f.phase==='landed'&&!r.landed)r.landed={age:m.age-r.started,along:m.velocityAlong,across:m.velocityAcross,speed:m.speed,heading:m.heading};
   }
   for(const e of scoring.step(m,dt,1))r.names.push(e.name);
  }
  return r;
 }finally{setRidePace('classic');}
}
/** A flick into the top turn at the lip, then hands off. */
const flick=(m:DynamicRide)=>m.tailFlair.mode==='reo'?0:m.u>=.25?-1:0;

test('backside at the lip near vertical: Triangle is the fin blast and tailslide, not a snap',()=>{
 const r=ride({backside:true,steer:flick});
 assert.ok(!Number.isNaN(r.started),'the reo starts');assert.equal(r.m.reason,'');
 const front=ride({backside:false,steer:flick});
 assert.equal(front.m.tailFlair.mode,'release','frontside it is the snap to tail release (surf-frontside-snap.test.ts)');
 const heel=ride({backside:true,triangle:false,steer:m=>m.tailFlair.phase!=='idle'?0:m.u>=.25?1:0});
 assert.equal(heel.m.tailFlair.mode,'snap','steering on into the face is still the snap');
});

test('the hit swings the nose 12 -> 3 -> 6, the top-turn way, past 90 deg fast',()=>{
 const r=ride({backside:true,steer:flick});
 const pivot=r.headings.filter(h=>h.phase==='pivot');
 // Heading only ever decreases through the hit (unwrapped).
 let prev=pivot[0].heading,turned=0;
 for(const h of pivot.slice(1)){const d=wrap(h.heading-prev);assert.ok(d<=1e-9,`turns the top-turn way (${d})`);turned-=d;prev=h.heading;}
 assert.ok(turned>Math.PI*.75&&turned<Math.PI*1.05,`most of 180 deg in the hit itself (${(turned*180/Math.PI).toFixed(0)})`);
 // Down the line (heading 0) comes early: the clips show 90 deg in ~.13 s.
 const downLine=pivot.find(h=>h.heading<=0);
 assert.ok(downLine&&downLine.age<.16,`nose down the line by ${downLine?.age.toFixed(3)} s`);
 assert.ok(r.maxWeight>.99,'the tail comes free out of the top'); // the board frame lifts it clear of the lip
 assert.equal(r.maxExtra,0,'no push past 180 without holding it');
});

test('then the lip holds him: the spin carries on through the hang, and once the board releases it never turns again',()=>{
 const r=ride({backside:true,steer:flick});
 const hang=r.headings.filter(h=>h.phase==='slide'),drop=r.headings.filter(h=>h.phase==='reentry');
 assert.ok(hang.length&&hang.at(-1)!.age-hang[0].age>=REO.hangMin-.02,`hung in the lip ${(hang.at(-1)!.age-hang[0].age).toFixed(2)} s`);
 assert.ok(wrap(hang.at(-1)!.heading-hang[0].heading)<-.1,'still turning as the lip holds him');
 assert.ok(Math.abs(wrap(hang.at(-1)!.heading+Math.PI/2))<.3,'ends up about straight down the face (~180 deg from the hit)');
 for(const h of drop)assert.ok(Math.abs(wrap(h.heading-drop[0].heading))<1e-9,'no rotation once unhung');
 assert.ok(Math.abs(wrap(r.landed!.heading-drop[0].heading))<1e-9,'lands on the heading it released with');
});

test('after the hit he rides away down the face toward the line, with his speed',()=>{
 const r=ride({backside:true,steer:flick});
 assert.ok(r.landed,'the recovery completes');
 assert.ok(r.landed!.across<0&&r.landed!.along>0,'heading down the face and down the line');
 assert.ok(r.landed!.speed>10,`keeps speed (${r.landed!.speed.toFixed(1)} m/s)`);
 assert.ok(r.landed!.age<REO.pivot+REO.hangMin+REO.recover+.05,'a plain reo is quick: hit, a short hang, drop');
 assert.equal(r.m.reason,'');assert.ok(r.m.velocityAlong>0,'still riding forward a second later');
});

test('the fins hold: a stab and spin almost on the spot, then a hard drop gathering speed into the landing',()=>{
 const x={hit:NaN,turned:NaN,slid:NaN},speeds:number[]=[];
 const pushFor=(seconds:number)=>(m:DynamicRide)=>m.tailFlair.mode==='reo'?(m.tailFlair.phase==='pivot'||m.tailFlair.phase==='slide'&&m.tailFlair.slideTime<seconds?-1:0):m.u>=.25?-1:0;
 const plain=ride({backside:true,steer:m=>{const f=m.tailFlair;
  if(f.mode==='reo'){if(Number.isNaN(x.hit))x.hit=m.x;if(f.phase==='reentry'){if(Number.isNaN(x.turned))x.turned=m.x;speeds.push(m.speed);}}return flick(m);}});
 assert.ok(plain.landed);
 assert.ok(x.turned-x.hit<1.5,`slides ${(x.turned-x.hit).toFixed(2)} m along the lip through the hit`);
 assert.ok(speeds.at(-1)!>speeds[0]*2.5,`drops hard (${speeds[0].toFixed(1)} -> ${speeds.at(-1)!.toFixed(1)} m/s)`);
 let slideStart=NaN;
 const slid=ride({backside:true,steer:m=>{const f=m.tailFlair;if(f.mode==='reo'){if(Number.isNaN(slideStart))slideStart=m.x;if(f.phase==='reentry'&&Number.isNaN(x.slid))x.slid=m.x;}return pushFor(1)(m);}});
 assert.ok(slid.maxExtra>1,'the push slides the tail round');
 assert.ok(x.slid-slideStart<2.5,`even sliding the tail it travels at most ~2 m (${(x.slid-slideStart).toFixed(2)} m)`);
});

test('holding the push slides the tail on past 180 deg through the hang, up to a quarter turn more',()=>{
 // Push the tail round as far as it goes, then steer it back while still hung.
 const r=ride({backside:true,steer:m=>{const f=m.tailFlair;if(f.mode!=='reo')return m.u>=.25?-1:0;
  if(f.phase==='pivot'||f.phase==='slide'&&(f.extra??0)<REO.extraMax-.05&&f.slideTime<.45)return -1;return f.phase==='slide'?1:0;}});
 assert.ok(r.maxExtra>1.2&&r.maxExtra<=REO.extraMax+1e-9,`pushed ${(r.maxExtra*180/Math.PI).toFixed(0)} deg past 180`);
 const deepest=r.headings.reduce((a,h)=>Math.cos(h.heading)<Math.cos(a.heading)?h:a);
 assert.ok(Math.cos(deepest.heading)<-.5,'the nose ends up pointing back at the pocket');
 assert.ok(r.landed&&r.landed.across<0&&Math.cos(r.landed.heading)>0,'recovered before the release, he drops back down aimed down the line');
 assert.equal(r.m.reason,'');
 // Left over-rotated, he drops aimed back at the pocket.
 const over=ride({backside:true,seconds:1.6,steer:m=>m.tailFlair.mode==='reo'?(m.tailFlair.phase==='reentry'||m.tailFlair.phase==='landed'?0:-1):m.u>=.25?-1:0});
 assert.ok(over.landed&&Math.cos(over.landed.heading)<-.5,'no rotation once unhung: it lands the way it released');
 // A short push stops short.
 const brief=ride({backside:true,steer:m=>m.tailFlair.mode==='reo'?(m.tailFlair.phase==='slide'&&m.tailFlair.slideTime>.08||m.tailFlair.phase==='reentry'||m.tailFlair.phase==='landed'?0:-1):m.u>=.25?-1:0});
 assert.ok(brief.maxExtra>.1&&brief.maxExtra<r.maxExtra*.8,`a short push slides less (${brief.maxExtra.toFixed(2)} rad)`);
});

test('steering back toward the face while hung pulls the nose back toward the line before the board releases',()=>{
 const r=ride({backside:true,steer:m=>{const f=m.tailFlair;if(f.mode!=='reo')return m.u>=.25?-1:0;
  if(f.phase==='pivot'||f.phase==='slide'&&f.slideTime<.12)return -1;return f.phase==='slide'?1:0;}});
 assert.ok(r.maxExtra>.2,'pushed past 180 first');
 assert.ok(r.landed&&Math.cos(r.landed.heading)>.2,`then aimed back down the line (${r.landed?.heading.toFixed(2)})`);
});

test('a real line: heel-side bottom turn, release to project up to 12 o\'clock, flick at the lip',()=>{
 // Start low on the face, heading down the line, and bottom-turn up into the climb.
 let released=false;
 const r=ride({backside:true,heading:-.35,seconds:4,start:{u:.17},steer:m=>{
  if(m.tailFlair.mode==='reo')return 0;
  if(!released&&m.heading<1.05)return 1; // load the bottom turn
  released=true;return m.u>=.25?-1:0;    // project, then hit the lip
 }});
 assert.ok(!Number.isNaN(r.started),'the line reaches the lip steep enough to hit it');
 assert.ok(r.landed,'and comes back down');assert.equal(r.m.reason,'');
 assert.ok((r.m.tailFlair.quality??0)>.3,`a near-vertical hit (quality ${r.m.tailFlair.quality?.toFixed(2)})`);
});

// (Renamed with the mapping: the standard backside re-entry is now Square's, below.)
test('the trick feed names it a backside fin blast',()=>{
 const r=ride({backside:true,steer:flick});
 assert.ok(r.names.some(n=>n.startsWith('Backside fin blast')),JSON.stringify(r.names));
});

test('swing and clip timeline are continuous',()=>{
 assert.equal(reoSwing(0),0);assert.ok(Math.abs(reoSwing(1)-1)<1e-12);
 for(let g=0;g<1;g+=.01)assert.ok(reoSwing(g+.01)>=reoSwing(g),'monotonic');
 const f={phase:'pivot',time:REO.pivot,slideTime:0,extra:0} as Parameters<typeof backsideReoClip>[0];
 const endHit=backsideReoClip(f),hangStart=backsideReoClip({...f,phase:'slide',time:0});
 assert.equal(endHit.time,hangStart.time);assert.equal(hangStart.slide,0);
 const hung=backsideReoClip({...f,phase:'slide',slideTime:.3,extra:REO.extraMax}),dropStart=backsideReoClip({...f,phase:'reentry',time:0,slideTime:.3,extra:REO.extraMax,hangPose:hung.slide});
 assert.equal(hung.slide,dropStart.slide);assert.equal(hung.time,dropStart.time);
});

test('the reo straightens him toward world up only on the stab: hung with the tail flaring up he stays compressed over the front half',()=>{
 // World up along the board's nose: +1 nose up the face (the stab), -1 nose down, tail up (the hang).
 assert.ok(reoUprightShare(.9)>.99,'nose up the face: the full correction');
 assert.ok(reoUprightShare(0)<.05,'along the lip: almost none');
 for(const noseUp of [-.3,-.9])assert.equal(reoUprightShare(noseUp),0,'tail flaring up: none (it stood him up tall and stiff, leaning back)');
 for(let n=-1;n<1;n+=.05)assert.ok(reoUprightShare(n+.05)>=reoUprightShare(n),'it eases in as the nose comes up');
});

test('at the lip with no button, nothing fires: the lip is left free for an air',()=>{
 for(const backside of [true,false]){
  const r=ride({backside,triangle:false,steer:flick});
  assert.equal(r.m.tailFlair.mode===undefined||r.m.tailFlair.phase==='idle'||!['reo','release'].includes(r.m.tailFlair.mode!),true,`${backside?'backside':'frontside'}: ${r.m.tailFlair.mode}`);
  assert.ok(Number.isNaN(r.started));
 }
});

test('Square at the lip is the re-entry backside too: the frontside re-entry, mirrored by the stance',()=>{
 let mode:string|undefined,release:boolean|undefined,backsideFlag:boolean|undefined;
 // A tap: held, Square now takes the drop on round toward the curl, so with no steering it rides into it (see below).
 const r=ride({backside:true,triangle:false,start:{squareBuffer:.5},steer:m=>{const f=m.tailFlair;if(f.mode==='release'){mode=f.mode;release=f.release;backsideFlag=f.backside;}return 0;}});
 assert.equal(mode,'release');assert.equal(release,false,'the re-entry, no tail release');assert.equal(backsideFlag,true);
 assert.ok(r.names.includes('Backside re-entry'),JSON.stringify(r.names));
 assert.equal(r.m.reason,'');
});

test('a Square tap on the way up the face still counts at the lip',()=>{
 let fired=false;
 const r=ride({backside:true,triangle:false,steer:m=>{if(m.tailFlair.mode==='release')fired=true;return 0;},start:{u:.2,squareBuffer:.5}});
 assert.ok(fired,'buffered press');assert.equal(r.m.reason,'');
});

test('backside, the longer Square is held from the hit the further round the re-entry comes, and the more speed it costs',()=>{
 // The player (Oct 2026): a tap comes down angled down the line keeping a little momentum; held, on through
 // 6 o'clock to the nose back at the curl, like the fin blast's push. (Nov 2026: "fall fast and hard and maintain
 // momentum": a tap now rides out faster than it came in.)
 const exits=[0,.2,.35,1].map(hold=>{
  let started=NaN,out:{hold:number;heading:number;speed:number}|undefined;
  ride({backside:true,triangle:false,start:{squareBuffer:.3},steer:m=>{
   const f=m.tailFlair;
   if(Number.isNaN(started)&&f.mode==='release')started=m.age;
   if(!out&&f.mode==='release'&&f.phase==='landed')out={hold,heading:m.heading,speed:m.speed};
   m.square=Number.isNaN(started)?hold>0:m.age-started<hold;return 0;},seconds:1.5});
  assert.ok(out,`hold ${hold}: the re-entry rides out`);
  return out!;
 });
 for(let i=1;i<exits.length;i++){
  assert.ok(wrap(exits[i].heading-exits[i-1].heading)<-.1,`held ${exits[i].hold} s comes further round the top-turn way`);
  assert.ok(exits[i].speed<exits[i-1].speed,`and keeps less speed (${exits.map(e=>e.speed.toFixed(1)).join(' > ')})`);
 }
 const [tap,,,held]=exits;
 assert.ok(Math.cos(tap.heading)>.2&&Math.sin(tap.heading)<-.8,`a tap: down the face, angled down the line (${tap.heading.toFixed(2)})`);
 assert.ok(exits.some(e=>Math.abs(wrap(e.heading+Math.PI/2))<.15),'in between, straight down at 6 o\'clock');
 assert.ok(Math.cos(held.heading)<-.9,`held: the nose back at the curl (${held.heading.toFixed(2)})`);
 assert.ok(tap.speed>13,`a tap keeps all of the 13 m/s approach and more (${tap.speed.toFixed(1)} m/s)`);
});

// The player (Nov 2026): "i want the surfer and his board to dominate the lip more and really push water and pierce the
// apex of the lip and get hung there and then fall fast and hard and maintain momentum" (he had sunk about a metre down
// the face through the hang, the drop leaving the lip at 1-2 m/s).
test('backside Square re-entry: driven up to the apex of the lip, hung there without sinking, then a hard fall keeping his speed',()=>{
 const path:{phase:string;age:number;y:number;top:number;speed:number}[]=[];let started=NaN,approach=0,exit=NaN;
 ride({backside:true,triangle:false,start:{squareBuffer:.3},seconds:1.5,steer:m=>{
  const f=m.tailFlair;
  if(Number.isNaN(started)&&f.mode==='release'){started=m.age;approach=f.startSpeed??m.speed;}
  if(f.mode==='release'&&(f.phase==='pivot'||f.phase==='slide'||f.phase==='reentry')){
   const time=t+m.age-dt;let top=-Infinity;for(let u=.2;u<=2/7+1e-9;u+=.004)top=Math.max(top,faceContact(m.x,u,time,s).position.y);
   path.push({phase:f.phase,age:m.age-started,y:faceContact(m.x,m.u,time,s).position.y,top,speed:m.speed});
  }
  if(Number.isNaN(exit)&&f.mode==='release'&&f.phase==='landed')exit=m.speed;
  m.square=Number.isNaN(started)||m.age-started<.05;return 0;}});
 assert.ok(path.length&&!Number.isNaN(exit),'the re-entry goes and rides out');
 const peak=path.reduce((a,p,i)=>p.y>path[a].y?i:a,0),hung=path.filter(p=>p.phase==='pivot').at(-1)!,drop=path.filter(p=>p.phase==='slide')[1]!;
 // Up through the hit without stopping: higher every step until the apex, there by the snap (~.2 s).
 for(let i=1;i<=peak;i++)assert.ok(path[i].y>=path[i-1].y-1e-6,`climbs on through the hit (${path[i].age.toFixed(3)} s)`);
 assert.ok(path[peak].age<.22,`at the apex by ${path[peak].age.toFixed(2)} s`);
 assert.ok(path[peak].top-path[peak].y<.3,`the board at the apex of the lip (${(path[peak].top-path[peak].y).toFixed(2)} m under the top)`);
 // Hung there: hardly sinks before the drop.
 assert.ok(path[peak].y-hung.y<.15,`hung at the apex, sinking ${(path[peak].y-hung.y).toFixed(2)} m`);
 // Then falls hard and keeps his momentum.
 assert.ok(drop.speed>=4,`a step off the lip already falling (${drop.speed.toFixed(1)} m/s)`);
 assert.ok(exit>=approach,`rides out at ${exit.toFixed(1)} m/s, at least the ${approach.toFixed(1)} m/s he came in with`);
});

test('backside Square re-entry: the rider handed over into its pose over blendIn s; the other release moves snap their clips in',()=>{
 const f=(o:Partial<TailFlairState>)=>({...createTailFlair(),mode:'release',phase:'pivot',time:.1,...o}) as TailFlairState,B=SNAP_RELEASE.reo.back;
 assert.equal(snapReleaseClip(f({release:false,backside:true,yawDir:-1})).handoff,B.blendIn);
 assert.ok(B.blendIn>.08&&B.blendIn<=SNAP_RELEASE.snap,'over most of the climb, done by the hit');
 assert.equal(snapReleaseClip(f({release:false,backside:false,yawDir:-1})).handoff,undefined,'the frontside re-entry');
 assert.equal(snapReleaseClip(f({release:false,backside:true,yawDir:1})).handoff,undefined,'the rebound');
 assert.equal(snapReleaseClip(f({release:true,backside:true,yawDir:-1})).handoff,undefined,'the snap to tail release');
});
