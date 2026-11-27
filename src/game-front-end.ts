import {initialBreakRecord} from './initial-breaks';
import {STAB_LOGO_URL} from './stab-logo';
import {assignmentFor,createAssignedCues,menusShareMusic,MENUS_MUSIC_EVENT,MENU_HIGHLIGHTS,menuHighlightEvent} from './audio-allocations';
import {BREAK_IDS,TOUR_BREAK_IDS,type BreakId} from './break-profile';
import {loadWorldPolygons} from './tour-globe-data';
import {createPlayerSelect} from './player-select';
import {createSelectPadInput} from './player-select-input';
import {createFreeSurfHeightModal} from './free-surf-height-modal';
import {createFreeSurfBoardModal} from './free-surf-board-modal';
import {unlockBoard} from './board-unlocks';
import {ALL_ITEMS,OVERRIDE_KEY,breakItem,grantPurchase,lockInfo,ownedBoards,ownedBreaks,ownedItems,readOverride,readOwnership,readProgress,revokePurchase,syncOwnership,takeUnseenUnlocks,type OwnItem} from './ownership';
import {paintLock,pressBuy} from './ownership-lock';
import {readHueys} from './hueys';
import {settleLostHeat} from './huey-heat';
import {createHueyHud} from './huey-hud';
import {createUnlockCelebration} from './unlock-celebration';
import {QUIVER,recommendedBoard,type BoardId} from './surf-quiver';
import {LADDER_TIERS,TIERS,currentTier,eddieDay,hiddenClue,localsBest,readLadder,tapeFor,tierProgress,warmUp,winTierGate,writeLadder,type Ladder,type LadderTier,type LadderVenue} from './career-ladder';
import './career-ladder.css';
import {freeSurfHeightName} from './free-surf-height';
import {dailyForecast,forecastLines,hasForecast} from './daily-forecast';
import {countdownText,nextWaveIn,readWotd,waveOfTheDay,wotdStreak} from './wave-of-the-day';
import {fetchWotdBoard,rankText,submitWotdBest,yourRow,type Board} from './wotd-online';
import {GROM_FIELD,readSelectedSurfer,saveSelectedRider,surferProfile,isSurferId,type SurferId} from './surf-roster';
import {readSelectedRider} from './secret-surfers';
import {FOLLOWER_GAINS,addFollowers,formatFollowers,readSocial,socialStatus} from './social-status';
import {readCareer,writeCareer,newCareer,startTourEvent,nextPlayerMatch,rivalName,roundLabel,eventPlacings,seasonStandings,liveRankings,midSeasonCut,EVENT_POINTS,tourStatus,isCareerCircuit,type CareerCircuit,type CareerStorage} from './tour-career';
import {liveRankingsMarkup} from './live-rankings';
import {createMainMenuAudio} from './main-menu-audio';
import {createBarrelAudio} from './barrel-audio';
import {createMapFlightAudio} from './map-flight-audio';
import {createMapArrivalAudio} from './map-arrival-audio';
import {ARCADE_AUDIO,ARCADE_CONFIRM_HANDOFF_KEY} from './arcade-audio';
import {KANZUKI_BEACH_MUSIC,MAIN_MENU_MUSIC} from './extra-audio';
import {FREE_SURF_TRACKS} from './dev-audio';
import {ATLAS_AERIAL_PLATE_URLS} from './atlas-aerial';
import {DESTINATION_KANA,chartPoint,spreadChartPoints} from './free-surf-chart';
import {createFreeSurfWorldMap,type FreeSurfWorldMapHandle} from './free-surf-world-map';
import type {GlobePolygon} from './tour-globe-data';
import {moveFreeSurfMapSelection} from './free-surf-map-input';
import {mountFreeSurfAtlasPreview,type FreeSurfAtlasPreviewHandle} from './free-surf-atlas-preview';
import {mountHomeAnimatedBackdrop,type HomeAnimatedBackdropHandle} from './home-animated-backdrop';
import {menuMotionEnabled,mountMenuLoopBackdrop,pickMenuLoop,setMenuMotion,type MenuLoopHandle,type MenuLoopSet} from './menu-loop-backdrop';
import './menu-loop-backdrop.css';
import {createBroadcast,preloadSlate,type Broadcast} from './broadcast';
import {nextSlateKind,prerenderStage,stageAlive,stageIsReady,stageSearch,writeHandoff,PRELOAD_PARAM} from './stage-preload';
import {readHighScores,syncHighScores} from './high-scores';
import {breakHighScores} from './high-score-table';
import './game-front-end.css';
import './live-rankings.css';
import './front-menus.css';

