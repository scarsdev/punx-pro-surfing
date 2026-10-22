import {BREAK_IDS} from './break-profile';
import {STAT_KEYS,STAT_UPGRADES,type StatKey} from './rider-upgrades';
import {isRiderId,type RiderId} from './surf-roster';

/**
 * Stat points' pickups (user's v1 scope, Oct 16 2026: "hidden pickups that upgrade your surfer"). Two at every venue,
 * 36 in all: every rating maxed (rider-upgrades.ts: six ratings, six pips each). Each surfer finds his own (the user:
 * "attached to each surfer so players can gradually make each player fully statted if they put enough game time in"),
 * and spends them on the STATS screen in the pause menu.
 * They sit off the easy line, on this wave's own sections (waves are laid out fresh every takeoff, so a pickup belongs
 * to a feature, not a fixed spot):
 * - the first: deep in the wave's first barrel section where the break barrels, else a big air off its first air section;
 * - the second: the lip right at the end of the wave, for riding all of it.
 * They show only when close, so they are found, not aimed at from the takeoff.
 */
// (Angourie Point, added Oct 22 2026, has none yet: two more would leave two found points with nothing to spend them on.)
export const STAT_VENUES=[...BREAK_IDS.filter(id=>id!=='angourie'),'wave-pool'] as const;
export const STAT_POINTS={perVenue:2,
 /** A pickup shows this far ahead down the line (m). */showAhead:70,
 /** Taken: in the tube within `barrel` m along; airborne at least `airHeight` m within `air` m; at the lip (u from
  * `lipU`, or off it) within `lip` m. */
 reach:{barrel:10,air:6,lip:3},airHeight:2.4,lipU:.228,
 /** The first air pickup with no air section ahead: this far down the line; the end pickup: this far short of the end. */
 airFallback:90,endMargin:30,
 /** The wave pool has no end on its profile: its end pickup sits this far from the ride's start. */poolEnd:400,
} as const;
export type PickupSpot='barrel'|'high'|'lip';
export interface StatPickup {readonly id:string;readonly char:string;readonly spot:PickupSpot;readonly x:number;readonly u:number;collected:boolean}
export const HINTS:Readonly<Record<'barrel'|'high'|'end',string>>={barrel:'DEEP IN THE FIRST BARREL',high:'A BIG AIR OFF THE FIRST AIR SECTION',end:'THE LIP AT THE END OF THE WAVE'};
export const pickupId=(venue:string,slot:1|2)=>`${venue}:${slot}`;

/** This wave's two pickups at `venue` (only the ones `found` hasn't got): `barrels` says whether the break barrels. */
export function placeStatPickups(venue:string,o:{startX:number;endX?:number;air?:readonly number[];barrel?:readonly number[];barrels:boolean},found:ReadonlySet<string>=new Set()):StatPickup[]{
 if(!(STAT_VENUES as readonly string[]).includes(venue))return [];
 const P=STAT_POINTS,ahead=(xs:readonly number[]|undefined,from:number)=>(xs??[]).filter(x=>Number.isFinite(x)&&x>=from).sort((a,b)=>a-b)[0];
 const end=o.endX!==undefined&&Number.isFinite(o.endX)?o.endX-P.endMargin:o.startX+P.poolEnd;
 const tube=o.barrels?ahead(o.barrel,o.startX+20):undefined;
 const first:[PickupSpot,number]=tube!==undefined?['barrel',tube]:['high',ahead(o.air,o.startX+30)??o.startX+P.airFallback];
 const out:StatPickup[]=[];
 if(!found.has(pickupId(venue,1)))out.push({id:pickupId(venue,1),char:'+',spot:first[0],x:Math.min(first[1],end-20),u:first[0]==='barrel'?.2:.25,collected:false});
 if(!found.has(pickupId(venue,2)))out.push({id:pickupId(venue,2),char:'+',spot:'lip',x:end,u:.245,collected:false});
 return out;
}
export interface PickupRider {x:number;u:number;grounded:boolean;airHeight:number;inBarrel:boolean}
export function pickupHit(p:StatPickup,r:PickupRider){
 const P=STAT_POINTS,dx=Math.abs(r.x-p.x);
 if(!Number.isFinite(dx))return false;
 if(p.spot==='barrel')return r.inBarrel&&dx<=P.reach.barrel;
 if(p.spot==='high')return !r.grounded&&r.airHeight>=P.airHeight&&dx<=P.reach.air;
 return dx<=P.reach.lip&&(!r.grounded||r.u>=P.lipU);
}

/** A surfer's stat points: the pickups he has found and the pips he has spent. */
export interface SurferStatPoints {found:string[];spent:Record<StatKey,number>}
export const STAT_POINTS_KEY='breakwater-stat-points';
const empty=():SurferStatPoints=>({found:[],spent:Object.fromEntries(STAT_KEYS.map(k=>[k,0])) as Record<StatKey,number>});
const ids=new Set(STAT_VENUES.flatMap(v=>[pickupId(v,1),pickupId(v,2)]));
export function readStatPoints(storage:Pick<Storage,'getItem'>|undefined,surfer:RiderId):SurferStatPoints{
 try{
  const all=JSON.parse(storage?.getItem(STAT_POINTS_KEY)??'{}') as Record<string,Partial<SurferStatPoints>>;
  const raw=all&&typeof all==='object'&&Object.hasOwn(all,surfer)?all[surfer]:undefined;if(!raw||typeof raw!=='object')return empty();
  const found=[...new Set((Array.isArray(raw.found)?raw.found:[]).filter((id):id is string=>typeof id==='string'&&ids.has(id)))];
  const out=empty();out.found=found;
  // Spent never runs past the cap or past what was found (an edited save can't buy pips).
  let left=found.length;
  for(const k of STAT_KEYS){const n=Math.max(0,Math.min(STAT_UPGRADES.cap,left,Math.floor(Number(raw.spent?.[k])||0)));out.spent[k]=n;left-=n;}
  return out;
 }catch{return empty();}
}
function write(storage:Pick<Storage,'getItem'|'setItem'>|undefined,surfer:RiderId,points:SurferStatPoints){
 try{
  const all=JSON.parse(storage?.getItem(STAT_POINTS_KEY)??'{}') as Record<string,unknown>;
  const next:Record<string,unknown>={};
  for(const [id,value] of Object.entries(all&&typeof all==='object'&&!Array.isArray(all)?all:{}))if(isRiderId(id))next[id]=value;
  next[surfer]=points;storage?.setItem(STAT_POINTS_KEY,JSON.stringify(next));
 }catch{}
}
export const spentPips=(p:SurferStatPoints)=>STAT_KEYS.reduce((n,k)=>n+p.spent[k],0);
export const unspent=(p:SurferStatPoints)=>Math.max(0,p.found.length-spentPips(p));
export const TOTAL_PICKUPS=STAT_VENUES.length*STAT_POINTS.perVenue;
/** A pickup found by this surfer: false if he already had it. */
export function findPickup(storage:Pick<Storage,'getItem'|'setItem'>|undefined,surfer:RiderId,id:string){
 if(!ids.has(id))return false;
 const p=readStatPoints(storage,surfer);if(p.found.includes(id))return false;
 p.found.push(id);write(storage,surfer,p);return true;
}
/** One point into a rating: false with none to spend or the rating maxed. */
export function spendPoint(storage:Pick<Storage,'getItem'|'setItem'>|undefined,surfer:RiderId,key:StatKey){
 const p=readStatPoints(storage,surfer);
 if(!unspent(p)||p.spent[key]>=STAT_UPGRADES.cap)return false;
 p.spent[key]++;write(storage,surfer,p);return true;
}
