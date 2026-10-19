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
 * - Bluebottles float in the trough: a bottom turn through them stings (a flow demerit, surf-flowmeter.ts).
 * - Hurdles: a jet ski coming up the face at Snapper, angry kayakers, a drifting dinghy. Go around them, or air over one
 *   for the bonus; hit one and he bails. The kayakers hold their line on the lip: air them for the bonus, or throw a lip
 *   move's spray over them for less.
 */
export type Species='dolphins'|'turtle'|'whale'|'orca'|'shark'|'jellyfish'|'jetski'|'kayak'|'dinghy';
export const FRIENDS:readonly Species[]=['dolphins','turtle','whale','orca'];
export const HAZARDS:readonly Species[]=['shark','jellyfish'];
/** Hurdles (the user, Oct 16: "jetski hurdles at snapper, angry kayakers anywhere and inflatable boat anywhere"): on the
 * face in the rider's way. Hit one and he bails; air over it for a bonus. */
export const OBSTACLES:readonly Species[]=['jetski','kayak','dinghy'];
export const isHazard=(s:Species)=>HAZARDS.includes(s);
export const isObstacle=(s:Species)=>OBSTACLES.includes(s);

/** Each wave's chance of each, where it lives (the real animals of the place: J-Bay's dolphins, whites and humpbacks,
 * the Gold Coast's bluebottles and bull sharks, Hawaii's honu and winter whales, the Pacific reefs' turtles and reef
 * sharks). The wave pool has none. */
export const BREAK_FAUNA:Readonly<Record<string,Partial<Record<Species,number>>>>={
 cloudbreak:{dolphins:.12,turtle:.12,whale:.05,shark:.08,kayak:.08,dinghy:.06},
 jbay:{dolphins:.22,whale:.08,orca:.04,shark:.1,kayak:.08,dinghy:.06},
 snapper:{dolphins:.15,whale:.08,shark:.06,jellyfish:.2,jetski:.35,kayak:.08,dinghy:.06},
 duranbah:{dolphins:.15,shark:.08,jellyfish:.25,jetski:.12,kayak:.08,dinghy:.06},
 hts:{turtle:.15,shark:.05,kayak:.08,dinghy:.06},
 'desert-point':{turtle:.12,shark:.05,kayak:.08,dinghy:.06},
 teahupoo:{dolphins:.15,turtle:.12,orca:.03,shark:.08,kayak:.08,dinghy:.06},
 temae:{dolphins:.12,turtle:.15,orca:.03,shark:.05,kayak:.08,dinghy:.06},
 'skeleton-bay':{dolphins:.12,orca:.05,shark:.06,jellyfish:.1,kayak:.08,dinghy:.06},
 'g-land':{turtle:.12,shark:.06,kayak:.08,dinghy:.06},
 nias:{turtle:.12,kayak:.08,dinghy:.06},
 sunset:{dolphins:.12,turtle:.15,whale:.08,shark:.05,kayak:.08,dinghy:.06},
 pipeline:{turtle:.18,shark:.08,kayak:.08,dinghy:.06},
 waimea:{turtle:.15,whale:.1,shark:.06,kayak:.08,dinghy:.06},
 lowers:{dolphins:.2,shark:.06,kayak:.08,dinghy:.06},
 macaronis:{dolphins:.08,turtle:.12,kayak:.08,dinghy:.06},
 beran:{dolphins:.08,turtle:.1,shark:.08,kayak:.08,dinghy:.06},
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
 /** The fin heads up the line toward the rider at `speed` (negative: toward him), low on the face. */
 shark:{ahead:[90,170] as const,u:.15,speed:-3,warnAt:50,reach:{x:2,u:.03}},
 jellyfish:{count:7,ahead:[50,140] as const,spread:14,u:[.115,.16] as const,warnAt:40,reach:{x:1.3,u:.022},stingGap:1},
 /** Hurdles: where on the face, how fast up the line toward him, the hit's reach, and the air that clears one (along
  * the line, and how high above the face, m). */
 jetski:{ahead:[70,140] as const,u:.18,speed:-7,warnAt:55,reach:{x:2.6,u:.035},clear:{x:3.6,height:1},flow:1.5,points:.4},
 /** The kayakers hold their line on the lip (user, Oct 2026: "make the kayakers hold the line of the lip of the wave"),
  * paddling to stay put: air over them for the bonus, or spray them (HURDLE_SPRAY). */
 kayak:{ahead:[60,140] as const,u:.245,speed:0,warnAt:45,reach:{x:2.6,u:.035},clear:{x:3.4,height:1},flow:1.5,points:.4},
 dinghy:{ahead:[60,150] as const,u:.135,speed:0,warnAt:45,reach:{x:2.6,u:.035},clear:{x:3.6,height:1},flow:1.5,points:.4},
} as const;
/** Spraying a hurdle sinks it (the user, Oct 19 2026: "it should sink them ... same with the guy on jetski and
 * inflatable"): any move throwing spray (a lip move, a cutback, a □ + △ turn; not a floater) from `ahead` m short of it
 * to past it, at its height on the face or above it (the spray comes down the face onto the jet ski and the dinghy below
 * the lip): a flat `bonus` and `flow`. Airing over one is harder and pays HURDLE_AIR_BONUS (the user: "airing [a] hurdle
 * is h[a]rd it should be 10000 and spray ... 5000"). */
