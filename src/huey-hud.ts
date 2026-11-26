import './huey-hud.css';
import {HUEYS} from './hueys';
import {hueyRow,ordinal} from './huey-icon';
export {hueyIcon,hueyRow,ordinal} from './huey-icon';

/**
 * HUEYS on screen (hueys.ts): the row of statues in hand, shown at all times in the PRO TOUR (in the surf and on its
 * menus), the stage's waves left beside it in the surf, and the two screens the waves running out lead to: CONTINUE?
 * and GAME OVER. Navy, yellow, aqua and white (the HUD's palette: no red, no black).
 *
 * The icon is our own drawing of a Gilgamesh relief, cut down to read at 16-20 px: a tall slab with an arched top on a
 * base, the bearded figure standing front-on, and the lion held at his chest.
 */
const WAVE_ICON='<svg class="huey-wave" viewBox="0 0 20 14" aria-hidden="true"><path d="M1 12c3.5 0 5.5-2.6 6.4-5.6C8.5 2.9 11 1 14 1c2.6 0 4.6 1.6 5 3.6-1.3-.9-3-1-4.2-.2-1.6 1-1.9 3.2-.6 5 .9 1.3 2.6 2.4 4.8 2.6z"/></svg>';

export interface HueyWaves {left:number;limit:number;/** The last one is being ridden. */last?:boolean;/** The wave of the set being ridden, or up next (1 = the first). */wave:number;/** The set is for one goal (a tour stage's tape) and starts again when it is made: `wave` then counts every wave
 * ridden at the stage, and `left` is what the goal in hand still has. */goal?:boolean}
/** The HUD. `place` 'surf': the statues top right of the game screen, under the gravity (air speed) badge by the ride
 * score, and the wave count top left under the location tag (the user, Nov 24 2026: both placements are theirs), clear
 * of the flow meter down the left edge and the Barrel Rockets in the bottom corner. 'menu': the statues top right of
 * the tour's menus. */
export function createHueyHud(place:'surf'|'menu'='surf'){
 const el=document.createElement('div');el.id='huey-hud';el.dataset.place=place;el.setAttribute('role','status');
 el.innerHTML='<span class="hh-row"></span>';document.body.append(el);
 const wavesEl=document.createElement('div');wavesEl.id='huey-waves';wavesEl.hidden=true;if(place==='surf')document.body.append(wavesEl);
 const row=el.querySelector<HTMLElement>('.hh-row')!;
 let shown='',settledAt=-Infinity,freshUntil=0;
 /** Under the gravity badge (air-speed.ts; the ride score itself where the badge is not up) and the location tag
  * (play-corner-logo.ts), wherever they sit now: both move as the HUD changes between a ride and the wait for a wave,
  * so the places are read again a couple of times a second. The stylesheet's places until they are up. */
 const settle=()=>{
  const rect=(q:string)=>{const r=document.querySelector<HTMLElement>(q)?.getBoundingClientRect();return r&&r.height?r:undefined;};
  const badge=rect('.air-speed-badge'),score=rect('#surf-score-hud .score-total-readout'),tag=rect('.play-location-tag');
  const above=badge&&score?(badge.bottom>score.bottom?badge:score):badge??score;
  if(above){el.style.right=`${Math.max(8,Math.round(window.innerWidth-above.right))}px`;el.style.top=`${Math.round(above.bottom+10)}px`;}
  if(tag){wavesEl.style.left=`${Math.round(tag.left)}px`;wavesEl.style.top=`${Math.round(tag.bottom+9)}px`;}
 };
 if(place==='surf')window.addEventListener('resize',settle);
 return {
  el,
  set(held:number,waves?:HueyWaves){
   if(place==='surf'){const now=performance.now();if(now-settledAt>400){settledAt=now;settle();}}
   const key=`${held}|${waves?`${waves.wave}/${waves.limit}/${!!waves.last}/${waves.left}`:''}`;if(key===shown)return;shown=key;
   row.innerHTML=hueyRow(held);
   el.setAttribute('aria-label',`${held} HUEY${held===1?'':'S'} in hand${waves?`, ${waves.last?'last wave':waves.goal?`wave ${waves.wave}, ${waves.left} left for this goal`:`wave ${waves.wave} of ${waves.limit}`}`:''}`);
   wavesEl.hidden=!waves;
   // (A tour stage: the wave of the whole stage, and what is left for the goal in hand, which starts again with each goal.)
   if(waves&&performance.now()>=freshUntil){wavesEl.innerHTML=`${WAVE_ICON}<b>${waves.last?'LAST WAVE':waves.goal?`${ordinal(waves.wave)} <small>WAVE</small>`:`${ordinal(waves.wave)} <small>/ ${waves.limit}</small>`}</b><i>${waves.goal?waves.last?'FOR THIS GOAL':`${waves.left} LEFT FOR THIS GOAL`:''}</i>`;wavesEl.classList.toggle('low',!!waves.last);}
  },
  /** A goal made: the count starts again, and says so for a few seconds (the user, Nov 26 2026: the count going
   * 1, 1, 1, 1, 2, 3, 4, 5, 1 read as the game "losing track" of the waves). */
  fresh(limit:number){
   freshUntil=performance.now()+4500;shown='';wavesEl.hidden=false;wavesEl.classList.remove('low','fresh');void wavesEl.offsetWidth;wavesEl.classList.add('fresh');
   wavesEl.innerHTML=`${WAVE_ICON}<b>GOAL MADE</b><i>${limit} FRESH WAVES FOR THE NEXT</i>`;
   window.setTimeout(()=>{shown='';wavesEl.classList.remove('fresh');},4600);
  },
  /** A beat of emphasis: a HUEY spent, or one found. */
  flash(kind:'spent'|'found'){el.classList.remove('spent','found');void el.offsetWidth;el.classList.add(kind);},
  dispose(){window.removeEventListener('resize',settle);el.remove();wavesEl.remove();},
 };
}

