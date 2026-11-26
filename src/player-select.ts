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
import {SELECT_SHOW} from './select-show';
import {QUIVER_ORDER,recommendedBoard,type BoardId} from './surf-quiver';
import {FREE_SURF_BOARD_FEEL,freeSurfBoardFit,freeSurfBoardMadeFor,freeSurfBoardName,freeSurfBoardStats,stepFreeSurfBoard} from './free-surf-board';
import {boardConfirmEvent,boardSelectEvent,LOCKED_SURFER_EVENT} from './audio-allocations';
import {boardItem,lockInfo,ownedSurfers,surferItem} from './ownership';
import {paintLock,pressBuy} from './ownership-lock';
import './front-menus.css';
import {SHORTS_COLOURS,SHORTS_DESIGNS,readShortsColour,readShortsDesign,stepShortsColour,stepShortsDesign} from './shorts-colour';
import './player-select.css';

/** Each surfer's name in katakana, under the Latin name (roster order). */
/** Lineup places still to be unlocked, shown as ? tiles after the roster: every secret surfer's, then the rest of the row. */
const LOCKED_SLOTS=lockedPlaces(SURFERS.length,SECRET_SURFERS.length),GRID_ROWS=(SURFERS.length+LOCKED_SLOTS)/4;
const NAME_KANA=['クレタス・ローリンズ','スパイク・ドゥーリー','チコ・ナヴァーリャ','マコア・グライムズ','ダザ・マルドゥーン','ギャズ・フェラル','アール・ティブス','ブルーイ・フィネガン'];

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
export function createPlayerSelect(gamepadEnabled=()=>true,sharedFreeSurfConfirm?:ReturnType<typeof createBarrelAudio>,freeSurfConfirmAlreadyActive=()=>false,triggerFreeSurfConfirm?:()=>void,/** Whether the select plays its own music: not when the menus' one song carries on under it (game-front-end.ts). */ownMusic=()=>true){
 const root=document.createElement('dialog');root.className='player-select';root.setAttribute('aria-label','Select your surfer');
 // The menus' minimal type (front-menus.css) over whatever is behind: the paused menu loop, Free Surf's
 // satellite, or the paused game. The rigged athlete is the hero; the roster, ratings and LOCK IN are quiet.
 root.classList.add('sm');root.style.setProperty('--select-rows',String(GRID_ROWS));
 root.innerHTML=`<div class="select-stage"><header class="sm-top select-top"><span class="sm-head-logo"><img src="${STAB_LOGO_URL}" alt="PUNX Pro Surfing"></span><button type="button" class="sm-chip select-back">←  BACK</button><span class="sm-spacer"></span><span class="sm-chip select-mode"></span><span class="sm-chip select-location"></span><span class="sm-chip select-match"></span><span class="sm-spacer"></span><button type="button" class="sm-chip select-sound">SOUND ON</button><button type="button" class="sm-chip select-motion">MOTION ON</button></header>`
  +`<div class="sm-brand select-brand"><span class="sm-logo">SELECT SURFER</span><span class="sm-kana">サーファーセレクト</span></div>`
  +`<section class="select-feature" aria-label="Highlighted surfer"><div class="select-portrait" role="img"></div><div class="select-athlete" aria-label="Surfer ready stance"></div></section><div class="select-side"><div class="select-identity" aria-live="polite"><span class="select-country"><img class="select-flag" alt=""><span class="select-country-name"></span></span><span class="select-first"></span><strong class="select-last"></strong><span class="select-kana-name"></span><span class="select-tagline"></span><span class="select-own-lock" data-own-lock hidden></span></div>`
  // The ratings, as bars either side of the surfer (user, Nov 2026: "the player stats to show like the reference").
  +`<section class="select-stats" aria-label="Ratings"><div class="select-rating-column"><div class="select-rating-heading"><span>RATINGS</span></div><div class="select-ratings" data-side="left" aria-label="Arcade surfer ratings out of five"></div></div><div class="select-rating-column"><div class="select-rating-heading"><span class="select-overall" aria-live="polite"></span></div><div class="select-ratings" data-side="right" aria-label="Arcade surfer ratings out of five"></div></div></section>`
  +`<div class="select-decision"><button type="button" class="sm-item select-confirm"><span class="sm-row"><i class="sm-mark"></i><span class="sm-label select-confirm-label">LOCK IN</span><i class="sm-mark"></i></span><span class="select-status">READY TO DROP IN</span></button></div></div>`
  +`<section class="select-roster"><div class="select-grid" role="group" aria-label="Surfer roster"></div></section>`
  // The board stage, once the surfer is locked (Free Surf: select-boards.ts): the board by name, its fit in the swell,
  // its feel, its bars, and LOCK IN; then BOARD LOCKED across the screen and the white-out.
  +`<div class="select-board" aria-live="polite"><span class="select-board-fit"></span><div class="select-board-picker"><button type="button" class="select-board-step" data-step="-1" aria-label="Smaller board">‹</button><strong class="select-board-name"></strong><button type="button" class="select-board-step" data-step="1" aria-label="Bigger board">›</button></div><span class="select-board-made"></span><span class="select-board-feel"></span><span class="select-board-lock" data-own-lock hidden></span><div class="select-ratings select-board-stats"></div>`
  +`<button type="button" class="sm-item select-board-confirm"><span class="sm-row"><i class="sm-mark"></i><span class="sm-label select-board-confirm-label">LOCK IN</span><i class="sm-mark"></i></span><span class="select-status select-board-status">←  →  CHOOSE YOUR BOARD</span></button></div>`
  +`<div class="select-banner" aria-hidden="true">BOARD LOCKED</div><div class="select-flash" aria-hidden="true"></div>`
  // (The prompts sit bottom right: the athlete's board runs off the bottom left.)
  +`<footer class="sm-foot select-footer"><span class="sm-spacer"></span><span class="sm-chip">←↑↓→  SELECT</span><span class="sm-chip select-shorts">L1  DESIGN  ·  <b data-shorts="design"></b></span><span class="sm-chip select-shorts">R1  COLOUR  ·  <b data-shorts="colour"></b></span><span class="sm-chip">×  LOCK IN</span><span class="sm-chip">○  BACK</span></footer></div>`;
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
 async function loadPreview(){if(preview||previewLoading)return;previewLoading=true;try{const module=await import('./player-select-preview');if(disposed)return;preview=module.createSelectPreview(previewHost);preview.select(...previewPick());await preview.ready;if(disposed)return;root.dataset.preview=previewHost.dataset.preview;preview.select(...previewPick());}catch(error){console.warn('Selection preview failed',error);root.dataset.preview='fallback';}finally{previewLoading=false;}}
 let index=0,visible=false,locked=false,disposed=false,frame=0,lockUntil=0,lockCued=false,cueUntil=0,last=0,complete:((id:RiderId,board?:BoardId)=>void)|undefined,cancelled:(()=>void)|undefined,locking:(()=>void)|undefined,motionOn=true;
 let mode:'tour'|'freesurf'='tour',confirmCueActive=false,confirmCueStarts=0;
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
  button.innerHTML=`<span class="select-number">${String(n+1).padStart(2,'0')}</span><span class="select-locked-mark" aria-hidden="true">?</span><span class="select-tile-name">LOCKED SURFER</span><span class="select-tile-lock" aria-hidden="true">LOCKED</span>`;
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
 // A roster surfer not yet owned (ownership.ts: a new save has the top row; the rest are earned or bought): shown, with
 // his name and ratings, how he is earned and the buy line; never locked in.
 let ownedRoster:ReadonlySet<RiderId>=new Set(SURFERS.map(s=>s.id));
 const saves=()=>{try{return localStorage;}catch{return undefined;}};
 const rosterLocked=(i:number)=>!!SURFERS[i]&&!ownedRoster.has(SURFERS[i].id);
 const lockedSlot=()=>!riderAt(index)||rosterLocked(index);
 function paintOwnedTiles(){
  ownedRoster=ownedSurfers(saves());
  SURFERS.forEach((surfer,i)=>{
   const button=buttons[i],locked=rosterLocked(i);button.classList.toggle('is-owned-locked',locked);button.setAttribute('aria-label',locked?`${surfer.name}, locked`:surfer.name);
   const mark=button.querySelector('.select-tile-lock');
   if(locked&&!mark)button.insertAdjacentHTML('beforeend','<span class="select-tile-lock" aria-hidden="true">LOCKED</span>');else if(!locked)mark?.remove();
  });
 }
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
    :shadow?`<span class="select-tile-art select-tile-shadow" aria-hidden="true"></span>${number}<span class="select-tile-name">SECRET SURFER</span><span class="select-tile-lock" aria-hidden="true">LOCKED</span>`
    :`${number}<span class="select-locked-mark" aria-hidden="true">?</span><span class="select-tile-name">LOCKED SURFER</span><span class="select-tile-lock" aria-hidden="true">LOCKED</span>`;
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
 function blip(){if(!visible||cue.muted)return;if(!cue.muted&&customSelectionCue.play(lockedSlot()?LOCKED_SURFER_EVENT:'ui:surfer-'+riderAt(index)!.id,'ui:select-hover'))return;if(!visible||cue.muted)return;cueUntil=performance.now()+250;cue.reset();cue.update(true,document.hidden);void cue.unlock();}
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
  const columns=[...root.querySelectorAll<HTMLElement>('.select-stats .select-ratings')];columns.forEach(column=>column.replaceChildren());
  SURFER_STATS.forEach((label,i)=>columns[i<SURFER_STATS.length/2?0:1].append(ratingBar(label.toUpperCase(),stats?stats[i]/5:0,stats?stats[i].toFixed(1):'?',i%(SURFER_STATS.length/2),stats?`${label}: ${stats[i]} out of 5${gold[i]?`, plus ${gold[i]} upgrades`:''}`:`${label}: unknown`,gold[i])));
 }
 /** One rating: its name, its own small number, and a bar that fills as the surfer lands. */
 function ratingBar(label:string,fill:number,readout:string,order:number,spoken:string,gold=0){
  const row=document.createElement('div');row.className='select-bar';row.setAttribute('aria-label',spoken);row.style.setProperty('--fill',String(fill));row.style.setProperty('--bar',String(order));
  row.innerHTML=`<i aria-hidden="true"></i><span>${label}<em>${readout}${gold?`<b class="select-rating-up">+${gold}</b>`:''}</em></span>`;return row;
 }
 // The board stage.
 let boards:{swell:number;has:ReadonlySet<BoardId>}|undefined,board:BoardId='shortboard',act:'surfer'|'board'|'boardLocked'='surfer',boardUntil=0;
 const boardAudio=createAssignedCues();
 // The show's own sounds, each on its own voice under the surfer's or the board's call: the spout as one surfer gives
 // way to the next, the quiver turning to the next board (audio-allocations.ts; silent until assigned).
 const showAudio=createAssignedCues();
 // (The surfer's lock-in before a board stage, with nothing assigned: the built-in confirm chime, not the same blip
 // as moving between surfers. User, Nov 2026: "theres no selection SFX for either just the rotation between options".)
 let chime:HTMLAudioElement|undefined;
 const playChosen=()=>{chime?.pause();chime=undefined;if(cue.muted||document.hidden||typeof Audio==='undefined')return;chime=new Audio('/audio/arcade/menu/credit-confirm.mp3');chime.volume=.4;void chime.play().catch(()=>{});};
 const showCue=(id:'ui:select-swap'|'ui:board-rotate'|'ui:surfer-locked'|'ui:board-locked')=>{showAudio.setMuted(cue.muted);showAudio.setHidden(document.hidden);return showAudio.play(id);};
 // (The confirmed board's name called, over the shared board lock-in sound.)
 const boardConfirmAudio=createAssignedCues();
 const callBoard=()=>{boardAudio.setMuted(cue.muted);boardAudio.setHidden(document.hidden);boardAudio.play(boardSelectEvent(board));};
 const showBoards=()=>preview?.boards({place:QUIVER_ORDER.indexOf(board),owned:QUIVER_ORDER.map(id=>boards!.has.has(id))});
 const heading=(title:string,kana:string)=>{root.querySelector('.select-brand .sm-logo')!.textContent=title;root.querySelector('.select-brand .sm-kana')!.textContent=kana;};
 function paintBoard(){
  if(!boards)return;
  const fit=freeSurfBoardFit(board,boards.swell),stats=freeSurfBoardStats(board,boards.swell),owned=boards.has.has(board),panel=root.querySelector<HTMLElement>('.select-board')!;
  panel.dataset.fit=owned?fit:'locked';
  panel.querySelector('.select-board-fit')!.textContent=!owned?'LOCKED':fit==='made'?'MADE FOR THIS SWELL':fit==='small'?'UNDERGUNNED FOR THIS SWELL':fit==='big'?'A LOT OF BOARD FOR THIS SWELL':'IN YOUR QUIVER';
  panel.querySelector('.select-board-name')!.textContent=freeSurfBoardName(board,boards.swell);
  panel.querySelector('.select-board-made')!.textContent=`MADE FOR ${freeSurfBoardMadeFor(board).toUpperCase()}`;
  panel.querySelector('.select-board-feel')!.textContent=FREE_SURF_BOARD_FEEL[board];
  paintLock(panel.querySelector<HTMLElement>('.select-board-lock'),owned?undefined:lockInfo(saves(),boardItem(board)));
  const bars=panel.querySelector<HTMLElement>('.select-board-stats')!;bars.replaceChildren();
  ([['DRIVE',stats.drive],['TURN',stats.turn],['AIR SPIN',stats.spin]] as const).forEach(([label,value],i)=>bars.append(ratingBar(label,value,(value*10).toFixed(1),i,`${label}: ${Math.round(value*100)} percent`)));
  panel.querySelector<HTMLButtonElement>('.select-board-confirm')!.setAttribute('aria-disabled',String(!owned));panel.querySelector('.select-board-confirm-label')!.textContent=owned?'LOCK IN':'LOCKED';
  panel.querySelectorAll<HTMLButtonElement>('.select-board-step').forEach(button=>{button.disabled=stepFreeSurfBoard(board,Number(button.dataset.step))===board;});
  if(motionOn)panel.querySelector('.select-board-name')!.animate([{opacity:0,scale:'1.4',filter:'blur(6px)'},{opacity:1,scale:'1',filter:'blur(0)'}],{duration:260,easing:'cubic-bezier(.3,0,.2,1)'});
 }
 function enterBoard(){
  act='board';lockCued=false;root.dataset.phase='board';heading('SELECT BOARD','ボードセレクト');paintBoard();showBoards();padInput.reset();callBoard();
  root.querySelector<HTMLButtonElement>('.select-board-confirm')!.focus({preventScroll:true});
 }
 function stepBoard(direction:number){
  if(act!=='board')return;const next=stepFreeSurfBoard(board,direction);if(next===board)return;board=next;paintBoard();showBoards();
  if(!cue.muted)customSelectionCue.play('ui:default');callBoard();showCue('ui:board-rotate');
 }
 function lockBoard(){
  if(act!=='board'||!boards)return;
  // (× on a board still locked: its buy line, a placeholder until there is a store.)
  if(!boards.has.has(board)){pressBuy(root.querySelector<HTMLElement>('.select-board')!,boardItem(board));return;}
  act='boardLocked';boardUntil=performance.now()+(motionOn?SELECT_SHOW.boardLock*1000:LOCK_CUE);lockCued=!motionOn;if(lockCued)locking?.();root.dataset.phase='board-locked';preview?.boardLock();
  root.querySelector('.select-board-confirm-label')!.textContent='LOCKED';
  // (The board's own lock-in sound, once it has one; till then the surfer's.)
  boardConfirmAudio.setMuted(cue.muted);boardConfirmAudio.setHidden(document.hidden);boardConfirmAudio.play(boardConfirmEvent(board));
  if(showCue('ui:board-locked'))return;
  if(cue.muted||!customSelectionCue.play('ui:select-confirm','ui:default')){blip();playFreeSurfConfirm();}
 }
 /** Back from the boards to the surfers. */
 function leaveBoard(){
  act='surfer';locked=false;root.dataset.phase='select';heading('SELECT SURFER','サーファーセレクト');preview?.boards();boardAudio.stop();
  confirm.disabled=false;root.querySelector('.select-confirm-label')!.textContent='LOCK IN';root.querySelector('.select-status')!.textContent='READY TO DROP IN';buttons[index].focus({preventScroll:true});
 }
 function choose(next:number,withSound:boolean){
  if(locked)return;const changed=index!==next;index=next;
  const slot=lockedSlot(),ownLock=rosterLocked(index),shadow=shadowAt(index),freeOnly=tourOnly(),text=(selector:string,value:string)=>{root.querySelector(selector)!.textContent=value;};
  paintLock(root.querySelector<HTMLElement>('.select-own-lock'),ownLock?lockInfo(saves(),surferItem(SURFERS[index].id)):shadow?lockInfo(saves(),surferItem(shadow.id)):undefined);
  root.dataset.slot=ownLock?'owned-locked':slot?'locked':freeOnly?'free-surf-only':'open';root.dataset.shadow=String(!!shadow);confirm.disabled=slot||freeOnly;text('.select-status',slot?'STILL TO BE UNLOCKED':freeOnly?'FREE SURF ONLY':'READY TO DROP IN');
  buttons.forEach((button,i)=>{button.setAttribute('aria-pressed',String(i===index));button.tabIndex=i===index?0:-1;});
  if(shadow){
   // A secret surfer still locked: her dark silhouette on the turntable, no name or ratings, and how she's unlocked.
   text('.select-country-name','UNKNOWN');text('.select-first','');text('.select-last','SECRET SURFER');text('.select-kana-name','シークレット・サーファー');text('.select-tagline','Earned the hard way, or by a cheat code on the pause menu.');
   paintRatings();
   if(changed)preview?.select(shadow.id,true);
  }else if(slot&&!ownLock){
   // A place still locked: no athlete, a ? in its place, and no ratings yet.
   preview?.vacate();text('.select-country-name','UNKNOWN');text('.select-first','');text('.select-last','LOCKED SURFER');text('.select-kana-name','ロックド・サーファー');text('.select-tagline','Still to be unlocked.');
   paintRatings();
  }else{
   const s=riderAt(index)!;root.dataset.surfer=s.id;root.style.setProperty('--select-accent',s.accent);
   paintSurferPortrait(portrait,s);portrait.style.setProperty('--face-mirror',s.facesRight?'1':'-1');
   text('.select-first',s.first.toUpperCase());text('.select-last',s.last.toUpperCase());text('.select-kana-name',s.kana??NAME_KANA[index]??'');text('.select-tagline',s.subtitle);
   paintRatings(s.stats,s.id);
   const flag=root.querySelector<HTMLImageElement>('.select-flag')!;flag.hidden=!s.flag;if(s.flag)flag.src=`/flags/${s.flag}.svg`;flag.alt=s.country;text('.select-country-name',s.country.toUpperCase());
   if(changed)preview?.select(s.id);
  }
  if(changed&&motionOn){
   root.querySelector('.select-identity')!.animate([{opacity:0,translate:'-10px 0'},{opacity:1,translate:'0 0'}],{duration:320,easing:'cubic-bezier(.2,.7,.2,1)'});
   // The surname lands hard as he does, out of the spout (select-show.ts).
   if(!slot)root.querySelector('.select-last')!.animate([{opacity:0,scale:'1.5',filter:'blur(8px)'},{opacity:1,scale:'.97',filter:'blur(0)',offset:.7},{opacity:1,scale:'1',filter:'blur(0)'}],{duration:300,delay:SELECT_SHOW.rise*1000,fill:'backwards',easing:'cubic-bezier(.3,0,.2,1)'});
  }
  if(changed&&withSound){blip();showCue('ui:select-swap');}
 }
 function close(commit:boolean){
  if(!visible)return;visible=false;locked=false;cancelAnimationFrame(frame);customSelectionCue.stop();boardAudio.stop();showAudio.stop();chime?.pause();chime=undefined;cue.reset();music.stop();if(root.open)root.close();root.dataset.phase='closed';
  const chosen=boards&&act!=='surfer'?board:undefined;act='surfer';preview?.boards();heading('SELECT SURFER','サーファーセレクト');
  const done=complete,back=cancelled;complete=undefined;cancelled=undefined;if(commit)done?.(riderAt(index)!.id,chosen);else back?.();
 }
 // Locked in: the salute, then (with the show on) the camera drops to his feet and SURFER LOCKED on the pedestal. The
 // host's cue (the broadcast stinger's wipe) keeps its place, the last LOCK_CUE ms before the screen closes.
 const LOCK_CUE=620;
 function lock(){if(!visible||locked)return;
  // (× on a roster surfer still locked: his buy line, a placeholder until there is a store.)
  if(rosterLocked(index)){pressBuy(root,surferItem(SURFERS[index].id));return;}
  {const shadow=shadowAt(index);if(shadow){pressBuy(root,surferItem(shadow.id));return;}}
  if(lockedSlot()||tourOnly())return;locked=true;lockUntil=performance.now()+(motionOn?SELECT_SHOW.lock*1000:LOCK_CUE);lockCued=!motionOn&&!boards;if(lockCued)locking?.();root.dataset.phase='locked';root.querySelector('.select-status')!.textContent='SURFER LOCKED';confirm.disabled=true;root.querySelector('.select-confirm-label')!.textContent='LOCKED';if(showCue('ui:surfer-locked'))return;if(cue.muted||!customSelectionCue.play('ui:select-confirm','ui:default')){if(boards)playChosen();else{blip();playFreeSurfConfirm();}}}
 function back(){if(act==='board')leaveBoard();else if(!locked)close(false);}
 function tick(now:number){
  if(!visible||disposed)return;
  customSelectionCue.setHidden(document.hidden);customSelectionCue.setMuted(cue.muted);
  const dt=last?now-last:0;last=now;if(document.hidden&&locked){lockUntil+=dt;boardUntil+=dt;}
  if(!document.hidden){
   preview?.render(dt/1000,motionOn,locked);
   if(preview)root.dataset.preview=previewHost.dataset.preview;
   // With a board stage to come, the surfer's lock-in runs on into it; the host's cue waits for the board's.
   if(locked&&act==='surfer'&&boards){if(now>=lockUntil)enterBoard();}
   else{
    const until=act==='boardLocked'?boardUntil:lockUntil;
    if(locked&&act!=='board'&&!lockCued&&now>=until-LOCK_CUE){lockCued=true;locking?.();}
    if(locked&&act!=='board'&&now>=until){close(true);return;}
   }
   if(act==='board'&&gamepadEnabled()){
    let pad:Gamepad|undefined;try{pad=Array.from(navigator.getGamepads?.()??[]).find((p):p is Gamepad=>!!p&&p.connected&&p.mapping==='standard');}catch{}
    const intent=padInput.read(pad,now);if(intent.dx)stepBoard(intent.dx);if(intent.confirm)lockBoard();else if(intent.back)leaveBoard();
   }
   if(!locked&&gamepadEnabled()){
    let pad:Gamepad|undefined;try{pad=Array.from(navigator.getGamepads?.()??[]).find((p):p is Gamepad=>!!p&&p.connected&&p.mapping==='standard');}catch{}
    const intent=padInput.read(pad,now);
    // R1: the boardshorts' colour; L1: their design.
    {const l=!!pad?.buttons[4]?.pressed,r=!!pad?.buttons[5]?.pressed;if(shoulderArmed&&(l||r)&&!shoulderHeld)stepShorts(r?'colour':'design');shoulderHeld=l||r;if(!shoulderHeld)shoulderArmed=true;}
    if(intent.dx||intent.dy){choose(moveSurferSelection(index,intent.dx,intent.dy,GRID_ROWS),true);buttons[index].focus({preventScroll:true});}
    if(intent.confirm)lock();else if(intent.back)back();
   }
  }
  cue.update(now<cueUntil,document.hidden);if(!sharedFreeSurfConfirm){freeSurfConfirm.update(confirmCueActive,document.hidden);}music.update(dt/1000,document.hidden,locked&&(!boards||act==='boardLocked'));soundLabel();
  const confirmStatus=freeSurfConfirm.status;
  if(!sharedFreeSurfConfirm&&confirmCueActive&&!document.hidden&&confirmStatus.ready&&confirmStatus.starts>confirmCueStarts&&!confirmStatus.playing){confirmCueActive=false;freeSurfConfirm.update(false,document.hidden);}
  const audio=music.status;root.dataset.musicPlaying=String(audio.playing);root.dataset.musicPosition=String(audio.position);root.dataset.musicLevel=String(audio.level);root.dataset.musicError=audio.error;
  frame=requestAnimationFrame(tick);
 }
 // The player's boardshorts: R1 (E on the keys) steps the colour, L1 (Q) the design (shorts-colour.ts).
 let shoulderHeld=false,shoulderArmed=false;
 const shortsLabel=()=>{root.querySelector('[data-shorts=colour]')!.textContent=SHORTS_COLOURS[readShortsColour()].name.toUpperCase();root.querySelector('[data-shorts=design]')!.textContent=SHORTS_DESIGNS[readShortsDesign()].name.toUpperCase();};
 function stepShorts(part:'colour'|'design'){if(part==='colour')stepShortsColour(1);else stepShortsDesign(1);shortsLabel();preview?.redress();showCue('ui:select-swap');}
 shortsLabel();
 function key(event:KeyboardEvent){
  if(!visible)return;if(event.type==='keydown')void music.unlock();if(event.code==='Tab')return;
  if(event.type==='keydown'&&['Space','Enter'].includes(event.code)&&[motion,sound,root.querySelector('.select-back')].includes(event.target as HTMLButtonElement)){event.stopPropagation();return;}
  event.preventDefault();event.stopImmediatePropagation();if(event.type==='keyup')return;
  if(act==='board'){
   if(event.repeat)return;
   if(['ArrowLeft','KeyA'].includes(event.code))stepBoard(-1);else if(['ArrowRight','KeyD'].includes(event.code))stepBoard(1);else if(['Enter','Space','KeyX'].includes(event.code))lockBoard();else if(event.code==='Escape')leaveBoard();
   return;
  }
  if(locked)return;
  const dir:Record<string,[number,number]>={ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0],ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1]};
  if(dir[event.code]){choose(moveSurferSelection(index,...dir[event.code],GRID_ROWS),true);buttons[index].focus({preventScroll:true});}
  else if(!event.repeat&&(event.code==='KeyQ'||event.code==='KeyE'))stepShorts(event.code==='KeyE'?'colour':'design');
  else if(!event.repeat&&['Enter','Space'].includes(event.code))lock();else if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();back();}
 }
 confirm.onclick=lock;root.querySelector<HTMLButtonElement>('.select-board-confirm')!.onclick=lockBoard;root.querySelectorAll<HTMLButtonElement>('.select-board-step').forEach(button=>{button.onclick=()=>stepBoard(Number(button.dataset.step));});root.querySelector<HTMLButtonElement>('.select-back')!.onclick=back;
 root.addEventListener('cancel',event=>{event.preventDefault();event.stopImmediatePropagation();back();});
 motion.onclick=()=>{motionOn=!motionOn;motionLabel();saveMotion(motionOn);};
  sound.onclick=()=>{if(music.status.blocked){void music.unlock();void cue.unlock();}else{cue.setMuted(!cue.muted);freeSurfConfirm.setMuted(cue.muted);music.setMuted(cue.muted);}soundLabel();if(!cue.muted){void cue.unlock();void freeSurfConfirm.unlock();}try{localStorage.setItem('breakwater-versus-muted',String(cue.muted));}catch{}};
  const unlock=()=>{if(visible){void music.unlock();void freeSurfConfirm.unlock();}};root.addEventListener('pointerdown',unlock);
  const visibility=()=>{last=performance.now();music.update(0,document.hidden,locked);cue.update(visible&&performance.now()<cueUntil,document.hidden);if(!sharedFreeSurfConfirm)freeSurfConfirm.update(confirmCueActive,document.hidden);};document.addEventListener('visibilitychange',visibility);
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
 return {
  /** `onLocked` runs the moment the surfer is locked in, before the lock-in salute closes the screen (the broadcast
   * transition starts its wipe there: game-front-end.ts). `quiver`: the board stage follows the surfer's lock-in, for
   * this swell (m) and the boards the player has; the board chosen comes back with the surfer, and `onLocked` waits
   * for it. */
  start(initial:RiderId,breakId:BreakId,onComplete:(id:RiderId,board?:BoardId)=>void,onCancel=()=>{},venueLabel?:string,nextMode:'tour'|'freesurf'='tour',onLocked?:()=>void,quiver?:{swell:number;has:ReadonlySet<BoardId>}){
   if(disposed)return;if(visible)close(false);if(!sharedFreeSurfConfirm){freeSurfConfirm.reset();confirmCueActive=false;}mode=nextMode;readPreferences();paintSecretTiles();paintOwnedTiles();
   boards=quiver;act='surfer';if(quiver){const made=recommendedBoard(quiver.swell);board=quiver.has.has(made)?made:'shortboard';}
   const secret=isSecretSurferId(initial)&&unlockedIds.includes(initial)?SECRETS.findIndex(s=>s.id===initial):-1;index=secret>=0?SURFERS.length+secret:SURFERS.indexOf(surferProfile(initial));if(rosterLocked(index))index=Math.max(0,SURFERS.findIndex((_,i)=>!rosterLocked(i)));visible=true;locked=false;complete=onComplete;cancelled=onCancel;locking=onLocked;padInput.reset();
   root.querySelector('.select-match')!.textContent=mode==='freesurf'?'·  NO CLOCK':'·  3 MINUTE HEAT';
   root.querySelector('.select-mode')!.textContent=mode==='freesurf'?'FREE SURF  ·':'PRO TOUR  ·';
   root.querySelector('.select-location')!.textContent=(venueLabel??BREAK_NAMES[breakId]).toUpperCase();root.querySelector('.select-status')!.textContent='READY TO DROP IN';confirm.disabled=false;root.querySelector('.select-confirm-label')!.textContent='LOCK IN';
   root.dataset.phase='select';choose(index,false);root.showModal();if(ownMusic())music.start();void loadPreview();if(riderAt(index)||shadowAt(index))preview?.select(...previewPick());buttons[index].focus({preventScroll:true});last=performance.now();frame=requestAnimationFrame(tick);
  },cancel(){if(visible){cancelled=undefined;close(false);}},get active(){return visible;},
  dispose(){if(disposed)return;cancelled=undefined;close(false);disposed=true;preview?.dispose();customSelectionCue.stop();cue.dispose();if(ownsFreeSurfConfirm)freeSurfConfirm.dispose();music.dispose();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);root.remove();},
 };
}
