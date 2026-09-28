import {createAssignedCues} from './audio-allocations';
import {SURFERS,SURFER_STATS,surferProfile,type SurferId,type SurferProfile} from './surf-roster';
import {BREAK_NAMES,type BreakId} from './break-profile';
import {createSelectPadInput,moveSurferSelection} from './player-select-input';
import {createSelectMusic,PLAYER_SELECT_MUSIC_VARIANTS} from './player-select-music';
import {createBarrelAudio} from './barrel-audio';
import {ARCADE_AUDIO} from './arcade-audio';
import './player-select.css';

export function paintSurferPortrait(element:HTMLElement,surfer:SurferProfile){
 element.style.backgroundImage=`url("${surfer.portrait}")`;element.style.backgroundSize=surfer.size;element.style.backgroundPosition=surfer.position;
 element.style.setProperty('--portrait-aspect',String(surfer.aspect));element.setAttribute('aria-label',`${surfer.name} arcade portrait`);
}
/** Selection owns its own input while the surfing clock is suspended by the host. */
export function createPlayerSelect(gamepadEnabled=()=>true,sharedFreeSurfConfirm?:ReturnType<typeof createBarrelAudio>,freeSurfConfirmAlreadyActive=()=>false,triggerFreeSurfConfirm?:()=>void){
 const root=document.createElement('dialog');root.className='player-select';root.setAttribute('aria-label','Select your surfer');
 root.innerHTML=`<div class="select-stage"><div class="select-scan" aria-hidden="true"></div><div class="select-lines" aria-hidden="true"></div><header class="select-mast"><b>BREAKWATER<span>WORLD TOUR</span></b><span class="select-location"></span><span class="select-join">PLAYER <b>01</b></span></header><div class="select-content"><section class="select-feature" aria-label="Highlighted surfer"><div class="select-halo" aria-hidden="true"></div><div class="select-portrait" role="img"></div><div class="select-athlete" aria-label="Surfer ready stance"></div><div class="select-identity" aria-live="polite"><span class="select-country"><img alt=""><span></span></span><span class="select-first"></span><strong class="select-last"></strong><span class="select-tagline"></span></div></section><section class="select-roster"><p class="select-eyebrow">THE LINEUP / 8 SURFERS</p><h1>SELECT YOUR<br><em> SURFER</em></h1><div class="select-grid" role="group" aria-label="Surfer roster"></div><div class="select-rating-heading"><span>ARCADE RATINGS</span><span class="select-overall" aria-live="polite"></span></div><div class="select-ratings" aria-label="Arcade surfer ratings out of five"></div><div class="select-decision"><div><span class="select-status">READY TO DROP IN</span><strong class="select-current"></strong></div><button type="button" class="select-confirm">LOCK IN <span>↗</span></button></div><p class="select-match">3 MINUTE HEAT <span>·</span> BEST TWO WAVES COUNT</p></section></div><footer class="select-footer"><div class="select-hints"><span><b>← ↑ ↓ →</b> SELECT</span><span><b>ENTER / ×</b> LOCK IN</span></div><div class="select-options"><button type="button" class="select-motion">Motion on</button><button type="button" class="select-sound">Sound on</button><button type="button" class="select-back">Back <span>ESC / ○</span></button></div></footer></div>`;
 const musicMedia=document.createElement('audio');musicMedia.hidden=true;musicMedia.className='select-music';musicMedia.dataset.audioRole='player-select-theme';musicMedia.dataset.audioSource=ARCADE_AUDIO.playerSelectTheme;root.append(musicMedia);
 const music=createSelectMusic(musicMedia,PLAYER_SELECT_MUSIC_VARIANTS);
 document.body.append(root);
 const grid=root.querySelector<HTMLElement>('.select-grid')!,portrait=root.querySelector<HTMLElement>('.select-portrait')!,feature=root.querySelector<HTMLElement>('.select-feature')!;
 const confirm=root.querySelector<HTMLButtonElement>('.select-confirm')!,motion=root.querySelector<HTMLButtonElement>('.select-motion')!,sound=root.querySelector<HTMLButtonElement>('.select-sound')!;
 const cue=createBarrelAudio('/audio/results/judge-score.mp3',{volume:.2});
 const ownsFreeSurfConfirm=!sharedFreeSurfConfirm;
 const freeSurfConfirm=sharedFreeSurfConfirm??createBarrelAudio(ARCADE_AUDIO.freeSurfConfirm,{volume:.38});
 const padInput=createSelectPadInput();
 let preview:ReturnType<typeof import('./player-select-preview').createSelectPreview>|undefined,previewLoading=false;
 const previewHost=root.querySelector<HTMLElement>('.select-athlete')!;
 async function loadPreview(){if(preview||previewLoading)return;previewLoading=true;try{const module=await import('./player-select-preview');if(disposed)return;preview=module.createSelectPreview(previewHost);preview.select(SURFERS[index].id);await preview.ready;if(disposed)return;root.dataset.preview=previewHost.dataset.preview;preview.select(SURFERS[index].id);}catch(error){console.warn('Selection preview failed',error);root.dataset.preview='fallback';}finally{previewLoading=false;}}
 let index=0,visible=false,locked=false,disposed=false,frame=0,lockUntil=0,cueUntil=0,last=0,complete:((id:SurferId)=>void)|undefined,cancelled:(()=>void)|undefined,motionOn=true;
 let mode:'tour'|'freesurf'='tour',confirmCueActive=false,confirmCueStarts=0;
 const assets=new Set<string>();for(const s of SURFERS)if(!assets.has(s.portrait)){assets.add(s.portrait);const image=new Image();image.src=s.portrait;void image.decode().catch(()=>{root.dataset.artError='true';});}
 const buttons=SURFERS.map((surfer,i)=>{
  const button=document.createElement('button');button.type='button';button.className='select-tile';button.setAttribute('aria-label',surfer.name);button.style.setProperty('--tile-index',String(i));button.style.setProperty('--tile-accent',surfer.accent);
  button.innerHTML=`<span class="select-tile-art" aria-hidden="true"></span><span class="select-number">${String(i+1).padStart(2,'0')}</span><span class="select-cursor" aria-hidden="true">1P</span><span class="select-tile-name"><small>${surfer.first}</small><b>${surfer.last}</b></span>`;
  paintSurferPortrait(button.querySelector<HTMLElement>('.select-tile-art')!,surfer);
  button.onclick=()=>choose(i,true);button.onfocus=()=>{if(visible&&!locked)choose(i,false);};grid.append(button);return button;
 });
 function soundLabel(){sound.textContent=music.status.blocked&&!cue.muted?'Enable sound':cue.muted?'Sound off':'Sound on';sound.setAttribute('aria-pressed',String(!cue.muted));}
 function motionLabel(){root.dataset.motion=motionOn?'full':'reduced';motion.textContent=motionOn?'Motion on':'Motion off';motion.setAttribute('aria-pressed',String(motionOn));}
 function readPreferences(){
  motionOn=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{const saved=localStorage.getItem('breakwater-versus-motion');if(saved!==null)motionOn=saved==='full';cue.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}
  music.setMuted(cue.muted);freeSurfConfirm.setMuted(cue.muted);motionLabel();soundLabel();
 }
 const customSelectionCue=createAssignedCues();
 function blip(){if(!visible||cue.muted)return;if(!cue.muted&&customSelectionCue.play('ui:surfer-'+SURFERS[index].id,'ui:select-hover'))return;if(!visible||cue.muted)return;cueUntil=performance.now()+250;cue.reset();cue.update(true,document.hidden);void cue.unlock();}
 function playFreeSurfConfirm(){
  if(mode!=='freesurf'||cue.muted||freeSurfConfirmAlreadyActive())return;
  if(sharedFreeSurfConfirm){triggerFreeSurfConfirm?.();return;}
  confirmCueActive=true;confirmCueStarts=freeSurfConfirm.status.starts;freeSurfConfirm.reset();
  freeSurfConfirm.update(true,document.hidden);void freeSurfConfirm.unlock();
 }
 function choose(next:number,withSound:boolean){
  if(locked)return;const changed=index!==next;index=next;const s=SURFERS[index];root.dataset.surfer=s.id;root.style.setProperty('--select-accent',s.accent);
  paintSurferPortrait(portrait,s);portrait.style.setProperty('--face-mirror',s.facesRight?'1':'-1');
  root.querySelector('.select-first')!.textContent=s.first;root.querySelector('.select-last')!.textContent=s.last;
  root.querySelector('.select-current')!.textContent=s.name;
  const tagline=root.querySelector<HTMLElement>('.select-tagline')!;tagline.replaceChildren();tagline.setAttribute('aria-label',s.subtitle);
  s.subtitle.split(' ').forEach((word,i)=>{const span=document.createElement('span');span.textContent=word+' ';span.style.setProperty('--word',String(i));span.setAttribute('aria-hidden','true');tagline.append(span);});
  root.querySelector('.select-overall')!.innerHTML=`<small>OVERALL</small> <b>${s.stats.reduce((sum,value)=>sum+value,0)}</b><span>/50</span>`;
  const ratings=root.querySelector<HTMLElement>('.select-ratings')!;ratings.replaceChildren();
  SURFER_STATS.forEach((label,i)=>{const row=document.createElement('div');row.className='select-rating';row.setAttribute('aria-label',`${label}: ${s.stats[i]} out of 5`);row.innerHTML=`<span class="select-rating-label">${label}</span><b class="select-rating-value">${s.stats[i]}<small>/5</small></b><span class="select-rating-track" aria-hidden="true"></span>`;
   for(let k=0;k<5;k++){const bar=document.createElement('i');bar.dataset.filled=String(k<s.stats[i]);bar.style.setProperty('--bar',String(i*.8+k));row.querySelector('.select-rating-track')!.append(bar);}ratings.append(row);
  });
  const flag=root.querySelector<HTMLImageElement>('.select-country img')!;flag.src=`/flags/${s.flag}.svg`;flag.alt=s.country;root.querySelector('.select-country span')!.textContent=s.country;
  buttons.forEach((button,i)=>{button.setAttribute('aria-pressed',String(i===index));button.tabIndex=i===index?0:-1;});
  if(changed)preview?.select(s.id);
  if(changed&&motionOn){feature.animate([{opacity:.35,translate:'-22px 0'},{opacity:1,translate:'0 0'}],{duration:240,easing:'cubic-bezier(.16,.8,.22,1)'});}
  if(changed&&withSound)blip();
 }
 function close(commit:boolean){
  if(!visible)return;visible=false;locked=false;cancelAnimationFrame(frame);customSelectionCue.stop();cue.reset();music.stop();if(root.open)root.close();root.dataset.phase='closed';
  const done=complete,back=cancelled;complete=undefined;cancelled=undefined;if(commit)done?.(SURFERS[index].id);else back?.();
 }
 function lock(){if(!visible||locked)return;locked=true;lockUntil=performance.now()+620;root.dataset.phase='locked';root.querySelector('.select-status')!.textContent='SURFER LOCKED';confirm.disabled=true;confirm.firstChild!.textContent='LOCKED ';if(cue.muted||!customSelectionCue.play('ui:select-confirm','ui:default')){blip();playFreeSurfConfirm();}}
 function back(){if(!locked)close(false);}
 function tick(now:number){
  if(!visible||disposed)return;
  customSelectionCue.setHidden(document.hidden);customSelectionCue.setMuted(cue.muted);
  const dt=last?now-last:0;last=now;if(document.hidden&&locked)lockUntil+=dt;
  if(!document.hidden){
   preview?.render(dt/1000,motionOn,locked);
   if(preview)root.dataset.preview=previewHost.dataset.preview;
   if(locked&&now>=lockUntil){close(true);return;}
   if(!locked&&gamepadEnabled()){
    let pad:Gamepad|undefined;try{pad=Array.from(navigator.getGamepads?.()??[]).find((p):p is Gamepad=>!!p&&p.connected&&p.mapping==='standard');}catch{}
    const intent=padInput.read(pad,now);
    if(intent.dx||intent.dy){choose(moveSurferSelection(index,intent.dx,intent.dy),true);buttons[index].focus({preventScroll:true});}
    if(intent.confirm)lock();else if(intent.back)back();
   }
  }
  cue.update(now<cueUntil,document.hidden);if(!sharedFreeSurfConfirm){freeSurfConfirm.update(confirmCueActive,document.hidden);}music.update(dt/1000,document.hidden,locked);soundLabel();
  const confirmStatus=freeSurfConfirm.status;
  if(!sharedFreeSurfConfirm&&confirmCueActive&&!document.hidden&&confirmStatus.ready&&confirmStatus.starts>confirmCueStarts&&!confirmStatus.playing){confirmCueActive=false;freeSurfConfirm.update(false,document.hidden);}
  const audio=music.status;root.dataset.musicPlaying=String(audio.playing);root.dataset.musicPosition=String(audio.position);root.dataset.musicLevel=String(audio.level);root.dataset.musicError=audio.error;
  frame=requestAnimationFrame(tick);
 }
 function key(event:KeyboardEvent){
  if(!visible)return;if(event.type==='keydown')void music.unlock();if(event.code==='Tab')return;
  if(event.type==='keydown'&&['Space','Enter'].includes(event.code)&&[motion,sound,root.querySelector('.select-back')].includes(event.target as HTMLButtonElement)){event.stopPropagation();return;}
  event.preventDefault();event.stopImmediatePropagation();if(event.type==='keyup'||locked)return;
  const dir:Record<string,[number,number]>={ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0],ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1]};
  if(dir[event.code]){choose(moveSurferSelection(index,...dir[event.code]),true);buttons[index].focus({preventScroll:true});}
  else if(!event.repeat&&['Enter','Space'].includes(event.code))lock();else if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();back();}
 }
 confirm.onclick=lock;root.querySelector<HTMLButtonElement>('.select-back')!.onclick=back;
 root.addEventListener('cancel',event=>{event.preventDefault();event.stopImmediatePropagation();back();});
 motion.onclick=()=>{motionOn=!motionOn;motionLabel();try{localStorage.setItem('breakwater-versus-motion',motionOn?'full':'reduced');}catch{}};
  sound.onclick=()=>{if(music.status.blocked){void music.unlock();void cue.unlock();}else{cue.setMuted(!cue.muted);freeSurfConfirm.setMuted(cue.muted);music.setMuted(cue.muted);}soundLabel();if(!cue.muted){void cue.unlock();void freeSurfConfirm.unlock();}try{localStorage.setItem('breakwater-versus-muted',String(cue.muted));}catch{}};
  const unlock=()=>{if(visible){void music.unlock();void freeSurfConfirm.unlock();}};root.addEventListener('pointerdown',unlock);
  const visibility=()=>{last=performance.now();music.update(0,document.hidden,locked);cue.update(visible&&performance.now()<cueUntil,document.hidden);if(!sharedFreeSurfConfirm)freeSurfConfirm.update(confirmCueActive,document.hidden);};document.addEventListener('visibilitychange',visibility);
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
 return {
  start(initial:SurferId,breakId:BreakId,onComplete:(id:SurferId)=>void,onCancel=()=>{},venueLabel?:string,nextMode:'tour'|'freesurf'='tour'){
   if(disposed)return;if(visible)close(false);if(!sharedFreeSurfConfirm){freeSurfConfirm.reset();confirmCueActive=false;}mode=nextMode;readPreferences();index=SURFERS.indexOf(surferProfile(initial));visible=true;locked=false;complete=onComplete;cancelled=onCancel;padInput.reset();
   root.querySelector('.select-match')!.textContent=mode==='freesurf'?'FREE SURF · NO CLOCK · JUST YOUR LINE':'3 MINUTE HEAT · BEST TWO WAVES COUNT';
   root.querySelector('.select-mast>b>span')!.textContent=mode==='freesurf'?'FREE SURF':'WORLD TOUR';
   root.querySelector('.select-location')!.textContent=venueLabel??BREAK_NAMES[breakId];root.querySelector('.select-status')!.textContent='READY TO DROP IN';confirm.disabled=false;confirm.firstChild!.textContent='LOCK IN ';
   root.dataset.phase='select';choose(index,false);root.showModal();music.start();void loadPreview();preview?.select(SURFERS[index].id);buttons[index].focus({preventScroll:true});last=performance.now();frame=requestAnimationFrame(tick);
  },cancel(){if(visible){cancelled=undefined;close(false);}},get active(){return visible;},
  dispose(){if(disposed)return;cancelled=undefined;close(false);disposed=true;preview?.dispose();customSelectionCue.stop();cue.dispose();if(ownsFreeSurfConfirm)freeSurfConfirm.dispose();music.dispose();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);root.remove();},
 };
}
