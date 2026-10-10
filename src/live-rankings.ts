import {surferProfile} from './surf-roster';
import type {LiveRanking} from './tour-career';

/** Three-letter codes for the flags the roster uses, as on a broadcast rankings board. */
const COUNTRY_CODES:Record<string,string>={us:'USA',br:'BRA',haw:'HAW',au:'AUS',fr:'FRA',id:'INA',jp:'JPN',nz:'NZL',za:'RSA'};
export function countryCode(flag:string){return COUNTRY_CODES[flag]??flag.toUpperCase();}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

/** The live tour rankings as a broadcast graphic (after the WSL's): brand and title, then one white row per
 * surfer with rank, movement, name, country and points. Surfers already out of the event under way are
 * drawn translucent; the player's row carries their colour on its edge. Shown over the live beach. */
export function liveRankingsMarkup(rows:readonly LiveRanking[],o:{title:string;player:string}){
 const list=rows.map((r,index)=>{
  const surfer=surferProfile(r.id),move=r.move>0?`<span class="lr-move is-up" aria-label="Up ${r.move}">▲ ${r.move}</span>`:r.move<0?`<span class="lr-move is-down" aria-label="Down ${-r.move}">▼ ${-r.move}</span>`:'<span class="lr-move"></span>';
  const classes=[r.alive===false?'is-out':'',r.id===o.player?'is-player':''].filter(Boolean).join(' ');
  return `<li style="--i:${index}"${classes?` class="${classes}"`:''}><span class="lr-rank">${r.rank||'–'}</span>${move}<span class="lr-name">${esc(surfer.name)}</span><span class="lr-country">${countryCode(surfer.flag)}<img src="/flags/${surfer.flag}.svg" alt="${esc(surfer.country)}"></span><span class="lr-points">${r.points.toLocaleString('en-US')}</span></li>`;
 }).join('');
 return `<section class="live-rankings" aria-labelledby="live-rankings-title"><header class="lr-head"><span class="lr-brand" aria-label="STAB World Tour"><svg viewBox="0 0 30 24" aria-hidden="true"><path d="M27 15C19 23 5 21 4 13C3 6 13 2 19 7C11 5 8 13 15 15C13 11 19 9 22 13M3 21H27"/></svg>BW</span><h1 id="live-rankings-title"><span>${esc(o.title)}</span><small>LIVE RANKINGS</small></h1></header><div class="lr-columns" aria-hidden="true"><span>POINTS</span></div><ol class="lr-list">${list}</ol></section>`;
}
