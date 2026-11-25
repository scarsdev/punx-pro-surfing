import {boughtItems,syncOwnership,unlockRule,unlockSummary,type OwnItem} from './ownership';
import {riderProfile} from './surf-roster';
import {createSelectPadInput} from './player-select-input';
import './unlock-celebration.css';

/**
 * Unlocks, celebrated (user, 24 Nov 2026: "make sure when unlocks are unlocked the user is really told and celebrated
 * on the game screen and maybe add a celebratory popup modal explaingin what theyve just earned").
 *
 * Two parts, both fed by ownership.ts:
 * - In the surf (watchUnlocks): the moment a session's progress earns something, a banner bursts across the top of the
 *   game screen, UNLOCKED! and what it is, over the ride (it never stops the wave), with a fanfare.
 * - On the menus (createUnlockCelebration): a popup for everything not yet shown, one unlock at a time: what it is,
 *   what earned it, and what it opens. It waits for × (ownership.ts keeps the list until it has been seen).
 */
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const muted=()=>{try{return localStorage.getItem('breakwater-versus-muted')==='true';}catch{return false;}};
let fanfareAudio:HTMLAudioElement|undefined;
/** The unlock's fanfare (the menus' confirm chime, till it has a sound of its own). */
function fanfare(){
 if(muted()||typeof Audio==='undefined'||document.hidden)return;
 try{fanfareAudio?.pause();fanfareAudio=new Audio('/audio/arcade/menu/credit-confirm.mp3');fanfareAudio.volume=.5;void fanfareAudio.play().catch(()=>{});}catch{/* silent */}
}
const sparks=(n:number)=>Array.from({length:n},(_,i)=>`<i style="--i:${i};--a:${Math.round(i*360/n+(i%2?9:-7))}deg;--d:${(60+(i*37)%70)}"></i>`).join('');

// ---------------------------------------------------------------------------------------------------------------------
// In the surf.
let banner:HTMLElement|undefined,bannerQueue:OwnItem[]=[],bannerTimer=0;
const BANNER_MS=6200;
function nextBanner(){
 banner?.remove();banner=undefined;const item=bannerQueue.shift();if(!item)return;
 const u=unlockSummary(item);
 banner=document.createElement('div');banner.className='unlock-banner';banner.dataset.kind=u.kind;banner.setAttribute('role','status');
 banner.innerHTML=`<span class="unlock-burst" aria-hidden="true">${sparks(14)}</span><b class="unlock-banner-tag">UNLOCKED!</b><strong class="unlock-banner-name">${esc(u.name.toUpperCase())}</strong><span class="unlock-banner-kind">${u.label}  ·  SEE IT ON THE MENU</span>`;
 document.body.append(banner);fanfare();
 bannerTimer=window.setTimeout(nextBanner,BANNER_MS);
}
/** The banner across the game screen, one unlock after another. */
export function showUnlockBanner(items:readonly OwnItem[]){
 bannerQueue.push(...items);if(!banner&&bannerQueue.length){window.clearTimeout(bannerTimer);nextBanner();}
}
/** In the surf: the save's progress is checked every few seconds (a wave scored, a goal made, a stat point found, a run
 * finished all land in the save as they happen); what it newly earns is bannered at once. Returns a stop. */
export function watchUnlocks(storage:Pick<Storage,'getItem'|'setItem'>|undefined,o:{everyMs?:number;/** Skipped while true (a stage loaded ahead, not yet shown). */paused?:()=>boolean}={}){
 const everyMs=o.everyMs??4000,check=()=>{if(document.hidden||o.paused?.())return;try{showUnlockBanner(syncOwnership(storage));}catch{/* next time */}};
 const timer=window.setInterval(check,everyMs);
 return ()=>window.clearInterval(timer);
}

