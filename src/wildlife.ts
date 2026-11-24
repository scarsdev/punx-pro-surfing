/**
 * Wildlife and hazards (user's v1 scope, Oct 16 2026): "Dolphins, turtles and whales give bonuses. Sharks and jellyfish
 * are avoid-or-penalty." Each wave may bring one or two encounters, rolled from what lives at the break, placed down the
 * line ahead of the rider as he starts riding (wave-local metres `x`, the face coordinate `u`, as the C-O-M-B-O letters).
 * Every one is telegraphed before it matters (a fin, a blow, a breach, the floats on the water, a call and a sound), so a
 * shark at J-Bay is a test of the line, not a random fall. The rideable animals stay rare, so they stay special.
 * - Dolphins surf the face ahead: ride alongside the pod for a moment for the bonus.
 * - A turtle sits at the surface low in front of the wave: come off the bottom close by it.
 * - A whale breaches out the back as the rider comes down the line: be on the wave for it. Orcas the same, rarer and
 *   closer in (South Africa, Namibia, Tahiti).
 * - A shark's fin cuts up the face toward him, low: climb over it, air it, or bail to get clear (a wipeout).
 * - Bluebottles float in the trough: a bottom turn into one stings (a flow demerit, surf-flowmeter.ts).
 * - Hurdles: a jet ski coming up the face at Snapper, angry kayakers, a drifting dinghy, a jet ski on the lip, a kook
 *   riding the shoulder high under the lip. Go around them, or air over one
 *   for the bonus; hit one and he bails. The kayakers hold their line on the lip: air them for the bonus, or throw a lip
 *   move's spray over them for less.
 */
export type Species='dolphins'|'turtle'|'whale'|'orca'|'shark'|'jellyfish'|'jetski'|'kayak'|'dinghy'|'loneski'|'kook';
export const FRIENDS:readonly Species[]=['dolphins','turtle','whale','orca'];
export const HAZARDS:readonly Species[]=['shark','jellyfish'];
/** Hurdles (the user, Oct 16: "jetski hurdles at snapper, angry kayakers anywhere and inflatable boat anywhere"): on the
 * face in the rider's way. Hit one and he bails; air over it for a bonus. */
export const OBSTACLES:readonly Species[]=['jetski','kayak','dinghy','loneski','kook'];
export const isHazard=(s:Species)=>HAZARDS.includes(s);
export const isObstacle=(s:Species)=>OBSTACLES.includes(s);

/** Each wave's chance of each, where it lives (the real animals of the place: J-Bay's dolphins, whites and humpbacks,
 * the Gold Coast's bluebottles and bull sharks, Hawaii's honu and winter whales, the Pacific reefs' turtles and reef
 * sharks). The wave pool has none. The bikini girls' loose ski (loneski) turns up far more often than it did (.06
 * everywhere: about 1 wave in 30 with her aboard; the user, Nov 15 2026: "ive surfed a bunch of waves at snapper and
 * still not seen or heard ... jetski girls riding along being cheeky can you increase the odds"): about 1 in 6 waves
 * everywhere, 1 in 3 at Snapper. */
