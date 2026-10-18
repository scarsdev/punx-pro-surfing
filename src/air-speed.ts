import type {LadderTier} from './career-ladder';

/** AIR SPEED: how fast airs play (the game clock while airborne; surf-carve-time.ts). The user, Oct 19 2026, after trying
 * airs at full speed: "Groms should start on 75% Rippers 85% QS 92.5% and CT should be 100%", and in Free Surf a pause
 * menu choice, "shown at all times on the screen so user uploads to social media cannot cheat": the badge by the ride
 * score (createAirSpeedBadge) reads it out. */
export const AIR_SPEED_BY_TIER:Readonly<Record<LadderTier,number>>={grom:.75,ripper:.85,qs:.925,ct:1};
export const AIR_SPEED_OPTIONS=[.75,.85,.925,1] as const;
/** The number on the badge: 75, 85, 92, 100. */
export const airSpeedNumber=(scale:number)=>String(Math.floor(scale*100+1e-6));
/** The option nearest `scale` (a saved or asked-for value snaps to one of the four). */
export const nearestAirSpeed=(scale:number)=>AIR_SPEED_OPTIONS.reduce((a,b)=>Math.abs(b-scale)<Math.abs(a-scale)?b:a);
export const FREE_SURF_AIR_SPEED_STORAGE='breakwater.freeSurfAirSpeed';

/** The badge's word for each speed: the career level that flies it. */
export const airSpeedTier=(scale:number):LadderTier=>scale>=.99?'ct':scale>=.9?'qs':scale>=.8?'ripper':'grom';
/** What the badge reads: GROM75, RIPPER85, QS92, CT100. */
export const airSpeedLabel=(scale:number)=>`${airSpeedTier(scale).toUpperCase()}${airSpeedNumber(scale)}`;

/** The air speed beside the ride score in the HUD's arcade type (the user, Oct 19 2026: "just write in cool arcade style
 * HUD font GROM75 RIPPER85 QS92 CT100"), pinned to `host` (the score's digits), always shown with it. */
export function createAirSpeedBadge(host:HTMLElement){
 const badge=document.createElement('div');badge.className='air-speed-badge';
 badge.innerHTML='<span class="air-speed-tier"></span><span class="air-speed-number"></span>';
 const tier=badge.querySelector<HTMLElement>('.air-speed-tier')!,number=badge.querySelector<HTMLElement>('.air-speed-number')!;
 host.append(badge);
 return {
  set(scale:number){tier.textContent=airSpeedTier(scale).toUpperCase();number.textContent=airSpeedNumber(scale);
   badge.dataset.speed=airSpeedNumber(scale);badge.setAttribute('aria-label',`Air speed ${airSpeedLabel(scale)}`);},
  dispose(){badge.remove();},
 };
}
