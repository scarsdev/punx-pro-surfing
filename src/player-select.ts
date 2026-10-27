import {motionReduced,saveMotion} from './motion-preference';
import {createAssignedCues} from './audio-allocations';
import {STAB_LOGO_URL} from './stab-logo';
import {SECRET_SURFERS,SURFERS,SURFER_STATS,isSecretSurferId,surferProfile,type RiderId,type RiderProfile} from './surf-roster';
import {unlockedSecretSurfers} from './secret-surfers';
import {BREAK_NAMES,type BreakId} from './break-profile';
import {createSelectPadInput,lockedPlaces,moveSurferSelection} from './player-select-input';
import {STAT_KEYS,STAT_LABEL} from './rider-upgrades';
import {readStatPoints} from './stat-points';
import {createSelectMusic,PLAYER_SELECT_MUSIC_VARIANTS} from './player-select-music';
import {createBarrelAudio} from './barrel-audio';
import {ARCADE_AUDIO} from './arcade-audio';
import {SKATE_FITS,fitsDevOpen,readSkateFit,saveSkateFit,unlockedSkateFits} from './skate-fits';
import './front-menus.css';
import './player-select.css';

/** Each surfer's name in katakana, under the Latin name (roster order). */
/** Lineup places still to be unlocked, shown as ? tiles after the roster: every secret surfer's, then the rest of the row. */
const LOCKED_SLOTS=lockedPlaces(SURFERS.length,SECRET_SURFERS.length),GRID_ROWS=(SURFERS.length+LOCKED_SLOTS)/4;
const NAME_KANA=['ジミー・スレイド','ランディ・バインズ','ラビー・メンディア','BJ・タミヤ','イートン・ユーリング','ヘイン・デンリー','モビー・バルティネス','バリー・ハイラント'];

