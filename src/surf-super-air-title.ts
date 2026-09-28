import type {TrickScore} from './surf-scoring';

/** Celebrate an earned launch/clean make, never a lost bonus or a secret-wave cue. */
export function showSuperAirTitle(score:TrickScore|null,visible=true){
 return visible&&score?.kind==='air'&&score.superAir===true&&score.status!=='bailed'&&(score.multiplier??1)>1;
}

/** Do not spend a short super air showing the preceding turn's celebration. */
export function selectSuperAirDisplay(active:TrickScore|null,celebration:TrickScore|null){
 return showSuperAirTitle(active)?active:celebration??active;
}

// One complete text run preserves the italic overhangs. The same glyph mask
// fuels the canvas fire; the SVG stays crisp underneath and is the fallback.
export const superAirTitleMarkup=`<h2 class="super-air-title" aria-label="Super air" hidden><svg class="super-air-wordmark" aria-hidden="true" focusable="false" viewBox="0 0 800 250">
 <defs><linearGradient id="super-air-heat" gradientUnits="userSpaceOnUse" x1="0" y1="70" x2="0" y2="220"><stop stop-color="#ff5415"/><stop offset=".45" stop-color="#ffb52e"/><stop offset="1" stop-color="#fff8bf"/></linearGradient></defs>
 <text class="super-air-glyphs" x="400" y="220" text-anchor="middle" textLength="736" lengthAdjust="spacingAndGlyphs" fill="url(#super-air-heat)" stroke="#ffd477" stroke-width="2.2" paint-order="stroke fill">SUPER AIR</text>
 </svg><canvas class="super-air-fire" aria-hidden="true"></canvas></h2>`;
