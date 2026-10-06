import type {BreakId} from './break-profile';
import type {WindVector} from './wind';

/**
 * Breaks whose open sea carries a trade-wind sea nearly every day, whatever the wind at the wave: out
 * behind the reef the trades keep the Pacific deep blue, steep and capped white. The sea beyond the surf
 * (water model D's NAGI ocean) is raised by the trade wind, or by the local wind when it blows harder;
 * inside the surf zone the water keeps the local wind's chop. Wave-local frame, as windVector: x along
 * the wave (+ the way it peels), +z shoreward. All at the 24 knots the user approved at Temae.
 */
export const TRADE_WINDS:Partial<Record<BreakId,{knots:number;along:number;onshore:number}>>={
 // Moorea's south-east trades, onto Temae's east-facing reef and up the line.
 temae:{knots:24,along:.5,onshore:.87},
 // Fiji's south-east trades: side-offshore at Cloudbreak, blowing up the line of the left.
 cloudbreak:{knots:24,along:.95,onshore:-.3},
 // Oahu's north-east trades: side-offshore on the North Shore, down the line of Sunset's right.
 sunset:{knots:24,along:.9,onshore:-.4},
 // Java's south-east trades in the dry season: offshore at G-Land, a little down the line of the left.
 'g-land':{knots:24,along:.5,onshore:-.87},
 // The Mentawais' south-east trades: side-offshore at Macaronis, down the line of the left.
 macaronis:{knots:24,along:.6,onshore:-.8},
};
const KNOT=1852/3600;

export interface SeaWind {
 /** Wind (m/s, wave-local) that raises the open sea. */
 wind:WindVector;
 /** 1 where a trade-wind sea runs offshore: its whitecaps and its rough, deep blue water. */
 trade:number;
 /** Share of the open sea's chop inside the surf zone (the local wind's own, against the trades). */
 inside:number;
}

export function seaWind(id:BreakId|undefined,local:WindVector):SeaWind{
 const trade=id===undefined?undefined:TRADE_WINDS[id];
 if(!trade)return {wind:local,trade:0,inside:1};
 const speed=trade.knots*KNOT,localSpeed=Math.hypot(local[0],local[1]);
 if(localSpeed>=speed)return {wind:local,trade:1,inside:1};
 const n=Math.hypot(trade.along,trade.onshore)||1;
 return {wind:[trade.along/n*speed,trade.onshore/n*speed],trade:1,inside:Math.max(.35,localSpeed/speed)};
}