export function paintSurferPortrait(element:HTMLElement,surfer:RiderProfile){
 element.style.backgroundImage=`url("${surfer.portrait}")`;element.style.backgroundSize=surfer.size;element.style.backgroundPosition=surfer.position;
 element.style.setProperty('--portrait-aspect',String(surfer.aspect));element.setAttribute('aria-label',`${surfer.name} arcade portrait`);
}
/** A secret surfer still locked: her portrait as a dark silhouette (her cut-out masks the tile's ink). */
function paintSilhouette(element:HTMLElement,surfer:RiderProfile){
 element.style.setProperty('--silhouette',`url("${surfer.silhouette}")`);element.style.setProperty('--silhouette-size',surfer.size);element.style.setProperty('--silhouette-position',surfer.position);
 element.style.setProperty('--portrait-aspect',String(surfer.aspect));
}
/** Selection owns its own input while the surfing clock is suspended by the host. */
export function createPlayerSelect(gamepadEnabled=()=>true,sharedFreeSurfConfirm?:ReturnType<typeof createBarrelAudio>,freeSurfConfirmAlreadyActive=()=>false,triggerFreeSurfConfirm?:()=>void){
 const root=document.createElement('dialog');root.className='player-select';root.setAttribute('aria-label','Select your surfer');
 // The menus' minimal type (front-menus.css) over whatever is behind: the paused menu loop, Free Surf's
 // satellite, or the paused game. The rigged athlete is the hero; the roster, ratings and LOCK IN are quiet.
 root.classList.add('sm');root.style.setProperty('--select-rows',String(GRID_ROWS));
 root.innerHTML=`<div class="select-stage"><header class="sm-top select-top"><span class="sm-head-logo"><img src="${STAB_LOGO_URL}" alt="STAB World Tour"></span><button type="button" class="sm-chip select-back">←  BACK</button><span class="sm-spacer"></span><span class="sm-chip select-mode"></span><span class="sm-chip select-location"></span><span class="sm-chip select-match"></span><span class="sm-spacer"></span><button type="button" class="sm-chip select-sound">SOUND ON</button><button type="button" class="sm-chip select-motion">MOTION ON</button></header>`
  +`<div class="sm-brand select-brand"><span class="sm-logo">SELECT SURFER</span><span class="sm-kana">サーファーセレクト</span></div>`
  +`<section class="select-feature" aria-label="Highlighted surfer"><div class="select-portrait" role="img"></div><div class="select-athlete" aria-label="Surfer ready stance"></div></section><div class="select-side"><div class="select-identity" aria-live="polite"><span class="select-country"><img class="select-flag" alt=""><span class="select-country-name"></span></span><span class="select-first"></span><strong class="select-last"></strong><span class="select-kana-name"></span><span class="select-tagline"></span></div>`
  // The fit (skate-fits.ts): L1 / R1 (Q / E) step through them; one still locked is shown but not kept.
  +`<div class="select-fit" aria-label="Fit"><span class="select-fit-line"><span class="select-fit-label">FIT</span><button type="button" class="sm-chip select-fit-step" data-step="-1" aria-label="Previous fit">‹</button><span class="select-fit-name" aria-live="polite"></span><button type="button" class="sm-chip select-fit-step" data-step="1" aria-label="Next fit">›</button><span class="select-fit-lock">LOCKED</span></span><span class="select-fit-blurb"></span></div>`
  +`<div class="select-decision"><button type="button" class="sm-item select-confirm"><span class="sm-row"><i class="sm-mark"></i><span class="sm-label select-confirm-label">LOCK IN</span><i class="sm-mark"></i></span><span class="select-status">READY TO DROP IN</span></button></div></div>`
  +`<section class="select-roster"><div class="select-grid" role="group" aria-label="Surfer roster"></div></section>`
  +`<section class="select-stats" aria-label="Ratings"><div class="select-rating-heading"><span>RATINGS</span><span class="select-overall" aria-live="polite"></span></div><div class="select-ratings" aria-label="Arcade surfer ratings out of five"></div></section>`
  // (The prompts sit bottom right: the athlete's board runs off the bottom left.)
  +`<footer class="sm-foot select-footer"><span class="sm-spacer"></span><span class="sm-chip">L1 R1  FIT</span><span class="sm-chip">←↑↓→  SELECT</span><span class="sm-chip">×  LOCK IN</span><span class="sm-chip">○  BACK</span></footer></div>`;
 const musicMedia=document.createElement('audio');musicMedia.hidden=true;musicMedia.className='select-music';musicMedia.dataset.audioRole='player-select-theme';musicMedia.dataset.audioSource=ARCADE_AUDIO.playerSelectTheme;root.append(musicMedia);
 const music=createSelectMusic(musicMedia,PLAYER_SELECT_MUSIC_VARIANTS);
 document.body.append(root);
 const grid=root.querySelector<HTMLElement>('.select-grid')!,portrait=root.querySelector<HTMLElement>('.select-portrait')!;
 const confirm=root.querySelector<HTMLButtonElement>('.select-confirm')!,motion=root.querySelector<HTMLButtonElement>('.select-motion')!,sound=root.querySelector<HTMLButtonElement>('.select-sound')!;
 const cue=createBarrelAudio('/audio/results/judge-score.mp3',{volume:.2});
 const ownsFreeSurfConfirm=!sharedFreeSurfConfirm;
 const freeSurfConfirm=sharedFreeSurfConfirm??createBarrelAudio(ARCADE_AUDIO.freeSurfConfirm,{volume:.38});
 const padInput=createSelectPadInput();
 let preview:ReturnType<typeof import('./player-select-preview').createSelectPreview>|undefined,previewLoading=false;
 const previewHost=root.querySelector<HTMLElement>('.select-athlete')!;
 async function loadPreview(){if(preview||previewLoading)return;previewLoading=true;try{const module=await import('./player-select-preview');if(disposed)return;preview=module.createSelectPreview(previewHost);preview.fit(SKATE_FITS[fitIndex]);preview.select(...previewPick());await preview.ready;if(disposed)return;root.dataset.preview=previewHost.dataset.preview;preview.select(...previewPick());}catch(error){console.warn('Selection preview failed',error);root.dataset.preview='fallback';}finally{previewLoading=false;}}
 let index=0,visible=false,locked=false,disposed=false,frame=0,lockUntil=0,cueUntil=0,last=0,complete:((id:RiderId)=>void)|undefined,cancelled:(()=>void)|undefined,locking:(()=>void)|undefined,motionOn=true;
 let mode:'tour'|'freesurf'='tour',confirmCueActive=false,confirmCueStarts=0;
 /** The fit highlighted (SKATE_FITS), and whether every fit is open (a dev build). */
 let fitIndex=0;const fitsOpen=fitsDevOpen((()=>{try{return new URLSearchParams(location.search);}catch{return undefined;}})());
 const storageOf=()=>{try{return localStorage;}catch{return undefined;}};
 const fitLocked=()=>!unlockedSkateFits(storageOf(),fitsOpen).has(SKATE_FITS[fitIndex].id);
 function paintFit(){
  const fit=SKATE_FITS[fitIndex],locked=fitLocked();root.dataset.fitLocked=String(locked);
  root.querySelector('.select-fit-name')!.textContent=fit.name;root.querySelector('.select-fit-blurb')!.textContent=locked?'Still to be unlocked.':fit.blurb;
  preview?.fit(fit);
 }
 /** Step to the next fit (`step` ±1), wearing it from now on if it's open. */
 function stepFit(step:number){if(locked)return;fitIndex=(fitIndex+step+SKATE_FITS.length)%SKATE_FITS.length;if(!fitLocked())saveSkateFit(storageOf(),SKATE_FITS[fitIndex].id,fitsOpen);paintFit();blip();}
 const assets=new Set<string>();for(const s of SURFERS)if(!assets.has(s.portrait)){assets.add(s.portrait);const image=new Image();image.src=s.portrait;void image.decode().catch(()=>{root.dataset.artError='true';});}
 const buttons=SURFERS.map((surfer,i)=>{
  const button=document.createElement('button');button.type='button';button.className='select-tile';button.setAttribute('aria-label',surfer.name);button.style.setProperty('--tile-index',String(i));button.style.setProperty('--tile-accent',surfer.accent);
  button.innerHTML=`<span class="select-tile-art" aria-hidden="true"></span><span class="select-number">${String(i+1).padStart(2,'0')}</span><span class="select-tile-name">${surfer.last.toUpperCase()}</span>`;
  paintSurferPortrait(button.querySelector<HTMLElement>('.select-tile-art')!,surfer);
  button.onclick=()=>choose(i,true);button.onfocus=()=>{if(visible&&!locked)choose(i,false);};grid.append(button);return button;
 });
 // More places in the lineup, still to be unlocked: they can be highlighted (LOCKED SURFER), never locked in.
 for(let i=0;i<LOCKED_SLOTS;i++){
  const n=SURFERS.length+i,button=document.createElement('button');button.type='button';button.className='select-tile is-locked';button.setAttribute('aria-label','Locked surfer');button.style.setProperty('--tile-index',String(n));
  button.innerHTML=`<span class="select-number">${String(n+1).padStart(2,'0')}</span><span class="select-locked-mark" aria-hidden="true">?</span><span class="select-tile-name">LOCKED SURFER</span>`;
  button.onclick=()=>choose(n,true);button.onfocus=()=>{if(visible&&!locked)choose(n,false);};grid.append(button);buttons.push(button);
 }
 // Secret surfers (secret-surfers.ts: unlocked by cheat codes) have those places, first first: a dark silhouette and how
 // she's unlocked until she is (highlighted, never locked in), then herself. They ride Free Surf only (the tour's field
 // is the roster), so at a tour heat they can be seen but not locked in.
 const SECRETS=SECRET_SURFERS.slice(0,LOCKED_SLOTS);
 let unlockedIds:readonly RiderId[]=[];
 const secretPlace=(i:number)=>i>=SURFERS.length?SECRETS[i-SURFERS.length]:undefined;
 const secretAt=(i:number)=>{const s=secretPlace(i);return s&&unlockedIds.includes(s.id)?s:undefined;};
 /** A secret surfer's place while she's still locked (her silhouette). */
 const shadowAt=(i:number)=>{const s=secretPlace(i);return s?.silhouette&&!unlockedIds.includes(s.id)?s:undefined;};
 const riderAt=(i:number):RiderProfile|undefined=>SURFERS[i]??secretAt(i);
 const lockedSlot=()=>!riderAt(index);
 const tourOnly=()=>mode==='tour'&&!!secretAt(index);
 /** The preview at the highlighted place: its surfer, a locked secret surfer's silhouette, or (unseen) the first surfer. */
 const previewPick=():[RiderId,boolean]=>{const s=riderAt(index),shadow=shadowAt(index);return s?[s.id,false]:shadow?[shadow.id,true]:[SURFERS[0].id,false];};
 function paintSecretTiles(){
  let storage:Storage|undefined;try{storage=localStorage;}catch{}
  unlockedIds=unlockedSecretSurfers(storage);
  for(let k=0;k<LOCKED_SLOTS;k++){
   const n=SURFERS.length+k,button=buttons[n],surfer=secretAt(n),shadow=shadowAt(n),place=surfer?.id??(shadow?`shadow:${shadow.id}`:'');
   if(place===(button.dataset.place??''))continue;
   button.dataset.place=place;button.dataset.rider=surfer?.id??'';button.classList.toggle('is-locked',!surfer);button.classList.toggle('is-secret',!!surfer);button.classList.toggle('is-shadow',!!shadow);
   button.setAttribute('aria-label',surfer?surfer.name:shadow?'Locked secret surfer':'Locked surfer');button.style.setProperty('--tile-accent',(surfer??shadow)?.accent??'');
   const number=`<span class="select-number">${String(n+1).padStart(2,'0')}</span>`;
   button.innerHTML=surfer?`<span class="select-tile-art" aria-hidden="true"></span>${number}<span class="select-tile-name">${surfer.last.toUpperCase()}</span>`
    :shadow?`<span class="select-tile-art select-tile-shadow" aria-hidden="true"></span>${number}<span class="select-tile-name">SECRET SURFER</span>`
    :`${number}<span class="select-locked-mark" aria-hidden="true">?</span><span class="select-tile-name">LOCKED SURFER</span>`;
   if(surfer){paintSurferPortrait(button.querySelector<HTMLElement>('.select-tile-art')!,surfer);const image=new Image();image.src=surfer.portrait;}
   if(shadow)paintSilhouette(button.querySelector<HTMLElement>('.select-tile-art')!,shadow);
  }
 }
 function soundLabel(){sound.textContent=music.status.blocked&&!cue.muted?'ENABLE SOUND':cue.muted?'SOUND OFF':'SOUND ON';sound.setAttribute('aria-pressed',String(!cue.muted));}
 function motionLabel(){root.dataset.motion=motionOn?'full':'reduced';motion.textContent=motionOn?'MOTION ON':'MOTION OFF';motion.setAttribute('aria-pressed',String(motionOn));}
 function readPreferences(){
  motionOn=!motionReduced();
  try{cue.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}
  music.setMuted(cue.muted);freeSurfConfirm.setMuted(cue.muted);motionLabel();soundLabel();
 }
 const customSelectionCue=createAssignedCues();
 function blip(){if(!visible||cue.muted)return;if(!cue.muted&&customSelectionCue.play(lockedSlot()?'ui:select-hover':'ui:surfer-'+riderAt(index)!.id,'ui:select-hover'))return;if(!visible||cue.muted)return;cueUntil=performance.now()+250;cue.reset();cue.update(true,document.hidden);void cue.unlock();}
 function playFreeSurfConfirm(){
  if(mode!=='freesurf'||cue.muted||freeSurfConfirmAlreadyActive())return;
  if(sharedFreeSurfConfirm){triggerFreeSurfConfirm?.();return;}
  confirmCueActive=true;confirmCueStarts=freeSurfConfirm.status.starts;freeSurfConfirm.reset();
  freeSurfConfirm.update(true,document.hidden);void freeSurfConfirm.unlock();
 }
 /** The ratings; `id`: the surfer's gold stat-point pips (stat-points.ts) beside the ratings they raise. */
 function paintRatings(stats?:readonly number[],id?:RiderId){
  let gold:readonly number[]=[];
  if(id){let storage:Storage|undefined;try{storage=localStorage;}catch{}const spent=readStatPoints(storage,id).spent;gold=SURFER_STATS.map(label=>{const key=STAT_KEYS.find(k=>STAT_LABEL[k]===label);return key?spent[key]:0;});}
  root.querySelector('.select-overall')!.innerHTML=`OVERALL  <b>${stats?stats.reduce((sum,value)=>sum+value,0):'??'}</b>  / 50`;
  const ratings=root.querySelector<HTMLElement>('.select-ratings')!;ratings.replaceChildren();
  SURFER_STATS.forEach((label,i)=>{const row=document.createElement('div');row.className='select-rating';row.setAttribute('aria-label',stats?`${label}: ${stats[i]} out of 5${gold[i]?`, plus ${gold[i]} upgrades`:''}`:`${label}: unknown`);row.innerHTML=`<span class="select-rating-label">${label.toUpperCase()}${gold[i]?`<b class="select-rating-up">+${gold[i]}</b>`:''}</span><span class="select-rating-track" aria-hidden="true"></span>`;
   for(let k=0;k<5;k++){const bar=document.createElement('i');bar.dataset.filled=String(!!stats&&k<stats[i]);bar.style.setProperty('--bar',String(i*.8+k));row.querySelector('.select-rating-track')!.append(bar);}ratings.append(row);
  });
 }
 function choose(next:number,withSound:boolean){
  if(locked)return;const changed=index!==next;index=next;
  const slot=lockedSlot(),shadow=shadowAt(index),freeOnly=tourOnly(),text=(selector:string,value:string)=>{root.querySelector(selector)!.textContent=value;};
  root.dataset.slot=slot?'locked':freeOnly?'free-surf-only':'open';root.dataset.shadow=String(!!shadow);confirm.disabled=slot||freeOnly;text('.select-status',slot?'STILL TO BE UNLOCKED':freeOnly?'FREE SURF ONLY':'READY TO DROP IN');
  buttons.forEach((button,i)=>{button.setAttribute('aria-pressed',String(i===index));button.tabIndex=i===index?0:-1;});
  if(shadow){
   // A secret surfer still locked: her dark silhouette on the turntable, no name or ratings, and how she's unlocked.
   text('.select-country-name','UNKNOWN');text('.select-first','');text('.select-last','SECRET SURFER');text('.select-kana-name','シークレット・サーファー');text('.select-tagline','Unlocked by a cheat code, on the pause menu.');
   paintRatings();
   if(changed)preview?.select(shadow.id,true);
  }else if(slot){
   // A place still locked: no athlete, a ? in its place, and no ratings yet.
   text('.select-country-name','UNKNOWN');text('.select-first','');text('.select-last','LOCKED SURFER');text('.select-kana-name','ロックド・サーファー');text('.select-tagline','Still to be unlocked.');
   paintRatings();
  }else{
   const s=riderAt(index)!;root.dataset.surfer=s.id;root.style.setProperty('--select-accent',s.accent);
   paintSurferPortrait(portrait,s);portrait.style.setProperty('--face-mirror',s.facesRight?'1':'-1');
   text('.select-first',s.first.toUpperCase());text('.select-last',s.last.toUpperCase());text('.select-kana-name',s.kana??NAME_KANA[index]??'');text('.select-tagline',s.subtitle);
   paintRatings(s.stats,s.id);
   const flag=root.querySelector<HTMLImageElement>('.select-flag')!;flag.hidden=!s.flag;if(s.flag)flag.src=`/flags/${s.flag}.svg`;flag.alt=s.country;text('.select-country-name',s.country.toUpperCase());
   if(changed)preview?.select(s.id);
  }
  if(changed&&motionOn){root.querySelector('.select-identity')!.animate([{opacity:0,translate:'-10px 0'},{opacity:1,translate:'0 0'}],{duration:320,easing:'cubic-bezier(.2,.7,.2,1)'});}
  if(changed&&withSound)blip();
 }
 function close(commit:boolean){
  if(!visible)return;visible=false;locked=false;cancelAnimationFrame(frame);customSelectionCue.stop();cue.reset();music.stop();if(root.open)root.close();root.dataset.phase='closed';
  const done=complete,back=cancelled;complete=undefined;cancelled=undefined;if(commit)done?.(riderAt(index)!.id);else back?.();
 }
 function lock(){if(!visible||locked||lockedSlot()||tourOnly())return;
  // A fit still locked was only being looked at: back into the one worn.
  if(fitLocked()){fitIndex=Math.max(0,SKATE_FITS.indexOf(readSkateFit(storageOf(),fitsOpen)));paintFit();}
  locked=true;lockUntil=performance.now()+620;locking?.();root.dataset.phase='locked';root.querySelector('.select-status')!.textContent='SURFER LOCKED';confirm.disabled=true;root.querySelector('.select-confirm-label')!.textContent='LOCKED';if(cue.muted||!customSelectionCue.play('ui:select-confirm','ui:default')){blip();playFreeSurfConfirm();}}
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
    if(intent.dx||intent.dy){choose(moveSurferSelection(index,intent.dx,intent.dy,GRID_ROWS),true);buttons[index].focus({preventScroll:true});}
    if(intent.fit)stepFit(intent.fit);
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
  if(dir[event.code]){choose(moveSurferSelection(index,...dir[event.code],GRID_ROWS),true);buttons[index].focus({preventScroll:true});}
  else if(!event.repeat&&['KeyQ','BracketLeft','KeyE','BracketRight'].includes(event.code))stepFit(['KeyQ','BracketLeft'].includes(event.code)?-1:1);
  else if(!event.repeat&&['Enter','Space'].includes(event.code))lock();else if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();back();}
 }
 for(const button of root.querySelectorAll<HTMLButtonElement>('.select-fit-step'))button.onclick=()=>stepFit(Number(button.dataset.step));
 confirm.onclick=lock;root.querySelector<HTMLButtonElement>('.select-back')!.onclick=back;
 root.addEventListener('cancel',event=>{event.preventDefault();event.stopImmediatePropagation();back();});
 motion.onclick=()=>{motionOn=!motionOn;motionLabel();saveMotion(motionOn);};
  sound.onclick=()=>{if(music.status.blocked){void music.unlock();void cue.unlock();}else{cue.setMuted(!cue.muted);freeSurfConfirm.setMuted(cue.muted);music.setMuted(cue.muted);}soundLabel();if(!cue.muted){void cue.unlock();void freeSurfConfirm.unlock();}try{localStorage.setItem('breakwater-versus-muted',String(cue.muted));}catch{}};
  const unlock=()=>{if(visible){void music.unlock();void freeSurfConfirm.unlock();}};root.addEventListener('pointerdown',unlock);
  const visibility=()=>{last=performance.now();music.update(0,document.hidden,locked);cue.update(visible&&performance.now()<cueUntil,document.hidden);if(!sharedFreeSurfConfirm)freeSurfConfirm.update(confirmCueActive,document.hidden);};document.addEventListener('visibilitychange',visibility);
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
 return {
  /** `onLocked` runs the moment the surfer is locked in, before the lock-in salute closes the screen (the broadcast
   * transition starts its wipe there: game-front-end.ts). */
  start(initial:RiderId,breakId:BreakId,onComplete:(id:RiderId)=>void,onCancel=()=>{},venueLabel?:string,nextMode:'tour'|'freesurf'='tour',onLocked?:()=>void){
   if(disposed)return;if(visible)close(false);if(!sharedFreeSurfConfirm){freeSurfConfirm.reset();confirmCueActive=false;}mode=nextMode;readPreferences();paintSecretTiles();fitIndex=Math.max(0,SKATE_FITS.indexOf(readSkateFit(storageOf(),fitsOpen)));paintFit();
   const secret=isSecretSurferId(initial)&&unlockedIds.includes(initial)?SECRETS.findIndex(s=>s.id===initial):-1;index=secret>=0?SURFERS.length+secret:SURFERS.indexOf(surferProfile(initial));visible=true;locked=false;complete=onComplete;cancelled=onCancel;locking=onLocked;padInput.reset();
   root.querySelector('.select-match')!.textContent=mode==='freesurf'?'·  NO CLOCK':'·  3 MINUTE HEAT';
   root.querySelector('.select-mode')!.textContent=mode==='freesurf'?'FREE SURF  ·':'WORLD TOUR  ·';
   root.querySelector('.select-location')!.textContent=(venueLabel??BREAK_NAMES[breakId]).toUpperCase();root.querySelector('.select-status')!.textContent='READY TO DROP IN';confirm.disabled=false;root.querySelector('.select-confirm-label')!.textContent='LOCK IN';
   root.dataset.phase='select';choose(index,false);root.showModal();music.start();void loadPreview();if(riderAt(index))preview?.select(riderAt(index)!.id);buttons[index].focus({preventScroll:true});last=performance.now();frame=requestAnimationFrame(tick);
  },cancel(){if(visible){cancelled=undefined;close(false);}},get active(){return visible;},
  dispose(){if(disposed)return;cancelled=undefined;close(false);disposed=true;preview?.dispose();customSelectionCue.stop();cue.dispose();if(ownsFreeSurfConfirm)freeSurfConfirm.dispose();music.dispose();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);root.remove();},
 };
}