type FreeVenue=BreakId|'wave-pool';
const FREE_VENUES:readonly FreeVenue[]=[...BREAK_IDS,'wave-pool'];
const STOPS:Record<FreeVenue,{name:string;country:string;tag:string;description:string;lon:number;lat:number;image:string;offset:[number,number]}>= {
 ...initialBreakRecord((id,d)=>({name:d.name,country:d.country,tag:(d.aFrame?'A-FRAME':d.hand===1?'LEFT':'RIGHT')+' / '+d.archetype.toUpperCase(),description:d.intent,lon:d.lon,lat:d.lat,image:id,offset:d.offset})),
 'wave-pool':{name:'Wave Pool',country:'California',tag:'ARENA / WAVE LAB',description:'Perfect walls on repeat. Our wave lab, now inside a purpose-built surf arena.',lon:240.2,lat:36,image:'wave-pool',offset:[-112,-20]},
 cloudbreak:{name:'Cloudbreak',country:'Fiji',tag:'LEFT / REEF',description:'Deep blue water. A heavy reef. Room to go enormous.',lon:177.18,lat:-17.89,image:'cloudbreak',offset:[24,-69]},
 jbay:{name:'J-Bay',country:'South Africa',tag:'RIGHT / POINT',description:'Long walls and open faces. Find your rhythm, then draw your line.',lon:24.93,lat:-34.03,image:'jbay',offset:[27,25]},
 snapper:{name:'Snapper Rocks',country:'Australia',tag:'RIGHT / POINT',description:'Fast sand-bottom runners. Link turns all the way down the point.',lon:153.55,lat:-28.16,image:'snapper',offset:[-55,48]},
 hts:{name:'HT’s',country:'Mentawai Islands',tag:'RIGHT / REEF',description:'A perfect tropical cylinder with a very unforgiving inside.',lon:99.86,lat:-2.39,image:'hts',offset:[22,-48]},
 'desert-point':{name:'Desert Point',country:'Indonesia',tag:'LEFT / REEF',description:'A long, hollow left. Stay deep and thread the sections.',lon:115.84,lat:-8.74,image:'hts',offset:[-90,50]},
 teahupoo:{name:'Teahupoʻo',country:'Tahiti',tag:'LEFT / REEF',description:'Heavy water, shallow reef. Commit to the drop.',lon:210.73,lat:-17.85,image:'teahupoo',offset:[35,35]},
};
const JUDGES_WORDS:Record<FreeVenue,string>={
 ...initialBreakRecord((_,d)=>d.intent),
 cloudbreak:'Big turns, Big barrels and dont waste any sections or youll be penalised',
 jbay:'flow and power and risk - turns, airs and barrels!!',
 'desert-point':'Big turns, tube control and complete the grower section to win!',
 hts:'Take off deep, Get barrelled deep and launch hard on the cheese grater!',
 snapper:'Deep barrels, high risk combination moves on the face and in the air!',
 teahupoo:'we want to see huge, deep barrels from hell!',
 'wave-pool':'show us that variety and combos like youre playing a video game!!',
};
const query=new URLSearchParams(location.search),host=document.querySelector<HTMLElement>('#app')!;
const requested=query.get('surferId');let player:SurferId=isSurferId(requested)?requested:readSelectedSurfer();
// A clean launch opens on the title screen once per browser session (PRESS START); ?screen=start forces it.
const TITLE_SEEN_KEY='breakwater-title-seen';
const titleSeen=(()=>{try{return sessionStorage.getItem(TITLE_SEEN_KEY)==='1';}catch{return false;}})();
let screen=query.get('screen')==='freesurf'?'freesurf':query.get('screen')==='wotd'?'wotd':query.get('screen')==='tour'?'tour':query.get('screen')==='rankings'?'rankings':query.get('screen')==='start'||!query.has('screen')&&!titleSeen?'start':'home';
/** Screens in the menus' minimal type system (front-menus.css), drawn into their loops. */
const minimal=(name:string)=>name==='start'||name==='home'||name==='tour'||name==='rankings'||name==='freesurf'||name==='wotd';
// Arrived from a World Tour heat's result: the rankings lead on to the tour hub.
const afterHeat=query.get('after')==='heat';
let circuit:CareerCircuit=(()=>{const c=query.get('circuit');return isCareerCircuit(c)?c:'tour';})(),selected:FreeVenue='cloudbreak',notice='',disposed=false;
const storage:CareerStorage|undefined=(()=>{try{return localStorage;}catch{return undefined;}})();
// HUEYS (hueys.ts): the continues in hand show on the PRO TOUR's menus; a lost heat left with its continue unanswered
// (huey-heat.ts) stands as lost before the draw is read.
settleLostHeat(storage);
const hueyTag=createHueyHud('menu');hueyTag.el.hidden=true;
const customMenuCue=createAssignedCues();
// Each main-menu and map option's own click as the highlight moves onto it (from another option, not on arrival).
const highlightCue=createAssignedCues();
host.addEventListener('focusin',e=>{const item=(e.target as HTMLElement|null)?.closest?.('.sm-item'),from=(e.relatedTarget as HTMLElement|null)?.closest?.('.sm-item');if(!item||!from||from===item||!(item.id in MENU_HIGHLIGHTS))return;let on=true;try{on=localStorage.getItem('breakwater-versus-muted')!=='true';}catch{}highlightCue.setMuted(!on);highlightCue.setHidden(document.hidden);highlightCue.play(menuHighlightEvent(item.id));});
const menuTheme=MAIN_MENU_MUSIC;
const freeSurfTheme=FREE_SURF_TRACKS;
const menuConfirmCue=createBarrelAudio(ARCADE_AUDIO.menuConfirm,{volume:.42});
const freeSurfConfirmCue=createBarrelAudio(ARCADE_AUDIO.freeSurfConfirm,{volume:.38});
const mapFlightCue=createMapFlightAudio(),mapArrivalCue=createMapArrivalAudio();
const selection=createPlayerSelect(()=>true,freeSurfConfirmCue,()=>freeSurfConfirmActive,()=>playConfirm('freesurf'),()=>!menusShareMusic()),pad=createSelectPadInput(),media=document.createElement('audio'),music=createMainMenuAudio(media,menuTheme);
media.id='front-menu-music';media.hidden=true;media.dataset.audioRole='main-menu-or-free-surf-theme';media.dataset.audioSource=ARCADE_AUDIO.mainMenuTheme;document.body.append(media);music.setVolume(.26);
let musicOn=(()=>{try{return localStorage.getItem('breakwater-versus-muted')!=='true';}catch{return true;}})(),frame=0,menuConfirmActive=false,menuConfirmStarts=0,freeSurfConfirmActive=false,freeSurfConfirmStarts=0,homeBackdrop:HomeAnimatedBackdropHandle|undefined;
const waveHeightModal=createFreeSurfHeightModal();
// After the swell, the board (free-surf-board-modal.ts): the stage then loads with both.
const boardModal=createFreeSurfBoardModal();
let renderedScreen:string|undefined;
// Background loops play unless the player paused them on home (remembered).
let homeMotion=menuMotionEnabled(),freeSurfPreview:FreeSurfAtlasPreviewHandle|undefined;
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const freeSurfAerialPlate=(id:FreeVenue)=>id==='wave-pool'?'/assets/atlas/wave-pool-california-satellite-v1.png':id==='snapper'?'/assets/atlas/snapper-aerial-calm-v1.png':ATLAS_AERIAL_PLATE_URLS[id];
// Directions between destinations (the stick and arrows) come from the map centred on the chosen one;
// this flat chart of them stands in until the map is up.
const freeSurfMapPoints:readonly [number,number][]=spreadChartPoints(FREE_VENUES.map(id=>chartPoint(STOPS[id].lon,STOPS[id].lat)));
let freeSurfMap:FreeSurfWorldMapHandle|undefined,worldPolygons:GlobePolygon[]|undefined;
// Free Surf asks twice (user, Nov 2026): the break first (the map: arrows move, × chooses it), then what to play
// there (the list beside it: ↕ moves, × plays). ○ from the list goes back to the map on the same break.
type MapStep='break'|'mode';
let mapStep:MapStep='break',mapMode='surf-here';
const homeLink='/?screen=home';
/** The series a draw's standings are for, as the live rankings title it. */
const seriesName=()=>circuit==='challenger'?'CHALLENGER SERIES':circuit==='qs'?'QUALIFYING SERIES':'CHAMPIONSHIP TOUR';
const hubLink=()=>`/?screen=tour&surferId=${player}&circuit=${circuit}`;
const rankingsLink=()=>`/?screen=rankings&surferId=${player}&circuit=${circuit}`;
const resultsLink=(eventId?:string)=>`/results/${eventId?'event/':''}?surferId=${player}&circuit=${circuit}${eventId?`&eventId=${eventId}`:''}`;
const gameplay=(id:FreeVenue,extra:Record<string,string>)=>`/?${new URLSearchParams({graphics:'4',character:'legacy',look:'r186',water:'1',...(id==='wave-pool'?{venue:'wave-pool'}:{break:id}),seed:'1',start:'0',surferId:player,...extra})}`;
function activeTheme(){return screen==='freesurf'?freeSurfTheme:menuTheme;}
function syncFrontTrack(){const tracks=activeTheme(),status=music.status,current={title:status.title,url:status.url},label=host.querySelector<HTMLElement>('#front-track-title'),next=host.querySelector<HTMLButtonElement>('#front-next-track');if(label&&label.textContent!==current.title)label.textContent=current.title;if(next)next.setAttribute('aria-label',`Next menu track. Current track: ${current.title}`);media.dataset.audioSource=current.url;media.dataset.audioTrackTitle=current.title;}
function syncTheme(){try{musicOn=localStorage.getItem('breakwater-versus-muted')!=='true';}catch{}const shared=menusShareMusic(),tracks=shared?menuTheme:activeTheme();music.setTracks(tracks,shared?MENUS_MUSIC_EVENT:screen==='freesurf'?'screen:free-surf':screen==='tour'||screen==='rankings'?'screen:tour-menu':screen==='start'&&assignmentFor('screen:title')?'screen:title':'screen:main-menu');music.setMuted(!musicOn);syncConfirmMute();media.dataset.audioSource=tracks[0].url;media.dataset.audioTrackTitle=tracks[0].title;}
function playConfirm(kind:'menu'|'freesurf',eventId?:string){
 if(eventId&&musicOn&&customMenuCue.play('ui:'+eventId,'ui:default'))return;
 if(!musicOn)return;
 const cue=kind==='menu'?menuConfirmCue:freeSurfConfirmCue;
 if(kind==='menu'){menuConfirmActive=true;menuConfirmStarts=cue.status.starts;}else{freeSurfConfirmActive=true;freeSurfConfirmStarts=cue.status.starts;}
 cue.reset();cue.update(true,document.hidden);void cue.unlock();
}
function carryFreeSurfConfirmTail(){
 const status=freeSurfConfirmCue.status;
 if(!status.playing||status.duration<=status.position+.03)return;
 try{sessionStorage.setItem(ARCADE_CONFIRM_HANDOFF_KEY,JSON.stringify({offset:status.position,volume:status.volume}));}catch{/* Storage can be blocked; the live cue still plays until navigation. */}
}
function updateConfirmAudio(){
 const hidden=document.hidden;customMenuCue.setHidden(hidden);
 menuConfirmCue.update(menuConfirmActive,hidden);freeSurfConfirmCue.update(freeSurfConfirmActive,hidden);
 const menu=menuConfirmCue.status,free=freeSurfConfirmCue.status;
 if(menuConfirmActive&&!hidden&&menu.ready&&menu.starts>menuConfirmStarts&&!menu.playing){menuConfirmActive=false;menuConfirmCue.update(false,hidden);}
 if(freeSurfConfirmActive&&!hidden&&free.ready&&free.starts>freeSurfConfirmStarts&&!free.playing){freeSurfConfirmActive=false;freeSurfConfirmCue.update(false,hidden);}
 Object.assign(document.documentElement.dataset,{menuConfirmAudio:menu.playing?'playing':menuConfirmActive?'pending':'off',menuConfirmAudioStarts:String(menu.starts),freeSurfConfirmAudio:free.playing?'playing':freeSurfConfirmActive?'pending':'off',freeSurfConfirmAudioStarts:String(free.starts)});
}
function syncConfirmMute(){customMenuCue.setMuted(!musicOn);menuConfirmCue.setMuted(!musicOn);freeSurfConfirmCue.setMuted(!musicOn);mapFlightCue.setMuted(!musicOn);mapArrivalCue.setMuted(!musicOn);}
// Pre-rendered paradise loops play behind the title screen, home, the tour hub and the live rankings,
// with the page's title type drawn into them (submerged-type.ts);
// ?backdrop=beach brings back the live beach stage behind home and rankings.
const legacyBeachBackdrop=query.get('backdrop')==='beach';
let menuLoop:MenuLoopHandle|undefined,menuLoopSet:MenuLoopSet|undefined;
function syncHomeBackdrop(){
 if(legacyBeachBackdrop){
  if(screen==='home'||screen==='rankings'||screen==='wotd'){
   if(!homeBackdrop)homeBackdrop=mountHomeAnimatedBackdrop(document.body,{reducedMotion:()=>!homeMotion});
  }else if(homeBackdrop){homeBackdrop.dispose();homeBackdrop=undefined;}
  return;
 }
 const set:MenuLoopSet|undefined=screen==='start'?'title':screen==='home'?'home':screen==='rankings'||screen==='wotd'?'rankings':screen==='tour'?'tour':undefined;
 if(!set){menuLoop?.dispose();menuLoop=undefined;menuLoopSet=undefined;return;}
 if(set!==menuLoopSet){
  menuLoopSet=set;const id=pickMenuLoop(set);
  if(menuLoop)menuLoop.show(id);else{
   // (It keeps playing behind the surfer select too: held still there, the user asked why the backgrounds stopped.)
   menuLoop=mountMenuLoopBackdrop(document.body,{loop:id,reducedMotion:()=>!homeMotion,type:{root:host}});
  }
 }
 menuLoop!.setScrim(set==='home'||set==='title'?'none':'soft');menuLoop!.refresh();
}
function go(next:string){if(next==='freesurf'&&screen!=='freesurf')mapStep='break';screen=next;notice='';const url=new URL(location.href);url.searchParams.set('screen',next);url.searchParams.set('surferId',player);url.searchParams.set('circuit',circuit);history.replaceState(null,'',url);render();}
/** Free Surf can be ridden by an unlocked secret surfer (secret-surfers.ts), picked here and kept apart from the tour's surfer. */
function localStorageOrUndefined(){try{return localStorage;}catch{return undefined;}}
function riderOrPlayer(){const rider=readSelectedRider(localStorageOrUndefined());return isSurferId(rider)?player:rider;}
function choose(done:(board?:BoardId)=>void,hooks:{onCancel?:()=>void;onLocked?:()=>void;quiver?:{swell:number;has:ReadonlySet<BoardId>};/** Free Surf's select from another screen (home's Wave of the Day). */freeSurf?:boolean}={}){stopMapFlight();const returnScreen=screen,free=hooks.freeSurf??screen==='freesurf';music.update({hidden:true,commentary:false,wipeout:false},performance.now());selection.start(free?riderOrPlayer():player,selected==='wave-pool'?'cloudbreak':selected,(id,board)=>{if(isSurferId(id))player=id;saveSelectedRider(id,localStorageOrUndefined());done(board);},()=>{hooks.onCancel?.();screen=returnScreen;render();},selected==='wave-pool'?'Wave Pool · California':undefined,free?'freesurf':'tour',hooks.onLocked,hooks.quiver);}
/** The broadcast into the surf (broadcast.ts, stage-preload.ts): the stage is prerendered while the surfer is chosen;
 * locked in, the stinger wipes to the sponsor slate, which stays at least SLATE.min s and until the prerendered stage
 * says it is ready (SLATE.max at most), then wipes again and the game shows under the bars. */
const SLATE={min:2.6,max:6} as const;
let broadcast:Broadcast|undefined;const stingerCue=createAssignedCues(),slateCue=createAssignedCues();
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
/** The one stage being prerendered ahead (Free Surf's while its surfer is picked, the tour hub's next heat). */
let staged:{url:string;kind:'freesurf'|'tour';cancel:()=>void}|undefined;
function stageAhead(url:string|undefined,kind:'freesurf'|'tour'){
 if(staged?.url===url)return;staged?.cancel();staged=url?{url,kind,cancel:prerenderStage(url)}:undefined;
}
const unstage=(kind:'freesurf'|'tour')=>{if(staged?.kind===kind){staged.cancel();staged=undefined;}};
/** The tour hub's next heat (its SURF link): prerendered while the hub is up, launched through the broadcast. */
let hubHeat:{url:string;label:string;detail:string}|undefined,hubLoop:{url:string;loop:string}|undefined;
/** `run`: a 2-minute run at the break (timed-run.ts) instead of a free surf. */
/** Free Surf's ways out at a break: a session, the 2-minute run (timed-run.ts) or the Nominator (nominator.ts); and the
 * Wave of the Day (wave-of-the-day.ts), from home. */
