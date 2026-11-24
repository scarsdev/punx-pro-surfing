import {beachPark,isBeachPark,type ParkKind} from './beach-park';
import {breakPosition,breakVariant,closeoutSections} from './break-profile';
import {shoalExtent} from './line-sections';
import {waveLineSections,type WaveSettings} from './wave';

/**
 * A beach park's gaps (user, Nov 3 2026: "its not fun enough ... Think how can this be made more fun for users like a
 * skate park for skaters"). A skate park's obstacles are each there for a move, and a skate game names the move made
 * on one: a gap, with its own points. Duranbah's obstacles (beach-park.ts) are the same: each has the move it's for,
 * and making that move on it is its gap, named on the screen with points and Flowmeter fill:
 * - a wedge: WEDGE LAUNCH (an air off it), WEDGE SMASH (a lip hit on it), WEDGE FLOAT (a floater over it);
 * - a backwash ramp: BACKWASH BOOST (an air off it, the biggest it gets);
 * - a spine: SPINE TRANSFER (an air off its first wedge, landed past the dip on its second);
 * - a closeout section: SECTION GAP (an air over it, landed on the face beyond), LIP SLIDE (a floater along it),
 *   SECTION SMASH (a lip hit into it, or a closeout turn off it);
 * - a sandbank barrel: SANDBANK SLOT (its barrel, made);
 * - a deep gutter: GUTTER CARVE (a cutback or a carve in it);
 * - a fast hollow bank: SPEED RUN (ridden end to end, on your feet).
 * Only made moves count (banked: landed, ridden out), as a skate game's gap only counts if you roll away. Gaps one after
 * another, each within `chain` s of the last, are a line: each pays more than the last, up to `most` times. The same gap
 * again on one wave pays `repeat` as much. Every gap found at the break is kept (the checklist: NEW GAP, 3/11). */
export type GapId='wedge-launch'|'wedge-smash'|'wedge-float'|'backwash-boost'|'spine-transfer'|'section-gap'|'lip-slide'|'section-smash'|'sandbank-slot'|'gutter-carve'|'speed-run';
export interface GapConfig {name:string;
 /** Points: a share of a tour pro's wave at the break (timed-run.ts runReference), as the hurdles' (wildlife.ts). */
 points:number;
 /** Flowmeter fill (surf-flowmeter.ts bonus). */flow:number;
 /** What makes it, for the checklist. */how:string}
export const PARK_GAPS:Readonly<Record<GapId,GapConfig>>={
 'wedge-launch':{name:'WEDGE LAUNCH',points:.2,flow:.1,how:'An air off a wedge'},
 'wedge-smash':{name:'WEDGE SMASH',points:.12,flow:.06,how:'A lip hit on a wedge'},
 'wedge-float':{name:'WEDGE FLOAT',points:.12,flow:.06,how:'A floater over a wedge'},
 'backwash-boost':{name:'BACKWASH BOOST',points:.25,flow:.12,how:'An air off a backwash ramp'},
 'spine-transfer':{name:'SPINE TRANSFER',points:.4,flow:.16,how:'An air off a spine\'s first wedge, landed past the dip on its second'},
 'section-gap':{name:'SECTION GAP',points:.35,flow:.14,how:'An air over a closeout section, landed on the face beyond it'},
 'lip-slide':{name:'LIP SLIDE',points:.15,flow:.08,how:'A floater along a closeout section'},
 'section-smash':{name:'SECTION SMASH',points:.12,flow:.06,how:'A lip hit into a closeout section'},
 'sandbank-slot':{name:'SANDBANK SLOT',points:.25,flow:.12,how:'A sandbank barrel, made'},
 'gutter-carve':{name:'GUTTER CARVE',points:.1,flow:.05,how:'A cutback or a carve in a deep gutter'},
 'speed-run':{name:'SPEED RUN',points:.1,flow:.05,how:'A fast hollow bank ridden end to end'},
};
export const GAP_IDS=Object.keys(PARK_GAPS) as GapId[];
export const PARK_GAP={
 /** Seconds from one gap to the next that keep the line going; each gap in it pays `step` more, up to `most` times. */
 chain:6,step:.5,most:3,
 /** The same gap again on one wave: this share of its points (the judges' repeats add next to nothing either). */
 repeat:.5,
 /** An air launched up to this far (m) before an obstacle is off it (as a section's lift reaches: surf-aerial.ts). */
 lead:8,
 /** A turn is on an obstacle from this far before it to this far past its end (m): its spray, its slide, its ride-out. */
 turn:[3,4] as readonly [number,number],
 /** A section gap lands no more than this short of the section's end (m); a spine transfer this far past its dip. */
 land:3,dip:2,
 /** A fast bank is entered within this of its start (m) to be ridden end to end. */enter:6,
} as const;

