import type {BreakId} from './break-profile';
import type {WindVector} from './wind';

/**
 * Breaks whose open sea carries a trade-wind sea nearly every day, whatever the wind at the wave: out
 * behind the reef the trades keep the Pacific deep blue, steep and capped white. The sea beyond the surf
 * (water model D's NAGI ocean) is raised by the trade wind, or by the local wind when it blows harder;
 * inside the surf zone the water keeps the local wind's chop. Wave-local frame, as windVector: x along
 * the wave (+ the way it peels), +z shoreward. The sea runs the way the wind blows. Seen from the
 * shore-side camera, which looks out at the swell, a left peels to the right of the screen and a right
 * to the left. The trades cross that view (a sea running mostly away read as the wrong wind), and lean
 * offshore where they are offshore: south-east trades from the left of the screen as you face a
 * south-west swell, north-east trades (Hawaii's North Shore) and Snapper's south-east trades over Point
 * Danger from the right. All at the 24 knots the user approved at Temae.
 */
export const TRADE_WINDS:Partial<Record<BreakId,{knots:number;along:number;onshore:number;deep?:number;
 /** The trades blow across the wave itself too, not only the sea beyond (surfZoneWind). */
 atWave?:boolean}>>={
 // Moorea's south-east trades, onto Temae's east-facing reef and up the line.
 temae:{knots:24,along:.5,onshore:.87},
 // Fiji's south-east trades: side-offshore at Cloudbreak, down the line of the left (screen left to right).
 cloudbreak:{knots:24,along:.95,onshore:-.3},
 // Oahu's north-east trades: side-offshore on the North Shore, down the line of Sunset's right.
 sunset:{knots:24,along:.9,onshore:-.4},
 // Java's south-east trades in the dry season: from the south-east, the left of the screen as you face
 // the swell, across to the right; side-offshore, down the line of the left.
 'g-land':{knots:24,along:.95,onshore:-.3},
 // The Mentawais' south-east trades, as at G-Land: screen left to right, side-offshore, down the line.
 macaronis:{knots:24,along:.95,onshore:-.3},
 // Oahu's north-east trades, as at Sunset: across the bay's mouth from the point, down the line of the right.
 waimea:{knots:24,along:.9,onshore:-.4},
 // Oahu's north-east trades, offshore at Pipeline: as at Sunset, screen right to left, so up the line of the left.
 pipeline:{knots:24,along:-.9,onshore:-.4},
 // Tahiti's south-east trades, side-offshore at Teahupo'o: as at G-Land, screen left to right, down the line.
 teahupoo:{knots:24,along:.95,onshore:-.3},
 // Lombok's south-east trades, offshore at Desert Point: as at G-Land, screen left to right, leaning further out.
 'desert-point':{knots:24,along:.85,onshore:-.5},
 // The Mentawais' south-east trades, offshore on HT's west-facing reef: as at Macaronis, screen left to right,
 // so up the line of the right.
 hts:{knots:24,along:-.85,onshore:-.5},
 // The Gold Coast's south-east trades over Point Danger, side-offshore at Snapper: from the point, screen
 // right to left, down the line. From 20 m down, out the back: the bed falls past 9 m just off the sand,
 // which capped the water between the lineup's waves beside the rocks.
 snapper:{knots:24,along:.85,onshore:-.5,deep:20},
 // Nias in the dry season: a steady wind off the land, side-offshore down the line of The Point's right.
 nias:{knots:24,along:.85,onshore:-.5},
 // Not a trade: the Cape's west to south-west wind, J-Bay's offshore, blowing down the line of the right.
 // From 12 m down: in 5-9 m its rock patches broke the sea into islands of whitecaps over the shelf.
 jbay:{knots:24,along:.8,onshore:-.6,deep:12},
 // The Marshall Islands' east-north-east trades across Beran's north-facing rim: down the line of the right
 // (screen right to left) and a little onshore, the wind-ridden lineup of the 2025 contest. Ever-present on the
 // wave too (user, Oct 2026: "strong trade winds which seem ever-present there"): chop all over the face and the
 // sea, the crest torn white and its spray blown off.
 beran:{knots:24,along:.9,onshore:.35,atWave:true},
 // The New South Wales north coast's south-east trades, as at Snapper: over the point from screen right to left,
 // down the line of Angourie's right and side-offshore in the lee of the headland (the user, Oct 25 2026: "Its working
 // everywhere except angourie").
 angourie:{knots:24,along:.9,onshore:-.4},
};
/** Seabed depth (m) where a trade sea takes over from the surf zone's water, over 4 m. */
export const TRADE_DEEP=7;
const KNOT=1852/3600;

export interface SeaWind {
 /** Wind (m/s, wave-local) that raises the open sea. */
 wind:WindVector;
 /** 1 where a trade-wind sea runs offshore: its whitecaps and its rough, deep blue water. */
 trade:number;
 /** Share of the open sea's chop inside the surf zone (the local wind's own, against the trades). */
 inside:number;
 /** Seabed depth (m) where the trade sea begins. */
 deep:number;
}

export function seaWind(id:BreakId|undefined,local:WindVector):SeaWind{
 const trade=id===undefined?undefined:TRADE_WINDS[id];
 if(!trade)return {wind:local,trade:0,inside:1,deep:TRADE_DEEP};
 const speed=trade.knots*KNOT,localSpeed=Math.hypot(local[0],local[1]),deep=trade.deep??TRADE_DEEP;
 if(localSpeed>=speed)return {wind:local,trade:1,inside:1,deep};
 const n=Math.hypot(trade.along,trade.onshore)||1;
 return {wind:[trade.along/n*speed,trade.onshore/n*speed],trade:1,inside:Math.max(.35,localSpeed/speed),deep};
}

/** The wind at the wave (wave-local m/s): the local weather's, or a break's ever-present trades (`atWave`) when they
 * blow harder. Visual only: the face's chop, spray, whitewater drift, cloth. */
export function surfZoneWind(id:BreakId|undefined,local:WindVector):WindVector{
 const trade=id===undefined?undefined:TRADE_WINDS[id];
 if(!trade?.atWave)return local;
 const speed=trade.knots*KNOT;
 if(Math.hypot(local[0],local[1])>=speed)return local;
 const n=Math.hypot(trade.along,trade.onshore)||1;
 return [trade.along/n*speed,trade.onshore/n*speed];
}
/** 0-1: the trade-wind chop on the face and the sea around the wave (clearwater-shader.ts cwChop), at a break whose
 * trades blow at the wave, by how hard the wind there blows against them. */
export function surfZoneChop(id:BreakId|undefined,wind:WindVector){
 const trade=id===undefined?undefined:TRADE_WINDS[id];
 return trade?.atWave?Math.min(1.3,Math.hypot(wind[0],wind[1])/(trade.knots*KNOT)):0;
}
