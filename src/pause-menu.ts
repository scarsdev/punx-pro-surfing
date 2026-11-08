import {airSpeedLabel} from './air-speed';
import {createPauseFlowGuide} from './pause-flow-guide';
import {stabLogoMarkup} from './stab-logo';
import type {ControlPlan} from './surf-flow';
import {createPauseWeather,type PauseWeatherControl} from './pause-weather';
import {FLOW_DIFFICULTY,type FlowDifficulty} from './surf-flowmeter';
import {readPvmVideos,type PvmChannel} from './pvm-video-library';
import {createSelectPadInput} from './player-select-input';
import {GRAPHICS_LABELS,GRAPHICS_QUALITIES,type GraphicsQuality} from './graphics-quality';
import {createCheatEntry,createPadCheatReader,keyCheatInput,type CheatCode} from './secret-surfers';
import './pause-menu.css';
/** Change location (free surf): the places to go (name and region), where the session is now, and going there. */
export interface PauseLocationControl {current:()=>string;options:readonly {id:string;name:string;region:string}[];go:(id:string)=>void}
/** Add the supplied archive video here when it arrives. Local previews are session-only. */
export const PAUSE_ARCHIVE_CLIPS:readonly {title:string;url:string}[]=[];
export function createPauseMenu(resume:()=>void,airControls?:{get:()=> 'auto'|'manual';set:(mode:'auto'|'manual')=>void},openSfxMixer?:()=>void,outfitControl?:{get:()=> 'boardshorts'|'tee';set:(outfit:'boardshorts'|'tee')=>void},airCarryControl?:{get:()=>boolean;set:(enabled:boolean)=>void},flowControl?:{get:()=>FlowDifficulty;set:(difficulty:FlowDifficulty)=>void},replayControl?:{get:()=>boolean;set:(enabled:boolean)=>void},waterArtControl?:{get:()=>number;set:(look:number)=>void;options:readonly {value:number;label:string}[]},cameraViewControl?:{get:()=>string;set:(view:string)=>void;options:readonly {value:string;label:string}[]},waterModelControl?:{get:()=> 'a'|'b'|'c'|'d'|'e';set:(model:'a'|'b'|'c'|'d'|'e')=>void},weatherControl?:PauseWeatherControl,getControlPlan?:()=>ControlPlan,controlPlan?:{get:()=>ControlPlan;set:(plan:ControlPlan)=>void;restart:()=>void},cameraShakeControl?:{get:()=>boolean;set:(enabled:boolean)=>void},natureControl?:{get:()=>boolean;set:(enabled:boolean)=>void},trickBlurControl?:{get:()=>boolean;set:(enabled:boolean)=>void},flyAround?:()=>void,graphicsControl?:{get:()=>GraphicsQuality;set:(quality:GraphicsQuality)=>void},changeSurfer?:()=>void,changeLocation?:PauseLocationControl,riderSpeedControl?:{get:()=>number;set:(scale:number)=>void;options:readonly number[]},
 /** STATS (stat-points-screen.ts): its menu label, and the ratings it puts in its page's nav (refreshed on the way in). */
 statsControl?:{label:()=>string;mount:(page:HTMLElement)=>{refresh():void}},
 /** Cheat codes (secret-surfers.ts), entered here on the d-pad and L1/R1 (keyboard: the arrows, L, R): what a code
  * does, and the line the menu shows for it. */
 onCheat?:(cheat:CheatCode)=>string,
 /** AIR SPEED (air-speed.ts), Free Surf's choice: how fast airs play, shown on the badge by the ride score. */
 airSpeedControl?:{get:()=>number;set:(scale:number)=>void;options:readonly number[]}){
 const root=document.createElement('dialog');root.className='pause-lounge';root.setAttribute('aria-labelledby','pause-lounge-title');
 root.innerHTML=`<div class="pause-shell"><header class="pause-mast"><b>${stabLogoMarkup()}<span>OFF THE CLOCK</span></b><span class="pause-indicator">● GAME PAUSED</span></header><section class="pause-choices"><p class="pause-kicker">TAKE A BREATHER.</p><h1 id="pause-lounge-title">THE OCEAN<br>CAN WAIT<span>.</span></h1><nav aria-label="Pause menu"><button id="pause-resume"><span>01</span>BACK TO THE WAVES <i>↗</i></button><button id="pause-watch"><span>02</span>RELAX & WATCH <i>↓</i></button><a id="pause-world-tour" href="/?screen=tour" title="Your career: the WORLD TOUR ladder, its tiers, venues and goal tapes."><span>06</span>WORLD TOUR <i>↗</i></a><a href="/?screen=home"><span>07</span>MAIN MENU <i>↗</i></a></nav><p class="pause-footnote">Your session stays right here.</p></section><section class="pause-cinema" hidden aria-label="STAB World Tour video lounge"><div class="pause-pvm-rig"><div class="pvm-hanger" aria-hidden="true">${[0,1].map(n=>`<div class="pvm-vine pvm-vine-${n}"><span class="pvm-coir"></span>${[0,1,2,3,4].map(i=>`<i class="pvm-leaf" style="--leaf:${i}"></i>`).join('')}<b class="pvm-husk-knot"></b></div>`).join('')}</div><div class="pause-pvm"><img class="pause-pvm-cabinet" src="/assets/ui/sony-pvm-vines-arcade-v1.png" alt="" aria-hidden="true" decoding="async"><div class="pvm-face"><div class="pvm-glass"><video playsinline controls preload="metadata" muted hidden aria-label="Archive video"></video><div class="pvm-standby"><div class="pvm-bars" aria-hidden="true"></div><div class="pvm-standby-copy"><span>STAB TELEVISION</span><strong>NO TAPE<br>LOADED.</strong><p>The AI surf archive is coming soon.</p><small>STANDBY / CH 01</small></div></div><div class="pvm-scanlines" aria-hidden="true"></div></div></div><div class="pvm-console"><div class="pvm-dials" role="group" aria-label="PVM channels">${[1,2,3].map(n=>`<button type="button" data-pvm-channel="${n}" aria-label="PVM channel ${n}" aria-pressed="false">${n}</button>`).join('')}</div></div></div></div><div class="pause-cinema-caption"><div><span class="pause-kicker">THE SURF ARCHIVE</span><p class="pause-tape-title">No rush. Stay a while.</p></div><button id="pause-load" title="Preview only. Save channels in Audio Settings.">PREVIEW A CLIP ↗</button><input type="file" hidden accept="video/*,.mp4,.webm,.mov" aria-label="Choose an archive video"></div><p class="pause-video-status" role="status"></p><div class="pause-cinema-actions"><button id="pause-back">← PAUSE MENU</button><button id="pause-cinema-resume">RESUME SURFING ↗</button></div></section><footer class="pause-controls">ESC / OPTIONS · RESUME <span>↑ ↓ SELECT · ✕ CONFIRM</span></footer></div>`;
 document.body.append(root);
 // The pause list's numbers follow its order, whichever items this mode adds (fly around, location, surfer, stats).
 const renumber=()=>root.querySelectorAll<HTMLElement>('nav[aria-label="Pause menu"] > :is(button,a) > span:first-child').forEach((n,i)=>{n.textContent=String(i+1).padStart(2,'0');});
 const flowGuide=getControlPlan?createPauseFlowGuide(getControlPlan):undefined;
 if(flowGuide)root.querySelector('#pause-resume')!.after(flowGuide.root);
 let refreshControlPlan=()=>{};
 if(controlPlan){
  const group=document.createElement('section');group.className='pause-control-plans';group.setAttribute('role','group');group.setAttribute('aria-labelledby','pause-control-plan-title');
  group.innerHTML='<h2 id="pause-control-plan-title">CONTROL SCHEME</h2><div class="pause-plan-options"><button type="button" data-control-plan="classic">Plan A · Existing controls</button><button type="button" data-control-plan="flow">Plan B · Flow-Combo</button></div><p class="pause-plan-status" role="status"></p><button type="button" class="pause-plan-restart" hidden></button>';
  const note=group.querySelector('p')!,restart=group.querySelector<HTMLButtonElement>('.pause-plan-restart')!;
  const label=(plan:ControlPlan)=>plan==='flow'?'Plan B':'Plan A';
  const refresh=refreshControlPlan=()=>{
   const selected=controlPlan.get(),active=getControlPlan?.()??selected,pending=selected!==active;
   group.querySelectorAll<HTMLButtonElement>('[data-control-plan]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.controlPlan===selected)));
   note.textContent=pending?`${label(active)} is active. ${label(selected)} is saved for your next ride. Restart below to apply now; this restarts your current ride.`:`${label(active)} is active. Your choice is saved for future rides.`;
   restart.hidden=!pending;restart.textContent=`RESTART RIDE WITH ${label(selected).toUpperCase()} ↗`;
  };
  group.querySelectorAll<HTMLButtonElement>('[data-control-plan]').forEach(button=>button.onclick=()=>{controlPlan.set(button.dataset.controlPlan as ControlPlan);refresh();});
  restart.onclick=()=>{close();controlPlan.restart();};
  root.querySelector('#pause-resume')!.after(group);refresh();
 }

 const choices=root.querySelector<HTMLElement>('.pause-choices')!,cinema=root.querySelector<HTMLElement>('.pause-cinema')!,video=root.querySelector('video')!,standby=root.querySelector<HTMLElement>('.pvm-standby')!,status=root.querySelector<HTMLElement>('.pause-video-status')!,input=root.querySelector<HTMLInputElement>('input')!;
 const weather=weatherControl?createPauseWeather(weatherControl):undefined;
 if(weather)root.querySelector('nav')!.append(weather.root);
 let refreshNature=()=>{};
 if(natureControl){
  const control=document.createElement('button');control.id='pause-nature-mode';control.type='button';
  control.title='No music or commentary: just wind, waves crashing, mist in the barrel and the odd gull overhead. Your choice is remembered.';
  const refresh=refreshNature=()=>{const enabled=natureControl.get();control.textContent=`NATURE MODE: ${enabled?'ON · OCEAN ONLY':'OFF · MUSIC'} · CHANGE`;control.setAttribute('aria-pressed',String(enabled));control.setAttribute('aria-label',`Nature mode ${enabled?'on':'off'}. Change.`);};
  control.onclick=()=>{natureControl.set(!natureControl.get());refresh();};root.querySelector('nav')!.append(control);refresh();
 }
 let refreshTrickBlur=()=>{};
 if(trickBlurControl){
  const control=document.createElement('button');control.id='pause-trick-blur';control.type='button';
  control.title='Motion blur on the rider and board: full through flips, a touch through other airs and lip moves. Your choice is remembered.';
  const refresh=refreshTrickBlur=()=>{const enabled=trickBlurControl.get();control.textContent=`TRICK BLUR: ${enabled?'ON':'OFF'} · CHANGE`;control.setAttribute('aria-pressed',String(enabled));control.setAttribute('aria-label',`Trick motion blur ${enabled?'on':'off'}. Change.`);};
  control.onclick=()=>{trickBlurControl.set(!trickBlurControl.get());refresh();};root.querySelector('nav')!.append(control);refresh();
 }
 let refreshGraphics=()=>{};
 if(graphicsControl){
  const control=document.createElement('button');control.id='pause-graphics';control.type='button';
  control.title='How many pixels the game draws, and its extra effects. HIGH: full detail. AUTO: drops the resolution when frames run slow and brings it back when there is room. MEDIUM: fewer pixels. LOW: fewer still, no soft foam edges, reflections held still. Your choice is remembered.';
  const refresh=refreshGraphics=()=>{const label=GRAPHICS_LABELS[graphicsControl.get()];control.textContent=`GRAPHICS: ${label} · CHANGE`;control.setAttribute('aria-label',`Graphics: ${label}. Change`);};
  control.onclick=()=>{const all=GRAPHICS_QUALITIES;graphicsControl.set(all[(all.indexOf(graphicsControl.get())+1)%all.length]);refresh();};
  root.querySelector('nav')!.append(control);refresh();
 }
 let refreshCameraView=()=>{};
 if(cameraViewControl){
  const group=document.createElement('section');group.className='pause-camera-views';group.setAttribute('role','group');group.setAttribute('aria-labelledby','pause-camera-views-title');
  group.innerHTML='<h2 id="pause-camera-views-title">GAME VIEW</h2><div class="pause-camera-options"></div>';
  const options=group.querySelector('div')!;
  const refresh=refreshCameraView=()=>{options.querySelectorAll<HTMLButtonElement>('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.cameraView===cameraViewControl.get())));};
  for(const view of cameraViewControl.options){
   const button=document.createElement('button');button.type='button';button.dataset.cameraView=view.value;button.textContent=view.label;
   button.onclick=()=>{cameraViewControl.set(view.value);refresh();};options.append(button);
  }
  root.querySelector('nav')!.append(group);refresh();
 }
 let refreshWaterModel=()=>{};
 if(waterModelControl){
  const group=document.createElement('section');group.className='pause-water-art';group.setAttribute('role','group');group.setAttribute('aria-label','Water model comparison');
  group.innerHTML='<h2>WATER MODEL · A / B / C / D / E</h2><div class="pause-water-options"></div>';
  const options=group.querySelector('div')!;
  const refresh=refreshWaterModel=()=>{options.querySelectorAll<HTMLButtonElement>('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.waterModel===waterModelControl.get())));};
  for(const [value,label] of [['a','A · Current water'],['b','B · Clearwater trial'],['c','C · Photographic'],['d','D · NAGI ocean'],['e','E · web-ocean']] as const){
   const button=document.createElement('button');button.type='button';button.dataset.waterModel=value;button.textContent=label;
   button.onclick=()=>{waterModelControl.set(value);refresh();};options.append(button);
  }
  root.querySelector('nav')!.append(group);refresh();
 }
 let refreshWaterArt=()=>{};
 if(waterArtControl){
  const group=document.createElement('section');group.className='pause-water-art';group.setAttribute('role','group');group.setAttribute('aria-labelledby','pause-water-art-title');
  group.innerHTML='<h2 id="pause-water-art-title">WATER ART DIRECTION</h2><div class="pause-water-options"></div>';
  const options=group.querySelector('div')!;
  const refresh=refreshWaterArt=()=>{options.querySelectorAll<HTMLButtonElement>('button').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.waterArt)===waterArtControl.get())));};
  for(const look of waterArtControl.options){
   const button=document.createElement('button');button.type='button';button.dataset.waterArt=String(look.value);button.textContent=look.label;
   button.onclick=()=>{waterArtControl.set(look.value);refresh();};options.append(button);
  }
  root.querySelector('nav')!.append(group);refresh();
 }
 if(airControls){
  const control=document.createElement('button');control.id='pause-air-catch';control.type='button';
  const refresh=()=>{control.textContent=`AIR CATCH: ${airControls.get()==='auto'?'AUTO':'MANUAL'} · CHANGE`;control.setAttribute('aria-label',`Air catch ${airControls.get()}. Change for the next air.`);};
  control.onclick=()=>{airControls.set(airControls.get()==='auto'?'manual':'auto');refresh();};
  root.querySelector('nav')!.append(control);refresh();
 }
 if(riderSpeedControl){
  // RIDER SPEED: the rider's cruise on the wave (ride-pace.ts), stepped through its options.
  const control=document.createElement('button');control.id='pause-rider-speed';control.type='button';
  const refresh=()=>{control.textContent=`RIDER SPEED: ${Math.round(riderSpeedControl.get()*100)}% · CHANGE`;};
  control.onclick=()=>{const o=riderSpeedControl.options,i=o.findIndex(v=>Math.abs(v-riderSpeedControl.get())<.001);riderSpeedControl.set(o[(i+1)%o.length]);refresh();};
  root.querySelector('nav')!.append(control);refresh();
 }
 if(airSpeedControl){
  // AIR SPEED: GROM75 / RIPPER85 / QS92 / CT100 / CHAMP110 / ICON125 / LEGEND150, stepped through; the badge by the ride score shows it.
  const control=document.createElement('button');control.id='pause-air-speed';control.type='button';
  control.title='How fast airs play: a grom 75%, a ripper 85%, QS 92.5%, the CT 100%, CHAMP 110%, ICON 125% and LEGEND 150% past the CT. Shown on screen at all times.';
  const refresh=()=>{control.textContent=`AIR SPEED: ${airSpeedLabel(airSpeedControl.get())} · CHANGE`;};
  control.onclick=()=>{const o=airSpeedControl.options,i=o.findIndex(v=>Math.abs(v-airSpeedControl.get())<.001);airSpeedControl.set(o[(i+1)%o.length]);refresh();};
  root.querySelector('nav')!.append(control);refresh();
 }
 if(flowControl){
  const control=document.createElement('button');control.id='pause-flow-difficulty';control.type='button';
  const refresh=()=>{const difficulty=flowControl.get();control.textContent=`FLOW METER: ${difficulty.toUpperCase()} · ${FLOW_DIFFICULTY[difficulty].label} · CHANGE`;};
  control.onclick=()=>{const levels:FlowDifficulty[]=['easy','medium','hard'];flowControl.set(levels[(levels.indexOf(flowControl.get())+1)%levels.length]);refresh();};
  root.querySelector('nav')!.append(control);refresh();
 }
 let refreshReplay=()=>{};
 if(replayControl){
  const control=document.createElement('button');control.id='pause-super-air-replays';control.type='button';
  control.title='Automatically replay landed and wiped-out Super Air attempts. Your choice is remembered.';
  const refresh=refreshReplay=()=>{const enabled=replayControl.get();control.textContent=`SUPER AIR REPLAYS: ${enabled?'ON':'OFF'} · CHANGE`;control.setAttribute('aria-pressed',String(enabled));};
  control.onclick=()=>{replayControl.set(!replayControl.get());refresh();};root.querySelector('nav')!.append(control);refresh();
 }
 let refreshShake=()=>{};
 if(cameraShakeControl){
  const control=document.createElement('button');control.id='pause-camera-shake';control.type='button';
  control.title='The small handheld wobble on every camera. Your choice is remembered.';
  const refresh=refreshShake=()=>{const enabled=cameraShakeControl.get();control.textContent=`CAMERA SHAKE: ${enabled?'ON':'OFF'} · CHANGE`;control.setAttribute('aria-pressed',String(enabled));control.setAttribute('aria-label',`Camera shake ${enabled?'on':'off'}. Change.`);};
  control.onclick=()=>{cameraShakeControl.set(!cameraShakeControl.get());refresh();};root.querySelector('nav')!.append(control);refresh();
 }
 let refreshCarry=()=>{};
 if(airCarryControl){
  const control=document.createElement('button');control.id='pause-air-carry';control.type='button';
  control.title='Adds forward carry only when an air would fall behind the wave. Off: earn your own projection. Applies to your next air.';
  const refresh=refreshCarry=()=>{const enabled=airCarryControl.get();control.textContent=`AIR CARRY ASSIST: ${enabled?'ON':'OFF'} · CHANGE`;control.setAttribute('aria-pressed',String(enabled));control.setAttribute('aria-label',`Air carry assist ${enabled?'on':'off'}. Change for the next air.`);};
  control.onclick=()=>{airCarryControl.set(!airCarryControl.get());refresh();};root.querySelector('nav')!.append(control);refresh();
 }
 // Fly a free camera over the break and the coast, the game held still (fly-around.ts).
 if(flyAround){const button=document.createElement('button');button.type='button';button.id='pause-fly-around';button.innerHTML='<span>03</span>FLY AROUND <i>↗</i>';
  button.title='Fly a free camera over the break, the beach and the coast with the game held still. Esc, Circle or Options brings you back here.';
  button.onclick=()=>{close();flyAround();};root.querySelector('#pause-watch')!.after(button);}
 // Pick another surfer (free surf): the player select, then a fresh ride as him, dressed as at the select.
 if(changeSurfer){const button=document.createElement('button');button.type='button';button.id='pause-change-surfer';button.innerHTML='<span>05</span>CHANGE SURFER <i>↗</i>';
  button.title='Pick another surfer: his look, stance and skills. Starts a fresh ride as him.';
  button.onclick=()=>{close();changeSurfer();};root.querySelector('#pause-world-tour')!.before(button);}
 // Go surf somewhere else (free surf): every break on the map, the one you are at marked.
 const placesView=document.createElement('section');placesView.className='pause-choices pause-locations';placesView.hidden=true;placesView.setAttribute('aria-labelledby','pause-locations-title');
 let refreshPlaces=()=>{};
 if(changeLocation){
  const button=document.createElement('button');button.type='button';button.id='pause-change-location';button.innerHTML='<span>04</span>CHANGE LOCATION <i>→</i>';
  button.title='Surf somewhere else: pick any break on the map. Your surfer and settings come with you.';
  button.onclick=()=>places(true);(root.querySelector('#pause-fly-around')??root.querySelector('#pause-watch'))!.after(button);
  placesView.innerHTML=`<p class="pause-kicker">CHANGE LOCATION.</p><h1 id="pause-locations-title">WHERE TO<br>NEXT<span>?</span></h1><nav aria-label="Locations">${changeLocation.options.map((o,i)=>`<button type="button" data-location="${o.id}"><span>${String(i+1).padStart(2,'0')}</span><b>${o.name}<em>${o.region}</em></b><i>↗</i></button>`).join('')}<button type="button" id="pause-locations-back"><span>←</span>BACK TO THE PAUSE MENU</button></nav><p class="pause-footnote">The new break loads with your surfer and settings.</p>`;
  placesView.querySelectorAll<HTMLButtonElement>('[data-location]').forEach(b=>b.onclick=()=>{const id=b.dataset.location!;if(id===changeLocation.current()){places(false);leave();return;}placesView.querySelector('.pause-footnote')!.textContent=`Heading to ${changeLocation.options.find(o=>o.id===id)?.name??id}…`;changeLocation.go(id);});
  placesView.querySelector<HTMLButtonElement>('#pause-locations-back')!.onclick=()=>places(false);
  refreshPlaces=()=>{const here=changeLocation.current();placesView.querySelectorAll<HTMLButtonElement>('[data-location]').forEach(b=>{const at=b.dataset.location===here;b.toggleAttribute('aria-current',at);b.querySelector('i')!.textContent=at?'YOU’RE HERE':'↗';});};
  root.querySelector('.pause-cinema')!.after(placesView);
 }
 // Spend stat points (stat-points.ts): the surfer's six ratings, a point into one per press.
 const statsView=document.createElement('section');statsView.className='pause-choices pause-locations pause-stats';statsView.hidden=true;statsView.setAttribute('aria-labelledby','pause-stats-title');
 let refreshStats=()=>{};
 if(statsControl){
  const button=document.createElement('button');button.type='button';button.id='pause-stats';
  button.title='Spend the stat points you have found on this surfer’s ratings.';
  button.onclick=()=>statsPage(true);(root.querySelector('#pause-change-surfer')??root.querySelector('#pause-world-tour'))!.before(button);
  statsView.innerHTML=`<p class="pause-kicker">STAT POINTS.</p><h1 id="pause-stats-title">YOUR<br>SURFER<span>.</span></h1><nav aria-label="Ratings"></nav><p class="pause-footnote"></p>`;
  const page=statsControl.mount(statsView);
  const back=document.createElement('button');back.type='button';back.id='pause-stats-back';back.innerHTML='<span>←</span><b>BACK</b><i></i>';back.onclick=()=>statsPage(false);statsView.querySelector('nav')!.append(back);
  refreshStats=()=>{button.innerHTML=`<span></span>${statsControl.label()} <i>→</i>`;renumber();page.refresh();};
  root.querySelector('.pause-cinema')!.after(statsView);
 }
 if(openSfxMixer){const button=document.createElement('button');button.type='button';button.className='sfx-mixer-launch';button.innerHTML='<span>07</span>SFX MIXER <i>↗</i>';button.onclick=openSfxMixer;root.querySelector('nav')!.append(button);}
 let refreshOutfit=()=>{};
 if(outfitControl){
  const button=document.createElement('button');button.type='button';button.id='pause-outfit';
  const refresh=refreshOutfit=()=>{button.textContent=`OUTFIT: ${outfitControl.get()==='tee'?'T-SHIRT + BOARDSHORTS':'BOARDSHORTS ONLY'} · CHANGE`;};
  button.onclick=()=>{outfitControl.set(outfitControl.get()==='tee'?'boardshorts':'tee');refresh();};root.querySelector('nav')!.append(button);refresh();
 }
 const pad=createSelectPadInput();let previousFocus:HTMLElement|null=null,localUrl='',wasPlaying=false,disposed=false,optionsHeld=true;
 let selectedControl:HTMLElement|null=null;
 function selectControl(el:HTMLElement){selectedControl=el;root.querySelectorAll('[data-pause-selected]').forEach(item=>item.removeAttribute('data-pause-selected'));el.setAttribute('data-pause-selected','true');el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'});}
 root.addEventListener('focusin',event=>{const el=event.target as HTMLElement;if(el.matches('button,a')){selectedControl=el;root.querySelectorAll('[data-pause-selected]').forEach(item=>item.removeAttribute('data-pause-selected'));el.setAttribute('data-pause-selected','true');}});
 let channel:PvmChannel=1,tuneGeneration=0;const channelUrls=new Map<number,{url:string;revision:string}>();
 function channelButtons(){root.querySelectorAll<HTMLButtonElement>('[data-pvm-channel]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.pvmChannel)===channel)));}
 function emptyChannel(){stopVideo();video.removeAttribute('src');video.load();video.hidden=true;standby.hidden=false;root.querySelector('.pause-tape-title')!.textContent=`Channel ${channel} · No movie assigned`;root.querySelector('.pvm-standby-copy small')!.textContent=`STANDBY / CH 0${channel}`;root.querySelector('.pvm-standby-copy p')!.textContent='Assign this channel in Audio Settings.';status.textContent='';}
 async function tune(next:PvmChannel){const ticket=++tuneGeneration;channel=next;channelButtons();stopVideo();status.textContent='Tuning channel '+channel+'…';try{const rows=await readPvmVideos();if(disposed||ticket!==tuneGeneration||!root.open||root.dataset.view!=='cinema')return;const movie=rows.find(v=>v.channel===channel);if(!movie){emptyChannel();return;}let cached=channelUrls.get(channel);if(!cached||cached.revision!==movie.revision){if(cached)URL.revokeObjectURL(cached.url);cached={url:movie.url??URL.createObjectURL(movie.blob!),revision:movie.revision};channelUrls.set(channel,cached);}load(cached.url,`CH 0${channel} · ${movie.name}`);}catch{if(ticket===tuneGeneration&&!disposed){emptyChannel();status.textContent='Saved channels could not load. Try opening the lounge again.';}}}
 root.querySelectorAll<HTMLButtonElement>('[data-pvm-channel]').forEach(b=>b.onclick=()=>void tune(Number(b.dataset.pvmChannel) as PvmChannel));
 const button=(id:string)=>root.querySelector<HTMLButtonElement>('#'+id)!;
 function stopVideo(){video.pause();wasPlaying=false;}
 function view(watch:boolean){tuneGeneration++;stopVideo();choices.hidden=watch;cinema.hidden=!watch;root.dataset.view=watch?'cinema':'menu';root.querySelector('.pause-controls')!.innerHTML=watch?'ESC · PAUSE MENU / OPTIONS · RESUME <span>↑ ↓ SELECT · ✕ CONFIRM</span>':'ESC / OPTIONS · RESUME <span>↑ ↓ SELECT · ✕ CONFIRM</span>';if(watch){void tune(channel);selectControl(button('pause-back'));}else selectControl(button('pause-watch'));}
 function load(url:string,title:string){stopVideo();video.src=url;video.hidden=false;standby.hidden=true;root.querySelector('.pause-tape-title')!.textContent=title;status.textContent='';void video.play().catch(()=>{status.textContent='Press play on the monitor to start your clip.';});}
 function places(show:boolean){if(show)refreshPlaces();choices.hidden=show;cinema.hidden=true;placesView.hidden=!show;root.dataset.view=show?'locations':'menu';
  root.querySelector('.pause-controls')!.innerHTML=show?'ESC · PAUSE MENU / OPTIONS · RESUME <span>↑ ↓ SELECT · ✕ GO</span>':'ESC / OPTIONS · RESUME <span>↑ ↓ SELECT · ✕ CONFIRM</span>';
  if(show)selectControl(placesView.querySelector<HTMLElement>('[aria-current]')??placesView.querySelector<HTMLElement>('button')!);else selectControl(root.querySelector<HTMLElement>('#pause-change-location')??button('pause-resume'));}
 function statsPage(show:boolean){refreshStats();choices.hidden=show;cinema.hidden=true;placesView.hidden=true;statsView.hidden=!show;root.dataset.view=show?'stats':'menu';
  root.querySelector('.pause-controls')!.innerHTML=show?'ESC · PAUSE MENU / OPTIONS · RESUME <span>↑ ↓ SELECT · ✕ SPEND A POINT</span>':'ESC / OPTIONS · RESUME <span>↑ ↓ SELECT · ✕ CONFIRM</span>';
  if(show)selectControl(statsView.querySelector<HTMLElement>('nav button')!);else selectControl(root.querySelector<HTMLElement>('#pause-stats')??button('pause-resume'));}
 /** Back a step: from the lounge, the places or the stats to the menu, from the menu to the waves. */
 function back(){if(root.dataset.view==='cinema')view(false);else if(root.dataset.view==='locations')places(false);else if(root.dataset.view==='stats')statsPage(false);else leave();}
 const cheats=createCheatEntry(),cheatPad=createPadCheatReader(),cheatNote=document.createElement('p');let noticeTimer=0;
 cheatNote.className='pause-cheat';cheatNote.setAttribute('role','status');cheatNote.hidden=true;root.append(cheatNote);
 function cheatInput(input:ReturnType<typeof keyCheatInput>){
  const hit=input&&onCheat?cheats.press(input):undefined;if(!hit)return;
  cheatNote.textContent=onCheat!(hit);cheatNote.hidden=false;clearTimeout(noticeTimer);
  noticeTimer=window.setTimeout(()=>{cheatNote.hidden=true;},6000);
 }
 function close(){clearTimeout(noticeTimer);cheatNote.hidden=true;tuneGeneration++;stopVideo();if(root.open)root.close();document.body.classList.remove('pause-lounge-open');previousFocus?.focus({preventScroll:true});}
 function leave(){close();resume();}
 button('pause-resume').onclick=leave;button('pause-cinema-resume').onclick=leave;button('pause-watch').onclick=()=>view(true);button('pause-back').onclick=()=>view(false);button('pause-load').onclick=()=>input.click();
 input.onchange=()=>{const file=input.files?.[0];if(!file)return;tuneGeneration++;root.querySelectorAll('[data-pvm-channel]').forEach(b=>b.setAttribute('aria-pressed','false'));if(localUrl)URL.revokeObjectURL(localUrl);localUrl=URL.createObjectURL(file);load(localUrl,file.name);input.value='';};
 video.onerror=()=>{status.textContent='This video could not play. Try an MP4 or WebM clip.';};
 root.addEventListener('cancel',e=>{e.preventDefault();back();});
 function focusMove(delta:number){const items=Array.from(root.querySelectorAll<HTMLElement>('button,a')).filter(el=>el.getClientRects().length&&!el.hasAttribute('disabled'));const index=items.indexOf(selectedControl!);const next=items[(index+delta+items.length)%items.length];if(next)selectControl(next);}
 const key=(e:KeyboardEvent)=>{if(!root.open||!root.contains(e.target as Node))return;e.stopImmediatePropagation();if(!e.repeat&&e.target!==video)cheatInput(keyCheatInput(e.code));if(e.code==='Escape'){e.preventDefault();if(!e.repeat)back();}else if(e.code==='ArrowDown'||e.code==='ArrowUp'){if(e.target===video)return;e.preventDefault();focusMove(e.code==='ArrowDown'?1:-1);}else if(e.code==='Space'&&e.target!==video&&!(e.target as HTMLElement).hasAttribute('data-pvm-channel')){e.preventDefault();if(!e.repeat){if(root.dataset.view==='locations')selectedControl?.click();else leave();}}};
 window.addEventListener('keydown',key,true);
 const visibility=()=>{if(document.hidden){wasPlaying=!video.paused;video.pause();}else if(wasPlaying&&root.open&&root.dataset.view==='cinema'){wasPlaying=false;void video.play().catch(()=>{});}};
 document.addEventListener('visibilitychange',visibility);
 renumber();
 return {
  open(){if(disposed||root.open)return;flowGuide?.refresh();refreshControlPlan();refreshOutfit();refreshCarry();refreshReplay();refreshShake();refreshNature();refreshTrickBlur();refreshGraphics();refreshWaterArt();refreshCameraView();refreshWaterModel();weather?.refresh();previousFocus=document.activeElement as HTMLElement;root.dataset.view='menu';choices.hidden=false;cinema.hidden=true;placesView.hidden=true;statsView.hidden=true;refreshStats();pad.reset();optionsHeld=true;cheats.reset();cheatPad.reset();root.showModal();document.body.classList.add('pause-lounge-open');selectControl(button('pause-resume'));if(!video.src&&PAUSE_ARCHIVE_CLIPS.length){video.src=PAUSE_ARCHIVE_CLIPS[0].url;video.hidden=false;standby.hidden=true;root.querySelector('.pause-tape-title')!.textContent=PAUSE_ARCHIVE_CLIPS[0].title;}},close,
  get active(){return root.open;},get watching(){return root.open&&root.dataset.view==='cinema';},get videoAudible(){return root.open&&!video.hidden&&!video.paused&&!video.muted&&video.volume>0;},
  update(gamepad:Gamepad|undefined,now:number){if(!root.open||document.hidden||!root.contains(document.activeElement))return;root.dataset.controller=gamepad?'connected':'waiting';const options=!!gamepad?.buttons[9]?.pressed;if(options&&!optionsHeld){optionsHeld=true;leave();return;}optionsHeld=options;if(options)return;for(const input of cheatPad.read(gamepad))cheatInput(input);const intent=pad.read(gamepad,now);if(intent.dy||intent.dx){root.dataset.lastPadInput=`move:${intent.dy||intent.dx}`;focusMove(intent.dy||intent.dx);}if(intent.back)back();else if(intent.confirm){root.dataset.lastPadInput='confirm';selectedControl?.click();}},
  dispose(){disposed=true;clearTimeout(noticeTimer);close();video.removeAttribute('src');video.load();if(localUrl)URL.revokeObjectURL(localUrl);for(const {url} of channelUrls.values())URL.revokeObjectURL(url);channelUrls.clear();window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);root.remove();},
 };
}