type FreeSurfPlay='free'|'run'|'nominator'|'wotd';
function stageUrl(venue:FreeVenue,height:number,board:BoardId,play:FreeSurfPlay='free'){
 const q=new URLSearchParams(gameplay(venue,{mode:'freesurf',height:String(height),board,[PRELOAD_PARAM]:'1',...(play==='run'?{run:'1'}:play==='nominator'?{nominator:'1'}:play==='wotd'?{wotd:String(waveOfTheDay().day)}:{})}).slice(2));
 // (The surfer is read from the saved selection: the stage is prerendered before the player has chosen.)
 q.delete('surferId');return `/?${q}`;
}
function stinger(){try{stingerCue.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}stingerCue.play('ui:broadcast-stinger');return (broadcast??=createBroadcast(document.body)).cover();}
async function launchStage(url:string,loop:string,label:string,detail:string){
 const bc=broadcast??=createBroadcast(document.body),kind=nextSlateKind(),search=stageSearch(url,location.origin);
 await stinger();
 bc.showSlate({kind,loop,label,detail});
 try{slateCue.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}slateCue.play('ui:sponsor-slate');
 await bc.uncover();const shown=Date.now();
 await wait(SLATE.min*1000);
 // (Only while the prerendered stage is alive and loading: without one, or once the browser drops it, go now.)
 while(stageAlive(search)&&!stageIsReady(search)&&Date.now()-shown<SLATE.max*1000)await wait(100);
 await stinger();
 writeHandoff({kind,loop,search,label,detail,at:bc.videoStartedAt});
 location.href=url;
}
/** The minimal screens' corners: a way back (top left), music and motion (top right), prompts (bottom). */
function smTop(back?:{href:string;label:string}){
 // The STAB logo heads every screen but the title and home, which carry it large.
 const logo=screen!=='start'&&screen!=='home'?`<a class="sm-head-logo" href="${homeLink}" aria-label="PUNX Pro Surfing, main menu"><img src="${STAB_LOGO_URL}" alt=""></a>`:'';
 return `<header class="sm-top">${logo}${back?`<a class="sm-chip sm-back" href="${back.href}">← ${esc(back.label)}</a>`:''}<span class="sm-spacer"></span><span class="sm-chip sm-track sm-hide-narrow" id="front-track-title" aria-live="polite">♪ ${esc(music.status.title)}</span><button class="sm-chip sm-hide-narrow" id="front-next-track" aria-label="Next menu track. Current track: ${esc(music.status.title)}">NEXT TRACK</button><button class="sm-chip" id="front-sound" aria-label="${musicOn?'Mute':'Enable'} menu music">${musicOn?'SOUND ON':'SOUND OFF'}</button>${screen==='home'?`<button class="sm-chip" id="home-motion" aria-pressed="${homeMotion}">${homeMotion?'PAUSE BACKGROUND':'PLAY BACKGROUND'}</button>`:''}</header>`;
}
function smFoot(prompts=`<span class="sm-chip">↕  SELECT</span><span class="sm-chip">×  CONFIRM</span><span class="sm-chip">○  BACK</span>`){
 return `<footer class="sm-foot">${prompts}<span class="sm-spacer"></span><span class="sm-chip">ARCADE SURFING · V1</span></footer>`;
}
/** A line of the menu: its label (and Japanese, and a note shown when chosen), drawn into the scene. */
function smItem(o:{id?:string;href?:string;label:string;jp?:string;desc?:string;disabled?:boolean}){
 const row2=o.jp||o.desc?`<span class="sm-row2">${o.jp?`<span class="sm-jp" data-gl>${o.jp}</span>`:''}${o.desc?`<span class="sm-desc" data-gl>${esc(o.desc)}</span>`:''}</span>`:'';
 const inner=`<span class="sm-row"><i class="sm-mark" data-gl-rect></i><span class="sm-label" data-gl>${esc(o.label)}</span><i class="sm-mark" data-gl-rect></i></span>${row2}`;
 const id=o.id?` id="${o.id}"`:'';
 return o.href&&!o.disabled?`<a class="sm-item"${id} href="${o.href}">${inner}</a>`:`<button class="sm-item"${id}${o.disabled?' disabled':''}>${inner}</button>`;
}
/** The game's name for the title and home screens: the STAB logo drawn into the water like the title type, WORLD TOUR and the katakana under it. */
const smGameBrand=()=>`<div class="sm-brand sm-game-brand"><img class="sm-stab" data-gl-img="deep" src="${STAB_LOGO_URL}" alt="PUNX"><span class="sm-game-sub" data-gl="deep">PRO SURFING</span><span class="sm-kana" data-gl="deep">パンクス・プロサーフィン</span></div>`;
const smBrand=(title:string,kana:string)=>`<div class="sm-brand"><span class="sm-logo" data-gl="deep">${esc(title)}</span><span class="sm-kana" data-gl="deep">${kana}</span></div>`;
function pressStart(){
 if(screen!=='start')return;
 try{sessionStorage.setItem(TITLE_SEEN_KEY,'1');}catch{}
 unlock();playConfirm('menu','press-start');go('home');
}
/** Latitude and longitude, as a chart writes them: 17°53′S  177°11′E. */
const destinationCoords=(id:FreeVenue)=>{
 const dm=(v:number)=>{const a=Math.abs(v),m=Math.round(a*60);return `${Math.floor(m/60)}°${String(m%60).padStart(2,'0')}′`;};
 const {lat}=STOPS[id],lon=((STOPS[id].lon+540)%360)-180;
 return `${dm(lat)}${lat<0?'S':'N'}  ${dm(lon)}${lon<0?'W':'E'}`;
};
const destinationMeta=(id:FreeVenue)=>`${String(FREE_VENUES.indexOf(id)+1).padStart(2,'0')} / ${FREE_VENUES.length}  ·  ${STOPS[id].country.toUpperCase()}  ·  ${STOPS[id].tag}`;
/** Today's surf at a break (daily-forecast.ts): the day's word and the report's lines; the pool's machine has none. */
function surfReport(id:FreeVenue){
 if(!hasForecast(id))return {rating:'MACHINE',lines:['A WAVE ON DEMAND · THE SAME SHAPE EVERY TIME']};
 const l=forecastLines(dailyForecast(id));return {rating:l.rating,lines:[l.swell,l.wind,l.tide,...(l.extras?[l.extras]:[])]};
}
const surfReportMarkup=(id:FreeVenue)=>{const r=surfReport(id);return `<span class="sm-quote-label sm-report-label">TODAY'S SURF<b class="sm-rating" data-rating="${r.rating}">${r.rating}</b></span><p class="sm-report">${r.lines.map(l=>`<span>${esc(l)}</span>`).join('')}</p>${bestRunMarkup(id)}`;};
/** The break's best 2-MINUTE RUN from the high scores (high-scores.ts), under the day's surf; none until there is one. */
const bestRunMarkup=(id:FreeVenue)=>{const best=breakHighScores(readHighScores(storage),id)[0];return best?`<span class="sm-quote-label sm-report-label sm-best-run">BEST 2-MINUTE RUN<b class="sm-rating">${Math.round(best.score).toLocaleString('en-US')} PTS</b></span>`:'';};
// The high scores' save file (dev server) into this browser's copy, then the break's best shown from it.
void syncHighScores(storage,{server:import.meta.env.DEV}).then(()=>{const report=host.querySelector<HTMLElement>('.sm-atlas')&&host.querySelector<HTMLElement>('[data-dest-report]');if(report)report.innerHTML=surfReportMarkup(selected);if(announceUnlocks())paintMapLocks();});
// What the player owns (ownership.ts): a new save has Snapper, Cloudbreak and Lower Trestles, the shortboard and the
// select screen's top row. A break still locked stays on the map, hollow, with how it is earned and its buy line (a
// placeholder: no store yet); it can be looked at, not paddled out to. The Wave of the Day is held to it too: at a break
// still locked it is shown, with its board, but not surfed until the break is the player's. The PRO TOUR is not: its
// venues play wherever they are held.
const breakLocked=(id:FreeVenue)=>!ownedBreaks(storage).has(id);
function paintMapLocks(id:FreeVenue=selected){
 const page=host.querySelector<HTMLElement>('.sm-map');if(!page)return;
 const owned=ownedBreaks(storage),locked=!owned.has(id);page.dataset.locked=String(locked);
 paintLock(host.querySelector<HTMLElement>('[data-dest-lock]'),locked?lockInfo(storage,breakItem(id)):undefined);
 host.querySelectorAll<HTMLElement>('.sm-atlas-dest').forEach(b=>{const stop=b.dataset.stop as FreeVenue,off=!owned.has(stop);b.classList.toggle('is-owned-locked',off);b.setAttribute('aria-label',off?`${STOPS[stop].name}, locked`:STOPS[stop].name);});
}
/** Whatever the save's progress has now earned is kept, and celebrated: the popup (unlock-celebration.ts) for every
 * unlock not yet shown, one at a time, what it is, what earned it and what it opens. True when there was news. */
const unlockCelebration=createUnlockCelebration({art:item=>item.startsWith('break:')?freeSurfAerialPlate(item.slice(6) as FreeVenue):undefined});
function announceUnlocks(){
 syncOwnership(storage);
 // (Not over the surfer select or a picker: it waits for the next menu.)
 if(selection.active||waveHeightModal.active||boardModal.active)return false;
 const fresh=takeUnseenUnlocks(storage);if(!fresh.length)return false;
 unlockCelebration.show(fresh,storage,()=>{if(screen==='freesurf')paintMapLocks();});return true;
}
function updateMapPreview(id:FreeVenue=selected){
 const stop=STOPS[id];
 if(!host.querySelector('.sm-atlas'))return;
 const text=(selector:string,value:string)=>{const el=host.querySelector<HTMLElement>(selector);if(el&&el.textContent!==value)el.textContent=value;};
 text('[data-dest-meta]',destinationMeta(id));text('[data-dest-coords]',destinationCoords(id));text('[data-dest-name]',stop.name.toUpperCase());text('[data-dest-kana]',DESTINATION_KANA[id]??'');text('[data-dest-words]',`“${JUDGES_WORDS[id]}”`);
 const report=host.querySelector<HTMLElement>('[data-dest-report]');if(report)report.innerHTML=surfReportMarkup(id);
 const image=host.querySelector<HTMLImageElement>('[data-map-preview-image]');if(image){image.src=freeSurfAerialPlate(id);image.alt=`${stop.name} aerial view`;}
 freeSurfPreview?.setDestination(id);paintMapLocks(id);
}
function stopMapFlight(){mapFlightCue.stop();mapArrivalCue.stop();}
function syncMapFlightAudio(){
 const status=mapFlightCue.status,arrival=mapArrivalCue.status;
 Object.assign(document.documentElement.dataset,{mapFlightAudio:status.playing?'playing':status.pending?'pending':'off',mapFlightAudioReady:String(status.ready),mapFlightAudioStarts:String(status.starts),mapFlightAudioDurationMs:String(status.durationMs),mapFlightAudioRemainingMs:String(status.remainingMs),mapFlightAudioRate:status.rate.toFixed(4),mapFlightAudioAsset:status.variantUrl,mapFlightAudioError:status.error,mapArrivalAudio:arrival.playing?'playing':arrival.pending?'pending':'off',mapArrivalAudioDestination:arrival.destination,mapArrivalAudioLastDestination:arrival.lastDestination,mapArrivalAudioStarts:String(arrival.starts),mapArrivalAudioError:arrival.error});
}
function selectMapDestination(id:FreeVenue){
 if(!FREE_VENUES.includes(id))return;
 if(id===selected)return;
 selected=id;updateMapPreview(id);void mapArrivalCue.prepare(id);freeSurfMap?.select(id);
}
const mapPrompts=()=>mapStep==='mode'
 ?'<span class="sm-chip">↕  CHOOSE A MODE</span><span class="sm-chip">×  PLAY</span><span class="sm-chip">○  BACK TO MAP</span>'
 :'<span class="sm-chip">↕↔  CHOOSE A BREAK</span><span class="sm-chip">×  SELECT</span><span class="sm-chip">○  BACK</span>';