export const HURDLE_SPRAY={ahead:[-4,12] as const,below:.06,above:.14,flow:.75,bonus:5000} as const;
export const HURDLE_AIR_BONUS=10000;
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
}
export interface WildlifeRider {x:number;u:number;grounded:boolean;riding:boolean;/** Height above the face (m) in the air. */airHeight?:number;
 /** A lip move throwing its spray now (a snap, a fin blast, a re-entry, a tail release, a carving 360). */lipMove?:boolean}
/** `spray`: a hurdle sprayed and sunk (HURDLE_SPRAY). */
export type WildlifeEvent={type:'warn'|'bonus'|'spray'|'hit';encounter:Encounter};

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
    if(r.riding&&r.grounded&&Math.abs(ahead)<=w.reach.x&&Math.abs(r.u-e.u)<=w.reach.u){e.hit=e.done=true;emit('hit',e);}
    break;}
   case 'jetski':case 'kayak':case 'dinghy':{
    const w=WILDLIFE[e.species];
    if(!e.warned&&ahead<w.warnAt){e.warned=true;emit('warn',e);}
    if(!r.riding)break;
    if(!r.grounded&&(r.airHeight??0)>=w.clear.height&&Math.abs(ahead)<=w.clear.x){e.rewarded=e.done=true;e.how='air';emit('bonus',e);}
    // Spray thrown onto it sinks it (and turns him off it before he runs into it).
    else if(r.grounded&&r.lipMove&&ahead>=HURDLE_SPRAY.ahead[0]&&ahead<=HURDLE_SPRAY.ahead[1]&&r.u-e.u>=-HURDLE_SPRAY.below&&r.u-e.u<=HURDLE_SPRAY.above){e.rewarded=e.done=true;e.how='spray';emit('spray',e);}
    else if(r.grounded&&Math.abs(ahead)<=w.reach.x&&Math.abs(r.u-e.u)<=w.reach.u){e.hit=e.done=true;emit('hit',e);}
    break;}
   case 'jellyfish':{
    const w=WILDLIFE.jellyfish;
    if(!e.warned&&ahead<w.warnAt){e.warned=true;emit('warn',e);}
    // One sting a pass through the bloom (each float once, a second apart).
    if(r.riding&&r.grounded&&!(e.dwell>0&&e.age-e.dwell<w.stingGap))for(const m of e.members){
     if(m.stung||Math.abs(e.x+m.dx-r.x)>w.reach.x||Math.abs(e.u+m.du-r.u)>w.reach.u)continue;
     m.stung=true;e.hit=true;e.dwell=e.age;emit('hit',e);break;
    }
    break;}
  }
 }
 return events??NONE;
}
