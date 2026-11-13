import './stack-bonus-hud.css';
import type {StackCall,StackTierId} from './stack-bonus';

const number=new Intl.NumberFormat('en-US');
/** How long each tier's call holds on screen (s, game time: paused time doesn't count). Matches the CSS cut. */
export const STACK_CALL_SECONDS:Readonly<Record<StackTierId,number>>={stacked:2.2,gnarly:2.6,crazy:3};
/**
 * The stacked bonus's callout (stack-bonus.ts): what was stacked in small wide-tracked type, the tier's word in chrome
 * on a halftone slab, its tag and the points, cut in on a slant behind an impact frame, slammed, shaken and cut out:
 * the game's fighting-game callout look (the PERFECT/LAME callout: hard-edged layered plates, chrome type, hard offsets,
 * snap cuts, no soft glows). On the left beside the flow meter, clear of the calls across the top and of the rider.
 * Hidden with the scores off (body.scores-off) and in the super-air replay.
 */
export function createStackBonusHud(){
 const el=document.createElement('div');el.id='stack-bonus';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<i class="sb-slab" aria-hidden="true"></i><i class="sb-lines" aria-hidden="true"></i><i class="sb-stripe" aria-hidden="true"></i><i class="sb-flash" aria-hidden="true"></i>'
  +'<span class="sb-line"></span><span class="sb-head"><strong class="sb-word"></strong><b class="sb-tag"></b></span><span class="sb-points"></span>';
 document.body.append(el);
 const line=el.querySelector<HTMLElement>('.sb-line')!,word=el.querySelector<HTMLElement>('.sb-word')!,tag=el.querySelector<HTMLElement>('.sb-tag')!,points=el.querySelector<HTMLElement>('.sb-points')!;
 let age=Infinity,hold=0,shown:StackCall|undefined;
 function hide(){age=Infinity;shown=undefined;el.classList.remove('is-live');}
 return {
  /** A new call replaces one still showing (a climb from STACKED to GNARLY re-cuts it). */
  show(call:StackCall){
   shown=call;age=0;hold=STACK_CALL_SECONDS[call.tier];
   el.dataset.tier=call.tier;el.style.setProperty('--sb-hold',`${hold}s`);
   line.textContent=call.line;word.textContent=call.word;word.dataset.text=call.word;tag.textContent=call.tag;
   points.textContent=`+${number.format(call.total)}`;
   el.setAttribute('aria-label',`${call.word} ${call.tag}: ${call.line}, plus ${number.format(call.total)} points`);
   el.classList.remove('is-live');void el.offsetWidth;el.classList.add('is-live');
  },
  /** Each frame: the call's own clock (held while paused). */
  update(dt:number,paused=false){
   el.dataset.paused=String(paused);
   if(age===Infinity)return;
   if(!paused&&Number.isFinite(dt))age+=Math.max(0,dt);
   if(age>=hold)hide();
  },
  reset:hide,
  get showing(){return shown;},
  dispose(){el.remove();},
 };
}
