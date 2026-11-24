import type {BreakId} from './break-profile';
import {BREAK_COMPASS} from './sun-position';
import {TRADE_WINDS} from './trade-winds';
import {freeSurfHeightName} from './free-surf-height';
import {forecastRoll,idHash,mix} from './forecast-roll';
import {DAY_MS,forecastDay} from './wotd-calendar';
import {breakArchetype,normalizeSessionConditions,type BreakArchetype,type SessionConditions,type SessionWind} from './surf-session-conditions';

/**
 * Today's surf at every break (the user, Nov 10 2026: "lets add conditions"; their pick: a made-up daily forecast, not
 * the real swell). Each break gets one forecast per UTC day, the same for everyone (like the Eddie, career-ladder.ts
 * eddieDay): a swell (its size as a Free Surf height, period and direction), the day's wind (offshore, glassy, cross or
 * onshore, and how hard) and a tide that rises and falls on the real clock, about 50 minutes later each day, with
 * spring tides round the new and full moon. It never goes flat and never blows out: onshore days are capped light to
 * moderate. The conditions engine (surf-session-conditions.ts) turns it into the wave: a low tide throws harder on a
 * reef, an offshore holds the face up and blows spray back off the lip, an onshore crumbles it and chops the face.
 */
/** The forecast's day: whole UTC days since 1970 (career-ladder.ts eddieDay counts the same way). */
export {DAY_MS,forecastDay} from './wotd-calendar';
/** The tide's period (h): the moon's half day. */
export const TIDE_HOURS=12.42;
const SYNODIC_DAYS=29.530588,NEW_MOON_2000=Date.UTC(2000,0,6,18,14);

/** Each break's usual surf: its sizes (Free Surf heights, 2-6 m), its swell periods (s), the compass bearing its
 * swell comes from on the buoys (the game's own frame bends it onto the break line), how often a day's wind is each
 * kind (weights), how far its tide runs (1 = a big Indo or Cape tide, .4 Hawaii's small one) and, at the beaches,
 * how often rips and shifting sets come with the day. */
export interface BreakClimate {
 readonly heights:readonly [number,number];readonly period:readonly [number,number];readonly swellFrom:number;
 readonly wind:Readonly<Record<SessionWind,number>>;readonly tide:number;readonly rips?:number;readonly sets?:number;
}
const W=(offshore:number,calm:number,cross:number,onshore:number):Record<SessionWind,number>=>({offshore,calm,cross,onshore});
export const BREAK_CLIMATE:Readonly<Record<BreakId,BreakClimate>>={
 cloudbreak:{heights:[3,6],period:[13,18],swellFrom:210,wind:W(.5,.2,.2,.1),tide:.6},
 jbay:{heights:[3,5],period:[12,18],swellFrom:225,wind:W(.45,.2,.2,.15),tide:.9},
 snapper:{heights:[2,5],period:[9,15],swellFrom:120,wind:W(.4,.25,.2,.15),tide:.75},
 hts:{heights:[3,5],period:[12,17],swellFrom:215,wind:W(.4,.3,.2,.1),tide:.85},
 'desert-point':{heights:[3,6],period:[13,18],swellFrom:220,wind:W(.55,.2,.15,.1),tide:1},
 teahupoo:{heights:[3,6],period:[14,19],swellFrom:205,wind:W(.45,.25,.2,.1),tide:.5},
 'skeleton-bay':{heights:[3,5],period:[13,18],swellFrom:215,wind:W(.35,.15,.4,.1),tide:.9},
 'g-land':{heights:[3,6],period:[13,18],swellFrom:205,wind:W(.55,.2,.15,.1),tide:1},
 nias:{heights:[3,6],period:[13,18],swellFrom:220,wind:W(.4,.35,.15,.1),tide:.85},
 temae:{heights:[2,4],period:[11,16],swellFrom:15,wind:W(.45,.25,.2,.1),tide:.4},
 sunset:{heights:[4,6],period:[12,18],swellFrom:315,wind:W(.5,.15,.2,.15),tide:.45},
 pipeline:{heights:[3,6],period:[13,18],swellFrom:305,wind:W(.5,.2,.15,.15),tide:.45},
 waimea:{heights:[5,6],period:[15,20],swellFrom:320,wind:W(.5,.2,.2,.1),tide:.45},
 duranbah:{heights:[2,4],period:[8,13],swellFrom:110,wind:W(.35,.25,.2,.2),tide:.75,rips:.35,sets:.4},
 lowers:{heights:[2,4],period:[12,17],swellFrom:195,wind:W(.3,.4,.15,.15),tide:.8,sets:.25},
 macaronis:{heights:[2,4],period:[12,17],swellFrom:215,wind:W(.4,.35,.15,.1),tide:.85},
 beran:{heights:[4,6],period:[13,18],swellFrom:350,wind:W(.4,.3,.2,.1),tide:.6},
 angourie:{heights:[2,5],period:[10,15],swellFrom:155,wind:W(.45,.2,.2,.15),tide:.75},
};
export const hasForecast=(id:string|undefined):id is BreakId=>!!id&&Object.hasOwn(BREAK_CLIMATE,id);

