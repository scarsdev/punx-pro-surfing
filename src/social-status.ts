import type {LadderTier,LadderVenue} from './career-ladder';
import {isRiderId,type RiderId} from './surf-roster';
import type {StatPickup} from './stat-points';

/**
 * Social status (the user, Oct 17 2026): each surfer's IG following, built "as you succeed" (good waves, the Goal Tape's
 * goals, tiers won: worth more the higher the tier) and jumped by the IG boosts: a smartphone showing its boost (the
 * user: "lets make IG boosts the phone"), one hidden at each of ten stops of the World Tour career, worth "1000
 * followers, 2500 followers and 5k, 10k, 25k, 50k, 100k, 250k, 500k, 1m as the game progresses to CT tour". Each surfer
 * has his own following, like his stat points; a boost is found once by each.
 */
export const SOCIAL_KEY='breakwater-social';
export const BOOST_VALUES=['1K','2.5K','5K','10K','25K','50K','100K','250K','500K','1M'] as const;
export type BoostValue=typeof BOOST_VALUES[number];
export interface IgBoost {readonly id:string;readonly tier:LadderTier;readonly venue:LadderVenue;readonly value:BoostValue;readonly followers:number}
const boost=(tier:LadderTier,venue:LadderVenue,value:BoostValue,followers:number):IgBoost=>({id:`${tier}:${venue}`,tier,venue,value,followers});
/** One a stop, bigger as the career climbs: the slabs and the Eddie hold the biggest. */
export const IG_BOOSTS:readonly IgBoost[]=[
 boost('grom','wave-pool','1K',1_000),boost('grom','duranbah','2.5K',2_500),boost('grom','lowers','5K',5_000),
 boost('ripper','snapper','10K',10_000),boost('ripper','jbay','25K',25_000),boost('ripper','macaronis','50K',50_000),
 boost('qs','g-land','100K',100_000),boost('qs','beran','250K',250_000),
 boost('ct','teahupoo','500K',500_000),boost('ct','waimea','1M',1_000_000),
];
export const boostAt=(tier:LadderTier|undefined,venue:LadderVenue|undefined)=>IG_BOOSTS.find(d=>d.tier===tier&&d.venue===venue);
/** A marker's character for a boost's phone (combo-letters-view.ts, collectibles.ts). */
export const boostChar=(value:BoostValue)=>`phone:${value}`;

/** The titles a following earns. */
export const SOCIAL_STATUS=[{at:0,title:'UNKNOWN'},{at:1_000,title:'LOCAL HERO'},{at:10_000,title:'ON THE RISE'},{at:100_000,title:'INFLUENCER'},{at:500_000,title:'STAR'},{at:1_000_000,title:'ICON'}] as const;
export function socialStatus(followers:number){
 const index=SOCIAL_STATUS.findLastIndex(s=>followers>=s.at),now=SOCIAL_STATUS[Math.max(0,index)],next=SOCIAL_STATUS[index+1];
 return {title:now.title,next,share:next?(followers-now.at)/(next.at-now.at):1};
}
/** A following the way IG writes it: 950, 1.2K, 12.4K, 124K, 1.2M. */
export function formatFollowers(n:number){
 const v=Math.max(0,Math.floor(n)),one=(x:number,unit:string)=>`${x>=100?Math.floor(x):Math.floor(x*10)/10}${unit}`;
 return v<1_000?String(v):v<1_000_000?one(v/1_000,'K'):one(v/1_000_000,'M');
}

/** What success is worth, by where it was done: a 10-point wave (less for less, nothing for a 4 or under: a solid
 * wave, judging-scale), each goal made, a tier won. Free Surf counts as the GROM's crowd plus a little. */
export const FOLLOWER_GAINS={
 wave:{free:400,grom:300,ripper:1_200,qs:5_000,ct:18_000},
 goal:{grom:250,ripper:1_000,qs:4_000,ct:12_000},
 tier:{grom:2_500,ripper:10_000,qs:50_000,ct:200_000},
} as const;
export type FollowerStage=LadderTier|'free';
export function waveFollowers(score:number,stage:FollowerStage){
 const share=Math.max(0,Math.min(1,(score-4)/6));
 return Math.round(FOLLOWER_GAINS.wave[stage]*share**1.6/10)*10;
}