/** The mode line holding the focus, if any. */
const focusedMapMode=()=>(document.activeElement as HTMLElement|null)?.closest<HTMLButtonElement>('.sm-map-lower .sm-item')??null;
/** Moves Free Surf to a step in place (the map and satellite stay up): the list lights or dims, the prompts follow. */
function setMapStep(step:MapStep){
 // (A break still locked has no modes to choose: the map keeps the controls.)
 mapStep=step==='mode'&&breakLocked(selected)?'break':step;step=mapStep;
 const page=host.querySelector<HTMLElement>('.sm-map');if(!page)return;
 page.dataset.step=step;
 const foot=host.querySelector('.sm-foot');if(foot)foot.outerHTML=smFoot(mapPrompts());
 if(step==='mode')host.querySelector<HTMLElement>(`#${mapMode}`)?.focus({preventScroll:true});
 else focusedMapMode()?.blur();
}
function moveMapSelection(dx:number,dy:number){
 freeSurfMap?.wake();
 const index=FREE_VENUES.indexOf(selected),next=moveFreeSurfMapSelection(index,{dx,dy},freeSurfMap?.navPoints()??freeSurfMapPoints);
 if(next>=0&&next!==index)selectMapDestination(FREE_VENUES[next]);
}
/** Home's WAVE OF THE DAY line: the day's break and size, your best and streak, and when the next one comes. */
function wotdDesc(){
 const w=waveOfTheDay(),save=readWotd(storage),best=save.days[w.day]?.best,streak=wotdStreak(save,w.day);
 return `${STOPS[w.breakId].name.toUpperCase()} · ${w.height} M${!ownedBreaks(storage).has(w.breakId)?' · LOCKED':''}${best?` · YOUR BEST ${best.score.toFixed(2)}`:''}${streak>1?` · ${streak}-DAY STREAK`:''} · NEW WAVE IN ${countdownText(nextWaveIn())}`;
}
/** The Wave of the Day's screen (from home): the day's break, size and word over the friends' board (wotd-online.ts),
 * best first; PADDLE OUT goes to the board and surfer select. The board fills in once it answers. */
function wotdScreen(){
 const w=waveOfTheDay(),l=forecastLines(w.forecast,w.day*86_400_000+43_200_000);
 return `${smTop({href:homeLink,label:'MAIN MENU'})}<section class="sm-screen sm-rankings sm-wotd">${smBrand('WAVE OF THE DAY','ウェーブ・オブ・ザ・デイ')}`
  +`<span class="sm-eyebrow" data-gl>${esc(`${STOPS[w.breakId].name} · ${w.height} M · ${l.rating}`.toUpperCase())}</span>`
  +`<section class="live-rankings" aria-label="Today's board"><ol class="lr-list" data-wotd-list>${wotdRows(undefined,'LOADING THE BOARD')}</ol>`
  +`<p class="sm-copy wotd-status" data-wotd-status>${esc(wotdStatus(undefined))}</p></section>`
  // (At a break still locked there is no paddling out today: how the break is earned, and its buy line, instead.)
  +(!ownedBreaks(storage).has(w.breakId)?`<div class="wotd-lock" data-wotd-lock data-own-lock hidden></div><nav class="sm-list" aria-label="Wave of the Day">${smItem({id:'wotd-paddle',label:'LOCKED TODAY',desc:`UNLOCK ${STOPS[w.breakId].name.toUpperCase()} TO SURF ITS WAVE OF THE DAY`,disabled:true})}</nav></section>${smFoot('<span class="sm-chip">○  BACK</span>')}`
   :`<nav class="sm-list" aria-label="Wave of the Day">${smItem({id:'wotd-paddle',label:'PADDLE OUT',desc:'ONE WAVE · THE SAME FOR EVERYONE · BEST SCORE COUNTS'})}</nav></section>${smFoot()}`);
}
const BOARD_WORDS:Record<string,string>={shortboard:'SHORT',fish:'FISH',stepup:'STEP-UP',gun:'GUN',longboard:'LOG'};
/** The board's rows: rank, tries, name, board ridden, score; you marked. With no board (it can't be reached here), your
 * own best alone. */
function wotdRows(board:Board|undefined,waiting?:string){
 const row=(i:number,rank:string,tries:string,name:string,kit:string,score:string,you:boolean,title='')=>`<li style="--i:${i}"${you?' class="is-player"':''}${title?` title="${esc(title)}"`:''}><span class="lr-rank">${rank}</span><span class="lr-move">${tries}</span><span class="lr-name">${esc(name)}</span><span class="lr-country">${kit}</span><span class="lr-points">${score}</span></li>`;
 if(waiting)return row(0,'–','',waiting,'','',false);
 if(!board){
  const w=waveOfTheDay(),best=readWotd(storage).days[w.day]?.best;
  return best?row(0,'–','','YOU',BOARD_WORDS[best.board]??'',best.score.toFixed(2),true):row(0,'–','','NO SCORE YET','','',false);
 }
 if(!board.entries.length)return row(0,'–','','NO ONE HAS SURFED IT YET','','',false);
 return board.entries.map((e,i)=>row(i,String(e.rank),`×${e.attempts}`,e.name,BOARD_WORDS[e.board]??'',e.score.toFixed(2),e.you,`${surferProfile(e.surferId).name} · ${e.attempts} ${e.attempts===1?'try':'tries'}`)).join('');
}
function wotdStatus(board:Board|undefined){
 const w=waveOfTheDay(),save=readWotd(storage),streak=wotdStreak(save,w.day),next=`NEW WAVE IN ${countdownText(nextWaveIn())}`;
 const you=yourRow(board),parts=[board?`${board.total} ${board.total===1?'SURFER':'SURFERS'} TODAY`:'',you?`YOU ${rankText(board)}`:'',streak>1?`${streak}-DAY STREAK`:'',next];
 return parts.filter(Boolean).join('  ·  ');
}
/** The board, once it answers (still on this screen): its rows and the line under it; no answer leaves your own best. */
async function loadWotdBoard(){
 const w=waveOfTheDay(),save=readWotd(storage).days[w.day];
 // (A best kept while the board was out of reach goes up now.)
 const board=save?.best?await submitWotdBest(w,{score:save.best.score,points:save.best.points,surferId:save.best.surferId,board:save.best.board,attempts:save.attempts}):await fetchWotdBoard(w.day);
 if(screen!=='wotd')return;
 const list=host.querySelector<HTMLElement>('[data-wotd-list]'),status=host.querySelector<HTMLElement>('[data-wotd-status]');
 if(list)list.innerHTML=wotdRows(board);
 if(status)status.textContent=board?wotdStatus(board):`${wotdStatus(undefined)}  ·  THE FRIENDS' BOARD IS ON THE FRIENDS SITE`;
}
/** The Wave of the Day (wave-of-the-day.ts): its break, at its size; pick a board and a surfer and paddle out. */
function surfWaveOfTheDay(){
 const w=waveOfTheDay(),venue=w.breakId,where=`${STOPS[venue].name} · ${STOPS[venue].country}`;
 if(breakLocked(venue))return;
 selected=venue;
 boardModal.start(where,w.height,board=>{
  const url=stageUrl(venue,w.height,board,'wotd'),loop=pickMenuLoop('sponsor');stageAhead(url,'freesurf');preloadSlate(loop);
  choose(()=>{carryFreeSurfConfirmTail();void launchStage(url,loop,where.toUpperCase(),`WAVE OF THE DAY · ${freeSurfHeightName(w.height)}`.toUpperCase());},{onCancel:()=>unstage('freesurf'),onLocked:()=>{void stinger();},freeSurf:true});
 },undefined,ownedBoards(storage));
}
/** Free Surf: the chosen break's live satellite (swell lines moving, on a CRT) is the page; the world map
 * lies over its top half on dark glass, zoomed in on it; below, the break and the judges' words. */
function chart(){
 const stop=STOPS[selected];
 return `<div class="sm-sat map-preview" data-state="still" data-selected-stop="${selected}"><div class="map-preview-screen"><img class="map-preview-fallback" data-map-preview-image src="${freeSurfAerialPlate(selected)}" alt="${esc(stop.name)} aerial view"></div><i class="sm-crt" aria-hidden="true"></i></div>`
  +`<div class="sm-atlas" role="group" aria-label="Map of ${FREE_VENUES.length} Free Surf destinations"></div>`
  +`<div class="sm-map-lower"><div class="sm-dest-copy" aria-live="polite" aria-atomic="true"><span class="sm-coords" data-dest-coords>${destinationCoords(selected)}</span>`
  +`<span class="sm-eyebrow" data-dest-meta>${destinationMeta(selected)}</span><span class="sm-dest-title" data-dest-name>${esc(stop.name.toUpperCase())}</span><span class="sm-kana" data-dest-kana>${DESTINATION_KANA[selected]??''}</span>`
  +`<span class="sm-quote-label">THE JUDGES</span><p class="sm-copy" data-dest-words>“${esc(JUDGES_WORDS[selected])}”</p><div class="sm-dest-report" data-dest-report>${surfReportMarkup(selected)}</div><div class="sm-dest-lock" data-dest-lock data-own-lock hidden></div></div>`
  +`<nav class="sm-list" aria-label="Free surf">${smItem({id:'surf-here',label:'PADDLE OUT',desc:'CHOOSE YOUR WAVE HEIGHT'})}${smItem({id:'run-here',label:'2-MINUTE RUN',desc:'C-O-M-B-O · BEAT THE SCORES'})}${smItem({id:'nominator-here',label:'THE NOMINATOR',desc:'CALLED TRICKS · BEAT THE CLOCK'})}</nav></div>`;
}
// The World Tour career (career-ladder.ts): GROM → RIPPER → QS → CT (user, Oct 2026: "Career mode is World Tour
// mode"). Until the CT, WORLD TOUR opens on the ladder: the tier's venues with their Goal Tapes, and its gate; the CT is
// the eight-surfer tour below. (Dev: ?ladder=ct shows the CT.)
const tierCue=createAssignedCues();
/** The gate contests run on the tour's draw (tour-career.ts), each on its own circuit. */
const GATE_CIRCUIT:Partial<Record<LadderTier,CareerCircuit>>={grom:'grom',qs:'qs',ct:'ct'};
const boardWord=(id:BoardId)=>QUIVER[id].name.split(' ')[0].toUpperCase();
let ladderTimer=0,ladderDefaultTape:LadderVenue|undefined;
// (The CT is on the ladder too, on its own save; the old tour hub is left for the Challenger Series, or ?ladder=legacy in dev.)
function ladderShown(){return !(import.meta.env.DEV&&query.get('ladder')==='legacy');}
/** The board a venue session rides: the one made for the tier's swell if it's been earned, else the shortboard. */
function ladderBoard(height:number):BoardId{const fit=recommendedBoard(height);return ownedBoards(storage).has(fit)?fit:'shortboard';}
/** The swell and board a venue session rides: the venue's own swell where the tier sets one (the big-wave days), and a
 * board lent for it, else the one made for that swell if earned. */
