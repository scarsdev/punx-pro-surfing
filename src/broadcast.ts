import './broadcast.css';
import {STAB_LOGO_URL} from './stab-logo';
import {PRESENTING_SPONSOR,SPONSORS,sponsorLogo} from './sponsors';
import type {SlateKind} from './stage-preload';
import {motionReduced} from './motion-preference';

/**
 * Broadcast transitions between the menus and the surf (user, Oct 2026: "page transitions for moving from player
 * select screen to presented by sponsors screen to then transition to location game screen - like a real broadcast
 * uses"). A stinger: three skewed bars sweep across and cover the screen, the STAB mark flashes at full cover, and
 * they sweep off again revealing what was swapped in underneath. The sponsor slate sits under it: "Presented by"
 * the presenting sponsor or "Brought to you by our sponsors", on a 3D menu loop, with an up-next lower third.
 * Lives in the top layer (a manual popover), so it covers the surfer select's modal dialog too.
 */
export const STINGER={in:.42,out:.46,stagger:.07} as const;
export interface SlateContent {kind:SlateKind;loop:string;label:string;detail:string;
 /** When the loop started (epoch ms), so the game page's slate carries on from the menu's frame. */startedAt?:number}

const loopVideo=(id:string)=>`/assets/menu-loops/${id}.mp4`,loopPoster=(id:string)=>`/assets/menu-loops/${id}.jpg`;
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
// (The game's MOTION setting: the player's choice over the system's reduce motion, motion-preference.ts.)
const reduced=()=>motionReduced();

/** Warm the slate's video and logos into the cache while the player is still choosing. */
export function preloadSlate(loop:string){
 if(typeof document==='undefined')return;
 for(const s of SPONSORS)for(const src of s.logos){const i=new Image();i.src=src;}
 const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=loopVideo(loop);v.load();
 const i=new Image();i.src=loopPoster(loop);
}

