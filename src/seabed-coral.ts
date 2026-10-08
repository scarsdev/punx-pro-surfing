import type {BreakId} from './break-profile';

/** Each coral break's reef, as the clearwater seabed draws it (reefCoral uniform):
 * [pattern offset, sand pockets 0..~1.2, lava rock 0..1, bleached/dead coral 0..1].
 * - Pattern offset: colonies and sand pockets sit in different places at every
 *   break (one shared pattern put the same sand patch at every paddle-in spot).
 * - Sand pockets: 1 is Teahupoʻo's, which the user approved; a lagoon reef has more.
 * - Lava: Oʻahu's North Shore reefs are basalt lava rock with coral on it.
 * - Bleached: Nias is a reef platform lifted by the 2005 earthquake, mostly dead
 *   coral and limestone; Desert Point and G-Land dry out at low tide. */
export type SeabedCoral=readonly [offset:number,pockets:number,lava:number,bleached:number];
export const NEUTRAL_CORAL:SeabedCoral=[0,1,0,0];
export const SEABED_CORAL:Partial<Record<BreakId,SeabedCoral>>={
 teahupoo:NEUTRAL_CORAL,
 cloudbreak:[1.7,.6,0,0],
 hts:[3.1,.5,0,0],
 macaronis:[4.3,.5,0,0],
 'desert-point':[5.9,.5,0,.2],
 'g-land':[7.2,.4,0,.15],
 nias:[8.8,.25,0,.6],
 temae:[10.4,1.2,0,0],
 sunset:[12,.45,.7,0],
 pipeline:[13.5,.3,.8,0],
 waimea:[15,.6,.65,0],
 beran:[16.6,.45,0,.3],
};
export const seabedCoral=(id:BreakId|'wave-pool'|undefined):SeabedCoral=>id&&id!=='wave-pool'?SEABED_CORAL[id]??NEUTRAL_CORAL:NEUTRAL_CORAL;
