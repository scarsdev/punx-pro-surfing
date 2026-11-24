import './stack-bonus-hud.css';
import {STACK_BONUS,stackPlates,type StackCall,type StackPlate,type StackTierId} from './stack-bonus';

const number=new Intl.NumberFormat('en-US');
/** How long each tier's call holds on screen (s, game time: paused time doesn't count). Matches the CSS cut. */
export const STACK_CALL_SECONDS:Readonly<Record<StackTierId,number>>={stacked:2.4,gnarly:2.8,crazy:3.2};
/** The string's bonus counts up from what it had already paid to its new total over `count` s, from `countAt` s in. */
export const STACK_HUD={countAt:.3,count:.55} as const;
const TIERS=STACK_BONUS.tiers.map(t=>t.id);

/**
 * The stacked bonus's callout (stack-bonus.ts), the game's fighting-game callout look (hard-edged layered plates, chrome
 * type with hard offsets, snap cuts, no soft glows or cute particles), built as what it is: a stack. Each thing stacked
 * drops onto a leaning pile of plates with what it added (+1, +2 packed into one move), the tier's word slams across the
 * top of it on a slash band, the points count up, and a STACKED · GNARLY · CRAZY!!! ladder shows how far the string got.
 * A climb in the same string keeps the plates already down and drops only the new ones. CRAZY!!! also hits the screen's
 * left edge. On the left beside the flow meter, leaning with its arc and turned toward the middle, clear of the calls
 * across the top and of the rider. Hidden with the scores off (body.scores-off) and in the super-air replay.
 */
export function createStackBonusHud(){
 const el=document.createElement('div');el.id='stack-bonus';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
 el.innerHTML='<i class="sb-flash" aria-hidden="true"></i><span class="sb-stack" aria-hidden="true"></span>'
  +'<span class="sb-head"><i class="sb-band" aria-hidden="true"></i><i class="sb-slash" aria-hidden="true"></i>'
  +'<strong class="sb-word"><span class="sb-depth" aria-hidden="true"></span><span class="sb-face"></span></strong><b class="sb-tag"></b></span>'
  +'<span class="sb-foot"><span class="sb-points"><b class="sb-num"></b><small>PTS</small></span>'
  +`<span class="sb-ladder" aria-hidden="true">${STACK_BONUS.tiers.map(t=>`<i data-t="${t.id}">${t.word}</i>`).join('')}</span></span>`;
 const edge=document.createElement('div');edge.id='stack-bonus-edge';edge.setAttribute('aria-hidden','true');
 document.body.append(edge,el);
 const q=<T extends HTMLElement>(s:string)=>el.querySelector<T>(s)!;
 const stack=q('.sb-stack'),face=q('.sb-face'),depth=q('.sb-depth'),tag=q('.sb-tag'),num=q('.sb-num');
 const ladder=[...el.querySelectorAll<HTMLElement>('.sb-ladder i')];
 let age=Infinity,hold=0,shown:StackCall|undefined,from=0,to=0,counted=true,keys=new Set<string>();
 const reduced=()=>document.documentElement.classList.contains('motion-reduced');
 function paint(){
  const t=reduced()?1:Math.min(1,Math.max(0,(age-STACK_HUD.countAt)/STACK_HUD.count)),e=1-(1-t)**3;
  num.textContent=`+${number.format(t>=1?to:Math.round((from+(to-from)*e)/10)*10)}`;counted=t>=1;
 }
 function hide(){age=Infinity;shown=undefined;keys=new Set();el.classList.remove('is-live','is-again');edge.classList.remove('is-live');}
 function plate(p:StackPlate,i:number,fresh:number|undefined){
  const b=document.createElement('span');b.className='sb-plate';b.dataset.worth=String(p.worth);b.style.setProperty('--i',String(i));
  if(p.joined)b.classList.add('is-joined');if(p.earlier)b.classList.add('is-earlier');
  if(fresh!==undefined){b.classList.add('is-new');b.style.setProperty('--n',String(fresh));}
  const text=document.createElement('b');text.className='sb-text';text.textContent=p.text;
  const worth=document.createElement('i');worth.className='sb-worth';worth.textContent=`+${p.worth}`;
  b.append(text,worth);return b;
 }
 return {
  /** A new call replaces one still showing; a climb in the same string keeps the plates already down. */
  show(call:StackCall){
   const again=!!shown&&shown.string===call.string&&age<hold,plates=stackPlates(call.parts);
   let fresh=0;
   stack.replaceChildren(...plates.map((p,i)=>plate(p,i,again&&keys.has(p.key)?undefined:fresh++)));
   keys=new Set(plates.map(p=>p.key));from=Math.max(0,call.total-call.points);to=call.total;counted=false;
   shown=call;age=0;hold=STACK_CALL_SECONDS[call.tier];
   const reached=TIERS.indexOf(call.tier);
   el.dataset.tier=call.tier;edge.dataset.tier=call.tier;
   for(const e of [el,edge])e.style.setProperty('--sb-hold',`${hold}s`);
   ladder.forEach((l,i)=>{l.classList.toggle('is-on',i===reached);l.classList.toggle('is-passed',i<reached);});
   face.textContent=depth.textContent=call.word;face.dataset.text=call.word;tag.textContent=call.tag;
   el.setAttribute('aria-label',`${call.word} ${call.tag}: ${call.line}, plus ${number.format(call.total)} points`);
   el.classList.remove('is-live','is-again');edge.classList.remove('is-live');void el.offsetWidth;
   el.classList.add('is-live');if(again)el.classList.add('is-again');
   if(call.tier==='crazy')edge.classList.add('is-live');
   paint();
  },
  /** Each frame: the call's own clock (held while paused) and the points counting up. */
  update(dt:number,paused=false){
   el.dataset.paused=edge.dataset.paused=String(paused);
   if(age===Infinity)return;
   if(!paused&&Number.isFinite(dt))age+=Math.max(0,dt);
   if(age>=hold){hide();return;}
   if(!counted)paint();
  },
  reset:hide,
  get showing(){return shown;},
  dispose(){el.remove();edge.remove();},
 };
}