/** One of the wave's obstacles as surfed: its kind, its stretch (wave-local x, m) and, a spine, its dip between its two
 * wedges. */
export interface ParkSpot {kind:ParkKind;x0:number;x1:number;mid?:number}
/** This wave's obstacles (none at a break that isn't a park, or a wave without a variant): those that are there to
 * surf, the sections that break (line-sections.ts) and the banks short of where the wave shuts down. */
export function parkSpots(s:WaveSettings):ParkSpot[]{
 const p=s.profile;if(!p||s.secret||!isBeachPark(p.id))return [];
 const variant=breakVariant(p);if(!variant)return [];
 const sections=waveLineSections(s).map(o=>({ext:shoalExtent(o.shoal),peak:o.peak})),close=closeoutSections(p)[0];
 const end=close?breakPosition(p,close.start):Infinity,out:ParkSpot[]=[];
 for(const f of beachPark(p.id,p.seed,variant,p.length)){
  const x0=breakPosition(p,f.start),x1=breakPosition(p,f.end);
  if(f.kind==='gutter'||f.kind==='hollow'){if(x0<end)out.push({kind:f.kind,x0,x1:Math.min(x1,end)});continue;}
  const mine=sections.filter(({ext:[a,b]})=>a<x1&&b>x0);if(!mine.length)continue;
  // (Its stretch and its sections' together: a bank's fall may run a metre or two on past it.)
  const a=Math.min(x0,...mine.map(o=>o.ext[0])),b=Math.max(x1,...mine.map(o=>o.ext[1]));
  if(f.kind==='spine'&&mine.length<2)out.push({kind:'wedge',x0:a,x1:b});
  // (A spine's dip: halfway between its wedges' peaks.)
  else out.push({kind:f.kind,x0:a,x1:b,...(f.kind==='spine'?{mid:(mine[0].peak+mine[1].peak)/2}:{})});
 }
 return out;
}

/** The rider this step: where (wave-local x, m), on their feet or flying, in a barrel, the tail flair under way (its
 * id and mode, surf-tail-flair.ts), and whether still riding (not wiped out). */
export interface ParkRider {x:number;grounded:boolean;inBarrel:boolean;riding:boolean;flair?:{id:number;mode:string}}
/** A move banked this step (surf-scoring.ts TrickScore): its kind and name. */
export interface ParkBanked {kind:string;name:string;status:string}
export interface ParkGapEvent {gap:GapId;
 /** Its place in the line (1: on its own) and what that pays (x), a repeat's share in. */
 chain:number;multiplier:number;repeat:boolean}
type TurnKind='floater'|'lip'|'carve';
/** What kind of turn a banked one is, by its name (surf-scoring.ts names them). */
export function turnKind(name:string):TurnKind|undefined{
 if(/floater/i.test(name))return 'floater';
 if(/cutback|carve|roundhouse/i.test(name))return 'carve';
 if(/snap|re-?entry|blast|tail|reo|release|hit|closeout turn/i.test(name))return 'lip';
 return undefined;
}
const within=(o:ParkSpot,x:number,before=0,after=0)=>x>=o.x0-before&&x<=o.x1+after;
const NONE:readonly ParkGapEvent[]=Object.freeze([]);
/** One wave's gaps: begin with its obstacles as the ride starts, step once a simulation step with the rider and the
 * moves banked, fail on a wipeout. */