export interface SocialRecord {followers:number;boosts:string[]}
type Store=Pick<Storage,'getItem'>;type Writable=Pick<Storage,'getItem'|'setItem'>;
function readAll(storage:Store|undefined):Partial<Record<RiderId,SocialRecord>>{
 try{
  const raw=JSON.parse(storage?.getItem(SOCIAL_KEY)??'{}');const out:Partial<Record<RiderId,SocialRecord>>={};
  if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const [id,r] of Object.entries(raw as Record<string,Partial<SocialRecord>>)){
   if(!isRiderId(id)||!r||typeof r!=='object')continue;
   // (Saves from before the boosts were named keep theirs, as `dolls`.)
   const found=Array.isArray(r.boosts)?r.boosts:Array.isArray((r as {dolls?:unknown}).dolls)?(r as {dolls:string[]}).dolls:[];
   out[id]={followers:Number.isFinite(r.followers)?Math.max(0,Math.floor(r.followers!)):0,boosts:[...new Set(found.filter(d=>IG_BOOSTS.some(x=>x.id===d)))]};
  }
  return out;
 }catch{return {};}
}
export function readSocial(storage:Store|undefined,rider:RiderId):SocialRecord{
 return readAll(storage)[rider]??{followers:0,boosts:[]};
}
function write(storage:Writable|undefined,rider:RiderId,record:SocialRecord){
 const all=readAll(storage);all[rider]=record;try{storage?.setItem(SOCIAL_KEY,JSON.stringify(all));}catch{}
}
export interface FollowerGain {gained:number;before:number;after:number;
 /** The title, when the gain earned a new one. */promoted?:string}
/** Followers gained (none for nothing). */
export function addFollowers(storage:Writable|undefined,rider:RiderId,amount:number):FollowerGain{
 const record=readSocial(storage,rider),before=record.followers,gained=Math.max(0,Math.floor(amount));
 if(!gained)return {gained,before,after:before};
 const after=before+gained;write(storage,rider,{...record,followers:after});
 const was=socialStatus(before).title,now=socialStatus(after).title;
 return {gained,before,after,...(now!==was?{promoted:now}:{})};
}
/** A boost found: its followers, the first time this surfer finds it (undefined after). */
export function findBoost(storage:Writable|undefined,rider:RiderId,found:IgBoost):FollowerGain|undefined{
 const record=readSocial(storage,rider);if(record.boosts.includes(found.id))return undefined;
 write(storage,rider,{...record,boosts:[...record.boosts,found.id]});
 return addFollowers(storage,rider,found.followers);
}

/** Where a stop's boost hides on this wave (waves are laid out fresh every takeoff, so it belongs to a feature): off
 * the line the stat points take (stat-points.ts: the first barrel or air, the end lip): deep in the wave's last barrel
 * section where the break barrels and it has a second, else a big air off its last air section, else a big air
 * halfway down the line. */
export function placeBoost(found:IgBoost,o:{startX:number;endX?:number;air?:readonly number[];barrel?:readonly number[];barrels:boolean}):StatPickup{
 const after=(xs:readonly number[]|undefined)=>(xs??[]).filter(x=>Number.isFinite(x)&&x>=o.startX+30).sort((a,b)=>a-b);
 const end=o.endX!==undefined&&Number.isFinite(o.endX)?o.endX-50:o.startX+300;
 const tubes=o.barrels?after(o.barrel):[],airs=after(o.air);
 const spot:[StatPickup['spot'],number]=tubes.length>1?['barrel',tubes.at(-1)!]:airs.length?['high',airs.at(-1)!]:['high',o.startX+(end-o.startX)/2];
 return {id:found.id,char:boostChar(found.value),spot:spot[0],x:Math.min(spot[1],end),u:spot[0]==='barrel'?.2:.25,collected:false};
}
