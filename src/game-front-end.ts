import {initialBreakRecord} from './initial-breaks';
import {assignmentFor,createAssignedCues} from './audio-allocations';
import {BREAK_IDS,TOUR_BREAK_IDS,type BreakId} from './break-profile';
import {loadWorldPolygons} from './tour-globe-data';
import {createPlayerSelect} from './player-select';
import {createSelectPadInput} from './player-select-input';
import {createFreeSurfHeightModal} from './free-surf-height-modal';
import {readSelectedSurfer,saveSelectedSurfer,surferProfile,isSurferId,type SurferId} from './surf-roster';
import {readCareer,writeCareer,startTourEvent,nextPlayerMatch,eventPlacings,seasonStandings,liveRankings,EVENT_POINTS,tourStatus,type CareerStorage} from './tour-career';
import {liveRankingsMarkup} from './live-rankings';
import {createMainMenuAudio} from './main-menu-audio';
import {createBarrelAudio} from './barrel-audio';
import {createMapFlightAudio} from './map-flight-audio';
import {createMapArrivalAudio} from './map-arrival-audio';
import {ARCADE_AUDIO,ARCADE_CONFIRM_HANDOFF_KEY} from './arcade-audio';
import {KANZUKI_BEACH_MUSIC,MAIN_MENU_MUSIC} from './extra-audio';
import {ATLAS_AERIAL_PLATE_URLS} from './atlas-aerial';
import {CHART_H,CHART_W,DESTINATION_KANA,chartLandSvg,chartPoint,flightPath,spreadChartPoints} from './free-surf-chart';
import {moveFreeSurfMapSelection} from './free-surf-map-input';
import {mountFreeSurfAtlasPreview,type FreeSurfAtlasPreviewHandle} from './free-surf-atlas-preview';
import {mountHomeAnimatedBackdrop,type HomeAnimatedBackdropHandle} from './home-animated-backdrop';
import {menuMotionEnabled,mountMenuLoopBackdrop,pickMenuLoop,setMenuMotion,type MenuLoopHandle,type MenuLoopSet} from './menu-loop-backdrop';
import './menu-loop-backdrop.css';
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
let screen=query.get('screen')==='freesurf'?'freesurf':query.get('screen')==='tour'?'tour':query.get('screen')==='rankings'?'rankings':query.get('screen')==='start'||!query.has('screen')&&!titleSeen?'start':'home';
/** Screens in the menus' minimal type system (front-menus.css), drawn into their loops. */
const minimal=(name:string)=>name==='start'||name==='home'||name==='tour'||name==='rankings'||name==='freesurf';
// Arrived from a World Tour heat's result: the rankings lead on to the tour hub.
const afterHeat=query.get('after')==='heat';
let circuit:'tour'|'challenger'=query.get('circuit')==='challenger'?'challenger':'tour',selected:FreeVenue='cloudbreak',chartLandUrl='',notice='',disposed=false;
const storage:CareerStorage|undefined=(()=>{try{return localStorage;}catch{return undefined;}})();
const customMenuCue=createAssignedCues();
const menuTheme=MAIN_MENU_MUSIC;
const freeSurfTheme=[{url:ARCADE_AUDIO.freeSurfTheme,title:"Street Fighter · Guile's Theme"},...KANZUKI_BEACH_MUSIC] as const;
const menuConfirmCue=createBarrelAudio(ARCADE_AUDIO.menuConfirm,{volume:.42});
const freeSurfConfirmCue=createBarrelAudio(ARCADE_AUDIO.freeSurfConfirm,{volume:.38});
const mapFlightCue=createMapFlightAudio(),mapArrivalCue=createMapArrivalAudio();
const selection=createPlayerSelect(()=>true,freeSurfConfirmCue,()=>freeSurfConfirmActive,()=>playConfirm('freesurf')),pad=createSelectPadInput(),media=document.createElement('audio'),music=createMainMenuAudio(media,menuTheme);
media.id='front-menu-music';media.hidden=true;media.dataset.audioRole='main-menu-or-free-surf-theme';media.dataset.audioSource=ARCADE_AUDIO.mainMenuTheme;document.body.append(media);music.setVolume(.26);
let musicOn=(()=>{try{return localStorage.getItem('breakwater-versus-muted')!=='true';}catch{return true;}})(),frame=0,menuConfirmActive=false,menuConfirmStarts=0,freeSurfConfirmActive=false,freeSurfConfirmStarts=0,homeBackdrop:HomeAnimatedBackdropHandle|undefined;
const waveHeightModal=createFreeSurfHeightModal();
let renderedScreen:string|undefined;
// Background loops play unless the player paused them on home (remembered).
let homeMotion=menuMotionEnabled(),freeSurfPreview:FreeSurfAtlasPreviewHandle|undefined,mapFlight:Animation|undefined,mapTrail:Animation|undefined;
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const freeSurfAerialPlate=(id:FreeVenue)=>id==='wave-pool'?'/assets/atlas/wave-pool-california-satellite-v1.png':id==='snapper'?'/assets/atlas/snapper-aerial-calm-v1.png':ATLAS_AERIAL_PLATE_URLS[id];
// Free Surf's chart: Pacific-centred over the surf belt, destinations nudged apart where they share a spot.
const chartPoints=spreadChartPoints(FREE_VENUES.map(id=>chartPoint(STOPS[id].lon,STOPS[id].lat)));
const chartAt=(id:FreeVenue)=>chartPoints[FREE_VENUES.indexOf(id)];
const freeSurfMapPoints:readonly [number,number][]=chartPoints;
const homeLink='/?screen=home';
const hubLink=()=>`/?screen=tour&surferId=${player}&circuit=${circuit}`;
const rankingsLink=()=>`/?screen=rankings&surferId=${player}&circuit=${circuit}`;
const resultsLink=(eventId?:string)=>`/results/${eventId?'event/':''}?surferId=${player}&circuit=${circuit}${eventId?`&eventId=${eventId}`:''}`;
const gameplay=(id:FreeVenue,extra:Record<string,string>)=>`/?${new URLSearchParams({graphics:'4',character:'legacy',look:'r186',water:'1',...(id==='wave-pool'?{venue:'wave-pool'}:{break:id}),seed:'1',start:'0',surferId:player,...extra})}`;
function activeTheme(){return screen==='freesurf'?freeSurfTheme:menuTheme;}
function syncFrontTrack(){const tracks=activeTheme(),status=music.status,current={title:status.title,url:status.url},label=host.querySelector<HTMLElement>('#front-track-title'),next=host.querySelector<HTMLButtonElement>('#front-next-track');if(label&&label.textContent!==current.title)label.textContent=current.title;if(next)next.setAttribute('aria-label',`Next menu track. Current track: ${current.title}`);media.dataset.audioSource=current.url;media.dataset.audioTrackTitle=current.title;}
function syncTheme(){try{musicOn=localStorage.getItem('breakwater-versus-muted')!=='true';}catch{}const tracks=activeTheme();music.setTracks(tracks,screen==='freesurf'?'screen:free-surf':screen==='tour'||screen==='rankings'?'screen:tour-menu':screen==='start'&&assignmentFor('screen:title')?'screen:title':'screen:main-menu');music.setMuted(!musicOn);syncConfirmMute();media.dataset.audioSource=tracks[0].url;media.dataset.audioTrackTitle=tracks[0].title;}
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
let menuLoop:MenuLoopHandle|undefined,menuLoopSet:MenuLoopSet|undefined,menuLoopSelectWatch:MutationObserver|undefined;
function syncHomeBackdrop(){
 if(legacyBeachBackdrop){
  if(screen==='home'||screen==='rankings'){
   if(!homeBackdrop)homeBackdrop=mountHomeAnimatedBackdrop(document.body,{reducedMotion:()=>!homeMotion});
  }else if(homeBackdrop){homeBackdrop.dispose();homeBackdrop=undefined;}
  return;
 }
 const set:MenuLoopSet|undefined=screen==='start'?'title':screen==='home'?'home':screen==='rankings'?'rankings':screen==='tour'?'tour':screen==='freesurf'?'freesurf':undefined;
 if(!set){menuLoopSelectWatch?.disconnect();menuLoop?.dispose();menuLoop=undefined;menuLoopSet=undefined;return;}
 if(set!==menuLoopSet){
  menuLoopSet=set;const id=pickMenuLoop(set);
  if(menuLoop)menuLoop.show(id);else{
   // Hold the loop while the surfer select (its own 3D preview) is open.
   const selecting=()=>Boolean(document.querySelector('dialog.player-select[open]'));
   menuLoop=mountMenuLoopBackdrop(document.body,{loop:id,reducedMotion:()=>!homeMotion||selecting(),type:{root:host}});
   menuLoopSelectWatch??=new MutationObserver(()=>menuLoop?.refresh());
   menuLoopSelectWatch.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  }
 }
 menuLoop!.setScrim(set==='home'||set==='title'?'none':'soft');menuLoop!.refresh();
}
function go(next:string){screen=next;notice='';const url=new URL(location.href);url.searchParams.set('screen',next);url.searchParams.set('surferId',player);url.searchParams.set('circuit',circuit);history.replaceState(null,'',url);render();}
function choose(done:()=>void){stopMapFlight();const returnScreen=screen;music.update({hidden:true,commentary:false,wipeout:false},performance.now());selection.start(player,selected==='wave-pool'?'cloudbreak':selected,id=>{player=id;saveSelectedSurfer(id);done();},()=>{screen=returnScreen;render();},selected==='wave-pool'?'Wave Pool · California':undefined,screen==='freesurf'?'freesurf':'tour');}
/** The minimal screens' corners: a way back (top left), music and motion (top right), prompts (bottom). */
function smTop(back?:{href:string;label:string}){
 return `<header class="sm-top">${back?`<a class="sm-chip sm-back" href="${back.href}">← ${esc(back.label)}</a>`:''}<span class="sm-spacer"></span><span class="sm-chip sm-track sm-hide-narrow" id="front-track-title" aria-live="polite">♪ ${esc(music.status.title)}</span><button class="sm-chip sm-hide-narrow" id="front-next-track" aria-label="Next menu track. Current track: ${esc(music.status.title)}">NEXT TRACK</button><button class="sm-chip" id="front-sound" aria-label="${musicOn?'Mute':'Enable'} menu music">${musicOn?'SOUND ON':'SOUND OFF'}</button>${screen==='home'?`<button class="sm-chip" id="home-motion" aria-pressed="${homeMotion}">${homeMotion?'PAUSE BACKGROUND':'PLAY BACKGROUND'}</button>`:''}</header>`;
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
const smBrand=(title:string,kana:string)=>`<div class="sm-brand"><span class="sm-logo" data-gl="deep">${esc(title)}</span><span class="sm-kana" data-gl="deep">${kana}</span></div>`;
function pressStart(){
 if(screen!=='start')return;
 try{sessionStorage.setItem(TITLE_SEEN_KEY,'1');}catch{}
 unlock();playConfirm('menu','press-start');go('home');
}
const destinationMeta=(id:FreeVenue)=>`${String(FREE_VENUES.indexOf(id)+1).padStart(2,'0')} / ${FREE_VENUES.length}  ·  ${STOPS[id].country.toUpperCase()}  ·  ${STOPS[id].tag}`;
function updateMapPreview(id:FreeVenue=selected){
 const stop=STOPS[id],chart=host.querySelector<HTMLElement>('.sm-chart');
 if(!chart)return;
 chart.querySelectorAll<HTMLButtonElement>('.sm-dest').forEach(button=>{const active=button.dataset.stop===id;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});
 const text=(selector:string,value:string)=>{const el=host.querySelector<HTMLElement>(selector);if(el&&el.textContent!==value)el.textContent=value;};
 text('[data-dest-meta]',destinationMeta(id));text('[data-dest-name]',stop.name.toUpperCase());text('[data-dest-kana]',DESTINATION_KANA[id]??'');text('[data-dest-words]',`“${JUDGES_WORDS[id]}”`);
 const image=host.querySelector<HTMLImageElement>('[data-map-preview-image]');if(image){image.src=freeSurfAerialPlate(id);image.alt=`${stop.name} aerial view`;}
 freeSurfPreview?.setDestination(id);
}
function stopMapFlight(){
 mapFlight?.cancel();mapFlight=undefined;mapTrail?.cancel();mapTrail=undefined;mapFlightCue.stop();mapArrivalCue.stop();
 const plane=host.querySelector<HTMLElement>('.sm-plane');if(plane)plane.dataset.state='idle';
 host.querySelector('.sm-route')?.classList.remove('is-flying');
}
function syncMapFlightAudio(){
 const status=mapFlightCue.status,arrival=mapArrivalCue.status;
 Object.assign(document.documentElement.dataset,{mapFlightAudio:status.playing?'playing':status.pending?'pending':'off',mapFlightAudioReady:String(status.ready),mapFlightAudioStarts:String(status.starts),mapFlightAudioDurationMs:String(status.durationMs),mapFlightAudioRemainingMs:String(status.remainingMs),mapFlightAudioRate:status.rate.toFixed(4),mapFlightAudioAsset:status.variantUrl,mapFlightAudioError:status.error,mapArrivalAudio:arrival.playing?'playing':arrival.pending?'pending':'off',mapArrivalAudioDestination:arrival.destination,mapArrivalAudioLastDestination:arrival.lastDestination,mapArrivalAudioStarts:String(arrival.starts),mapArrivalAudioError:arrival.error});
}
/** The plane flies an arc across the chart from the last destination to the new one, drawing its dashed
 * trail behind it, above the water the chart lies in (its shadow falls on the chart). A new pick mid-flight
 * redirects it from where it is. It flies whenever the menu backgrounds move (PAUSE BACKGROUND stills it). */
function animateMapFlight(from:FreeVenue,to:FreeVenue){
 if(from===to)return;
 void mapArrivalCue.prepare(to);
 if(!homeMotion){mapArrivalCue.arrive(to);return;}
 const chart=host.querySelector<HTMLElement>('.sm-chart'),plane=chart?.querySelector<HTMLElement>('.sm-plane'),route=chart?.querySelector<SVGSVGElement>('.sm-route');
 if(!chart||!plane||!route)return;
 const bounds=chart.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
 let start=chartAt(from);
 if(mapFlight?.playState==='running'){const r=plane.getBoundingClientRect();start=[(r.left+r.width/2-bounds.left)/bounds.width*CHART_W,(r.top+r.height/2-bounds.top)/bounds.height*CHART_H];}
 mapFlight?.cancel();mapTrail?.cancel();
 const path=flightPath(start,chartAt(to)),px=path.length/CHART_W*bounds.width;
 const duration=Math.min(3000,Math.max(1440,px*3));
 const frames=path.points.map(p=>({offset:p.t,left:`${p.x/CHART_W*100}%`,top:`${p.y/CHART_H*100}%`,transform:`translate(-50%,-50%) rotate(${p.heading}deg)`,opacity:p.t<.06?p.t/.06:p.t>.9?(1-p.t)/.1:1}));
 const trail=route.querySelector<SVGPathElement>('.sm-trail'),reveal=route.querySelector<SVGPathElement>('.sm-trail-reveal');
 if(trail&&reveal){
  trail.setAttribute('d',path.d);reveal.setAttribute('d',path.d);
  const length=reveal.getTotalLength();reveal.style.strokeDasharray=`${length} ${length}`;
  route.classList.add('is-flying');
  mapTrail=reveal.animate([{strokeDashoffset:length},{strokeDashoffset:0}],{duration,easing:'cubic-bezier(.3,.05,.3,1)',fill:'forwards'});
 }
 plane.dataset.from=from;plane.dataset.to=to;plane.dataset.state='flying';plane.dataset.durationMs=String(Math.round(duration));
 const startedAt=performance.now();
 const animation=plane.animate(frames,{duration,easing:'cubic-bezier(.3,.05,.3,1)'});
 mapFlight=animation;
 void mapFlightCue.play(duration,startedAt);
 void animation.finished.then(()=>{if(mapFlight===animation){plane.dataset.state='arrived';mapFlight=undefined;mapFlightCue.stop();mapArrivalCue.arrive(to);
  // The trail lingers a moment, then fades.
  window.setTimeout(()=>{if(!mapFlight)route.classList.remove('is-flying');},1400);}}).catch(()=>{});
}
function selectMapDestination(id:FreeVenue,focus=true){
 if(!FREE_VENUES.includes(id))return;
 const previous=selected;selected=id;updateMapPreview(id);animateMapFlight(previous,id);
 if(focus)host.querySelector<HTMLButtonElement>(`.sm-dest[data-stop="${id}"]`)?.focus({preventScroll:true});
}
function moveMapSelection(dx:number,dy:number){
 const index=FREE_VENUES.indexOf(selected),next=moveFreeSurfMapSelection(index,{dx,dy},freeSurfMapPoints);
 if(next>=0&&next!==index)selectMapDestination(FREE_VENUES[next]);
}
const PLANE_PATH='M16 2c1.1 0 1.8 1.2 1.8 2.7v7.6L29 19.4v3l-11.2-3.6v6l3.6 2.8V30L16 28.1 10.6 30v-2.4l3.6-2.8v-6L3 22.4v-3l11.2-7.1V4.7C14.2 3.2 14.9 2 16 2Z';
/** The chart (under the water), its destinations, the plane and its trail; below, the chosen destination. */
function chart(){
 const stop=STOPS[selected];
 const dests=FREE_VENUES.map(id=>{const [x,y]=chartAt(id),s=STOPS[id];return `<button class="sm-dest${id===selected?' selected':''}" data-stop="${id}" style="left:${(x/CHART_W*100).toFixed(2)}%;top:${(y/CHART_H*100).toFixed(2)}%" aria-label="${esc(s.name)}, ${esc(s.country)}" aria-pressed="${id===selected}"><i class="sm-dest-dot" data-gl-rect></i><i class="sm-tick n" data-gl-rect></i><i class="sm-tick s" data-gl-rect></i><i class="sm-tick e" data-gl-rect></i><i class="sm-tick w" data-gl-rect></i><span class="sm-dest-name" data-gl>${esc(s.name.toUpperCase())}</span></button>`;}).join('');
 return `<div class="sm-chart" role="group" aria-label="Chart of ${FREE_VENUES.length} Free Surf destinations"><img class="sm-chart-land" data-gl-img="deep" alt=""${chartLandUrl?` src="${chartLandUrl}"`:''}><svg class="sm-route" viewBox="0 0 ${CHART_W} ${CHART_H}" preserveAspectRatio="none" aria-hidden="true"><defs><mask id="sm-trail-mask" maskUnits="userSpaceOnUse" x="-50" y="-50" width="${CHART_W+100}" height="${CHART_H+100}"><path class="sm-trail-reveal"/></mask></defs><path class="sm-trail" mask="url(#sm-trail-mask)"/></svg>${dests}<div class="sm-plane" aria-hidden="true" data-state="idle"><svg viewBox="0 0 32 32"><path d="${PLANE_PATH}"/></svg></div></div>`
  +`<div class="sm-dest-info" aria-live="polite" aria-atomic="true"><figure class="sm-aerial map-preview" data-selected-stop="${selected}"><div class="map-preview-screen"><img class="map-preview-fallback" data-map-preview-image src="${freeSurfAerialPlate(selected)}" alt="${esc(stop.name)} aerial view"></div><figcaption>AERIAL</figcaption></figure>`
  +`<div class="sm-dest-copy"><span class="sm-eyebrow" data-gl data-dest-meta>${destinationMeta(selected)}</span><span class="sm-dest-title" data-gl="deep" data-dest-name>${esc(stop.name.toUpperCase())}</span><span class="sm-kana" data-gl="deep" data-dest-kana>${DESTINATION_KANA[selected]??''}</span><span class="sm-quote-label">THE JUDGES</span><p class="sm-copy" data-dest-words>“${esc(JUDGES_WORDS[selected])}”</p><nav class="sm-list" aria-label="Free surf">${smItem({id:'surf-here',label:'PADDLE OUT',desc:'CHOOSE YOUR WAVE HEIGHT'})}</nav></div></div>`;
}
function render(){
 stopMapFlight();
 freeSurfPreview?.dispose();freeSurfPreview=undefined;
 syncTheme();
 syncHomeBackdrop();
 document.title=screen==='start'||screen==='home'?'Wave Warriors — Arcade Surfing':screen==='freesurf'?'Wave Warriors — Free Surf':screen==='rankings'?'Wave Warriors — Live Rankings':'Wave Warriors — World Tour';
 host.className=`game-front screen-${screen}${minimal(screen)?' sm':''}`;host.dataset.mapMotion=homeMotion?'full':'reduced';
 host.dataset.mapIntro=screen!==renderedScreen?'enter':'settled';renderedScreen=screen;
 const s=STOPS[selected];
 let content='';
 if(screen==='start'){
  content=`${smTop()}<section class="sm-screen sm-title">${smBrand('WAVE WARRIORS','ウェーブ・ウォリアーズ')}<button class="sm-start" id="press-start" aria-label="Press start"><span data-gl>PRESS START BUTTON</span><span data-gl>スタートボタンを押してください</span></button><span class="sm-legal">© 2026 BREAKWATER</span></section>${smFoot('<span class="sm-chip">×  START</span>')}`;
 }else if(screen==='home'){
  content=`${smTop()}<section class="sm-screen sm-home">${smBrand('WAVE WARRIORS','ウェーブ・ウォリアーズ')}<nav class="sm-list" aria-label="Main menu">${smItem({id:'go-tour',label:'WORLD TOUR',jp:'ワールドツアー',desc:'EIGHT SURFERS · THREE LIVES'})}${smItem({id:'go-free',label:'FREE SURF',jp:'フリーサーフ',desc:'PICK A BREAK · DRAW YOUR LINE'})}${smItem({href:'/settings/audio/',label:'SETTINGS',jp:'設定',desc:'MUSIC · SOUND EFFECTS'})}</nav></section>${smFoot()}`;
 }else if(screen==='rankings'){
  const c=readCareer(storage,player,circuit).career;
  content=`${smTop({href:hubLink(),label:circuit==='challenger'?'CHALLENGER SERIES':'WORLD TOUR'})}<section class="sm-screen sm-rankings">${smBrand('LIVE RANKINGS','ライブランキング')}<span class="sm-eyebrow" data-gl>${circuit==='challenger'?'CHALLENGER SERIES':'CHAMPIONSHIP TOUR'}</span>${liveRankingsMarkup(liveRankings(c),{title:circuit==='challenger'?'CHALLENGER SERIES':'CHAMPIONSHIP TOUR',player})}${afterHeat?`<nav class="sm-list" aria-label="Continue">${smItem({href:hubLink(),label:'CONTINUE',desc:'BACK TO THE TOUR'})}</nav>`:''}</section>${smFoot()}`;
 }else if(screen==='freesurf'){
  content=`${smTop({href:homeLink,label:'MAIN MENU'})}<section class="sm-screen sm-map">${smBrand('FREE SURF','フリーサーフ')}${chart()}</section>${smFoot('<span class="sm-chip">↕↔  CHOOSE A BREAK</span><span class="sm-chip">×  PADDLE OUT</span><span class="sm-chip">○  BACK</span>')}`;
 }else{
  const loaded=readCareer(storage,player,circuit),c=loaded.career,state=tourStatus(c),rows=seasonStandings(c),own=rows.find(r=>r.id===player)!,surfer=surferProfile(player);
  const active=c.events.find(e=>!e.complete),last=c.events.at(-1),next=TOUR_BREAK_IDS.find(id=>!c.events.some(e=>e.breakId===id)),event=active??last,match=active&&nextPlayerMatch(active,player),place=last?.complete?eventPlacings(last)[player]:undefined;
  const relegated=circuit==='tour'&&state.lives===0,allDone=!next&&!active,round=['QUARTERFINAL','SEMIFINAL','FINAL'];
  selected=active?.breakId??next??last?.breakId??'cloudbreak';
  const heading=relegated?'OFF TOUR':allDone?'SEASON COMPLETE':match?round[match.round]:'NEXT STOP';
  const stop=STOPS[selected],rival=match?surferProfile(match.surfers.find(id=>id!==player)!).name:'';
  const eyebrow=relegated?'THREE ELIMINATIONS · RELEGATED':circuit==='challenger'?'CHALLENGER SERIES':`EVENT ${Math.min(TOUR_BREAK_IDS.length,c.events.filter(e=>e.complete).length+1)} / ${TOUR_BREAK_IDS.length}`;
  const sub=relegated?'THE COMEBACK STARTS HERE':allDone?own.rank===1?'WORLD TOUR CHAMPION':`SEASON RANK #${own.rank}`:`${stop.name} · ${stop.country}`.toUpperCase();
  const copy=relegated?'Your three lives are gone. Rebuild against the learner field in the Challenger Series.':allDone?'All stops are in the books. Your results and ranking are saved.':match?`Beat ${esc(rival)} to ${match.round===2?'win the event':'advance'}. Best two waves count.`:circuit==='challenger'?'Same breaks. A learner field. Less pressure, more room to improve.':'Win your quarterfinal, semifinal and final. A title earns 1,000 points.';
  const primary=relegated?smItem({id:'enter-challenger',label:'ENTER CHALLENGER SERIES',desc:'A LEARNER FIELD · NO TOUR LIVES'})
   :allDone?smItem({href:resultsLink(),label:'FINAL STANDINGS',desc:'YOUR SEASON IN FULL'})
   :match?smItem({href:gameplay(active!.breakId,{mode:'tour',circuit,eventId:active!.id,matchId:match.id}),label:match.attempt?'REPLAY TIED HEAT':'SURF '+round[match.round],desc:`VERSUS ${rival.toUpperCase()}`})
   :smItem({id:'enter-event',label:`ENTER ${stop.name.toUpperCase()}`,desc:'QUARTERFINAL · SEMIFINAL · FINAL',disabled:loaded.status!=='ready'});
  const items=[primary,event?smItem({href:resultsLink(event.id),label:'EVENT DRAW'}):'',smItem({href:rankingsLink(),label:'LIVE RANKINGS'}),smItem({href:resultsLink(),label:'RANKINGS & RESULTS'}),smItem({id:'change-surfer',label:'CHANGE SURFER',desc:surfer.name.toUpperCase()})].join('');
  // (Every line here is single-line type, drawn into the scene with its soft shade: the hub sits over bright loops.)
  const stat=(label:string,value:string,note='')=>`<div><dt data-gl>${label}</dt><dd><span data-gl>${value}</span>${note?`<small data-gl>${note}</small>`:''}</dd></div>`;
  const stats=(circuit==='tour'?`<div><dt data-gl>TOUR LIVES</dt><dd aria-label="${state.lives} of 3 tour lives remaining"><span class="sm-lives" data-gl>${[0,1,2].map(i=>i<state.lives?'◆':'◇').join('')}</span></dd></div>`:stat('FIELD','LEARNERS'))
   +stat(`${circuit==='tour'?'TOUR':'SERIES'} POINTS`,own.points.toLocaleString())+stat('RANK',own.rank?`#${own.rank}`:'—','/ 8')
   +(place?stat(`LAST EVENT · ${STOPS[last!.breakId].name.toUpperCase()}`,place===1?'WIN':`#${place}`,`+${EVENT_POINTS[place]}${place!==1&&circuit==='tour'?' · −1 LIFE':''}`):'');
  const stops=TOUR_BREAK_IDS.map((id,i)=>{const e=c.events.find(e=>e.breakId===id),p=e?.complete?eventPlacings(e)[player]:undefined;return `<li class="${active?.breakId===id||!active&&next===id?'current':''} ${e?.complete?'done':''}"><span data-gl>${String(i+1).padStart(2,'0')}</span><b><i class="sm-stop-mark" data-gl-rect></i><em data-gl>${STOPS[id].name.toUpperCase()}</em></b><small data-gl>${p?`#${p} · ${EVENT_POINTS[p]} PTS`:e?'IN PROGRESS':relegated?'TOUR LOCKED':id===next?'UP NEXT':'ON THE HORIZON'}</small></li>`;}).join('');
  const notes=notice||loaded.status!=='ready'?`<p class="sm-notice" role="status">${esc(notice||(loaded.status==='damaged'?'This save needs repair and has been left untouched. Choose another surfer or Free Surf.':'Browser saving is unavailable. Free Surf is still available.'))}</p>`:'';
  content=`${smTop({href:homeLink,label:'MAIN MENU'})}<section class="sm-screen sm-hub">${smBrand(circuit==='challenger'?'CHALLENGER SERIES':'WORLD TOUR',circuit==='challenger'?'チャレンジャーシリーズ':'ワールドツアー')}<div class="sm-hub-head"><span class="sm-eyebrow" data-gl>${eyebrow}</span><span class="sm-heading" data-gl>${heading}</span><span class="sm-sub" data-gl>${esc(sub)}</span><p class="sm-copy">${copy}</p>${notes}</div><nav class="sm-list is-compact" aria-label="Tour">${items}</nav><dl class="sm-stats">${stats}</dl><ol class="sm-stops">${stops}</ol><p class="sm-rule-line"><span data-gl>${circuit==='tour'?'3 LIVES · 6 EVENTS · 8 SURFERS':'6 EVENTS · LEARNER OPPONENTS · SEPARATE SERIES STANDINGS'}  ·  1ST 1,000 · 2ND 400 · 3RD 250 · 4TH 200 · 5TH 150 · 6TH 120 · 7TH 90 · 8TH 60</span></p></section>${smFoot()}`;
 }
 host.innerHTML=content;
 if(screen==='freesurf'){
  const preview=host.querySelector<HTMLElement>('.sm-aerial');if(preview)freeSurfPreview=mountFreeSurfAtlasPreview(preview,selected);
 }
 syncFrontTrack();
 host.querySelector<HTMLButtonElement>('#home-motion')?.addEventListener('click',()=>{homeMotion=!homeMotion;setMenuMotion(homeMotion);if(legacyBeachBackdrop){const scene=homeBackdrop?.scene;homeBackdrop?.dispose();homeBackdrop=mountHomeAnimatedBackdrop(document.body,{scene,reducedMotion:()=>!homeMotion});}render();});
 // The chosen line is the focused one; the pointer chooses by hovering.
 host.querySelectorAll<HTMLElement>('.sm-item').forEach(item=>item.addEventListener('pointerenter',()=>{if(!(item as HTMLButtonElement).disabled)item.focus({preventScroll:true});}));
 host.querySelector<HTMLButtonElement>('#press-start')?.addEventListener('click',pressStart);
 if(screen==='start')host.querySelector('.sm-title')?.addEventListener('click',pressStart);
 host.querySelector<HTMLButtonElement>('#front-sound')!.onclick=()=>{musicOn=!musicOn;try{localStorage.setItem('breakwater-versus-muted',String(!musicOn));}catch{}music.setMuted(!musicOn);syncConfirmMute();if(musicOn)void music.unlock();render();};
 host.querySelector<HTMLButtonElement>('#front-next-track')?.addEventListener('click',()=>{music.next();syncFrontTrack();if(musicOn)void music.unlock();});
 host.querySelector<HTMLButtonElement>('#go-free')?.addEventListener('click',()=>{playConfirm('menu','go-free');go('freesurf');});
 host.querySelector<HTMLButtonElement>('#go-tour')?.addEventListener('click',()=>{playConfirm('menu','go-tour');choose(()=>{circuit='tour';go('tour');});});
 host.querySelector<HTMLButtonElement>('#change-surfer')?.addEventListener('click',()=>choose(()=>go('tour')));
 host.querySelector<HTMLButtonElement>('#surf-here')?.addEventListener('click',()=>{
  stopMapFlight();playConfirm('freesurf','surf-here');
  waveHeightModal.start(`${STOPS[selected].name} · ${STOPS[selected].country}`,height=>{
   playConfirm('freesurf','surf-here');choose(()=>{carryFreeSurfConfirmTail();location.href=gameplay(selected,{mode:'freesurf',height:String(height)});});
  });
 });
 host.querySelector<HTMLButtonElement>('#enter-challenger')?.addEventListener('click',()=>{circuit='challenger';go('tour');});
 host.querySelector<HTMLButtonElement>('#enter-event')?.addEventListener('click',()=>{
  const fresh=readCareer(storage,player,circuit);if(fresh.status!=='ready')return;
  const event=startTourEvent(fresh.career,selected as BreakId,crypto.getRandomValues(new Uint32Array(1))[0]);
  if(!event||!writeCareer(storage,fresh.career)){notice='Could not save this event. Your existing progress has been kept.';render();return;}go('tour');
 });
 host.querySelectorAll<HTMLButtonElement>('.sm-dest').forEach(button=>button.onclick=()=>selectMapDestination(button.dataset.stop as FreeVenue));
 host.querySelector<HTMLElement>(screen==='freesurf'?'#surf-here':screen==='start'?'#press-start':'.sm-list .sm-item:not(:disabled)')?.focus({preventScroll:true});
}
function controls(){const selector=minimal(screen)?'.sm-list .sm-item:not(:disabled)':'button:not(:disabled),a[href]';return Array.from(host.querySelectorAll<HTMLElement>(selector)).filter(e=>e.getClientRects().length&&!e.closest('.sm-top')&&!e.classList.contains('sm-dest'));}
function navigate(direction:number){const all=controls(),i=all.indexOf(document.activeElement as HTMLElement);all[(i+direction+all.length)%all.length]?.focus({preventScroll:false});}
function back(){if(screen==='rankings')go('tour');else if(screen==='home')go('start');else if(screen!=='start')go('home');}
const keyboard=(e:KeyboardEvent)=>{if((e.target as HTMLElement|null)?.closest('select,input,textarea'))return;if(e.defaultPrevented||selection.active||waveHeightModal.active)return;if(screen==='start'){if(!e.repeat&&!['Tab','Shift','Control','Alt','Meta','CapsLock'].includes(e.key)){e.preventDefault();pressStart();}return;}const directions:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(directions[e.key]){e.preventDefault();const [dx,dy]=directions[e.key];if(screen==='freesurf')moveMapSelection(dx,dy);else navigate(dx!==0?(dx<0?-1:1):dy<0?-1:1);}else if(screen==='freesurf'&&!e.repeat&&['Enter',' ','Spacebar','x','X'].includes(e.key)){const active=document.activeElement as HTMLElement|null;const mapConfirmTarget=active===document.body||!active||active.classList.contains('sm-dest')||e.key.toLowerCase()==='x';if(mapConfirmTarget){e.preventDefault();host.querySelector<HTMLButtonElement>('#surf-here')?.click();}}else if(e.key==='Escape'){e.preventDefault();back();}};
const unlock=()=>{if(!musicOn||selection.active)return;if(!music.status.playing)void music.unlock();if(screen==='freesurf'){void mapFlightCue.unlock();void mapArrivalCue.unlock();}};
const visibility=()=>{if(document.hidden)stopMapFlight();};
document.addEventListener('visibilitychange',visibility);
document.addEventListener('keydown',keyboard);document.addEventListener('pointerdown',unlock);document.addEventListener('keydown',unlock);
function tick(now:number){if(disposed)return;music.update({hidden:document.hidden||selection.active,commentary:mapArrivalCue.status.playing,wipeout:false},now);syncFrontTrack();updateConfirmAudio();syncMapFlightAudio();if(!selection.active&&!document.hidden){const gamepad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected&&p.mapping==='standard');if(waveHeightModal.active){waveHeightModal.update(gamepad??undefined,now);frame=requestAnimationFrame(tick);return;}const intent=pad.read(gamepad??undefined,now);if(screen==='start'){if(intent.confirm||intent.back)pressStart();frame=requestAnimationFrame(tick);return;}if(intent.dx||intent.dy){if(screen==='freesurf')moveMapSelection(intent.dx,intent.dy);else navigate(intent.dx||intent.dy);}if(intent.confirm){unlock();if(screen==='freesurf')host.querySelector<HTMLButtonElement>('#surf-here')?.click();else (document.activeElement as HTMLElement)?.click();}if(intent.back)back();}frame=requestAnimationFrame(tick);}
render();frame=requestAnimationFrame(tick);
void loadWorldPolygons().then(polygons=>{
 if(disposed)return;
 chartLandUrl=URL.createObjectURL(new Blob([chartLandSvg(polygons)],{type:'image/svg+xml'}));
 host.querySelectorAll<HTMLImageElement>('.sm-chart-land').forEach(img=>{img.src=chartLandUrl;});
}).catch(()=>{/* The chart keeps its destinations and the loop; only the coastlines are missing. */});
function dispose(){customMenuCue.stop();disposed=true;waveHeightModal.dispose();stopMapFlight();mapFlightCue.dispose();mapArrivalCue.dispose();document.removeEventListener('visibilitychange',visibility);cancelAnimationFrame(frame);selection.dispose();music.dispose();menuConfirmCue.dispose();freeSurfConfirmCue.dispose();freeSurfPreview?.dispose();freeSurfPreview=undefined;menuLoopSelectWatch?.disconnect();menuLoop?.dispose();menuLoop=undefined;homeBackdrop?.dispose();homeBackdrop=undefined;media.remove();if(chartLandUrl)URL.revokeObjectURL(chartLandUrl);document.removeEventListener('keydown',keyboard);document.removeEventListener('keydown',unlock);document.removeEventListener('pointerdown',unlock);}
window.addEventListener('pagehide',dispose,{once:true});if(import.meta.hot)import.meta.hot.dispose(dispose);
