import {HUEYS} from './hueys';

/**
 * The HUEY icon (hueys.ts): our own drawing of Poseidon's head, not a trace of any photo or statue. Head only (the user,
 * Nov 24 2026, for clarity at HUD size; it was a full Gilgamesh figure before): a three-pointed crown, stern brows, and a
 * big beard that falls in waves, the hair in the sea's aqua. Pure markup (no stylesheet), so the node tests can read
 * it; huey-hud.css colours it.
 */
export function hueyIcon(on=true){
 return `<svg class="huey-icon${on?' on':''}" viewBox="2.4 0.4 23.2 32.4" aria-hidden="true">`
  // The hair either side of the face, and the beard falling in waves to a point.
  +`<g class="hi-hair"><path d="M7.4 8.6Q3.6 11.6 4.4 16.6Q5 19.2 7.4 19.6Z"/><path d="M20.6 8.6Q24.4 11.6 23.6 16.6Q23 19.2 20.6 19.6Z"/>`
  +`<path d="M5.4 16.2Q9 18.6 14 18.6Q19 18.6 22.6 16.2Q24.4 22 20.6 26Q21.2 28.8 18.5 28.2Q17 31.4 14 32Q11 31.4 9.5 28.2Q6.8 28.8 7.4 26Q3.6 22 5.4 16.2Z"/></g>`
  // The face and the crown's three points.
  +`<path class="hi-face" d="M7.4 9H20.6V16.6Q14 20.4 7.4 16.6Z"/><path class="hi-crown" d="M6.8 9.4V2.6L10.6 6.4L14 1.2L17.4 6.4L21.2 2.6V9.4Z"/>`
  // Stern brows, eyes, the nose; the moustache and the beard's curls.
  +`<path class="hi-eye" d="M9 10.9L12.6 11.9M19 10.9L15.4 11.9M9.8 13.3H12.2M15.8 13.3H18.2M14 13V15.8"/>`
  +`<path class="hi-line" d="M9.6 19.9Q12 18.4 14 20Q16 18.4 18.4 19.9M8.4 22.6q1.7 1.8 3.4 0M16.2 22.6q1.7 1.8 3.4 0M11.8 25.6q2.2 2 4.4 0M12.8 28.6q1.2 1.2 2.4 0"/></svg>`;
}
/** The row: every HUEY in hand lit, and the starting three's spent ones dimmed after them. */
export function hueyRow(held:number){
 const n=Math.max(0,Math.min(HUEYS.cap,Math.floor(held))),slots=Math.max(HUEYS.start,n);
 return Array.from({length:slots},(_,i)=>hueyIcon(i<n)).join('');
}
/** 1ST, 2ND, 3RD … (the user, Nov 24 2026: the count reads as which wave you are on, not a bare number). */
export function ordinal(n:number){const v=n%100,s=v>=11&&v<=13?'TH':['TH','ST','ND','RD'][n%10]??'TH';return `${n}${s}`;}