export {forecastRoll} from './forecast-roll';

const bearing=(v:readonly [number,number])=>((Math.atan2(v[0],v[1])*180/Math.PI)+360)%360;
const POINTS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
/** A bearing (deg) as the compass point a surf report gives. */
export const compassPoint=(deg:number)=>POINTS[Math.round((((deg%360)+360)%360)/22.5)%16];

export type CrossWind='cross-left'|'cross-right';
export interface DailyForecast {
 readonly day:number;readonly breakId:BreakId;
 /** The day's swell as a Free Surf height (2-6 m). */
 readonly height:number;
 readonly period:number;
 /** Its angle off the break's usual window (deg, the conditions' swellDirection), and the bearing it comes from. */
 readonly swellOffset:number;readonly swellFrom:number;
 readonly wind:SessionWind;readonly windStrength:number;readonly knots:number;
 /** Which way a cross wind blows in the scene (wind.ts), and the bearing the day's wind comes from. */
 readonly cross:CrossWind;readonly windFrom:number;
 readonly rips:number;readonly sets:number;
 /** The day's seed for the conditions engine (its sets and rips). */
 readonly seed:number;
}

/** The forecast for a break on the day `now` falls in (UTC). The tide isn't in it: it moves through the day (tideAt). */
export function dailyForecast(id:BreakId,now=Date.now()):DailyForecast{
 const day=forecastDay(now),c=BREAK_CLIMATE[id],r=(salt:number)=>forecastRoll(day,id,salt);
 // Sizes lean to the middle of the break's range (two rolls averaged); periods lean long.
 const [lo,hi]=c.heights,height=Math.min(hi,lo+Math.floor((r(1)+r(2))/2*(hi-lo+1)));
 const period=Math.round(c.period[0]+(c.period[1]-c.period[0])*Math.pow(r(3),.8));
 const swellOffset=Math.round((r(4)+r(5)-1)*25/5)*5;
 const kinds:SessionWind[]=['offshore','calm','cross','onshore'],total=kinds.reduce((t,k)=>t+c.wind[k],0);
 let pick=r(6)*total,wind:SessionWind='offshore';for(const k of kinds){if(pick<c.wind[k]){wind=k;break;}pick-=c.wind[k];}
 // Onshores stay light to moderate (never blown out); offshores can blow up to strong.
 const s=r(7),windStrength=wind==='calm'?0:Math.round((wind==='offshore'?.2+.55*s:wind==='cross'?.2+.4*s:.15+.4*s)*100)/100;
 const knots=wind==='calm'?Math.round(r(8)*3):Math.round(4+windStrength*24);
 // A cross wind blows the way the break's trades run down the line (trade-winds.ts), or either way where it has none.
 const trade=TRADE_WINDS[id],cross:CrossWind=trade?(trade.along>=0?'cross-right':'cross-left'):r(9)<.5?'cross-left':'cross-right';
 const k=BREAK_COMPASS[id],down=k.downLine,shore=k.shoreward;
 const windFrom=bearing(wind==='onshore'?[-shore[0],-shore[1]]:wind==='cross'?cross==='cross-left'?down:[-down[0],-down[1]]:shore);
 const rips=c.rips&&r(10)<c.rips?Math.round((.2+.25*r(11))*100)/100:0;
 const sets=c.sets&&r(12)<c.sets?Math.round((.15+.2*r(13))*100)/100:0;
 return {day,breakId:id,height,period,swellOffset,swellFrom:(c.swellFrom+swellOffset+360)%360,wind,windStrength,knots,cross,windFrom,rips,sets,seed:mix(day*31+idHash(id))||1};
}