export const BREAK_FAUNA:Readonly<Record<string,Partial<Record<Species,number>>>>={
 cloudbreak:{dolphins:.12,turtle:.12,whale:.05,shark:.08,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 jbay:{dolphins:.22,whale:.08,orca:.04,shark:.1,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 snapper:{dolphins:.15,whale:.08,shark:.06,jellyfish:.2,jetski:.35,kayak:.08,dinghy:.06,loneski:.55,kook:.07},
 duranbah:{dolphins:.15,shark:.08,jellyfish:.25,jetski:.12,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 hts:{turtle:.15,shark:.05,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 'desert-point':{turtle:.12,shark:.05,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 teahupoo:{dolphins:.15,turtle:.12,orca:.03,shark:.08,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 temae:{dolphins:.12,turtle:.15,orca:.03,shark:.05,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 'skeleton-bay':{dolphins:.12,orca:.05,shark:.06,jellyfish:.1,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 'g-land':{turtle:.12,shark:.06,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 nias:{turtle:.12,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 sunset:{dolphins:.12,turtle:.15,whale:.08,shark:.05,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 pipeline:{turtle:.18,shark:.08,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 waimea:{turtle:.15,whale:.1,shark:.06,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 lowers:{dolphins:.2,shark:.06,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 macaronis:{dolphins:.08,turtle:.12,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 beran:{dolphins:.08,turtle:.1,shark:.08,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
 // Angourie: dolphins surf the point most days, humpbacks pass on their migration, and the bait schools bring sharks.
 angourie:{dolphins:.25,whale:.1,shark:.08,kayak:.08,dinghy:.06,loneski:.2,kook:.07},
};
/** Encounters a wave at most: one friend, one hazard and one hurdle. */
export const WILDLIFE_PER_WAVE=3;

export const WILDLIFE={
 dolphins:{count:3,ahead:[50,90] as const,u:.17,speed:6,warnAt:45,reach:{x:6,uLow:.13,uHigh:.27},dwell:1.2,flow:2,points:.5},
 turtle:{ahead:[60,160] as const,u:.12,speed:.5,warnAt:40,reach:{x:4,uHigh:.17},flow:1,points:.25},
 /** The whale breaches as the rider comes within `breachAt` m of it down the line, its blow `blowAt` m earlier. */
 whale:{ahead:[90,170] as const,blowAt:55,breachAt:22,peak:1.2,seconds:4,flow:2.5,points:.75},
 /** Orcas breach like the whale, smaller and quicker. */
 orca:{ahead:[80,150] as const,blowAt:45,breachAt:18,peak:1,seconds:3.2,flow:2.5,points:.75},
 /** The fin heads up the line toward the rider at `speed` (negative: toward him), low on the face. Its hull: its back
  * seen from above, just under his board as it swims (shark.glb at 3.4 m is .63 m across its top half; the pectorals,
  * 1.5 m tip to tip, lie deeper), so he hits it only where his board runs over it (boardTouches). */
 shark:{ahead:[110,190] as const,u:.15,speed:-3,warnAt:100,hull:{length:3.4,width:.63}},
 /** Each float's hull: the bluebottle as drawn (its float .36 m long, its strands hanging a little wider under it;
  * wildlife-view.ts), turned as it lies by its phase: a float stings only where his board touches it. */
 jellyfish:{count:7,ahead:[50,140] as const,spread:14,u:[.115,.16] as const,warnAt:40,hull:{length:.36,width:.16},stingGap:1},
 /** Hurdles: where on the face, how fast up the line toward him, its hull on the water (m: as drawn, wildlife-view.ts;
  * he hits it only where his board touches it, boardTouches), and the air that clears one (along the line, and how high
  * above the face, m). Every hurdle and the shark is called 100 m out (user, Oct 2026: "All obstacles need warning from
  * 100m out"), so each is placed further ahead than that. */
 jetski:{ahead:[120,200] as const,u:.18,speed:-7,warnAt:100,hull:{length:3.3,width:1.3},clear:{x:3.6,height:1},flow:1.5,points:.4},
 /** The kayakers hold their line on the lip (user, Oct 2026: "make the kayakers hold the line of the lip of the wave"),
  * paddling to stay put: air over them for the bonus, or spray them (HURDLE_SPRAY). (Its hull: the paddles reach 2.5 m
  * across above the water.) */
 kayak:{ahead:[110,190] as const,u:.245,speed:0,warnAt:100,hull:{length:4.3,width:1},clear:{x:3.4,height:1},flow:1.5,points:.4},
 /** The inflatable sits high on the face, just under the kayakers' lip (user, Oct 2026: "move the inflatable so it sits
  * high on the wave face so its better for doing an air over - if its at the bottom of the wave doing an air over doesnt
  * look right"). */
 dinghy:{ahead:[110,200] as const,u:.215,speed:0,warnAt:100,hull:{length:3.8,width:1.8},clear:{x:3.6,height:1},flow:1.5,points:.4},
 /** A loose jet ski, its rider gone, sitting along the lip like the kayakers (user, Oct 2026: "lets use the sole jetski as
  * another obstacle that sits along the lip that surfer can air over"). */
 loneski:{ahead:[110,190] as const,u:.245,speed:0,warnAt:100,hull:{length:3.3,width:1.3},clear:{x:3.3,height:1},flow:1.5,points:.4},
 /** A kook: a learner riding slowly down the line ahead of him, high on the shoulder just under the lip as if forever on
  * his takeoff, never dropping to the bottom, so he's aired like the kayakers (user, Oct 30 2026: "a surfer whos surfing
  * on the wave on the shoulder kind of in like a forever takeoff mode so that the user cn air over him. If the kook is
  * at bottom of the wave the user cnt really air him"; "the kook needs to look like he's surfing along the wave and
  * pushing a wake"). He used to slide down to the bottom. (His hull: his board and him on it.) */
 kook:{ahead:[110,180] as const,u:.232,speed:3,warnAt:100,hull:{length:1.9,width:.7},clear:{x:3,height:1},flow:1.5,points:.4},
} as const;
/** Spraying a hurdle sinks it (the user, Oct 19 2026: "it should sink them ... same with the guy on jetski and
 * inflatable"): any move throwing spray (a lip move, a cutback, a □ + △ turn; not a floater) from `ahead` m short of it
 * to past it, at its height on the face or above it (the spray comes down the face onto the jet ski and the dinghy below
 * the lip): a flat `bonus` and `flow`. Airing over one is harder and pays HURDLE_AIR_BONUS (the user: "airing [a] hurdle
 * is h[a]rd it should be 10000 and spray ... 5000"). */
export const HURDLE_SPRAY={ahead:[-4,12] as const,below:.06,above:.14,flow:.75,bonus:5000} as const;
export const HURDLE_AIR_BONUS=10000;
/** A hurdle is hit only where his board touches its hull (user, Oct 30 2026: "it says it hit the obstacle when i was a
 * couple meters away ... it requires actual touching or impact to the obstacle"; it was anywhere within 2.2-2.6 m along
 * the line and .035-.04 u of it; a u on a 4 m J-Bay wave, measured live, is 36-39 m of face at the lip, 44-67 m at the
 * kook's and the dinghy's heights and 76-112 m at the jet ski's, so 1.3-2.7 m up or down the face high on it and 3-4.5 m
 * low down). Main passes his own board and the face's metres per u where he is; these stand in when it doesn't (a
 * shortboard, a face low down). The shark and the bluebottles the same (user, Nov 2 2026: "Yes, tighten them"; the
 * shark hit anywhere within 2 m along the line and .03 u, 3-5 m, up or down the face, a float within 1.3 m and .022 u,
 * about 2 m). */
export const HURDLE_TOUCH={board:{length:1.8,width:.5},metresPerU:115} as const;
type Touched='jetski'|'kayak'|'dinghy'|'loneski'|'kook'|'shark';
/** Whether two boxes on the face overlap (m: along the line, up the face): one centred `dx`, `dy` from the other, each
 * with its half length and half width and the angle its length lies at (rad, from down the line toward up the face). */
export function boxesTouch(dx:number,dy:number,a:{half:number;halfWidth:number;angle:number},b:{half:number;halfWidth:number;angle:number}){
 for(const t of [a.angle,a.angle+Math.PI/2,b.angle,b.angle+Math.PI/2]){
  const reach=(box:typeof a)=>box.half*Math.abs(Math.cos(t-box.angle))+box.halfWidth*Math.abs(Math.sin(t-box.angle));
  if(Math.abs(dx*Math.cos(t)+dy*Math.sin(t))>reach(a)+reach(b))return false;
 }
 return true;
}
/** Whether his board, the way it points, touches a hull lying at `angle` at `x`, `u` on the face. */
export function boardTouchesAt(x:number,u:number,hull:{readonly length:number;readonly width:number},angle:number,r:WildlifeRider){
 const board=r.board??HURDLE_TOUCH.board,metres=r.metresPerU??HURDLE_TOUCH.metresPerU;
 return boxesTouch(x-r.x,(u-r.u)*metres,{half:hull.length/2,halfWidth:hull.width/2,angle},{half:board.length/2,halfWidth:board.width/2,angle:r.heading??0});
}
/** Whether his board touches a hurdle's hull or the shark's back (the dinghy's turned as it lies: wildlife-view.ts turns
 * it by its phase). */
export function boardTouches(e:Encounter,r:WildlifeRider){
 return boardTouchesAt(e.x,e.u,WILDLIFE[e.species as Touched].hull,e.species==='dinghy'?e.members[0]?.phase??0:0,r);
}
/** Bonus points are a share of a tour pro's wave here (timed-run.ts runReference); flow, times the meter's wildlife fill. */

export interface WildlifeMember {dx:number;du:number;phase:number;stung?:boolean}
export interface Encounter {
 readonly id:number;readonly species:Species;
 /** Where it is now: metres down the line and on the face. */x:number;u:number;
 readonly speed:number;age:number;
 /** The warning has gone (call, sound, and its telegraph: a breach, a blow). */warned:boolean;
 /** Friends: seconds ridden alongside. */dwell:number;
 /** Done with: rewarded, hit, or left behind. */done:boolean;
 rewarded:boolean;hit:boolean;
 /** A hurdle beaten: aired over, or (the kayakers) sprayed. */how?:'air'|'spray';
 /** A pod's or a bloom's members, around x and u. */readonly members:WildlifeMember[];
 /** The whale: seconds since it breached (-1 before). */breach:number;
 /** The loose jet ski's girls riding along with him while she calls out (rideAlong). */along?:RideAlong;
}
/** The bikini girls on the loose jet ski ride along with him once he's past them, so her whole line is heard (the user,
 * Nov 14 2026: "sometimes we hear a second or two ... but never the complete audio ... Make them ride along somehow so
 * the user gets the full audio experience"; she used to call out once and sit, left 40 m behind before her line was
 * done). Started as she calls out (main.ts); until he's past her the ski is a hurdle as ever; once he's past (on the
 * water, or in the air out of the air's reach over her, or once beaten) she turns and gives chase: up to `top` m/s, gaining `accel` m/s² and shedding `brake`, to sit
 * `behind` m up the line of him, just over the lip onto the back (`over` u past her lip line, clear of the lip as it
 * pitches), her lag `lag` s, turning about over `turn` s; for `least` s at least and
 * as long as her line plays (`talking`), then she eases off and idles as he rides away. No longer a hurdle once she's
 * chasing (she keeps clear of him). Not when he's run her down or soaked her. */
export const RIDE_ALONG={behind:5,over:.05,top:20,accel:9,brake:4,lag:.8,turn:1.1,least:1.5} as const;
export interface RideAlong {
 /** Seconds she'll follow for at least, from the call; her line still playing (main.ts sets it). */left:number;talking:boolean;
 /** Chasing him (he's past her); her speed down the line (m/s); how far she's turned about (0 facing him, 1 down the line). */
 rolling:boolean;v:number;turn:number;
 /** Where he was last step and his speed down the line, eased (m/s). */riderX:number;riderV:number;
}
/** She calls out: the loose ski's girls ride along with him (RIDE_ALONG). */
export function rideAlong(e:Encounter){
 if(e.species!=='loneski'||e.hit||e.how==='spray'||e.along)return;
 e.along={left:RIDE_ALONG.least,talking:true,rolling:false,v:0,turn:0,riderX:Number.NaN,riderV:0};
}
/** A riding-along ski's step; true while she chases (the hurdle's own rules are off then). */
function stepAlong(e:Encounter,a:RideAlong,r:WildlifeRider,dt:number){
 if(e.hit||e.how==='spray'){e.along=undefined;return false;}
 if(Number.isFinite(a.riderX))a.riderV+=((r.x-a.riderX)/dt-a.riderV)*(1-Math.exp(-dt/.35));a.riderX=r.x;
 a.left-=dt;
 // (Past her on the water by a metre, or in the air past the air's reach over her: she can't be aired any more.)
 if(!a.rolling){if(!(e.done||e.x-r.x<-(r.grounded?1:WILDLIFE.loneski.clear.x)))return false;a.rolling=true;e.done=true;}
 const A=RIDE_ALONG,follow=a.left>0||a.talking;
 const want=follow?Math.max(0,Math.min(A.top,a.riderV+(r.x-A.behind-e.x)/A.lag)):0;
 a.v+=Math.max(-A.brake*dt,Math.min(A.accel*dt,want-a.v));e.x+=a.v*dt;a.turn=Math.min(1,a.turn+dt/A.turn);
 e.u+=(WILDLIFE.loneski.u+A.over-e.u)*(1-Math.exp(-dt/.8));
 // Stopped and left behind: done with.
 if(!follow&&a.v<=.01&&e.x-r.x<-30)e.along=undefined;
 return true;
}
export interface WildlifeRider {x:number;u:number;grounded:boolean;riding:boolean;/** Height above the face (m) in the air. */airHeight?:number;
 /** Which way his board points (rad: 0 down the line, up the face positive), its size (m), and metres of face a unit of
  * u where he is: for boardTouches (HURDLE_TOUCH stands in for any not given). */
 heading?:number;board?:{length:number;width:number};metresPerU?:number;
 /** A lip move throwing its spray now (a snap, a fin blast, a re-entry, a tail release, a carving 360). */lipMove?:boolean}
/** `spray`: a hurdle sprayed and sunk (HURDLE_SPRAY). */
export type WildlifeEvent={type:'warn'|'bonus'|'spray'|'hit';encounter:Encounter};

/** Which of `weights` a `pick` (0-1) lands on, each taking its share of the range. */
export function pickWeighted(weights:readonly number[],pick:number){
 const total=weights.reduce((a,w)=>a+w,0);let at=Math.min(.999999,Math.max(0,pick))*total;
 for(let i=0;i<weights.length;i++){at-=weights[i];if(at<0)return i;}
 return weights.length-1;
}
const between=(r:readonly [number,number],random:()=>number)=>r[0]+(r[1]-r[0])*random();
/** This wave's encounters from where the ride starts, short of the break's end (`endX`; none: open). */
export function rollEncounters(breakId:string,startX:number,random:()=>number=Math.random,endX=Infinity,force?:Species):Encounter[]{
 const fauna=BREAK_FAUNA[breakId]??{},out:Encounter[]=[];let id=0;
 const pick=(group:readonly Species[])=>{
  const rolled=group.filter(s=>force===s||!force&&random()<(fauna[s]??0));
  return rolled.length?rolled[Math.floor(random()*rolled.length)]:undefined;
 };
 for(const species of [pick(FRIENDS),pick(HAZARDS),pick(OBSTACLES)]){
  if(!species||out.length>=WILDLIFE_PER_WAVE)continue;
  const w=WILDLIFE[species],x=Math.min(endX-25,startX+between(w.ahead,random));
  if(!(x>startX+20))continue;
  const members:WildlifeMember[]=species==='dolphins'?Array.from({length:WILDLIFE.dolphins.count},(_,i)=>({dx:(i-1)*3.2+random()-.5,du:(random()-.5)*.02,phase:random()*6.3}))
   :species==='jellyfish'?Array.from({length:WILDLIFE.jellyfish.count},()=>({dx:(random()-.5)*WILDLIFE.jellyfish.spread,du:between(WILDLIFE.jellyfish.u,random)-WILDLIFE.jellyfish.u[0],phase:random()*6.3}))
   :[{dx:0,du:0,phase:random()*6.3}];
  const u=species==='jellyfish'?WILDLIFE.jellyfish.u[0]:species==='whale'||species==='orca'?1:WILDLIFE[species].u;
  out.push({id:++id,species,x,u,speed:'speed' in w?w.speed:0,age:0,warned:false,dwell:0,done:false,rewarded:false,hit:false,members,breach:-1});
 }
 return out;
}

const NONE:readonly WildlifeEvent[]=Object.freeze([]);
/** Once a simulation step while the wave is under way: they move, warn, reward and hit. */
export function stepEncounters(list:readonly Encounter[],r:WildlifeRider,dt:number):readonly WildlifeEvent[]{
 if(!(dt>0))return NONE;
 let events:WildlifeEvent[]|undefined;const emit=(type:WildlifeEvent['type'],encounter:Encounter)=>{(events??=[]).push({type,encounter});};
 for(const e of list){
  if(e.along&&stepAlong(e,e.along,r,dt)){e.age+=dt;continue;}
  if(e.done)continue;
  e.age+=dt;e.x+=e.speed*dt;
  const ahead=e.x-r.x;
  // Left well behind: gone.
  if(ahead<-30){e.done=true;continue;}
  switch(e.species){
   case 'dolphins':{
    const w=WILDLIFE.dolphins;
    if(!e.warned&&ahead<w.warnAt){e.warned=true;emit('warn',e);}
    if(r.riding&&r.grounded&&Math.abs(ahead)<=w.reach.x&&r.u>=w.reach.uLow&&r.u<=w.reach.uHigh)e.dwell+=dt;
    if(e.dwell>=w.dwell){e.rewarded=e.done=true;emit('bonus',e);}
    break;}
   case 'turtle':{
    const w=WILDLIFE.turtle;
    if(!e.warned&&ahead<w.warnAt){e.warned=true;emit('warn',e);}
    if(r.riding&&r.grounded&&Math.abs(ahead)<=w.reach.x&&r.u<=w.reach.uHigh){e.rewarded=e.done=true;emit('bonus',e);}
    break;}
   case 'whale':case 'orca':{
    const w=WILDLIFE[e.species];
    if(!e.warned&&ahead<w.blowAt){e.warned=true;emit('warn',e);}
    if(e.breach<0&&ahead<w.breachAt)e.breach=0;else if(e.breach>=0)e.breach+=dt;
    if(e.breach>=w.peak&&!e.rewarded){e.rewarded=true;if(r.riding)emit('bonus',e);}
    if(e.breach>=w.seconds)e.done=true;
    break;}
   case 'shark':{
    const w=WILDLIFE.shark;
    if(!e.warned&&ahead<w.warnAt){e.warned=true;emit('warn',e);}
    if(r.riding&&r.grounded&&boardTouches(e,r)){e.hit=e.done=true;emit('hit',e);}
    break;}
   case 'jetski':case 'kayak':case 'dinghy':case 'loneski':case 'kook':{
    const w=WILDLIFE[e.species];
    if(!e.warned&&ahead<w.warnAt){e.warned=true;emit('warn',e);}
    if(!r.riding)break;
    if(!r.grounded&&(r.airHeight??0)>=w.clear.height&&Math.abs(ahead)<=w.clear.x){e.rewarded=e.done=true;e.how='air';emit('bonus',e);}
    // Spray thrown onto it sinks it (and turns him off it before he runs into it).
    else if(r.grounded&&r.lipMove&&ahead>=HURDLE_SPRAY.ahead[0]&&ahead<=HURDLE_SPRAY.ahead[1]&&r.u-e.u>=-HURDLE_SPRAY.below&&r.u-e.u<=HURDLE_SPRAY.above){e.rewarded=e.done=true;e.how='spray';emit('spray',e);}
    else if(r.grounded&&boardTouches(e,r)){e.hit=e.done=true;emit('hit',e);}
    break;}
   case 'jellyfish':{
    const w=WILDLIFE.jellyfish;
    if(!e.warned&&ahead<w.warnAt){e.warned=true;emit('warn',e);}
    // One sting a pass through the bloom (each float once, a second apart).
    if(r.riding&&r.grounded&&!(e.dwell>0&&e.age-e.dwell<w.stingGap))for(const m of e.members){
     if(m.stung||!boardTouchesAt(e.x+m.dx,e.u+m.du,w.hull,m.phase,r))continue;
     m.stung=true;e.hit=true;e.dwell=e.age;emit('hit',e);break;
    }
    break;}
  }
 }
 return events??NONE;
}