function venueRide(venue:LadderVenue){const info=TIERS[currentTier(readLadder(storage,player))],height=info.venueHeights?.[venue]??info.height;return {info,height,board:info.loans?.[venue]??ladderBoard(height)};}
const venueUrl=(venue:LadderVenue)=>{const r=venueRide(venue);return gameplay(venue,{mode:'freesurf',height:String(r.height),board:r.board,tape:venue,...(venue==='waimea'&&eddieDay()?{eddie:'1'}:{}),[PRELOAD_PARAM]:'1'});};
/** A gate won (a contest's final, or a series finished ranked first): the tier is won and its board is the player's. */
function claimGate(l:Ladder):Ladder{
 const tier=currentTier(l),circuit=GATE_CIRCUIT[tier],info=TIERS[tier];if(!circuit)return l;
 const gate=readCareer(storage,player,circuit),last=gate.career.events.at(-1);
 if(gate.status!=='ready')return l;
 if(info.gate.kind==='series'){
  const finished=info.gate.events!.every(v=>gate.career.events.some(e=>e.breakId===v&&e.complete));
  if(!finished||seasonStandings(gate.career).find(r=>r.id===player)?.rank!==1)return l;
 }else if(!last?.complete||eventPlacings(last)[player]!==1)return l;
 const won=winTierGate(l,tier);if(!won.reward||!writeLadder(storage,won.ladder))return l;
 unlockBoard(storage,won.reward);if(info.extra)unlockBoard(storage,info.extra);
 // (Social status: a tier won is worth its tier's followers, social-status.ts.)
 const followers=addFollowers(storage,player,FOLLOWER_GAINS.tier[tier]);
 notice=`${TIERS[tier].gate.label} WON · THE ${boardWord(won.reward)} IS YOURS · +${formatFollowers(followers.gained)} FOLLOWERS`;
 try{tierCue.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}tierCue.play('career:tier-won');
 return won.ladder;
}
/** Dev only (the Vite dev server): ?unlock=ripper|qs|ct marks the tiers below it won in this surfer's save, to try a
 * tier without climbing to it (boards are all open in dev anyway). Taken off the address once applied. */
