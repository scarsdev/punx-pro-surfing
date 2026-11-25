import {motionReduced,saveMotion} from './motion-preference';
import {GROM_FIELD,surferProfile,surferForName} from './surf-roster';
import {stabLogoMarkup} from './stab-logo';
import {paintSurferPortrait} from './player-select';
import {createConfiguredScreenMusic} from './screen-music';
import {assignmentFor} from './audio-allocations';
import {createBarrelVariantAudio} from './barrel-audio';
import {BREAK_NAMES} from './break-profile';
import type {HeatState} from './surf-heat';
import {createVersusClock,VERSUS_SECONDS,VERSUS_STANDARD_SOUNDS,VERSUS_FINAL_SOUNDS} from './heat-versus-state';
import {WILDCARDS} from './tour-career';
import {gromNpc,wildcardNpc} from './npc';
import {npcPortrait} from './npc-portrait';
import './heat-versus.css';

/** Modal arcade introduction. This clock and cue never advance the surfing simulation. */
export function createHeatVersus(){
 const root=document.createElement('dialog');root.className='heat-versus';root.setAttribute('aria-label','Heat versus introduction');
 root.innerHTML=`<div class="versus-stage"><div class="versus-grain" aria-hidden="true"></div><div class="versus-speedlines" aria-hidden="true"></div><header class="versus-mast"><b>${stabLogoMarkup()}<span>PRO TOUR</span></b><div class="versus-location"><span class="versus-location-kicker">SURFING AT</span><strong class="versus-location-name"></strong><span class="versus-location-country"></span><i class="versus-location-sweep" aria-hidden="true"></i></div><div class="versus-heat">HEAT 01<strong>03:00</strong></div></header><h1 class="versus-sr"></h1><div class="versus-fighters"><article class="versus-fighter versus-left"><div class="versus-portrait" role="img"><div class="versus-portrait-art"></div></div><div class="versus-name"><span class="versus-slot">01 / YOU <img src="/flags/us.svg" alt="United States"></span><span class="versus-first"></span><strong class="versus-last"></strong></div></article><article class="versus-fighter versus-right"><div class="versus-portrait" role="img"><div class="versus-portrait-art"></div></div><div class="versus-name"><span class="versus-slot"><img src="/flags/us.svg" alt="United States"> RIVAL / 02</span><span class="versus-first"></span><strong class="versus-last"></strong></div></article></div><div class="versus-impact" aria-hidden="true"></div><div class="versus-vs" aria-hidden="true">VS<span>MAKE YOUR WAVE.</span></div><footer class="versus-footer"><div class="versus-rules"><b>3 MINUTES.</b> TWO WAVES. ONE WINNER.<span class="versus-extra"></span></div><div class="versus-actions"><button class="versus-motion" type="button">Motion on</button><button class="versus-sound" type="button">Sound on</button><button class="versus-skip" type="button" disabled>Enter heat <span>↗</span></button></div></footer><div class="versus-progress" aria-hidden="true"><i></i></div><p class="versus-loading" role="status">SETTING THE STAGE…</p></div>`;
 document.body.append(root);
 const standardAudio=createConfiguredScreenMusic('screen:versus',.6)??createBarrelVariantAudio(VERSUS_STANDARD_SOUNDS,{volume:.6}),finalAudio=createConfiguredScreenMusic(assignmentFor('screen:versus-finals')?'screen:versus-finals':'screen:versus',.6)??createBarrelVariantAudio(VERSUS_FINAL_SOUNDS,{volume:.6});
 let activeAudio:typeof standardAudio=standardAudio;
 const clock=createVersusClock();
 const motionButton=root.querySelector<HTMLButtonElement>('.versus-motion')!;
 let motionOn=true;
 function readMotion(){motionOn=!motionReduced();}
 readMotion();
 function motionLabel(){root.dataset.motion=motionOn?'full':'reduced';motionButton.textContent=motionOn?'Motion on':'Motion off';motionButton.setAttribute('aria-pressed',String(motionOn));}
 motionLabel();
 motionButton.onclick=()=>{motionOn=!motionOn;saveMotion(motionOn);motionLabel();};
 const skip=root.querySelector<HTMLButtonElement>('.versus-skip')!,sound=root.querySelector<HTMLButtonElement>('.versus-sound')!,loading=root.querySelector<HTMLElement>('.versus-loading')!;
 let generation=0,visible=false,disposed=false,frame=0,last=0,done:(()=>void)|undefined;
 try{standardAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');finalAudio.setMuted(standardAudio.muted);}catch{}
 function soundLabel(){sound.textContent=activeAudio.status.error?'Enable sound':activeAudio.muted?'Sound off':'Sound on';sound.setAttribute('aria-pressed',String(!activeAudio.muted));}
 function close(complete:boolean){
  if(!visible)return;visible=false;generation++;clock.stop();cancelAnimationFrame(frame);standardAudio.reset();finalAudio.reset();
  if(root.open)root.close();root.dataset.running='false';document.body.classList.remove('heat-versus-active');
  const callback=done;done=undefined;if(complete)callback?.();
 }
 function tick(now:number){
  if(!visible||disposed)return;
  const finished=clock.step(last?(now-last)/1000:0,document.hidden);last=now;
  activeAudio.update(clock.active,document.hidden);
  root.style.setProperty('--versus-progress',String(clock.age/VERSUS_SECONDS));
  const audioStatus=activeAudio.status;
  root.dataset.age=clock.age.toFixed(2);root.dataset.audioReady=String(audioStatus.ready);root.dataset.audioStarts=String(audioStatus.starts);root.dataset.audioPlaying=String(audioStatus.playing);root.dataset.audioClip=audioStatus.selectedUrl;root.dataset.audioError=audioStatus.error;
  skip.disabled=clock.age<.9;soundLabel();
  if(finished){close(true);return;}frame=requestAnimationFrame(tick);
 }
 function visibility(){
  last=performance.now();activeAudio.update(visible&&clock.active,document.hidden);
  if(visible)for(const animation of root.getAnimations({subtree:true}))document.hidden?animation.pause():animation.play();
 }
 function key(event:KeyboardEvent){
  if(!visible)return;
  if(event.code==='Tab')return;
  if((event.target===sound||event.target===motionButton)&&(event.code==='Space'||event.code==='Enter')){event.stopPropagation();return;}
  event.preventDefault();event.stopImmediatePropagation();
  if(['Enter','Space','Escape'].includes(event.code)&&!skip.disabled)close(true);
 }
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);document.addEventListener('visibilitychange',visibility);
 root.addEventListener('cancel',event=>{event.preventDefault();if(!skip.disabled)close(true);});
 skip.onclick=()=>close(true);
 sound.onclick=async()=>{
  if(activeAudio.status.error)await activeAudio.unlock();else{const muted=!activeAudio.muted;standardAudio.setMuted(muted);finalAudio.setMuted(muted);}
  try{localStorage.setItem('breakwater-versus-muted',String(activeAudio.muted));}catch{}soundLabel();
 };
 soundLabel();
 return {
  start(heat:HeatState,onComplete:()=>void,options:{finals?:boolean}={}){
   if(disposed)return;close(false);activeAudio=options.finals?finalAudio:standardAudio;readMotion();motionLabel();const ticket=++generation;visible=true;done=onComplete;
   const [left,right,...extra]=heat.entrants;
   const portraits=heat.entrants.slice(0,2).map(e=>surferProfile(e.surferId??surferForName(e.name)?.id));
   // A GROM COMP rival is a grom (surf-roster.ts GROM_FIELD): no portrait art yet, his initials and his own flag.
   const groms=heat.entrants.slice(0,2).map(e=>heat.field==='groms'&&e.id!=='player'?GROM_FIELD[portraits[heat.entrants.indexOf(e)].id]:undefined);
   // An event's wildcard (tour-career.ts WILDCARDS) is an NPC (npc.ts): his own look, photographed for this screen
   // (npc-portrait.ts); his initials stand in till the picture is ready, and stay if it cannot be taken.
   const npcs=heat.entrants.slice(0,2).map(e=>{const w=heat.npc?.entrant===e.id?WILDCARDS.find(x=>x.name===heat.npc!.name):undefined;return w?wildcardNpc(w):undefined;})
    // (A GROM series rival too: the same photograph, of a kid's look.)
    .map((n,i)=>n??(groms[i]?gromNpc(groms[i]!):undefined));
   const npcShots=npcs.map(n=>n?npcPortrait(n).catch(()=>{root.dataset.artError='true';return undefined;}):undefined);
   const portraitReady=Promise.all(portraits.map((s,i)=>{if(npcs[i])return npcShots[i];if(groms[i])return;const art=new Image();art.src=s.portrait;return art.decode().catch(()=>{root.dataset.artError='true';});}));
   root.querySelector('h1')!.textContent=`${left.name} versus ${right.name}`;
   [left,right].forEach((surfer,index)=>{
    const panel=root.querySelectorAll('.versus-fighter')[index],words=surfer.name.split(' '),first=words.shift()!,lastName=words.join(' ')||first;
    panel.querySelector('.versus-first')!.textContent=words.length?first:'';
    const name=panel.querySelector('.versus-last')!;name.replaceChildren();
    [...lastName].forEach((letter,i)=>{const span=document.createElement('span');span.textContent=letter;span.style.setProperty('--letter',String(i));name.append(span);});
    const identity=portraits[index],portrait=panel.querySelector<HTMLElement>('.versus-portrait')!,art=panel.querySelector<HTMLElement>('.versus-portrait-art')!;
    const grom=groms[index],npc=npcs[index],flag=panel.querySelector<HTMLImageElement>('.versus-slot img')!;portrait.classList.toggle('is-grom',!!grom||!!npc);portrait.classList.remove('is-npc');
    if(npc){
     portrait.setAttribute('aria-label',`${npc.name}, ${grom?'grom':'wildcard'}`);portrait.style.setProperty('--portrait-aspect','.75');art.style.backgroundImage='none';art.style.transform='';art.textContent=npc.name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();flag.src=`/flags/${npc.flag}.svg`;flag.alt=npc.country;
     void npcShots[index]!.then(url=>{if(!url||disposed||ticket!==generation)return;art.textContent='';portrait.classList.remove('is-grom');portrait.classList.add('is-npc');art.style.backgroundImage=`url("${url}")`;art.style.backgroundSize='cover';art.style.backgroundPosition='50% 0%';art.style.transform=`scaleX(${index===0?-1:1})`;});
    }else if(grom){portrait.setAttribute('aria-label',`${grom.name}, grom`);portrait.style.setProperty('--portrait-aspect','.75');art.style.backgroundImage='none';art.style.transform='';art.textContent=grom.initials;flag.src=`/flags/${grom.flag}.svg`;flag.alt=grom.country;}
    else{art.textContent='';portrait.setAttribute('aria-label',`${identity.name} arcade portrait`);portrait.style.setProperty('--portrait-aspect',String(identity.aspect));paintSurferPortrait(art,identity);
     art.style.transform=`scaleX(${identity.facesRight===(index===0)?1:-1})`;flag.src=`/flags/${identity.flag}.svg`;flag.alt=identity.country;}
   });
   // (A pool-runs heat is in the wave pool: its report's break is a stand-in, tour-career.ts POOL_HEAT_BREAK.)
   const [breakName,region]=heat.runs?['Wave Pool','California']:BREAK_NAMES[heat.breakId].split(' · ');
   const venue=root.querySelector<HTMLElement>('.versus-location')!;
   venue.dataset.break=heat.breakId;venue.dataset.short=String(breakName.length<7);
   const title=venue.querySelector('.versus-location-name')!;title.replaceChildren();title.setAttribute('aria-label',breakName);
   [...breakName].forEach((letter,i)=>{const span=document.createElement('span');span.textContent=letter===' '?'\u00a0':letter;span.setAttribute('aria-hidden','true');span.style.setProperty('--letter',String(i));title.append(span);});
   venue.querySelector('.versus-location-country')!.textContent=region;
   // (A pool-runs heat has no clock: its waves each in the clock's place, and its own rules line.)
   root.querySelector('.versus-heat strong')!.textContent=heat.runs?`${heat.runs} WAVES`:'03:00';
   root.querySelector('.versus-rules b')!.textContent=heat.runs?`${heat.runs} WAVES EACH.`:'3 MINUTES.';
   {const rules=root.querySelector('.versus-rules b')!.nextSibling;if(rules&&rules.nodeType===3)rules.textContent=heat.runs?' BEST TWO COUNT. ONE WINNER.':' TWO WAVES. ONE WINNER.';}

   root.querySelector('.versus-extra')!.textContent=extra.length?`ALSO IN THIS HEAT · ${extra.map(e=>e.name).join(' + ')}`:'';
   root.dataset.running='false';root.dataset.age='0';root.dataset.heatElapsed=String(heat.elapsed);root.dataset.audioVariant=options.finals?'final':'standard';root.style.setProperty('--versus-progress','0');
   skip.disabled=true;loading.hidden=false;document.body.classList.add('heat-versus-active');root.showModal();sound.focus({preventScroll:true});
   // Start decoding inside the initiating gesture. A failed clip never blocks the heat.
   void Promise.race([Promise.all([portraitReady,activeAudio.unlock()]),new Promise(resolve=>setTimeout(resolve,1800))]).then(()=>{
    if(disposed||ticket!==generation||!visible)return;
    loading.hidden=true;root.dataset.running='true';clock.start();last=performance.now();activeAudio.update(true,document.hidden);visibility();frame=requestAnimationFrame(tick);
   });
  },
  skip(){if(visible&&!skip.disabled)close(true);},cancel(){close(false);},get active(){return visible;},
   dispose(){if(disposed)return;close(false);disposed=true;window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);document.removeEventListener('visibilitychange',visibility);standardAudio.dispose();finalAudio.dispose();root.remove();},
 };
}
