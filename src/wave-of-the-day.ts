import {rideWaveVariant,type BreakId} from './break-profile';
import {WOTD_BREAK_IDS,wotdBreak} from './wotd-calendar';
import {DAY_MS,dailyForecast,forecastConditions,forecastDay,forecastRoll,tideAt,type DailyForecast} from './daily-forecast';
import {normalizeSessionConditions,type SessionConditions} from './surf-session-conditions';
import {waveQuality} from './wave-quality';

/**
 * Wave of the Day (the user, Nov 10 2026: "lets add conditions and wave of the day"; their picks: judged score, best of
 * unlimited tries, kept on this machine first). One wave a day for everyone: one break, its forecast that day with the
 * tide held at the day's noon (UTC), and one wave, the same every time you paddle into it. Shared waves come from
 * break-profile.ts rideWaveVariant's `shared` path (the async heats' fixed waves), from the day's seed. Ranked by the
 * judges' score, arcade points breaking a tie; the bests stay on this machine (an online board can come later, from
 * the same records). A new wave comes at 00:00 UTC.
 */
export const WOTD_BREAKS:readonly BreakId[]=WOTD_BREAK_IDS;
export const WOTD_STORAGE='breakwater-wave-of-the-day-v1';
/** The days of records kept. */
export const WOTD_KEEP_DAYS=120;

export {wotdBreak} from './wotd-calendar';

export interface WaveOfTheDay {
 readonly day:number;readonly breakId:BreakId;readonly height:number;
 /** The wave's seed, and the wave it makes (rideWaveVariant's shared wave 0). */
 readonly seed:number;readonly variant:number;
 readonly forecast:DailyForecast;readonly tide:number;readonly conditions:Readonly<SessionConditions>;
}
/** The day's wave. Its seed is the first of the day's rolls whose wave comes out clean (wave-quality.ts): a mushy or
 * closed-out wave of the day would be the one everyone remembers. */
export function waveOfTheDay(day=forecastDay()):WaveOfTheDay{
 const breakId=wotdBreak(day),noon=day*DAY_MS+DAY_MS/2,forecast=dailyForecast(breakId,noon),tide=tideAt(breakId,noon).level;
 let seed=1,variant=0;
 for(let i=0;i<64;i++){seed=Math.floor(forecastRoll(day,breakId,1000+i)*4294967295)>>>0||1;variant=rideWaveVariant({shared:true,waveIndex:0,seed});if(waveQuality(variant)==='clean')break;}
 const conditions=normalizeSessionConditions({...forecastConditions(forecast,tide,0),seed});
 return {day,breakId,height:forecast.height,seed,variant,forecast,tide,conditions};
}
/** The game's `?wotd=<day>` at `?break=`: that day's wave, if the break is the day's (a stale or edited link isn't). */
export function wotdFromQuery(day:string|null,breakId:string|null,now=Date.now()):WaveOfTheDay|undefined{
 const d=Number(day);if(day===null||!Number.isInteger(d)||d<0||d>forecastDay(now)+1)return undefined;
 const w=waveOfTheDay(d);return w.breakId===breakId?w:undefined;
}
/** A small seeded random (mulberry32) for the day's wave's own rolls (its wildlife, its blowouts). */
export function seededRandom(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}

export interface WotdBest {readonly score:number;readonly points:number;readonly surferId:string;readonly board:string;readonly at:number}
export interface WotdDay {readonly breakId:string;readonly attempts:number;readonly best?:WotdBest}
export interface WotdSave {readonly v:1;readonly days:Readonly<Record<string,WotdDay>>}
type Store=Pick<Storage,'getItem'|'setItem'>;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
export function readWotd(storage?:Pick<Storage,'getItem'>):WotdSave{
 try{
  const raw=JSON.parse(storage?.getItem(WOTD_STORAGE)??'{}') as {days?:Record<string,Partial<WotdDay>>},days:Record<string,WotdDay>={};
  for(const [k,v] of Object.entries(raw.days??{})){
   if(!/^\d+$/.test(k)||!v||typeof v.breakId!=='string'||!finite(v.attempts))continue;
   const b=v.best,best=b&&finite(b.score)&&finite(b.points)&&finite(b.at)?{score:b.score,points:b.points,at:b.at,surferId:String(b.surferId??''),board:String(b.board??'')}:undefined;
   days[k]={breakId:v.breakId,attempts:Math.max(0,Math.floor(v.attempts)),...(best?{best}:{})};
  }
  return {v:1,days};
 }catch{return {v:1,days:{}};}
}
function writeWotd(storage:Store|undefined,save:WotdSave,today:number){
 const days=Object.fromEntries(Object.entries(save.days).filter(([k])=>Number(k)>today-WOTD_KEEP_DAYS));
 try{storage?.setItem(WOTD_STORAGE,JSON.stringify({v:1,days}));}catch{/* private mode: the day still plays */}
}
/** A judged wave on the day's wave: one more try, and the best if it beats it (a higher score; a tie on points). A wave
 * that scored nothing (a wipeout on the drop) is a try, never a best. */
export function recordWotdWave(storage:Store|undefined,w:Pick<WaveOfTheDay,'day'|'breakId'>,wave:{score:number;points:number;surferId:string;board:string},now=Date.now()){
 const save=readWotd(storage),old=save.days[w.day],best=old?.best;
 const newBest=(wave.score>0||wave.points>0)&&(!best||wave.score>best.score||wave.score===best.score&&wave.points>best.points);
 const day:WotdDay={breakId:w.breakId,attempts:(old?.attempts??0)+1,...(newBest?{best:{...wave,at:now}}:best?{best}:{})};
 writeWotd(storage,{v:1,days:{...save.days,[w.day]:day}},forecastDay(now));
 return {day,newBest,previous:best?.score};
}
/** Days in a row with a wave of the day ridden, up to today (or yesterday, while today's is still to surf). */
export function wotdStreak(save:WotdSave,today=forecastDay()){
 const played=(d:number)=>(save.days[d]?.attempts??0)>0;
 let d=played(today)?today:today-1,n=0;while(played(d)){n++;d--;}
 return n;
}
/** Time to the next wave (ms): 00:00 UTC. */
export const nextWaveIn=(now=Date.now())=>(forecastDay(now)+1)*DAY_MS-now;
/** As the menu writes it: 7H 12M, or 12M in the last hour. */
export function countdownText(ms:number){const m=Math.max(1,Math.ceil(ms/60_000)),h=Math.floor(m/60);return h?`${h}H ${String(m%60).padStart(2,'0')}M`:`${m}M`;}