/** How far the tide runs at `now`: 1 at spring tides (new and full moon), about .72 at neaps. */
export function springFactor(now:number){const p=((now-NEW_MOON_2000)/(SYNODIC_DAYS*DAY_MS))%1;return .72+.28*Math.abs(Math.cos(p*2*Math.PI));}
/** A break's tide phase: when (ms) its tides come in step, a fixed share of the cycle per break. */
const tidePhase=(id:string)=>idHash(id)/4294967296*TIDE_HOURS*3600_000;
/** The tide at a break at `now`: low −1 … high +1 (the conditions' scale, times the break's range) and whether it's
 * coming in. One continuous cycle on the real clock, so each day's tides come about 50 minutes later. */
export function tideAt(id:BreakId,now=Date.now()){
 const period=TIDE_HOURS*3600_000,a=(now-tidePhase(id))/period*2*Math.PI,range=BREAK_CLIMATE[id].tide*springFactor(now);
 return {level:Math.round(range*Math.cos(a)*100)/100,rising:Math.sin(a)<0};
}
/** The next high and low after `now`: the tide's turns, in time order. */
export function nextTides(id:BreakId,now=Date.now(),count=2){
 const period=TIDE_HOURS*3600_000,half=period/2,phase=tidePhase(id);
 let k=Math.ceil((now-phase)/half);const out:{kind:'high'|'low';at:number}[]=[];
 for(;out.length<count;k++)out.push({kind:((k%2)+2)%2===0?'high':'low',at:phase+k*half});
 return out;
}

/** The conditions engine's snapshot for a forecast, with the tide at `now` (each wave takes the tide at its takeoff). */
export function forecastConditions(f:DailyForecast,tide:number,waveIndex=0):Readonly<SessionConditions>{
 return normalizeSessionConditions({seed:f.seed,waveIndex,swellSize:1,swellPeriod:f.period,swellDirection:f.swellOffset,tide,
  wind:f.wind,windStrength:f.windStrength,variability:f.sets,currentStrength:f.rips});
}

export type ForecastRating='FAIR'|'FAIR TO GOOD'|'GOOD'|'EPIC';
/** A surf report's word for it: offshore or glassy and a long period are what make a day; a reef or slab likes the
 * tide low, a point a little less so, a beach the middle of it; rips and shifting sets take a little off. */
export function forecastScore(f:DailyForecast,tide:number,kind:BreakArchetype=breakArchetype(f.breakId)){
 const wind=f.wind==='calm'?1.9:f.wind==='offshore'?2-Math.max(0,f.windStrength-.6)*2:f.wind==='cross'?.6-f.windStrength*.6:-f.windStrength*2.5;
 const period=(f.period-11)/3.5;
 const fit=kind==='reef'||kind==='slab'?-tide*.6:kind==='point'?-tide*.3:-Math.abs(tide)*.5;
 return wind+period+fit-f.rips*.6-f.sets*.6;
}
export function forecastRating(f:DailyForecast,tide:number):ForecastRating{
 // (Over a year of days and hours: about 27% FAIR, 33% FAIR TO GOOD, 33% GOOD, 7-8% EPIC.)
 const s=forecastScore(f,tide);return s<1.7?'FAIR':s<2.95?'FAIR TO GOOD':s<3.9?'GOOD':'EPIC';
}

const clock=(at:number)=>new Date(at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}).replace(/\s/g,'').toUpperCase();
/** The report's lines for a break at `now`, in the menus' capitals: the swell, the wind, the tide and the day's word. */
export function forecastLines(f:DailyForecast,now=Date.now()){
 const t=tideAt(f.breakId,now),next=nextTides(f.breakId,now,1)[0];
 const swell=`${f.height} M · ${freeSurfHeightName(f.height).toUpperCase()} · ${f.period} S ${compassPoint(f.swellFrom)} ${f.period>=13?'GROUNDSWELL':'SWELL'}`;
 const strength=f.windStrength<.35?'LIGHT':f.windStrength<.6?'MODERATE':'STRONG';
 const wind=f.wind==='calm'?'GLASSY · NO WIND':`${strength} ${compassPoint(f.windFrom)} ${f.wind==='cross'?'CROSS-SHORE':f.wind.toUpperCase()} · ${f.knots} KN`;
 const stage=t.level<-.3?'LOW':t.level>.3?'HIGH':'MID';
 const tide=`${stage} TIDE · ${t.rising?'PUSHING':'DRAINING'} · ${next.kind.toUpperCase()} ${clock(next.at)}`;
 const extras=[f.sets?'SHIFTING SETS':'',f.rips?'RIP CURRENTS':''].filter(Boolean).join(' · ');
 return {swell,wind,tide,extras,rating:forecastRating(f,t.level)};
}