export function createParkGaps(){
 let spots:ParkSpot[]=[],time=0,last=-Infinity,chain=0;
 let launch:number|undefined,wasGrounded=true,entry:number|undefined,wasInside=false,flair:{id:number;x:number}|undefined;
 const made=new Map<GapId,number>(),runs=new Set<ParkSpot>(),ran=new Set<ParkSpot>();
 function clear(){launch=entry=flair=undefined;wasGrounded=true;wasInside=false;runs.clear();ran.clear();}
 function gap(id:GapId,out:ParkGapEvent[]){
  chain=time-last<=PARK_GAP.chain?chain+1:1;last=time;
  const repeat=made.has(id);made.set(id,(made.get(id)??0)+1);
  out.push({gap:id,chain,multiplier:Math.min(PARK_GAP.most,1+PARK_GAP.step*(chain-1))*(repeat?PARK_GAP.repeat:1),repeat});
 }
 function air(x0:number,x1:number,out:ParkGapEvent[]){
  const spot=spots.find(o=>o.kind!=='gutter'&&o.kind!=='hollow'&&o.kind!=='barrel'&&within(o,x0,PARK_GAP.lead));if(!spot)return;
  if(spot.kind==='ramp')gap('backwash-boost',out);
  else if(spot.kind==='spine')gap(x0<spot.mid!&&x1>=spot.mid!+PARK_GAP.dip?'spine-transfer':'wedge-launch',out);
  else if(spot.kind==='wedge')gap('wedge-launch',out);
  else if(spot.kind==='closeout'&&x1>=spot.x1-PARK_GAP.land)gap('section-gap',out);
 }
 function turn(name:string,x:number,out:ParkGapEvent[]){
  const kind=turnKind(name);if(!kind)return;
  const spot=spots.find(o=>within(o,x,PARK_GAP.turn[0],PARK_GAP.turn[1]));if(!spot)return;
  const wedge=spot.kind==='wedge'||spot.kind==='spine'||spot.kind==='ramp';
  if(kind==='floater'&&spot.kind==='closeout')gap('lip-slide',out);
  else if(kind==='floater'&&wedge)gap('wedge-float',out);
  else if(kind==='lip'&&spot.kind==='closeout')gap('section-smash',out);
  else if(kind==='lip'&&wedge)gap('wedge-smash',out);
  else if(kind==='carve'&&spot.kind==='gutter')gap('gutter-carve',out);
 }
 return {
  get spots():readonly ParkSpot[]{return spots;},
  /** The line going now (gaps in it, 0: none). */get chain(){return time-last<=PARK_GAP.chain?chain:0;},
  /** Gaps made this wave, by id (how many times). */get made():ReadonlyMap<GapId,number>{return made;},
  begin(next:ParkSpot[]){spots=next;time=0;last=-Infinity;chain=0;made.clear();clear();},
  step(r:ParkRider,banked:readonly ParkBanked[],dt:number):readonly ParkGapEvent[]{
   if(!spots.length||!(dt>0))return NONE;
   time+=dt;let out:ParkGapEvent[]|undefined;const events=()=>out??=[];
   if(!r.riding){chain=0;last=-Infinity;clear();return NONE;}
   if(wasGrounded&&!r.grounded)launch=r.x;
   wasGrounded=r.grounded;
   if(r.inBarrel&&!wasInside)entry=r.x;
   wasInside=r.inBarrel;
   if(r.flair&&r.flair.id!==flair?.id)flair={id:r.flair.id,x:r.x};
   for(const b of banked){
    if(b.status!=='banked')continue;
    if(b.kind==='air'&&launch!==undefined){air(launch,r.x,events());launch=undefined;}
    else if(b.kind==='barrel'){const at=entry??r.x;if(spots.some(o=>o.kind==='barrel'&&(within(o,at,6,4)||within(o,r.x,6,4))))gap('sandbank-slot',events());entry=undefined;}
    else if(b.kind==='turn')turn(b.name,flair?.x??r.x,events());
   }
   // A fast bank ridden end to end: in by its start, out past its end still riding.
   for(const o of spots){
    if(o.kind!=='hollow'||ran.has(o))continue;
    if(r.x>=o.x0&&r.x<=o.x0+PARK_GAP.enter)runs.add(o);
    if(runs.has(o)&&r.x>o.x1){ran.add(o);gap('speed-run',events());}
   }
   return out??NONE;
  },
  /** A wipeout: the line's gone, and anything under way with it. */
  fail(){chain=0;last=-Infinity;clear();},
  clear(){spots=[];made.clear();chain=0;last=-Infinity;clear();},
 };
}
export type ParkGaps=ReturnType<typeof createParkGaps>;

/** The gaps found at a break, kept between sessions: NEW GAP the first time, and how many of them. */
export const PARK_GAP_KEY='breakwater.parkGaps';
type Store=Pick<Storage,'getItem'|'setItem'>;
export function foundGaps(store:Store|undefined,breakId:string):Set<GapId>{
 try{const all=JSON.parse(store?.getItem(PARK_GAP_KEY)??'{}') as Record<string,string[]>;return new Set((all[breakId]??[]).filter((g):g is GapId=>g in PARK_GAPS));}
 catch{return new Set();}
}
/** Keeps a gap found; whether it's new, and how many of them have been found there now. */
export function recordGap(store:Store|undefined,breakId:string,gap:GapId){
 const found=foundGaps(store,breakId),fresh=!found.has(gap);
 if(fresh){
  found.add(gap);
  try{const all=JSON.parse(store?.getItem(PARK_GAP_KEY)??'{}') as Record<string,string[]>;all[breakId]=[...found];store?.setItem(PARK_GAP_KEY,JSON.stringify(all));}catch{/* private mode: this session only */}
 }
 return {fresh,found:found.size,total:GAP_IDS.length};
}