type Choice={label:string;detail:string;run:()=>void};
/** CONTINUE? and GAME OVER. One is open at a time; while one is, it takes the keyboard and the pad (update). */
export function createHueyScreens(){
 let root:HTMLElement|undefined,choices:Choice[]=[],focus=0,armedAt=0,padFree=false,lastMove=0,timer=0;
 const paint=()=>root?.querySelectorAll<HTMLButtonElement>('.hs-choice').forEach((b,i)=>b.classList.toggle('on',i===focus));
 function pick(i:number){if(!root||performance.now()<armedAt)return;const c=choices[i];if(c)c.run();}
 const move=(d:number)=>{if(choices.length>1){focus=(focus+d+choices.length)%choices.length;paint();}};
 const onKey=(e:KeyboardEvent)=>{
  if(!root)return;
  // The screen has the keys: nothing under it (the pause menu, the ride) hears them.
  e.stopImmediatePropagation();if(!e.metaKey&&!e.ctrlKey)e.preventDefault();
  if(e.type!=='keydown'||e.repeat)return;
  if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','KeyW','KeyS','KeyA','KeyD','Tab'].includes(e.code))move(e.code==='ArrowUp'||e.code==='ArrowLeft'||e.code==='KeyW'||e.code==='KeyA'?-1:1);
  else if(e.code==='Enter'||e.code==='Space'||e.code==='KeyX')pick(focus);
 };
 function close(){
  window.clearTimeout(timer);
  if(!root)return;root.remove();root=undefined;choices=[];
  for(const type of ['keydown','keyup','keypress'] as const)window.removeEventListener(type,onKey,true);
 }
 function open(kind:'continue'|'game-over',html:string,list:Choice[]){
  close();choices=list;focus=0;armedAt=performance.now()+700;padFree=false;
  root=document.createElement('section');root.id='huey-screen';root.dataset.kind=kind;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
  root.innerHTML=`<div class="hs-panel">${html}<nav class="hs-choices">${list.map((c,i)=>`<button type="button" class="hs-choice" data-i="${i}"><b>${c.label}</b><small>${c.detail}</small></button>`).join('')}</nav><p class="hs-keys">✕ / ENTER · SELECT${list.length>1?'  ·  ↕ · CHOOSE':''}</p></div>`;
  root.querySelectorAll<HTMLButtonElement>('.hs-choice').forEach((b,i)=>{b.addEventListener('click',()=>pick(i));b.addEventListener('pointerenter',()=>{focus=i;paint();});});
  document.body.append(root);paint();
  for(const type of ['keydown','keyup','keypress'] as const)window.addEventListener(type,onKey,true);
 }
 const text=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]!);
 return {
  get open(){return !!root;},
  get kind(){return root?.dataset.kind as 'continue'|'game-over'|undefined;},
  /** Out of waves with a HUEY in hand. `stage`: where ('SNAPPER'); `goal`: what the waves were for; `offer`: what a
   * HUEY buys ('10 MORE WAVES'). */
  showContinue(o:{held:number;stage:string;goal:string;offer:string;onContinue:()=>void;onGiveUp:()=>void}){
   open('continue',`<span class="hs-eyebrow">OUT OF WAVES · ${text(o.stage)}</span><h2>CONTINUE?</h2><div class="hs-row">${hueyRow(o.held)}</div><p class="hs-goal">${text(o.goal)}</p>`,
    [{label:'USE A HUEY',detail:text(o.offer),run:()=>{close();o.onContinue();}},{label:'GIVE UP',detail:'GAME OVER · BACK TO THE PRO TOUR',run:()=>{close();o.onGiveUp();}}]);
  },
  /** The run is over. `cost`: what it cost, in a line. Leaves by the button, or by itself after `seconds`. */
  showGameOver(o:{reason:'out-of-continues'|'declined-continue';stage:string;cost:string;onDone:()=>void;seconds?:number}){
   const done=()=>{close();o.onDone();};
   open('game-over',`<span class="hs-eyebrow">${o.reason==='out-of-continues'?'NO HUEYS LEFT':'RUN GIVEN UP'} · ${text(o.stage)}</span><h2>GAME OVER</h2><div class="hs-row">${hueyRow(HUEYS.start)}</div><p class="hs-goal">${text(o.cost)}</p>`,
    [{label:'PRO TOUR',detail:'TRY THE STAGE AGAIN',run:done}]);
   timer=window.setTimeout(done,(o.seconds??14)*1000);
  },
  /** The pad, each frame while a screen is open: d-pad or stick to choose, ✕ to select (once everything has been let
   * go of, so a button held from the ride never answers the screen). */
  update(pad:Gamepad|undefined,now:number){
   if(!root||!pad)return;
   const held=pad.buttons.some((b,i)=>i<16&&b.pressed),y=(pad.buttons[13]?.pressed?1:0)-(pad.buttons[12]?.pressed?1:0)||(Math.abs(pad.axes[1]??0)>.6?Math.sign(pad.axes[1]):0);
   if(!padFree){if(!held&&!y)padFree=true;return;}
   if(y&&now-lastMove>260){lastMove=now;move(y);}
   if(pad.buttons[0]?.pressed){padFree=false;pick(focus);}
  },
  close,
 };
}
