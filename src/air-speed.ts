/** The air-speed levels: the career's tiers and RIPPER85, which stays an air speed though the career's RIPPER tier went
 * (Nov 24 2026). */
type LadderTier='grom'|'ripper'|'qs'|'ct';

/** AIR SPEED: how fast airs play (the game clock while airborne; surf-carve-time.ts). The user, Oct 19 2026, after trying
 * airs at full speed: "Groms should start on 75% Rippers 85% QS 92.5% and CT should be 100%", and in Free Surf a pause
 * menu choice, "shown at all times on the screen so user uploads to social media cannot cheat": the badge by the ride
 * score (createAirSpeedBadge) reads it out. */
export const AIR_SPEED_BY_TIER:Readonly<Record<LadderTier,number>>={grom:.75,ripper:.85,qs:.925,ct:1};
/** CHAMP110 (the user, Nov 7 2026: "a more advanced air speed option of 110"): one step past the CT, every air 10%
 * quicker than CT100. No career level flies it; it is Free Surf's choice for players who want airs at their quickest. */
export const AIR_SPEED_CHAMP=1.1;
/** ICON125 (the user, Nov 8 2026: "lets add 125 as 150 feeling a little strong but keep 150"): between CHAMP110 and
 * LEGEND150, airs a quarter as quick again as the CT's. */
export const AIR_SPEED_ICON=1.25;
/** LEGEND150 (the user, Nov 8 2026: "add air 150 also"): the quickest, past CHAMP110, airs half as quick again as the CT's. */
export const AIR_SPEED_LEGEND=1.5;
export const AIR_SPEED_OPTIONS=[.75,.85,.925,1,AIR_SPEED_CHAMP,AIR_SPEED_ICON,AIR_SPEED_LEGEND] as const;
/** The number on the badge: 75, 85, 92, 100, 110, 125, 150. */
export const airSpeedNumber=(scale:number)=>String(Math.floor(scale*100+1e-6));
/** The option nearest `scale` (a saved or asked-for value snaps to one of the seven). */
export const nearestAirSpeed=(scale:number)=>AIR_SPEED_OPTIONS.reduce((a,b)=>Math.abs(b-scale)<Math.abs(a-scale)?b:a);
export const FREE_SURF_AIR_SPEED_STORAGE='breakwater.freeSurfAirSpeed';

/** The career level that flies each speed (CHAMP110, ICON125 and LEGEND150 count as the CT's: no level flies quicker). */
export const airSpeedTier=(scale:number):LadderTier=>scale>=.99?'ct':scale>=.9?'qs':scale>=.8?'ripper':'grom';
/** The badge's word for each speed: the career level that flies it, or CHAMP, ICON and then LEGEND past the CT. */
export type AirSpeedLevel=LadderTier|'champ'|'icon'|'legend';
export const airSpeedLevel=(scale:number):AirSpeedLevel=>scale>1.375?'legend':scale>1.175?'icon':scale>1.05?'champ':airSpeedTier(scale);
/** What the badge reads: GROM75, RIPPER85, QS92, CT100, CHAMP110, ICON125, LEGEND150. */
export const airSpeedLabel=(scale:number)=>`${airSpeedLevel(scale).toUpperCase()}${airSpeedNumber(scale)}`;

/** The level's logo (the user's GROM / RIPPER / QS / CT marks, Oct 19 2026, cut from their sheet: a surfer in the air
 * with the name; "they dont need a number now"). CHAMP110, ICON125 and LEGEND150 have no marks of their own yet: they
 * show the CT's, and the badge writes 110, 125 or 150 beside it (surf-score-hud.css) so a clip never passes one off as
 * CT100. */
export const airSpeedLogo=(scale:number)=>`/assets/hud/air-speed/${airSpeedTier(scale)}.png`;

/** The air speed's level logo beside the ride score, pinned to `host` (the score's digits), always shown with it. */
export function createAirSpeedBadge(host:HTMLElement){
 const badge=document.createElement('div');badge.className='air-speed-badge';
 const logo=document.createElement('img');logo.className='air-speed-logo';logo.alt='';logo.decoding='async';badge.append(logo);
 host.append(badge);
 return {
  set(scale:number){logo.src=airSpeedLogo(scale);badge.dataset.speed=airSpeedNumber(scale);badge.dataset.tier=airSpeedLevel(scale);
   badge.setAttribute('role','img');badge.setAttribute('aria-label',`Air speed ${airSpeedLabel(scale)}`);},
  dispose(){badge.remove();},
 };
}
