import {STAT_KEYS,STAT_LABEL,STAT_UPGRADES,statEffect,type StatKey} from './rider-upgrades';
import {HINTS,TOTAL_PICKUPS,pickupId,readStatPoints,spendPoint,unspent} from './stat-points';
import {SURFER_STATS,surferProfile,type SurferId} from './surf-roster';
import './stat-points.css';

/** A rating's place on the Select Surfer screen (surf-roster.ts SURFER_STATS). */
export const statRatingIndex=(key:StatKey)=>SURFER_STATS.indexOf(STAT_LABEL[key]);

/** The pause menu's STATS page (pause-menu.ts statsControl): the surfer's six ratings, his own pips and his gold ones,
 * what they do, a point into one per press; under them, how many he has found and the two at this break. */
export function statsPauseControl(o:{surfer:()=>SurferId;storage:()=>Storage|undefined;onSpend:()=>void;
 /** Where he is: its name, and whether it barrels (its first pickup's hint). */venue:()=>{id:string;name:string;barrels:boolean}}){
 return {
  label(){const left=unspent(readStatPoints(o.storage(),o.surfer()));return left?`STATS · ${left} TO SPEND`:'STATS';},
  mount(page:HTMLElement){
   const nav=page.querySelector('nav')!,kicker=page.querySelector('.pause-kicker')!,foot=page.querySelector('.pause-footnote')!;
   const rows=STAT_KEYS.map(key=>{
    const b=document.createElement('button');b.type='button';b.dataset.stat=key;
    b.innerHTML=`<span>${STAT_LABEL[key].toUpperCase()}</span><b><span class="stat-pips"></span><em></em></b><i></i>`;
    b.onclick=()=>{if(spendPoint(o.storage(),o.surfer(),key)){o.onSpend();refresh();b.dataset.spent='true';setTimeout(()=>delete b.dataset.spent,450);}};
    nav.append(b);return b;
   });
   function refresh(){
    const surfer=surferProfile(o.surfer()),points=readStatPoints(o.storage(),surfer.id),left=unspent(points),venue=o.venue();
    kicker.textContent=`STAT POINTS · ${surfer.name.toUpperCase()}.`;
    for(const b of rows){
     const key=b.dataset.stat as StatKey,own=surfer.stats[statRatingIndex(key)],gold=points.spent[key],maxed=gold>=STAT_UPGRADES.cap;
     const pips=Array.from({length:5},(_,i)=>`<i data-kind="own" data-on="${i<own}"></i>`).join('')+Array.from({length:STAT_UPGRADES.cap},(_,i)=>`<i data-kind="gold" data-on="${i<gold}"></i>`).join('');
     b.querySelector('.stat-pips')!.innerHTML=pips;
     b.querySelector('em')!.textContent=gold?statEffect(key,gold):'NO UPGRADES YET';
     b.querySelector(':scope>i')!.textContent=maxed?'MAX':left?'+1':'';
     b.setAttribute('aria-label',`${STAT_LABEL[key]}: ${own} of 5, plus ${gold} of ${STAT_UPGRADES.cap} upgrades${maxed?', maxed':left?'. Press to spend a point':''}`);
     b.dataset.locked=String(maxed||!left);
    }
    const here=[1,2].map(slot=>{const got=points.found.includes(pickupId(venue.id,slot as 1|2));return `${got?'✓ ':''}${slot===1?(venue.barrels?HINTS.barrel:HINTS.high):HINTS.end}`;}).join(' · ');
    foot.textContent=`${left} TO SPEND · FOUND ${points.found.length} OF ${TOTAL_PICKUPS} · ${venue.name.toUpperCase()}: ${here}`;
   }
   refresh();return {refresh};
  },
 };
}

/** "+1 STAT POINT" when one is found on the wave. */
export function createStatToast(){
 const el=document.createElement('div');el.id='stat-toast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.append(el);
 return {
  show(left:number){el.innerHTML=`<b>+1 STAT POINT</b><span>${left} TO SPEND · PAUSE → STATS</span>`;el.classList.remove('stat-toast-on');void el.offsetWidth;el.classList.add('stat-toast-on');},
  dispose(){el.remove();},
 };
}
