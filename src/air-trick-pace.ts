import {riderUpgrades,STAT_KEYS,STAT_UPGRADES,type StatKey,type StatPips} from './rider-upgrades';

/** How fast air tricks go round: earned by the surfer's stat points (the user, 1 Nov 2026: an indy 360, a tail grab and
 * a nose grab all fit one air and a backflip "goes round crazy fast"; "users start with skill to perform one trick per
 * air", every stat point "a combo of new stats should all contribute" raises it, on up to "5 backflips on a large super
 * air" and 10-15 tricks in one; "a backflip should be one slow gradual rotation through the air for a novice"; the
 * reference Shredders' deliberate, weighty pace).
 * A surfer with no gold pips takes `novice` times today's time over every trick: one slow backflip fills a full air (2.3
 * at first; "a tad" quicker since, the user, Nov 1 2026: "making it a little tricky for new users").
 * Each gold pip then multiplies his tricks per air by its rating's `perPip` (Air most, then Agility), compounding, so
 * every point is felt and the steps never stop: about 12 pips back to today's pace, all 36 about 1.6x quicker.
 * A special's turn and catch, a grab's hold-in, the hold that counts it and its let-go, and the L1 / R1 spin all go at
 * this pace. No cap on how many tricks: the slower they go, the fewer fit before the water. Flight itself is untouched.
 * The roster's own ratings stay display-only (rider-upgrades.ts). */
export const AIR_TRICK_PACE={novice:2,
 perPip:{air:1.07,agility:1.05,speed:1.02,power:1.02,control:1.02,barrel:1.02} satisfies Record<StatKey,number>,
} as const;
/** How many tricks he fits in an air for a novice's one. */
export function tricksPerAir(pips:StatPips=riderUpgrades()){
 let n=1;
 for(const k of STAT_KEYS)n*=AIR_TRICK_PACE.perPip[k]**Math.max(0,Math.min(STAT_UPGRADES.cap,Number.isFinite(pips[k])?pips[k]:0));
 return n;
}
/** ?trickpace=2.3 flies one pace whatever the pips (a comparison). */
const OVERRIDE=(()=>{
 if(typeof location==='undefined')return null;
 const n=Number(new URLSearchParams(location.search).get('trickpace'));
 return Number.isFinite(n)&&n>=.2&&n<=5?n:null;
})();
let pacing=false;
/** The game paces tricks by the ridden surfer's pips; modules and tests fly today's pace. */
export function setAirTrickPacing(on:boolean){pacing=on;}
/** The game's air feel is on (it also carries an air's last trick through the arc: surf-air-tricks.ts AIR_TRICK_ARC);
 * modules and tests keep fixed-length tricks. */
export const airTrickFeel=()=>pacing||OVERRIDE!==null;
/** How many times today's time a trick takes now. */
export function airTrickPace(pips?:StatPips){
 if(pips)return AIR_TRICK_PACE.novice/tricksPerAir(pips);
 return OVERRIDE??(pacing?AIR_TRICK_PACE.novice/tricksPerAir():1);
}
