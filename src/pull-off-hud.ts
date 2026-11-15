import {PULL_OFF} from './pull-off';
import './pull-off-hud.css';

/** The pull-off prompt (pull-off.ts) in the modern HUD's style (as the hold gauge's: no panel, the accent tag, heavy
 * italic type on drop shadows, laid back low along the bottom centre): PULL OFF and a ✕ for each tap it takes, lit as
 * they're tapped. Shown while it's offered. */
export function createPullOffHud(parent:HTMLElement=document.body){
 const root=document.createElement('section');root.id='pull-off';root.className='pull-off';root.hidden=true;root.setAttribute('aria-live','polite');
 root.innerHTML=`<span class="po-tag">PULL OFF</span><span class="po-taps">${Array.from({length:PULL_OFF.taps},()=>'<i>✕</i>').join('')}</span><small class="po-key">SHIFT ×${PULL_OFF.taps} · ✕ ×${PULL_OFF.taps}</small>`;
 parent.append(root);
 const taps=[...root.querySelectorAll<HTMLElement>('.po-taps i')];let shown=false,lit=-1;
 return {
  /** Offered or not, and how many taps toward it so far. */
  show(offered:boolean,count:number){
   if(offered!==shown){shown=offered;root.hidden=!offered;}
   if(offered&&count!==lit){lit=count;taps.forEach((t,i)=>t.classList.toggle('on',i<count));}
  },
 };
}
