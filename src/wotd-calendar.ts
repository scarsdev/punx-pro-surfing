import {forecastRoll} from './forecast-roll';

/** Which break has the Wave of the Day (wave-of-the-day.ts), on its own so the friends site's board (wotd-board.ts) can
 * check a score's break without the wave engine. The breaks in BREAK_IDS order (wave-of-the-day.test.ts keeps them in
 * step): every break once per cycle, shuffled each cycle, never the same break two days running. */
export const WOTD_BREAK_IDS=['cloudbreak','jbay','snapper','hts','desert-point','teahupoo','skeleton-bay','g-land','nias','temae','sunset','pipeline','waimea','duranbah','lowers','macaronis','beran','angourie'] as const;
export type WotdBreakId=typeof WOTD_BREAK_IDS[number];
export const DAY_MS=86_400_000;
/** Whole UTC days since 1970: the Wave of the Day's day (and the forecast's). */
export const forecastDay=(now=Date.now())=>Math.floor(now/DAY_MS);
function cycleOrder(cycle:number){
 const order:WotdBreakId[]=[...WOTD_BREAK_IDS];
 for(let i=order.length-1;i>0;i--){const j=Math.floor(forecastRoll(cycle,'wave-of-the-day',i)*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 return order;
}
export function wotdBreak(day:number):WotdBreakId{
 const n=WOTD_BREAK_IDS.length,cycle=Math.floor(day/n),at=day-cycle*n,order=cycleOrder(cycle);
 if(order[0]===cycleOrder(cycle-1)[n-1])[order[0],order[1]]=[order[1],order[0]];
 return order[at];
}