export function createBroadcast(parent:HTMLElement=document.body,options:{covered?:boolean}={}){
 const root=document.createElement('div');root.className='bc';root.setAttribute('aria-live','polite');
 if('popover' in root)root.setAttribute('popover','manual');
 root.innerHTML=`<div class="bc-slate" hidden>
   <video class="bc-video" muted playsinline loop preload="auto"></video><div class="bc-shade"></div>
   <div class="bc-top"><img src="${STAB_LOGO_URL}" alt="STAB"><span>PRO TOUR</span></div>
   <div class="bc-card"><p class="bc-kicker"></p><div class="bc-logos"></div></div>
   <div class="bc-lower"><span class="bc-next">UP NEXT</span><span class="bc-where"></span><span class="bc-detail"></span></div>
  </div>
  <div class="bc-stinger"><i class="bc-bar bc-a"></i><i class="bc-bar bc-b"></i><i class="bc-bar bc-c"></i><img class="bc-mark" src="${STAB_LOGO_URL}" alt=""></div>`;
 parent.append(root);
 const slate=root.querySelector<HTMLElement>('.bc-slate')!,video=root.querySelector<HTMLVideoElement>('.bc-video')!;
 const bars=[...root.querySelectorAll<HTMLElement>('.bc-bar')],mark=root.querySelector<HTMLElement>('.bc-mark')!;
 let covered=false,open=false,moving:Promise<void>|undefined;
 const show=()=>{if(open)return;open=true;root.classList.add('is-open');try{(root as HTMLElement&{showPopover?:()=>void}).showPopover?.();}catch{}};
 const hide=()=>{if(!open)return;open=false;root.classList.remove('is-open');try{(root as HTMLElement&{hidePopover?:()=>void}).hidePopover?.();}catch{}};
 const set=(el:HTMLElement,x:string)=>{el.getAnimations().forEach(a=>a.cancel());el.style.transform=x;};
 const ON='translateX(0) skewX(-14deg)',OFF_LEFT='translateX(-175vw) skewX(-14deg)',OFF_RIGHT='translateX(175vw) skewX(-14deg)';
 function setCovered(){show();bars.forEach(b=>set(b,ON));mark.style.opacity='1';covered=true;}
 if(options.covered)setCovered();else bars.forEach(b=>set(b,OFF_LEFT));
 const sweep=(el:HTMLElement,from:string,to:string,delay:number,duration:number)=>el.animate([{transform:from},{transform:to}],
  {duration:duration*1000,delay:delay*1000,easing:'cubic-bezier(.75,0,.2,1)',fill:'forwards'}).finished.then(()=>{el.style.transform=to;});
 return {root,
  get covered(){return covered;},
  /** Bars sweep in from the left until the screen is covered (resolves then; a call during the sweep waits for it).
   * Instant with reduced motion. */
  cover():Promise<void>{
   if(moving)return moving.then(():Promise<void>=>this.cover());if(covered)return Promise.resolve();
   show();covered=true;
   if(reduced()){setCovered();return Promise.resolve();}
   moving=Promise.all(bars.map((b,i)=>sweep(b,OFF_LEFT,ON,i*STINGER.stagger,STINGER.in))).then(()=>{
    mark.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.86)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)'}],{duration:180,fill:'forwards',easing:'ease-out'});
    mark.style.opacity='1';}).finally(()=>{moving=undefined;});
   return moving;
  },
  /** Bars sweep off to the right, top bar first, revealing what is underneath. */
  uncover():Promise<void>{
   if(moving)return moving.then(():Promise<void>=>this.uncover());if(!covered)return Promise.resolve();
   covered=false;mark.getAnimations().forEach(a=>a.cancel());mark.style.opacity='0';
   if(reduced()){bars.forEach(b=>set(b,OFF_RIGHT));if(slate.hidden)hide();return Promise.resolve();}
   moving=Promise.all([...bars].reverse().map((b,i)=>sweep(b,ON,OFF_RIGHT,i*STINGER.stagger,STINGER.out))).then(()=>{
    bars.forEach(b=>set(b,OFF_LEFT));if(slate.hidden)hide();}).finally(()=>{moving=undefined;});
   return moving;
  },
  setCovered,
  /** The sponsor slate, shown under the stinger (reveal it with uncover). */
  showSlate(c:SlateContent){
   show();root.classList.toggle('is-reduced',reduced());slate.hidden=false;this.setSlateKind(c.kind);
   slate.querySelector('.bc-where')!.textContent=c.label;slate.querySelector('.bc-detail')!.textContent=c.detail;
   if(video.dataset.loop!==c.loop){video.dataset.loop=c.loop;video.poster=loopPoster(c.loop);video.src=loopVideo(c.loop);}
   const sync=()=>{if(c.startedAt&&video.duration)video.currentTime=((Date.now()-c.startedAt)/1000)%video.duration;};
   if(video.readyState>=1)sync();else video.addEventListener('loadedmetadata',sync,{once:true});
   void video.play().catch(()=>{});
   slate.classList.remove('is-live');void slate.offsetWidth;slate.classList.add('is-live');
  },
  /** Switch between "Presented by" and "Brought to you by our sponsors" (a soft crossfade if already showing). */
  setSlateKind(kind:SlateKind){
   const card=slate.querySelector<HTMLElement>('.bc-card')!;
   card.dataset.kind=kind;
   card.querySelector('.bc-kicker')!.textContent=kind==='presented'?'PRESENTED BY':'BROUGHT TO YOU BY OUR SPONSORS';
   card.querySelector('.bc-logos')!.innerHTML=kind==='presented'
    ?`<img class="bc-lockup" src="${escape(sponsorLogo(PRESENTING_SPONSOR))}" alt="${escape(PRESENTING_SPONSOR.name)}">`
    :SPONSORS.map(s=>`<img class="bc-sponsor" src="${escape(sponsorLogo(s))}" alt="${escape(s.name)}">`).join('');
   card.classList.remove('is-swap');void card.offsetWidth;card.classList.add('is-swap');
  },
  get slateKind(){return slate.querySelector<HTMLElement>('.bc-card')!.dataset.kind as SlateKind|undefined;},
  get videoStartedAt(){return video.duration?Date.now()-video.currentTime*1000:Date.now();},
  hideSlate(){slate.hidden=true;video.pause();},
  dispose(){video.pause();video.removeAttribute('src');video.load();hide();root.remove();},
 };
}
export type Broadcast=ReturnType<typeof createBroadcast>;