function devUnlock(){
 const want=query.get('unlock');if(!import.meta.env.DEV||!want||!(LADDER_TIERS as readonly string[]).includes(want))return;
 const l=readLadder(storage,player);writeLadder(storage,{...l,won:LADDER_TIERS.slice(0,LADDER_TIERS.indexOf(want as LadderTier))});
 query.delete('unlock');const url=new URL(location.href);url.searchParams.delete('unlock');history.replaceState(null,'',url);
}
function ladderHub(){
 devUnlock();
 const l=claimGate(readLadder(storage,player)),tier=currentTier(l),info=TIERS[tier],p=tierProgress(l,tier),surfer=surferProfile(player);
 hubHeat=undefined;
 // The gate: its contest under way (the next heat), open to enter, or still to be earned on the tapes.
 const circuit=GATE_CIRCUIT[tier],gate=circuit?readCareer(storage,player,circuit):undefined,active=gate?.career.events.find(e=>!e.complete),match=active&&nextPlayerMatch(active,player);
 const last=gate?.career.events.at(-1),lost=!!last?.complete&&eventPlacings(last)[player]!==1;
 let gateItem:string;
 if(active&&match){
  // (The GROM COMP's rivals are groms: surf-roster.ts GROM_FIELD.)
  const rival=rivalName(active,match,player),stop=STOPS[active.breakId];
  hubHeat={url:gameplay(active.breakId,{mode:'tour',circuit:circuit!,eventId:active.id,matchId:match.id,height:String(info.venueHeights?.[active.breakId]??info.height),[PRELOAD_PARAM]:'1'}),label:`${stop.name} · ${stop.country}`.toUpperCase(),detail:`${info.gate.label} · ${match.attempt?'HEAT REPLAY':roundLabel(match)} · VS ${rival.toUpperCase()}`};
  gateItem=smItem({id:'surf-heat',href:hubHeat.url,label:`${info.gate.label} · ${match.attempt?'REPLAY':roundLabel(match)}`,desc:`VERSUS ${rival.toUpperCase()}`});
 }else if(p.gateOpen&&circuit)gateItem=smItem({id:'enter-gate',label:`${lost?'BACK TO':'ENTER'} THE ${info.gate.label}`,desc:`${info.gate.detail.toUpperCase()} · WIN IT FOR THE ${boardWord(info.reward)}`});
 else if(p.gateOpen&&info.gate.kind==='showdown'){const best=localsBest();gateItem=smItem({id:'enter-showdown',label:`ENTER THE ${info.gate.label}`,desc:`${info.gate.waves} WAVES AT ${STOPS[info.gate.venue].name.toUpperCase()} · BEST TWO TO BEAT ${best.name.toUpperCase()}'S ${best.mark.toFixed(2)} · FOR THE ${boardWord(info.reward)}`});}
 else gateItem=smItem({label:info.gate.label,desc:!circuit&&info.gate.kind!=='showdown'?'COMING SOON':`${Math.max(0,info.goalsToGate-p.done)} MORE GOALS${p.keysDone<p.keys?` · ${p.keys-p.keysDone} KEY GOALS ◆`:''}`,disabled:true});
 const venues=info.venues.map(v=>{const tape=tapeFor(v,tier),done=tape.filter(g=>l.goals[g.id]?.done).length;
  return tape.length?smItem({id:`tape-${v}`,label:STOPS[v].name.toUpperCase(),desc:`GOAL TAPE ${done} / ${tape.length}`}):smItem({label:STOPS[v].name.toUpperCase(),desc:'TAPE COMING SOON',disabled:true});}).join('');
 ladderDefaultTape=undefined;
 let eventStrip='',stripColumns=0,stripRows=1,ruleLine='FINISH THE TAPES, WIN THE GATE, EARN THE BOARD';
 let items=venues+gateItem+smItem({id:'change-surfer',label:'CHANGE SURFER',desc:surfer.name.toUpperCase()});
 const stat=(label:string,value:string)=>`<div><dt data-gl>${label}</dt><dd><span data-gl>${value}</span></dd></div>`;
 // The surfer's following and its title: on the career page only, not on the HUD in the water (user, Oct 2026: "the
 // follower count should be only viewable in my career page").
 const following=readSocial(storage,player).followers,followers=`<div><dt data-gl>FOLLOWERS</dt><dd><span data-gl>${formatFollowers(following)}</span><small data-gl>${socialStatus(following).title}</small></dd></div>`;
 let stats=stat('GOALS',`${p.done} / ${p.total}`)+stat('KEY GOALS',`${p.keysDone} / ${p.keys}`)+stat('PRIZE',boardWord(info.reward))+followers;
 // A series tier (the QS, the CT): the series is the hub. Its next heat or event, its events (each venue's result and
 // tape), the big-wave day, the live rankings and the standings (and the CT's three lives). Finished without the win, or
 // relegated off the CT, it runs again (the tapes are kept); won, the next season defends it.
 if(info.gate.kind==='series'&&gate){
  const events=info.gate.events!,c=gate.career,own=seasonStandings(c).find(r=>r.id===player)!,pro=GATE_CIRCUIT[tier]==='ct',cut=midSeasonCut(c,events.length);
  // (The PRO tour is points only; the bottom half of the leaderboard at mid-season is off the tour: tour-career.ts midSeasonCut.)
  const relegated=pro&&cut.cut,next=relegated?undefined:events.find(v=>!c.events.some(e=>e.breakId===v)),won=l.won.includes(tier);
  const tally=(v:LadderVenue)=>{const tape=tapeFor(v,tier);return `TAPE ${tape.filter(g=>l.goals[g.id]?.done).length}/${tape.length}`;};
  const warm=next?warmUp(l,next):undefined;
  // (An event already under way waits too, for a save from when three goals opened it: its tape finished first, the
  // heat locked and not staged until then.)
  const owed=active&&match?warmUp(l,active.breakId):undefined,heatLocked=!!owed&&!owed.ready;
  if(heatLocked)hubHeat=undefined;
  const primary=heatLocked?smItem({id:`tape-${active!.breakId}`,label:`GOAL TAPE · ${STOPS[active!.breakId].name.toUpperCase()}`,desc:`${owed!.need-owed!.done} MORE GOAL${owed!.need-owed!.done===1?'':'S'} TO OPEN ${roundLabel(match!)} · TEN WAVES FOR ALL OF THEM`})
    +smItem({label:`${STOPS[active!.breakId].name.toUpperCase()} · ${roundLabel(match!)}`,desc:`LOCKED · FINISH THE GOAL TAPE · ${owed!.done} / ${owed!.need} GOALS`,disabled:true})
   :active&&match?gateItem.replace(`${info.gate.label} · `,`${STOPS[active.breakId].name.toUpperCase()} · `)
   // (The stop's Goal Tape session comes first, career-ladder.ts warmUp: its event is locked until the warm-up is done.)
   :next&&!warm!.ready?smItem({id:`tape-${next}`,label:`WARM-UP · ${STOPS[next].name.toUpperCase()}`,desc:`GOAL TAPE SESSION · ${warm!.need-warm!.done} MORE GOAL${warm!.need-warm!.done===1?'':'S'} TO OPEN THE EVENT · TEN WAVES FOR ALL OF THEM`})
    +smItem({label:`${STOPS[next].name.toUpperCase()} EVENT`,desc:`LOCKED · WARM UP FIRST · ${warm!.done} / ${warm!.need} GOALS`,disabled:true})
   :next?smItem({id:'enter-qs-event',label:`ENTER ${STOPS[next].name.toUpperCase()}`,desc:`${info.name} EVENT ${events.indexOf(next)+1} OF ${events.length} · ROUND ONE · ROUND TWO · QUARTERFINAL · SEMIFINAL · FINAL`})
    +smItem({id:`tape-${next}`,label:`GOAL TAPE · ${STOPS[next].name.toUpperCase()}`,desc:`WARM-UP DONE · ${tally(next)} · SURF IT AGAIN`})
   :smItem({id:'enter-gate',label:won?'RUN ANOTHER SEASON':`RUN THE ${info.name} AGAIN`,desc:relegated?`BOTTOM HALF AT MID-SEASON (#${cut.rank}) · OFF THE TOUR · YOUR TAPES ARE KEPT`:won?'WORLD CHAMPION · DEFEND THE TITLE':`FINISHED #${own.rank} · ONLY THE WINNER GOES UP · YOUR TAPES ARE KEPT`});
  // The events along the bottom, as the tour hub's stops: number, venue, result or what's next, and its tape.
  // (Every stop of the tour is on the strip, the user, Nov 25 2026: its events in order, then the stops that aren't events,
  // the training pool and the big-wave days, with what they are in place of a result.)
  const stops=[...events,...info.venues.filter(v=>!events.includes(v))];
  // (Six to a row at most, in even rows: the CT's eighteen stops in three rows of six, the QS's eight in two of four. Three
  // rows leave no room for each stop's tape count: it is on the stop's own line in the list above.)
  stripRows=Math.ceil(stops.length/6);stripColumns=Math.ceil(stops.length/stripRows);
  eventStrip=stops.map((v,i)=>{const isEvent=events.includes(v),e=isEvent?c.events.find(x=>x.breakId===v):undefined,place=e?.complete?eventPlacings(e)[player]:undefined;
   return `<li class="${isEvent&&(active?.breakId===v||!active&&next===v)?'current':''} ${e?.complete?'done':''}"><span data-gl>${String(i+1).padStart(2,'0')}</span><b><i class="sm-stop-mark" data-gl-rect></i><em data-gl>${STOPS[v].name.toUpperCase()}</em></b><small data-gl>${!isEvent?v==='wave-pool'?'TRAINING':'BIG-WAVE DAY':place?`#${place} · ${EVENT_POINTS[place]} PTS`:e?'UNDER WAY':v===next?'UP NEXT':relegated?'OFF TOUR':'TO COME'}</small>${stripRows>2?'':`<small data-gl>${tally(v)}</small>`}</li>`;}).join('');
  ruleLine=`${pro?`TOP ${cut.safe} AFTER EVENT ${cut.at} STAY ON · `:''}${events.length} EVENTS · WARM UP, THEN 5 ROUNDS · FINISH FIRST FOR THE ${boardWord(info.reward)}`;
  // The big-wave day: the QS's on a lent gun; the CT's Waimea, with the Eddie's call for the day.
  const days=info.venues.filter(v=>!events.includes(v)).map(v=>smItem({id:`tape-${v}`,label:STOPS[v].name.toUpperCase(),desc:`${v==='wave-pool'?'TRAINING · LEARN THE BOARD':v==='waimea'?eddieDay()?'THE EDDIE GOES TODAY':'BIG-WAVE DAY · THE EDDIE IS ON HOLD':`BIG-WAVE DAY · ON A LENT ${boardWord(info.loans?.[v]??'gun')}`} · ${tally(v)}`})).join('');
  // (The event under way, or the last one surfed: its draw, tour-results.ts.)
  const drawn=active??c.events.at(-1),drawItem=drawn?smItem({href:`/results/event/?surferId=${player}&circuit=${GATE_CIRCUIT[tier]}&eventId=${drawn.id}`,label:'EVENT DRAW',desc:STOPS[drawn.breakId].name.toUpperCase()}):'';
  items=primary+days+drawItem+smItem({href:`/?screen=rankings&surferId=${player}&circuit=${GATE_CIRCUIT[tier]}`,label:'LIVE RANKINGS'})+smItem({id:'change-surfer',label:'CHANGE SURFER',desc:surfer.name.toUpperCase()});
  ladderDefaultTape=active?.breakId??next??events[0];
  stats=stat(`${info.name} POINTS`,own.points.toLocaleString())+stat('RANK',own.rank?`#${own.rank}`:'—')+stat('EVENTS',`${c.events.filter(e=>e.complete).length} / ${events.length}`)
   +(pro?stat('MID-SEASON CUT',cut.cut?'OFF TOUR':cut.reached?'MADE IT':`TOP ${cut.safe} · EVENT ${cut.at}`):'')
   +stat('PRIZE',won?'WON':boardWord(info.reward))+followers;
 }
const tiers=eventStrip||LADDER_TIERS.map((t,i)=>`<li class="${t===tier?'current':''} ${l.won.includes(t)?'done':''}"><span data-gl>${String(i+1).padStart(2,'0')}</span><b><i class="sm-stop-mark" data-gl-rect></i><em data-gl>${TIERS[t].name}</em></b><small data-gl>${l.won.includes(t)?`WON · ${boardWord(TIERS[t].reward)}`:t===tier?'NOW':'LOCKED'}</small></li>`).join('');
 const notes=notice?`<p class="sm-notice" role="status">${esc(notice)}</p>`:'';
 return `${smTop({href:homeLink,label:'MAIN MENU'})}<section class="sm-screen sm-hub sm-ladder">${smBrand('PRO TOUR','プロツアー')}<div class="sm-hub-head"><span class="sm-eyebrow" data-gl>TIER ${LADDER_TIERS.indexOf(tier)+1} / ${LADDER_TIERS.length} · ${info.name}</span><span class="sm-heading" data-gl>${info.title.toUpperCase()}</span><span class="sm-sub" data-gl>${esc(info.teaches.toUpperCase())}</span>${notes}<ol class="sm-tape" aria-label="Goal tape"></ol></div><nav class="sm-list is-compact" aria-label="Pro Tour">${items}</nav><dl class="sm-stats">${stats}</dl><ol class="sm-stops ${eventStrip?`is-events${stripRows>2?' is-rows is-dense':stripRows>1?' is-rows':''}`:'is-tiers'}" style="--strip-columns:${stripColumns||LADDER_TIERS.length}">${tiers}</ol><p class="sm-rule-line"><span data-gl>${ruleLine}  ·  ◆ KEY GOAL  ·  ◎ HIDDEN</span></p></section>${smFoot()}`;
}
/** The focused venue's Goal Tape under the ladder's heading. */
function showTape(venue:LadderVenue){
 const list=host.querySelector('.sm-tape');if(!list)return;
 const l=readLadder(storage,player),tape=tapeFor(venue,currentTier(l)),clue=hiddenClue(tape,l.goals);
 list.replaceChildren(...tape.map(g=>{
  const s=l.goals[g.id],li=document.createElement('li'),secret=g.hidden&&!s?.done;li.dataset.done=String(!!s?.done);
  // (Drawn into the scene like the rest of the menu's type, single lines with its soft shade: plain DOM text over the
  // bright loops was hard to read.)
  li.innerHTML='<i data-gl></i><span data-gl></span><small data-gl></small>';
  li.querySelector('i')!.textContent=s?.done?'●':g.hidden?'◎':g.key?'◆':'○';
  li.querySelector('span')!.textContent=secret?'Hidden goal':g.label;
  const hint=secret?clue??'a clue appears when the goals above are done':s?.done?'DONE':g.button??'';li.querySelector('small')!.textContent=hint&&`(${hint})`;
  return li;
 }));
}
/** Paddle out at a venue with its tape: the Free Surf stage at the tier's swell, through the broadcast. */
function launchVenue(venue:LadderVenue){
 void launchStage(venueUrl(venue),pickMenuLoop('sponsor'),`${STOPS[venue].name} · ${STOPS[venue].country}`.toUpperCase(),`${venueRide(venue).info.name} · GOAL TAPE`);
}
function render(){
 stopMapFlight();announceUnlocks();
 hueyTag.el.hidden=!(screen==='tour'||screen==='rankings');hueyTag.set(readHueys(storage).held);
 freeSurfPreview?.dispose();freeSurfPreview=undefined;freeSurfMap?.dispose();freeSurfMap=undefined;
 syncTheme();
 syncHomeBackdrop();
 document.title=screen==='start'||screen==='home'?'PUNX Pro Surfing — Arcade Surfing':screen==='freesurf'?'PUNX Pro Surfing — Free Surf':screen==='rankings'?'PUNX Pro Surfing — Live Rankings':screen==='wotd'?'PUNX Pro Surfing — Wave of the Day':'PUNX Pro Surfing — Pro Tour';
 host.className=`game-front screen-${screen}${minimal(screen)?' sm':''}`;host.dataset.mapMotion=homeMotion?'full':'reduced';
 host.dataset.mapIntro=screen!==renderedScreen?'enter':'settled';renderedScreen=screen;
 const s=STOPS[selected];
 let content='';
 if(screen==='start'){
  content=`${smTop()}<section class="sm-screen sm-title">${smGameBrand()}<button class="sm-start" id="press-start" aria-label="Press start"><span data-gl>PRESS START BUTTON</span><span data-gl>スタートボタンを押してください</span></button><span class="sm-legal">© 2026 PUNX PRO SURFING</span></section>${smFoot('<span class="sm-chip">×  START</span>')}`;
 }else if(screen==='home'){
  content=`${smTop()}<section class="sm-screen sm-home">${smGameBrand()}<nav class="sm-list" aria-label="Main menu">${smItem({id:'go-tour',label:'PRO TOUR',jp:'プロツアー',desc:'GROM · RIPPER · QS · CT'})}${smItem({id:'go-wotd',label:'WAVE OF THE DAY',jp:'ウェーブ・オブ・ザ・デイ',desc:wotdDesc()})}${smItem({id:'go-free',label:'FREE SURF',jp:'フリーサーフ',desc:'PICK A BREAK · DRAW YOUR LINE'})}${smItem({id:'go-settings',href:'/settings/audio/',label:'SETTINGS',jp:'設定',desc:'MUSIC · SOUND EFFECTS'})}</nav></section>${smFoot()}`;
 }else if(screen==='rankings'){
  const c=readCareer(storage,player,circuit).career;
  content=`${smTop({href:hubLink(),label:circuit==='challenger'?'CHALLENGER SERIES':'PRO TOUR'})}<section class="sm-screen sm-rankings">${smBrand('LIVE RANKINGS','ライブランキング')}<span class="sm-eyebrow" data-gl>${seriesName()}</span>${liveRankingsMarkup(liveRankings(c),{title:seriesName(),player})}${afterHeat?`<nav class="sm-list" aria-label="Continue">${smItem({href:hubLink(),label:'CONTINUE',desc:'BACK TO THE TOUR'})}</nav>`:''}</section>${smFoot()}`;
 }else if(screen==='wotd'){
  content=wotdScreen();
 }else if(screen==='freesurf'){
  content=`${smTop({href:homeLink,label:'MAIN MENU'})}<section class="sm-screen sm-map" data-step="${mapStep}">${smBrand('FREE SURF','フリーサーフ')}${chart()}</section>${smFoot(mapPrompts())}`;
 }else if(screen==='tour'&&circuit!=='challenger'&&ladderShown()){
  content=ladderHub();
 }else{
  const loaded=readCareer(storage,player,circuit),c=loaded.career,state=tourStatus(c),rows=seasonStandings(c),own=rows.find(r=>r.id===player)!,surfer=surferProfile(player);
  const active=c.events.find(e=>!e.complete),last=c.events.at(-1),next=TOUR_BREAK_IDS.find(id=>!c.events.some(e=>e.breakId===id)),event=active??last,match=active&&nextPlayerMatch(active,player),place=last?.complete?eventPlacings(last)[player]:undefined;
  const relegated=circuit==='tour'&&state.lives===0,allDone=!next&&!active;
  hubHeat=undefined;
  selected=active?.breakId??next??last?.breakId??'cloudbreak';
  const heading=relegated?'OFF TOUR':allDone?'SEASON COMPLETE':match?roundLabel(match):'NEXT STOP';
  const stop=STOPS[selected],rival=match&&active?rivalName(active,match,player):'';
  if(match&&!relegated)hubHeat={url:gameplay(active!.breakId,{mode:'tour',circuit,eventId:active!.id,matchId:match.id,[PRELOAD_PARAM]:'1'}),label:`${stop.name} · ${stop.country}`.toUpperCase(),detail:`${match.attempt?'HEAT REPLAY':roundLabel(match)} · VS ${rival.toUpperCase()}`};
  const eyebrow=relegated?'THREE ELIMINATIONS · RELEGATED':circuit==='challenger'?'CHALLENGER SERIES':`EVENT ${Math.min(TOUR_BREAK_IDS.length,c.events.filter(e=>e.complete).length+1)} / ${TOUR_BREAK_IDS.length}`;
  const sub=relegated?'THE COMEBACK STARTS HERE':allDone?own.rank===1?'PRO TOUR CHAMPION':`SEASON RANK #${own.rank}`:`${stop.name} · ${stop.country}`.toUpperCase();
  const copy=relegated?'Your three lives are gone. Rebuild against the learner field in the Challenger Series.':allDone?'All stops are in the books. Your results and ranking are saved.':match?`Beat ${esc(rival)} to ${match.round===2?'win the event':'advance'}. Best two waves count.`:circuit==='challenger'?'Same breaks. A learner field. Less pressure, more room to improve.':'Win your quarterfinal, semifinal and final. A title earns 1,000 points.';
  const primary=relegated?smItem({id:'enter-challenger',label:'ENTER CHALLENGER SERIES',desc:'A LEARNER FIELD · NO TOUR LIVES'})
   :allDone?smItem({href:resultsLink(),label:'FINAL STANDINGS',desc:'YOUR SEASON IN FULL'})
   :match?smItem({id:'surf-heat',href:gameplay(active!.breakId,{mode:'tour',circuit,eventId:active!.id,matchId:match.id,[PRELOAD_PARAM]:'1'}),label:match.attempt?'REPLAY HEAT':'SURF '+roundLabel(match),desc:`VERSUS ${rival.toUpperCase()}`})
   :smItem({id:'enter-event',label:`ENTER ${stop.name.toUpperCase()}`,desc:'ROUND ONE · QUARTERFINAL · SEMIFINAL · FINAL',disabled:loaded.status!=='ready'});
  const items=[primary,event?smItem({href:resultsLink(event.id),label:'EVENT DRAW'}):'',smItem({href:rankingsLink(),label:'LIVE RANKINGS'}),smItem({href:resultsLink(),label:'RANKINGS & RESULTS'}),smItem({id:'change-surfer',label:'CHANGE SURFER',desc:surfer.name.toUpperCase()})].join('');
  // (Every line here is single-line type, drawn into the scene with its soft shade: the hub sits over bright loops.)
  const stat=(label:string,value:string,note='')=>`<div><dt data-gl>${label}</dt><dd><span data-gl>${value}</span>${note?`<small data-gl>${note}</small>`:''}</dd></div>`;
  const stats=(circuit==='tour'?`<div><dt data-gl>TOUR LIVES</dt><dd aria-label="${state.lives} of 3 tour lives remaining"><span class="sm-lives" data-gl>${[0,1,2].map(i=>i<state.lives?'◆':'◇').join('')}</span></dd></div>`:stat('FIELD','LEARNERS'))
   +stat(`${circuit==='tour'?'TOUR':'SERIES'} POINTS`,own.points.toLocaleString())+stat('RANK',own.rank?`#${own.rank}`:'—','/ 8')
   +(place?stat(`LAST EVENT · ${STOPS[last!.breakId].name.toUpperCase()}`,place===1?'WIN':`#${place}`,`+${EVENT_POINTS[place]}${place!==1&&circuit==='tour'?' · −1 LIFE':''}`):'');
  const stops=TOUR_BREAK_IDS.map((id,i)=>{const e=c.events.find(e=>e.breakId===id),p=e?.complete?eventPlacings(e)[player]:undefined;return `<li class="${active?.breakId===id||!active&&next===id?'current':''} ${e?.complete?'done':''}"><span data-gl>${String(i+1).padStart(2,'0')}</span><b><i class="sm-stop-mark" data-gl-rect></i><em data-gl>${STOPS[id].name.toUpperCase()}</em></b><small data-gl>${p?`#${p} · ${EVENT_POINTS[p]} PTS`:e?'IN PROGRESS':relegated?'TOUR LOCKED':id===next?'UP NEXT':'ON THE HORIZON'}</small></li>`;}).join('');
  const notes=notice||loaded.status!=='ready'?`<p class="sm-notice" role="status">${esc(notice||(loaded.status==='damaged'?'This save needs repair and has been left untouched. Choose another surfer or Free Surf.':'Browser saving is unavailable. Free Surf is still available.'))}</p>`:'';
  content=`${smTop({href:homeLink,label:'MAIN MENU'})}<section class="sm-screen sm-hub">${smBrand(circuit==='challenger'?'CHALLENGER SERIES':'PRO TOUR',circuit==='challenger'?'チャレンジャーシリーズ':'プロツアー')}<div class="sm-hub-head"><span class="sm-eyebrow" data-gl>${eyebrow}</span><span class="sm-heading" data-gl>${heading}</span><span class="sm-sub" data-gl>${esc(sub)}</span><p class="sm-copy">${copy}</p>${notes}</div><nav class="sm-list is-compact" aria-label="Tour">${items}</nav><dl class="sm-stats">${stats}</dl><ol class="sm-stops">${stops}</ol><p class="sm-rule-line"><span data-gl>${circuit==='tour'?'3 LIVES · 6 EVENTS · 8 SURFERS':'6 EVENTS · LEARNER OPPONENTS · SEPARATE SERIES STANDINGS'}  ·  1ST 1,000 · 2ND 400 · 3RD 250 · 4TH 200 · 5TH 150 · 6TH 120 · 7TH 90 · 8TH 60</span></p></section>${smFoot()}`;
 }
 host.innerHTML=content;
 if(screen==='freesurf'){
  const sat=host.querySelector<HTMLElement>('.sm-sat');
  if(sat)freeSurfPreview=mountFreeSurfAtlasPreview(sat,selected,{fit:'cover'});
  // In transit the satellite blurs, and comes back sharp on the new break.
  const transit=(flying:boolean)=>{if(sat)sat.dataset.state=flying?'flying':'still';};
  const stage=host.querySelector<HTMLElement>('.sm-atlas');
  if(stage){
   freeSurfMap=createFreeSurfWorldMap(stage,{destinations:FREE_VENUES.map(id=>({id,name:STOPS[id].name,lonLat:[STOPS[id].lon,STOPS[id].lat]})),selected,
    onPick:id=>{selectMapDestination(id as FreeVenue);setMapStep('mode');},motion:()=>homeMotion,
    onFlight:(ms,startedAt)=>{transit(true);void mapFlightCue.play(ms,startedAt);},onArrive:id=>{transit(false);mapFlightCue.stop();mapArrivalCue.arrive(id as FreeVenue);}});
   if(worldPolygons)freeSurfMap.setLand(worldPolygons);
  }
  paintMapLocks();
 }
 syncFrontTrack();
 host.querySelector<HTMLButtonElement>('#home-motion')?.addEventListener('click',()=>{homeMotion=!homeMotion;setMenuMotion(homeMotion);if(legacyBeachBackdrop){const scene=homeBackdrop?.scene;homeBackdrop?.dispose();homeBackdrop=mountHomeAnimatedBackdrop(document.body,{scene,reducedMotion:()=>!homeMotion});}render();});
 // The chosen line is the focused one; the pointer chooses by hovering.
 // (While Free Surf's break is being chosen its list waits: hovering leaves it, a click still plays.)
 host.querySelectorAll<HTMLElement>('.sm-item').forEach(item=>item.addEventListener('pointerenter',()=>{if(screen==='freesurf'&&mapStep==='break'&&item.closest('.sm-map-lower'))return;if(!(item as HTMLButtonElement).disabled)item.focus({preventScroll:true});}));
 host.querySelector<HTMLButtonElement>('#press-start')?.addEventListener('click',pressStart);
 if(screen==='start')host.querySelector('.sm-title')?.addEventListener('click',pressStart);
 host.querySelector<HTMLButtonElement>('#front-sound')!.onclick=()=>{musicOn=!musicOn;try{localStorage.setItem('breakwater-versus-muted',String(!musicOn));}catch{}music.setMuted(!musicOn);syncConfirmMute();if(musicOn)void music.unlock();render();};
 host.querySelector<HTMLButtonElement>('#front-next-track')?.addEventListener('click',()=>{music.next();syncFrontTrack();if(musicOn)void music.unlock();});
 host.querySelector<HTMLButtonElement>('#go-free')?.addEventListener('click',()=>{playConfirm('menu','go-free');go('freesurf');});
 host.querySelector<HTMLButtonElement>('#go-wotd')?.addEventListener('click',()=>{playConfirm('menu');go('wotd');});
 host.querySelector<HTMLButtonElement>('#wotd-paddle')?.addEventListener('click',()=>{playConfirm('freesurf','surf-here');surfWaveOfTheDay();});
 if(screen==='wotd'){void loadWotdBoard();const lock=host.querySelector<HTMLElement>('[data-wotd-lock]');if(lock)paintLock(lock,lockInfo(storage,breakItem(waveOfTheDay().breakId)));}
 host.querySelector<HTMLButtonElement>('#go-tour')?.addEventListener('click',()=>{playConfirm('menu','go-tour');choose(()=>{circuit='tour';go('tour');});});
 host.querySelector<HTMLButtonElement>('#change-surfer')?.addEventListener('click',()=>choose(()=>go('tour')));
 // The tour hub's next heat loads while the hub is up; SURF goes through the broadcast (stage-preload.ts).
 if(screen==='tour')stageAhead(hubHeat?.url,'tour');else unstage('tour');
 const heatLink=host.querySelector<HTMLAnchorElement>('#surf-heat'),heat=hubHeat;
 if(heatLink&&heat){if(hubLoop?.url!==heat.url){hubLoop={url:heat.url,loop:pickMenuLoop('sponsor')};preloadSlate(hubLoop.loop);}const loop=hubLoop.loop;
  heatLink.addEventListener('click',e=>{e.preventDefault();if(broadcast?.covered)return;playConfirm('menu');void launchStage(heat.url,loop,heat.label,heat.detail);});}
 // PADDLE OUT, a 2-minute run (timed-run.ts) or the Nominator (nominator.ts) at the same break: the same swell, board and surfer.
 const paddleOut=(play:FreeSurfPlay)=>{
  if(breakLocked(selected))return;
  stopMapFlight();playConfirm('freesurf',play==='run'?'run-here':play==='nominator'?'nominator-here':'surf-here');
  const venue=selected,where=`${STOPS[venue].name} · ${STOPS[venue].country}`;
  // The swell, then the surfer, then (on the same stage: select-boards.ts) the board for the swell.
  // (On today's swell at the break, marked, daily-forecast.ts.)
  const today=hasForecast(venue)?dailyForecast(venue).height:undefined;
  const pickSwell=(from?:number)=>waveHeightModal.start(where,height=>pickRider(height),from??today,today);
  const pickRider=(height:number)=>{
   const has=ownedBoards(storage),made=recommendedBoard(height),first:BoardId=has.has(made)?made:'shortboard',loop=pickMenuLoop('sponsor');
   // The location and wave are chosen: load the stage on the board made for the swell while the surfer and board are
   // picked (another board chosen, its stage loads behind the slate).
   stageAhead(stageUrl(venue,height,first,play),'freesurf');preloadSlate(loop);
   choose(board=>{const url=stageUrl(venue,height,board??first,play);stageAhead(url,'freesurf');carryFreeSurfConfirmTail();void launchStage(url,loop,where.toUpperCase(),`${play==='run'?'2-MINUTE RUN':play==='nominator'?'THE NOMINATOR':'FREE SURF'} · ${freeSurfHeightName(height)}`.toUpperCase());},{onCancel:()=>unstage('freesurf'),onLocked:()=>{void stinger();},quiver:{swell:height,has}});
  };
  pickSwell();
 };
 // (A line clicked from the map plays straight away, the list lit on it, so back from the swell lands on it.)
 host.querySelectorAll<HTMLButtonElement>('.sm-map-lower .sm-item').forEach(item=>item.addEventListener('focus',()=>{mapMode=item.id;}));
 const playHere=(id:string,play:FreeSurfPlay)=>host.querySelector<HTMLButtonElement>(`#${id}`)?.addEventListener('click',()=>{if(breakLocked(selected))return;mapMode=id;setMapStep('mode');paddleOut(play);});
 playHere('surf-here','free');playHere('run-here','run');playHere('nominator-here','nominator');
 host.querySelector<HTMLButtonElement>('#enter-challenger')?.addEventListener('click',()=>{circuit='challenger';go('tour');});
 // The ladder: a venue shows its tape when chosen (its stage loading behind, once the choice settles) and paddles out
 // when pressed; the gate's contest is entered fresh (a lost one starts over).
 host.querySelectorAll<HTMLElement>('[id^="tape-"]').forEach(item=>{
  const venue=item.id.slice(5) as LadderVenue;
  item.addEventListener('focus',()=>{showTape(venue);clearTimeout(ladderTimer);ladderTimer=window.setTimeout(()=>{if(document.activeElement===item&&!hubHeat)stageAhead(venueUrl(venue),'tour');},700);});
  item.addEventListener('click',e=>{e.preventDefault();if(broadcast?.covered)return;playConfirm('menu');launchVenue(venue);});
 });
 // A showdown gate (the RIPPER FINAL) paddles out at its venue with the tape, its waves counted in the water.
 host.querySelector<HTMLButtonElement>('#enter-showdown')?.addEventListener('click',()=>{
  if(broadcast?.covered)return;const tier=currentTier(readLadder(storage,player)),info=TIERS[tier],venue=info.gate.venue,best=localsBest();playConfirm('menu');
  void launchStage(gameplay(venue,{mode:'freesurf',height:String(info.height),board:ladderBoard(info.height),tape:venue,showdown:tier,[PRELOAD_PARAM]:'1'}),pickMenuLoop('sponsor'),`${STOPS[venue].name} · ${STOPS[venue].country}`.toUpperCase(),`${info.gate.label} · BEAT ${best.name.toUpperCase()}'S ${best.mark.toFixed(2)}`);
 });
 // A series' events: each shows its venue's tape when chosen; the series starts its next event.
 // (The series' current event's tape shows from the start; the primary line has none of its own.)
 if(screen==='tour'&&ladderDefaultTape&&host.querySelector('.sm-tape'))showTape(ladderDefaultTape);
 for(const id of ['#enter-qs-event','#surf-heat','#enter-gate'])host.querySelector<HTMLElement>(id)?.addEventListener('focus',()=>{if(ladderDefaultTape)showTape(ladderDefaultTape);});
 host.querySelector<HTMLButtonElement>('#enter-qs-event')?.addEventListener('click',()=>{
  const tier=currentTier(readLadder(storage,player)),circuit=GATE_CIRCUIT[tier],events=TIERS[tier].gate.events;if(!circuit||!events)return;
  const fresh=readCareer(storage,player,circuit);if(fresh.status!=='ready')return;
  const next=events.find(v=>!fresh.career.events.some(e=>e.breakId===v));
  // (Not before the stop's warm-up is done.)
  if(next&&!warmUp(readLadder(storage,player),next).ready)return;
  const event=next&&startTourEvent(fresh.career,next as BreakId,crypto.getRandomValues(new Uint32Array(1))[0]);
  if(!event||!writeCareer(storage,fresh.career)){notice='Could not save the event. Your goals have been kept.';render();return;}go('tour');
 });
 host.querySelector<HTMLButtonElement>('#enter-gate')?.addEventListener('click',()=>{
  const tier=currentTier(readLadder(storage,player)),circuit=GATE_CIRCUIT[tier];if(!circuit)return;
  // (A series runs again from its first event, entered from the hub; a contest starts straight away.)
  if(TIERS[tier].gate.kind==='series'){if(!writeCareer(storage,newCareer(player,new Date().getFullYear(),circuit))){notice='Could not save the series. Your goals have been kept.';render();return;}go('tour');return;}
  const fresh=newCareer(player,new Date().getFullYear(),circuit),event=startTourEvent(fresh,TIERS[tier].gate.venue as BreakId,crypto.getRandomValues(new Uint32Array(1))[0]);
  if(!event||!writeCareer(storage,fresh)){notice='Could not save the contest. Your goals have been kept.';render();return;}go('tour');
 });
 host.querySelector<HTMLButtonElement>('#enter-event')?.addEventListener('click',()=>{
  const fresh=readCareer(storage,player,circuit);if(fresh.status!=='ready')return;
  const event=startTourEvent(fresh.career,selected as BreakId,crypto.getRandomValues(new Uint32Array(1))[0]);
  if(!event||!writeCareer(storage,fresh.career)){notice='Could not save this event. Your existing progress has been kept.';render();return;}go('tour');
 });
 // (Free Surf: the map has the controls until a break is chosen; then the mode last on.)
 const first=screen==='freesurf'?mapStep==='mode'?`#${mapMode}`:'':screen==='start'?'#press-start':'.sm-list .sm-item:not(:disabled)';
 if(first)host.querySelector<HTMLElement>(first)?.focus({preventScroll:true});
}
function controls(){const selector=minimal(screen)?'.sm-list .sm-item:not(:disabled)':'button:not(:disabled),a[href]';return Array.from(host.querySelectorAll<HTMLElement>(selector)).filter(e=>e.getClientRects().length&&!e.closest('.sm-top')&&!e.classList.contains('sm-atlas-dest'));}
function navigate(direction:number){const all=controls(),i=all.indexOf(document.activeElement as HTMLElement);all[(i+direction+all.length)%all.length]?.focus({preventScroll:false});}
function back(){if(screen==='rankings')go('tour');else if(screen==='home')go('start');else if(screen!=='start')go('home');}
const keyboard=(e:KeyboardEvent)=>{if((e.target as HTMLElement|null)?.closest('select,input,textarea'))return;if(e.defaultPrevented||selection.active||waveHeightModal.active||boardModal.active||unlockCelebration.active)return;if(screen==='start'){if(!e.repeat&&!['Tab','Shift','Control','Alt','Meta','CapsLock'].includes(e.key)){e.preventDefault();pressStart();}return;}const directions:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(directions[e.key]){e.preventDefault();const [dx,dy]=directions[e.key];if(screen==='freesurf'){if(mapStep==='break')moveMapSelection(dx,dy);else if(dy)navigate(dy);}else navigate(dx!==0?(dx<0?-1:1):dy<0?-1:1);}else if(screen==='freesurf'&&['Enter',' ','Spacebar','x','X'].includes(e.key)){mapConfirm(e);}else if(e.key==='Escape'){e.preventDefault();mapBack();}};
/** × on Free Surf: chooses the break, then plays the mode on. (Another control holding the focus, the top's SOUND say,
 * keeps its own Enter; a held key never runs on into the next step.) */
function mapConfirm(e:KeyboardEvent){
 const active=document.activeElement as HTMLElement|null,mode=focusedMapMode();
 if(!(active===document.body||!active||active.classList.contains('sm-atlas-dest')||e.key.toLowerCase()==='x'||mode))return;
 e.preventDefault();if(e.repeat)return;
 mapPress();
}
function mapPress(){
 if(mapStep==='break'&&breakLocked(selected)){pressBuy(host,breakItem(selected));return;}
 if(mapStep==='break'){playConfirm('menu');setMapStep('mode');}
 else (focusedMapMode()??host.querySelector<HTMLButtonElement>(`#${mapMode}`))?.click();
}
/** ○: from Free Surf's modes back to its map (the same break), else back a screen. */
function mapBack(){if(screen==='freesurf'&&mapStep==='mode')setMapStep('break');else back();}
const unlock=()=>{if(!musicOn||selection.active)return;if(!music.status.playing)void music.unlock();if(screen==='freesurf'){void mapFlightCue.unlock();void mapArrivalCue.unlock();}};
const visibility=()=>{if(document.hidden)stopMapFlight();};
document.addEventListener('visibilitychange',visibility);
document.addEventListener('keydown',keyboard);document.addEventListener('pointerdown',unlock);document.addEventListener('keydown',unlock);
function tick(now:number){if(disposed)return;music.update({hidden:document.hidden||selection.active&&!menusShareMusic(),commentary:mapArrivalCue.status.playing,wipeout:false},now);syncFrontTrack();updateConfirmAudio();syncMapFlightAudio();if(!selection.active&&!unlockCelebration.active&&!document.hidden){const gamepad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected&&p.mapping==='standard');if(waveHeightModal.active){pad.reset();waveHeightModal.update(gamepad??undefined,now);frame=requestAnimationFrame(tick);return;}if(boardModal.active){pad.reset();boardModal.update(gamepad??undefined,now);frame=requestAnimationFrame(tick);return;}const intent=pad.read(gamepad??undefined,now);if(screen==='start'){if(intent.confirm||intent.back)pressStart();frame=requestAnimationFrame(tick);return;}if(intent.dx||intent.dy){if(screen==='freesurf'){if(mapStep==='break')moveMapSelection(intent.dx,intent.dy);else if(intent.dy)navigate(intent.dy);}else navigate(intent.dx||intent.dy);}if(intent.confirm){unlock();if(screen==='freesurf')mapPress();else (document.activeElement as HTMLElement)?.click();}if(intent.back)mapBack();}else pad.reset();frame=requestAnimationFrame(tick);}
// Dev only: the locks from the console. __punxUnlocks.all() / .fresh() (a new player's) / .earned() / .save() set the
// view (the same as ?unlocks=all|new|earned|save); .grant(item) / .revoke(item) stand in for a store ('break:pipeline',
// 'board:gun', 'surfer:gaz-feral'); .state() shows the record.
if(import.meta.env.DEV){
 const view=(v?:string)=>{try{if(v)localStorage.setItem(OVERRIDE_KEY,v);else localStorage.removeItem(OVERRIDE_KEY);}catch{}render();return v??'save';};
 (window as Window&{__punxUnlocks?:unknown}).__punxUnlocks={all:()=>view('all'),fresh:()=>view('new'),earned:()=>view('earned'),save:()=>view(),
  grant:(item:OwnItem)=>{const ok=grantPurchase(storage,item);render();return ok;},
  // .celebrate('break:pipeline','surfer:gaz-feral') shows the unlock popup for anything, without changing the save.
  celebrate:(...items:OwnItem[])=>unlockCelebration.show(items.length?items:['break:pipeline','board:gun','surfer:gaz-feral'],storage),revoke:(item:OwnItem)=>{const ok=revokePurchase(storage,item);render();return ok;},
  state:()=>({view:readOverride(storage)??'save',record:readOwnership(storage),owned:[...ownedItems(storage)],locked:ALL_ITEMS.filter(i=>!ownedItems(storage).has(i)).map(i=>lockInfo(storage,i)),progress:readProgress(storage)})};
}
render();frame=requestAnimationFrame(tick);
void loadWorldPolygons().then(polygons=>{
 if(disposed)return;
 worldPolygons=polygons;freeSurfMap?.setLand(polygons);
}).catch(()=>{/* The map keeps its destinations and grid; only the land is missing. */});
function dispose(){customMenuCue.stop();disposed=true;hueyTag.dispose();unlockCelebration.dispose();waveHeightModal.dispose();boardModal.dispose();stopMapFlight();mapFlightCue.dispose();mapArrivalCue.dispose();document.removeEventListener('visibilitychange',visibility);cancelAnimationFrame(frame);selection.dispose();music.dispose();menuConfirmCue.dispose();freeSurfConfirmCue.dispose();freeSurfPreview?.dispose();freeSurfPreview=undefined;menuLoop?.dispose();menuLoop=undefined;homeBackdrop?.dispose();homeBackdrop=undefined;media.remove();freeSurfMap?.dispose();document.removeEventListener('keydown',keyboard);document.removeEventListener('keydown',unlock);document.removeEventListener('pointerdown',unlock);}
window.addEventListener('pagehide',dispose,{once:true});if(import.meta.hot)import.meta.hot.dispose(dispose);