// ---------------------------------------------------------------------------------------------------------------------
// On the menus.
export interface UnlockCelebrationOptions {/** A picture for an unlock (a location's aerial plate). */art?:(item:OwnItem)=>string|undefined}
export function createUnlockCelebration(options:UnlockCelebrationOptions={}){
 const root=document.createElement('dialog');root.className='unlock-modal';root.setAttribute('aria-labelledby','unlock-modal-name');
 root.innerHTML=`<div class="unlock-card"><span class="unlock-burst" aria-hidden="true">${sparks(22)}</span><span class="unlock-count"></span><b class="unlock-tag">UNLOCKED!</b>
  <div class="unlock-art" aria-hidden="true"></div><span class="unlock-kind"></span><h2 id="unlock-modal-name" class="unlock-name"></h2><p class="unlock-about"></p>
  <dl class="unlock-facts"><div><dt class="unlock-why-label"></dt><dd class="unlock-why"></dd></div><div><dt>WHAT IT OPENS</dt><dd class="unlock-now"></dd></div></dl>
  <button type="button" class="unlock-continue">×  CONTINUE</button></div>`;
 document.body.append(root);
 const pad=createSelectPadInput({repeatDirections:false});
 let queue:OwnItem[]=[],total=0,frame=0,storage:Pick<Storage,'getItem'|'setItem'>|undefined,done:(()=>void)|undefined;
 const text=(selector:string,value:string)=>{root.querySelector(selector)!.textContent=value;};
 function paint(){
  const item=queue[0],u=unlockSummary(item),bought=boughtItems(storage).includes(item),art=root.querySelector<HTMLElement>('.unlock-art')!;
  root.dataset.kind=u.kind;text('.unlock-count',total>1?`${total-queue.length+1} / ${total}`:'');text('.unlock-kind',u.label);text('.unlock-name',u.name.toUpperCase());text('.unlock-about',u.about);
  text('.unlock-why-label',bought?'HOW YOU GOT IT':'HOW YOU EARNED IT');text('.unlock-why',bought?'Bought from the store.':unlockRule(item)?.how??'Earned.');text('.unlock-now',u.now);
  art.removeAttribute('style');art.dataset.art='none';
  if(u.kind==='surfer'){const s=riderProfile(item.slice(7));art.dataset.art='portrait';art.style.backgroundImage=`url("${s.portrait}")`;art.style.backgroundSize=s.size;art.style.backgroundPosition=s.position;art.style.setProperty('--accent',s.accent);}
  else{const url=options.art?.(item);if(url){art.dataset.art='plate';art.style.backgroundImage=`url("${url}")`;}}
  text('.unlock-continue',queue.length>1?'×  NEXT':'×  CONTINUE');
  // (The card lands again for each unlock.)
  const card=root.querySelector<HTMLElement>('.unlock-card')!;card.classList.remove('is-in');void card.offsetWidth;card.classList.add('is-in');
  fanfare();
 }
 function next(){
  queue.shift();if(queue.length){paint();return;}
  cancelAnimationFrame(frame);if(root.open)root.close();const callback=done;done=undefined;callback?.();
 }
 function tick(now:number){
  if(!root.open)return;
  let gamepad:Gamepad|undefined;try{gamepad=Array.from(navigator.getGamepads?.()??[]).find((p):p is Gamepad=>!!p&&p.connected&&p.mapping==='standard');}catch{}
  const intent=pad.read(gamepad,now);if(intent.confirm||intent.back)next();
  frame=requestAnimationFrame(tick);
 }
 root.querySelector<HTMLButtonElement>('.unlock-continue')!.onclick=next;
 root.addEventListener('cancel',event=>{event.preventDefault();next();});
 // (The popup has the keys while it is up: nothing behind it moves.)
 root.addEventListener('keydown',event=>{event.stopPropagation();if(['Enter',' ','x','X'].includes(event.key)){event.preventDefault();if(!event.repeat)next();}});
 return {
  get active(){return root.open;},
  /** Celebrate these, one at a time; more arriving while it is up join the end. `onDone` once the last is dismissed. */
  show(items:readonly OwnItem[],from?:Pick<Storage,'getItem'|'setItem'>,onDone?:()=>void){
   const fresh=items.filter(i=>!queue.includes(i));if(!fresh.length)return;
   storage=from;if(onDone)done=onDone;
   if(root.open){queue.push(...fresh);total+=fresh.length;text('.unlock-count',`${total-queue.length+1} / ${total}`);return;}
   queue=[...fresh];total=queue.length;pad.reset();root.showModal();paint();root.querySelector<HTMLButtonElement>('.unlock-continue')!.focus({preventScroll:true});frame=requestAnimationFrame(tick);
  },
  dispose(){cancelAnimationFrame(frame);if(root.open)root.close();root.remove();},
 };
}
