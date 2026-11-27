import {airSpeedLabel} from './air-speed';
import {creditRows} from './game-credits';
import {GAME_VERSION,changelogCount,changelogTabs} from './game-changelog';
import {PLAN_B_CALLOUTS,PLAN_B_CONTROLS,PLAN_B_NOTES} from './pause-flow-guide';
import type {ControlPlan} from './surf-flow';
import {createPauseWeather,type PauseWeatherControl} from './pause-weather';
import {FLOW_DIFFICULTY,type FlowDifficulty} from './surf-flowmeter';
import {readPvmVideos,type PvmChannel} from './pvm-video-library';
import {GRAPHICS_LABELS,GRAPHICS_QUALITIES,type GraphicsQuality} from './graphics-quality';
import {BROADCAST_CAMERA} from './game-camera';
import {createCheatEntry,createPadCheatReader,keyCheatInput,type CheatCode} from './secret-surfers';
import {createBrushMenu,createBrushPad,padVisual,type BmRow,type BmTab,type BmVisual} from './brush-menu';
import {locationPhoto} from './location-photos';
import {haptics,type HapticLevel} from './pad-haptics';
import {createGameViewPicker} from './game-view-picker';
import {waterLookVisual} from './water-look-panel';
import {WATER_ART_PREVIEWS,WATER_MODEL_PREVIEWS} from './water-look-previews';
import type {RoundBarrel} from './round-tube';
import {tubeRhythmSetting} from './tube-rhythm-setting';
import './pause-menu.css';
/** Change location (free surf): the places to go (name and region), where the session is now, and going there. */
export interface PauseLocationControl {current:()=>string;options:readonly {id:string;name:string;region:string}[];go:(id:string)=>void;
 /** A location the player has not unlocked yet: how it is earned (ownership.ts). None: it is theirs to surf. */locked?:(id:string)=>string|undefined}
/** Add the supplied archive video here when it arrives. Local previews are session-only. */
export const PAUSE_ARCHIVE_CLIPS:readonly {title:string;url:string}[]=[];
const ON_OFF=[{value:true,label:'On'},{value:false,label:'Off'}];
/** The pause menu, in the settings screens' brush look (brush-menu.ts): PAUSED with tabs: SESSION (the actions), GAMEPLAY,
 * CONTROLS (the plan and a controller diagram), CAMERA, WORLD (weather and picture), AUDIO; then the Relax & Watch lounge,
 * Change Location and Stats as pages of their own. */
export function createPauseMenu(resume:()=>void,airControls?:{get:()=> 'auto'|'manual';set:(mode:'auto'|'manual')=>void},openSfxMixer?:()=>void,outfitControl?:{get:()=> 'boardshorts'|'tee';set:(outfit:'boardshorts'|'tee')=>void},airCarryControl?:{get:()=>boolean;set:(enabled:boolean)=>void},flowControl?:{get:()=>FlowDifficulty;set:(difficulty:FlowDifficulty)=>void},replayControl?:{get:()=>boolean;set:(enabled:boolean)=>void},waterArtControl?:{get:()=>number;set:(look:number)=>void;options:readonly {value:number;label:string}[]},cameraViewControl?:{get:()=>string;set:(view:string)=>void;options:readonly {value:string;label:string}[];shown?:(view:string)=>boolean},waterModelControl?:{get:()=> 'a'|'b'|'c'|'d'|'e';set:(model:'a'|'b'|'c'|'d'|'e')=>void},weatherControl?:PauseWeatherControl,getControlPlan?:()=>ControlPlan,controlPlan?:{get:()=>ControlPlan;set:(plan:ControlPlan)=>void;restart:()=>void},cameraShakeControl?:{get:()=>boolean;set:(enabled:boolean)=>void},natureControl?:{get:()=>boolean;set:(enabled:boolean)=>void},trickBlurControl?:{get:()=>boolean;set:(enabled:boolean)=>void},flyAround?:()=>void,graphicsControl?:{get:()=>GraphicsQuality;set:(quality:GraphicsQuality)=>void},changeSurfer?:()=>void,changeLocation?:PauseLocationControl,riderSpeedControl?:{get:()=>number;set:(scale:number)=>void;options:readonly number[]},
 /** STATS (stat-points-screen.ts): its menu label, and the ratings it puts in its page's nav (refreshed on the way in). */
 statsControl?:{label:()=>string;mount:(page:HTMLElement)=>{refresh():void}},
 /** Cheat codes (secret-surfers.ts), entered here on the d-pad and L1/R1 (keyboard: the arrows, L, R): what a code
  * does, and the line the menu shows for it. */
 onCheat?:(cheat:CheatCode)=>string,
 /** AIR SPEED (air-speed.ts), Free Surf's choice: how fast airs play, shown on the badge by the ride score. */
 airSpeedControl?:{get:()=>number;set:(scale:number)=>void;options:readonly number[]},
 /** SCORES (free-surf-scores.ts), Free Surf's choice: off, no points or grades on screen, just wave after wave. */
 scoresControl?:{get:()=>boolean;set:(on:boolean)=>void},
 /** ROUND BARREL (round-tube.ts): barrels curl over as a round O, ARCADE painted cobalt with white streaks, REAL in
  * the water's own colour. */
 roundBarrelControl?:{get:()=>RoundBarrel;set:(choice:RoundBarrel)=>void},
 /** FILM GRAIN and DEPTH OF FIELD (cine-lens.ts, air-lens.ts): the filmed views' grain, and the lens blur. */
 filmGrainControl?:{get:()=>boolean;set:(on:boolean)=>void},depthOfFieldControl?:{get:()=>boolean;set:(on:boolean)=>void},
 /** FLY AROUND LENS (cine-lens.ts, FLY_LOOK): Fly Around's own, FILM or CLEAR. */
 flyLookControl?:{get:()=> 'film'|'clear';set:(look:'film'|'clear')=>void},
 /** DEV · STAT POINTS (dev server only): ride with none, half or every stat point in place of the surfer's own. */
 devStatsControl?:{get:()=>string;set:(value:string)=>void;options:readonly {value:string;label:string}[]},
 /** The ride's music source (player-music.ts): its AUDIO rows at the top of the tab, and its file pickers mounted in
  * this dialog (outside it the modal would make them inert). */
 musicControl?:{rows:readonly BmRow[];mount?:(root:HTMLElement)=>void},
 /** JUDGES' NOTES (judges-note.ts): the tip after each wave and the tricks list's REPEAT tags; and the bests' line. */
 notesControl?:{get:()=>boolean;set:(on:boolean)=>void},bestsLine?:()=>string){
 const root=document.createElement('dialog');root.className='pause-lounge';root.setAttribute('aria-label','Pause menu');
 document.body.append(root);
 musicControl?.mount?.(root);
 const planName=(plan:ControlPlan)=>plan==='flow'?'Plan B':'Plan A';
 const activePlan=()=>getControlPlan?.()??controlPlan?.get()??'classic';
 const statsText=()=>{const [name,...rest]=(statsControl?.label()??'STATS').split(' · ');return {name:name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()),rest:rest.join(' · ')};};

 // SESSION: the actions. main.ts appends its SESSION / EDIT buttons to this tab's nav (".pause-lounge nav").
 const session:BmRow[]=[
  {kind:'action',id:'pause-resume',label:'Back To The Waves',mark:'↗',help:'Back into your session, right where you left it.',run:()=>leave()},
  {kind:'action',id:'pause-watch',label:'Relax & Watch',mark:'›',help:'The surf archive on the PVM: three channels of movies, or preview a clip of your own.',run:()=>show('watch')},
  ...(flyAround?[{kind:'action',id:'pause-fly-around',label:'Fly Around',mark:'↗',help:'Fly a free camera over the break, the beach and the coast with the game held still. Esc, Circle or Options brings you back here.',run:()=>{close();flyAround();}} satisfies BmRow]:[]),
  ...(changeLocation?[{kind:'action',id:'pause-change-location',label:'Change Location',mark:'›',value:()=>changeLocation.options.find(o=>o.id===changeLocation.current())?.name??'',help:'Surf somewhere else: pick any break on the map. Your surfer and settings come with you.',run:()=>show('places')} satisfies BmRow]:[]),
  ...(statsControl?[{kind:'action',id:'pause-stats',label:()=>statsText().name,value:()=>statsText().rest,mark:'›',help:'Spend the stat points you have found on this surfer’s ratings.',run:()=>show('stats')} satisfies BmRow]:[]),
  ...(changeSurfer?[{kind:'action',id:'pause-change-surfer',label:'Change Surfer',mark:'↗',help:'Pick another surfer: his look, stance and skills. Starts a fresh ride as him.',run:()=>{close();changeSurfer();}} satisfies BmRow]:[]),
  {kind:'action',id:'pause-world-tour',label:'Pro Tour',mark:'↗',help:'Your career: the PRO TOUR ladder, its tiers, venues and goal tapes.',run:()=>location.assign('/?screen=tour')},
  {kind:'action',id:'pause-main-menu',label:'Main Menu',mark:'↗',help:'Leave this session for the main menu.',run:()=>location.assign('/?screen=home')},
 ];
 const gameplay:BmRow[]=[
  ...(airControls?[{kind:'choice',id:'pause-air-catch',label:'Air Catch',options:[{value:'auto',label:'Auto'},{value:'manual',label:'Manual'}],get:airControls.get,set:v=>airControls.set(v as 'auto'|'manual'),def:'auto',help:'AUTO lands the catch for you. MANUAL times it on the release meter. Applies to your next air.'} satisfies BmRow]:[]),
  ...(airCarryControl?[{kind:'choice',id:'pause-air-carry',label:'Air Carry Assist',options:ON_OFF,get:airCarryControl.get,set:v=>airCarryControl.set(!!v),def:true,help:'Adds forward carry only when an air would fall behind the wave. Off: earn your own projection. Applies to your next air.'} satisfies BmRow]:[]),
  // TUBE RHYTHM (tube-rhythm.ts): timed prompts in the barrel for bonus points, nothing else; off, no prompts. Saved.
  {kind:'choice',id:'pause-tube-rhythm',label:'Tube Rhythm',options:ON_OFF,get:()=>tubeRhythmSetting.on,set:v=>tubeRhythmSetting.set(!!v),def:true,
   help:'In the barrel, button prompts slide to the line on a beat: hit them in time for bonus points on your tube, more the longer you stay in and the harder they get. Optional: a miss costs nothing but the points. Off: no prompts. Your choice is remembered.'} satisfies BmRow,
  // RIDER SPEED: the rider's cruise on the wave (ride-pace.ts); 90% is main.ts's RIDER_SPEED_DEFAULT, the owner's pick.
  ...(riderSpeedControl?[{kind:'choice',id:'pause-rider-speed',label:'Rider Speed',bar:'slider',options:riderSpeedControl.options.map(v=>({value:v,label:`${Math.round(v*100)}%`})),get:riderSpeedControl.get,set:v=>riderSpeedControl.set(Number(v)),def:riderSpeedControl.options.includes(.9)? .9:undefined,help:'How fast you cruise along the line. Climbs to the lip and the power line keep full drive, so airs still go.'} satisfies BmRow]:[]),
  // AIR SPEED: GROM75 / RIPPER85 / QS92 / CT100 / CHAMP110 / ICON125 / LEGEND150; the badge by the ride score shows it.
  ...(airSpeedControl?[{kind:'choice',id:'pause-air-speed',label:'Air Speed',options:airSpeedControl.options.map(v=>({value:v,label:airSpeedLabel(v)})),get:airSpeedControl.get,set:v=>airSpeedControl.set(Number(v)),help:'How fast airs play: a grom 75%, a ripper 85%, QS 92.5%, the CT 100%, CHAMP 110%, ICON 125% and LEGEND 150% past the CT. Shown on screen at all times.'} satisfies BmRow]:[]),
  // DEV · STAT POINTS: the whole range of stat points to feel, on the dev server only.
  ...(devStatsControl?[{kind:'choice',id:'pause-dev-stats',label:'Dev · Stat Points',options:devStatsControl.options,get:devStatsControl.get,set:v=>devStatsControl.set(String(v)),def:'earned',help:'Dev server only. Ride with no stat points (a novice), 3 on every rating, or all 36, in place of your own: tricks, spin, lift, speed and grip all follow. Earned: your own.'} satisfies BmRow]:[]),
  ...(flowControl?[{kind:'choice',id:'pause-flow-difficulty',label:'Flow Meter',options:(['easy','medium','hard'] as const).map(d=>({value:d,label:d[0].toUpperCase()+d.slice(1)})),get:flowControl.get,set:v=>flowControl.set(v as FlowDifficulty),def:'easy',help:()=>`${FLOW_DIFFICULTY[flowControl.get()].label.toLowerCase().replace(/^./,c=>c.toUpperCase())}. How quickly the flow meter fills as you link moves, and how fast it cools.`} satisfies BmRow]:[]),
  ...(scoresControl?[{kind:'choice',id:'pause-scores',label:'Scores',options:[{value:true,label:'On'},{value:false,label:'Off · Just Surf'}],get:scoresControl.get,set:v=>scoresControl.set(!!v),def:true,help:'Turn off to just surf: no points, combos, judging or wave scores on screen. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(notesControl?[{kind:'choice',id:'pause-judges-notes',label:"Judges' Notes",options:ON_OFF,get:notesControl.get,set:v=>notesControl.set(!!v),def:true,help:'One line after each wave on why it scored what it did, and a REPEAT tag when you do the same kind of move again. Fewer notes as your career climbs. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(bestsLine?[{kind:'note',id:'pause-bests',text:bestsLine} satisfies BmRow]:[]),
  ...(replayControl?[{kind:'choice',id:'pause-super-air-replays',label:'Super Air Replays',options:ON_OFF,get:replayControl.get,set:v=>replayControl.set(!!v),def:true,help:'Automatically replay landed and wiped-out Super Air attempts. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(outfitControl?[{kind:'choice',id:'pause-outfit',label:'Outfit',options:[{value:'tee',label:'Tee + Boardies'},{value:'boardshorts',label:'Boardies Only'}],get:outfitControl.get,set:v=>outfitControl.set(v as 'boardshorts'|'tee'),help:'What your surfer wears: a T-shirt over the boardshorts, or the boardshorts alone.'} satisfies BmRow]:[]),
 ];
 // VIBRATION (pad-haptics.ts; the user, Nov 21 2026: "lets add some basic haptic feedback for the PS5 controller"):
 // on or off, and how strong; saved. Each change gives a bump so the strength can be felt.
 const vibration:BmRow[]=[
  {kind:'choice',id:'pause-vibration',label:'Vibration',options:ON_OFF,get:()=>haptics.settings.on,set:v=>{haptics.set({on:!!v});haptics.preview();},def:true,
   help:'The controller rumbles on the pop-up, landings, lip hits, hard carves, in the tube, on wipeouts and callouts, and ticks in the menus. Your choice is remembered.'},
  {kind:'choice',id:'pause-vibration-strength',label:'Vibration Strength',options:(['low','medium','high'] as const).map(l=>({value:l,label:l[0].toUpperCase()+l.slice(1)})),
   get:()=>haptics.settings.level,set:v=>{haptics.set({level:v as HapticLevel});haptics.preview();},def:'medium',hidden:()=>!haptics.settings.on,
   help:'How hard the controller rumbles. Your choice is remembered.'},
 ];
 const controls:BmRow[]=[
  ...vibration,
  ...(controlPlan?[
   {kind:'choice',id:'pause-control-plan',label:'Control Scheme',options:[{value:'classic',label:'Plan A'},{value:'flow',label:'Plan B'}],get:controlPlan.get,set:v=>controlPlan.set(v as ControlPlan),def:'classic',
    help:()=>controlPlan.get()==='flow'?'Plan B · Flow-Combo: earn speed with pumps, keep the line alive and bank your combo.':'Plan A · the existing controls and scoring.'},
   {kind:'note',id:'pause-plan-status',text:()=>{const selected=controlPlan.get(),active=activePlan();return selected!==active?`${planName(active)} is active. ${planName(selected)} is saved for your next ride. Restart below to apply it now.`:`${planName(active)} is active. Your choice is saved for future rides.`;}},
   {kind:'action',id:'pause-plan-restart',label:()=>`Restart Ride With ${planName(controlPlan.get())}`,mark:'↗',hidden:()=>controlPlan.get()===activePlan(),help:'This restarts your current ride with the scheme you picked.',run:()=>{close();controlPlan.restart();}},
  ] satisfies BmRow[]:[]),
  {kind:'section',id:'pause-plan-b-title',label:'Plan B · Flow-Combo',hidden:()=>activePlan()!=='flow'},
  ...PLAN_B_CONTROLS.map(c=>({kind:'action',label:c.action,value:c.pad.split(' · ')[0],mark:'',pad:c.button,hidden:()=>activePlan()!=='flow',help:`${c.pad}. Keyboard: ${c.key}.`,run:()=>{}}) satisfies BmRow),
  ...PLAN_B_NOTES.map(n=>({kind:'note',text:n,hidden:()=>activePlan()!=='flow'}) satisfies BmRow),
 ];
 // (A view only some locations have, the Carpark view at Angourie, is left out elsewhere.) The ‹ › cycler and the
 // picker that pressing the row opens (game-view-picker.ts) offer the same views.
 const viewOptions=()=>cameraViewControl?cameraViewControl.options.filter(v=>cameraViewControl.shown?.(v.value)!==false):[];
 const camera:BmRow[]=[
  ...(cameraViewControl?[{kind:'choice',id:'pause-game-view',label:'Game View',options:viewOptions,get:cameraViewControl.get,set:v=>cameraViewControl.set(String(v)),
   sub:()=>`${root.dataset.input==='pad'?'✕':'Enter or click'} · see all ${viewOptions().length} views`,
   def:cameraViewControl.options.some(v=>v.value===BROADCAST_CAMERA)?BROADCAST_CAMERA:undefined,help:'Where the camera watches you surf from. Broadcast cuts between the filmers like a TV director. Press to see every view at once, or step through them with ‹ ›.'} satisfies BmRow]:[]),
  ...(cameraShakeControl?[{kind:'choice',id:'pause-camera-shake',label:'Camera Shake',options:ON_OFF,get:cameraShakeControl.get,set:v=>cameraShakeControl.set(!!v),def:true,help:'The small handheld wobble on every camera. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(trickBlurControl?[{kind:'choice',id:'pause-trick-blur',label:'Trick Blur',options:ON_OFF,get:trickBlurControl.get,set:v=>trickBlurControl.set(!!v),def:true,help:'Motion blur on the rider and board: full through flips, a touch through other airs and lip moves. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(filmGrainControl?[{kind:'choice',id:'pause-film-grain',label:'Film Grain',options:ON_OFF,get:filmGrainControl.get,set:v=>filmGrainControl.set(!!v),def:true,help:'Fine film grain over the background in the filmed views: the jet skis, drones and beach cameras. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(depthOfFieldControl?[{kind:'choice',id:'pause-depth-of-field',label:'Depth Of Field',options:ON_OFF,get:depthOfFieldControl.get,set:v=>depthOfFieldControl.set(!!v),def:true,help:'Lens blur away from the rider: the background softening in the filmed views, the long-lens beach cameras, and the focus pull on big airs. Off keeps everything sharp. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(flyLookControl?[{kind:'choice',id:'pause-fly-look',label:'Fly Around Lens',options:[{value:'clear',label:'Clear'},{value:'film',label:'Film'}],get:flyLookControl.get,set:v=>flyLookControl.set(v as 'film'|'clear'),def:'clear',help:'How Fly Around films. FILM: grain, a darkened frame edge and a long lens’s blur away from the rider, for screengrabs. CLEAR: everything sharp. F or Triangle switches it while flying. Film Grain and Depth Of Field above don’t change it. Your choice is remembered.'} satisfies BmRow]:[]),
 ];
 const weather=weatherControl?createPauseWeather(weatherControl):undefined;
 // Water Model and Water Art: a still of each choice and what it costs to run on the right (water-look-panel.ts).
 const waterModels=[{value:'a',label:'A · Current'},{value:'b',label:'B · Clearwater'},{value:'c',label:'C · Photographic'},{value:'d',label:'D · NAGI Ocean'},{value:'e',label:'E · web-ocean'}] as const;
 const modelLook=()=>waterModelControl?WATER_MODEL_PREVIEWS[waterModelControl.get()]:undefined,artLook=()=>waterArtControl?WATER_ART_PREVIEWS[waterArtControl.get()]:undefined;
 const modelName=()=>waterModels.find(o=>o.value===waterModelControl?.get())?.label??'',artName=()=>waterArtControl?.options.find(o=>o.value===waterArtControl.get())?.label??'';
 const world:BmRow[]=[
  ...(weather?[{kind:'section',label:'Weather & Sky'},...weather.rows] satisfies BmRow[]:[]),
  ...(graphicsControl||waterModelControl||waterArtControl||roundBarrelControl?[{kind:'section',label:'Picture'} satisfies BmRow]:[]),
  ...(graphicsControl?[{kind:'choice',id:'pause-graphics',label:'Graphics',options:GRAPHICS_QUALITIES.map(q=>({value:q,label:GRAPHICS_LABELS[q][0]+GRAPHICS_LABELS[q].slice(1).toLowerCase()})),get:graphicsControl.get,set:v=>graphicsControl.set(v as GraphicsQuality),help:'How many pixels the game draws, and its extra effects. HIGH: full detail. AUTO: drops the resolution when frames run slow and brings it back when there is room. MEDIUM: fewer pixels. LOW: fewer still, no soft foam edges, reflections held still. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(waterModelControl?[{kind:'choice',id:'pause-water-model',label:'Water Model',options:waterModels,get:waterModelControl.get,set:v=>waterModelControl.set(v as 'a'|'b'|'c'|'d'|'e'),help:()=>{const p=modelLook();return p?`${modelName()}: ${p.look}`:'Water model comparison: A current water, B Clearwater trial, C photographic, D NAGI open ocean, E web-ocean sea and sky.';}} satisfies BmRow]:[]),
  ...(waterArtControl?[{kind:'choice',id:'pause-water-art',label:'Water Art',options:waterArtControl.options,get:waterArtControl.get,set:v=>waterArtControl.set(Number(v)),help:()=>{const p=artLook();return p?`${artName()}: ${p.look}`:`Water art direction: ${artName()}.`;}} satisfies BmRow]:[]),
  ...(roundBarrelControl?[{kind:'choice',id:'pause-round-barrel',label:'Round Barrel',options:[{value:'off',label:'Off'},{value:'arcade',label:'Arcade'},{value:'real',label:'Real'}],get:roundBarrelControl.get,set:v=>roundBarrelControl.set(v as RoundBarrel),def:'off',help:()=>`Barrels curl over as a round O with a thick lip. ${roundBarrelControl.get()==='real'?'REAL: in the water’s own colour and light, nothing painted on.':roundBarrelControl.get()==='arcade'?'ARCADE: a painted cobalt body with white streaks up the face, in the colour of each break’s water.':'ARCADE paints it cobalt with white streaks up the face; REAL leaves it in the water’s own colour.'} Teahupoʻo and Pipeline keep their wide pitching tube; Lowers and Waimea keep their own wave. Your choice is remembered.`} satisfies BmRow]:[]),
 ];
 const audio:BmRow[]=[
  ...(musicControl?.rows??[]),
  ...(natureControl?[{kind:'choice',id:'pause-nature-mode',label:'Nature Mode',options:[{value:false,label:'Off · Music'},{value:true,label:'On · Ocean Only'}],get:natureControl.get,set:v=>natureControl.set(!!v),def:false,help:'No music or commentary: just wind, waves crashing, mist in the barrel and the odd gull overhead. Your choice is remembered.'} satisfies BmRow]:[]),
  ...(openSfxMixer?[{kind:'action',id:'pause-sfx-mixer',label:'SFX Mixer',mark:'›',help:'Balance every sound effect: preview each one and set its level. Changes are live; save to keep your mix.',run:()=>openSfxMixer()} satisfies BmRow]:[]),
 ];
 const tabs:BmTab[]=[
  {id:'session',label:'Session',rows:session,nav:'Pause menu',intro:'Your session stays right here.'},
  ...(gameplay.length?[{id:'gameplay',label:'Gameplay',rows:gameplay}]:[]),
  ...(controlPlan?[{id:'controls',label:'Controls',rows:controls,visual:padVisual(()=>[...PLAN_B_CALLOUTS],()=>activePlan()==='flow'?'Plan B · Flow-Combo':'Plan B shown · you’re on Plan A')}]:[]),
  ...(camera.length?[{id:'camera',label:'Camera',rows:camera}]:[]),
  ...(world.length?[{id:'world',label:'World',rows:world,helpAt:'top' as const,visual:waterLookVisual({'pause-water-model':{preview:modelLook,name:modelName,against:'A'},'pause-water-art':{preview:artLook,name:artName,against:'V1'}},[...Object.values(WATER_MODEL_PREVIEWS),...Object.values(WATER_ART_PREVIEWS)])}]:[]),
  ...(audio.length?[{id:'audio',label:'Audio',rows:audio}]:[]),
  // (Everything that came from someone else, and its terms: game-credits.ts.)
  // Its first plate opens the changelog, a page of its own (game-changelog.ts).
  {id:'credits',label:'Credits',rows:[
   {kind:'section',label:'This Version'},
   {kind:'action',id:'pause-version',label:'Version',sub:'Pre-release build',value:GAME_VERSION,mark:'',help:`You are playing version ${GAME_VERSION}, a pre-release build.`,run:()=>{}},
   {kind:'action',id:'pause-changelog',label:'What’s Changed',sub:'Every feature, change and fix since the first wave',value:`${changelogCount()} changes`,mark:'›',help:'The whole story of the game so far, by part of the game: what is new, what changed, what was fixed and what moved under the hood.',run:()=>show('changelog')},
   ...creditRows()],intro:'With thanks to everyone whose work is in here.'},
 ];

 // Relax & Watch: the PVM on the right, its channel and a clip of your own on the left.
 const cinema=document.createElement('section');cinema.className='pause-cinema';cinema.setAttribute('aria-label','PUNX Pro Surfing video lounge');
 cinema.innerHTML=`<div class="pause-pvm-rig"><div class="pvm-hanger" aria-hidden="true">${[0,1].map(n=>`<div class="pvm-vine pvm-vine-${n}"><span class="pvm-coir"></span>${[0,1,2,3,4].map(i=>`<i class="pvm-leaf" style="--leaf:${i}"></i>`).join('')}<b class="pvm-husk-knot"></b></div>`).join('')}</div><div class="pause-pvm"><img class="pause-pvm-cabinet" src="/assets/ui/pvm-vines-arcade-v1.png" alt="" aria-hidden="true" decoding="async"><div class="pvm-face"><div class="pvm-glass"><video playsinline controls preload="metadata" muted hidden aria-label="Archive video"></video><div class="pvm-standby"><div class="pvm-bars" aria-hidden="true"></div><div class="pvm-standby-copy"><span>PUNX TELEVISION</span><strong>NO TAPE<br>LOADED.</strong><p>The AI surf archive is coming soon.</p><small>STANDBY / CH 01</small></div></div><div class="pvm-scanlines" aria-hidden="true"></div></div></div><div class="pvm-console"><div class="pvm-dials" role="group" aria-label="PVM channels">${[1,2,3].map(n=>`<button type="button" data-pvm-channel="${n}" aria-label="PVM channel ${n}" aria-pressed="false" tabindex="-1">${n}</button>`).join('')}</div></div></div></div><input type="file" hidden accept="video/*,.mp4,.webm,.mov" aria-label="Choose an archive video">`;
 const video=cinema.querySelector('video')!,standby=cinema.querySelector<HTMLElement>('.pvm-standby')!,input=cinema.querySelector<HTMLInputElement>('input')!;
 let channel:PvmChannel=1,tuneGeneration=0,tapeTitle='No rush. Stay a while.',videoStatus='';const channelUrls=new Map<number,{url:string;revision:string}>();
 const watchRows:BmRow[]=[
  {kind:'choice',id:'pause-channel',label:'Channel',options:[1,2,3].map(n=>({value:n,label:`CH 0${n}`})),get:()=>channel,set:v=>void tune(Number(v) as PvmChannel),help:'Tune the PVM. Assign each channel’s movie in Audio Settings.'},
  {kind:'action',id:'pause-load',label:'Preview A Clip',mark:'↗',help:'Play a video of your own on the PVM. Preview only: save channels in Audio Settings.',run:()=>input.click()},
  {kind:'action',id:'pause-cinema-resume',label:'Resume Surfing',mark:'↗',help:'Back into your session.',run:()=>leave()},
  {kind:'note',id:'pause-tape-title',text:()=>tapeTitle},
  {kind:'note',id:'pause-video-status',text:()=>videoStatus},
 ];
 // Change location: every break, the one you are at marked.
 const placeRows:BmRow[]=changeLocation?changeLocation.options.map(o=>({kind:'action',id:`pause-location-${o.id}`,label:o.name,sub:o.region,mark:'↗',value:()=>o.id===changeLocation.current()?'You’re Here':lockedHow(o.id)!==undefined?'Locked':'',
  help:()=>o.id===changeLocation.current()?`You’re surfing ${o.name}. Choose it to go back to the waves.`:lockedHow(o.id)!==undefined?`${o.name} is locked. ${lockedHow(o.id)||'Unlock it by playing through the game'}.`:`Surf ${o.name}, ${o.region}. The new break loads with your surfer and settings.`,
  // (A locked location is listed, so the player sees what is still to earn, but it never loads from here: the user,
  // Nov 25 2026, "making sure the locked surfers and locked locations arent accessible via the pause menu".)
  run:()=>{if(o.id===changeLocation.current()){leave();return;}const how=lockedHow(o.id);if(how!==undefined){placesNote=`${o.name} is locked. ${how||'Unlock it by playing through the game'}.`;menu.refresh();return;}placesNote=`Heading to ${o.name}…`;menu.refresh();changeLocation.go(o.id);}}) satisfies BmRow):[];
 const lockedHow=(id:string)=>changeLocation?.locked?.(id);
 let placesNote='';
 // The highlighted break's photo on the right (the user, Oct 30 2026: "add photo of each location rhs of page when user
 // highlights each location"); the break you're at before any is highlighted. Two layers cross-fade between breaks.
 const placePhoto:BmVisual=host=>{
  const frame=document.createElement('figure');frame.className='pause-location-photo';
  const layers=[0,1].map(()=>frame.appendChild(Object.assign(document.createElement('img'),{alt:'',decoding:'async'})));
  host.append(frame);
  // Warm the cache so moving down the list never waits on a download.
  for(const o of changeLocation?.options??[])new Image().src=locationPhoto(o.id);
  let shown='',top=0;
  return {update(row){
   const id=row?.id?.startsWith('pause-location-')?row.id.slice('pause-location-'.length):changeLocation?.current()??'';
   // (By address: a photo just taken in Fly Around comes back with a new one.)
   const src=id?locationPhoto(id):'';
   if(!src||src===shown)return;shown=src;
   const next=layers[1-top];
   next.onload=()=>{if(shown!==src)return;next.classList.add('on');layers[top].classList.remove('on');top=1-top;frame.dataset.missing='false';};
   next.onerror=()=>{if(shown===src)frame.dataset.missing='true';};
   next.src=src;
  }};
 };
 const menu=createBrushMenu(root,{
  pages:[
   {id:'menu',title:'Paused',subtitle:'Off The Clock',tabs,back:'Resume'},
   {id:'watch',title:'Relax & Watch',subtitle:'The Surf Archive',tabs:[{id:'watch',label:'Watch',rows:watchRows,visual:host=>{host.append(cinema);return {update(){}};}}],className:'pause-watch-page'},
   {id:'places',title:'Location',subtitle:'Where To Next?',tabs:[{id:'places',label:'Places',rows:placeRows,visual:placePhoto,intro:()=>placesNote||'The new break loads with your surfer and settings.'}],className:'pause-locations'},
   {id:'stats',title:'Stats',tabs:[{id:'stats',label:'Ratings',rows:[],nav:'Ratings',helpAt:'top'}],className:'pause-stats'},
   {id:'changelog',title:'Changelog',subtitle:'Since The First Wave',tabs:changelogTabs(),className:'pause-changelog'},
  ],
  back:page=>back(page),
 });
 // The stats page's ratings (stat-points-screen.ts) are its own buttons in the page's nav; its kicker and footnote go
 // under the title and in the side strip.
 const statsPage=menu.el('stats');
 statsPage.querySelector('.bm-subtitle')!.classList.add('pause-kicker');
 const footnote=document.createElement('p');footnote.className='pause-footnote';statsPage.querySelector('.bm-side')!.append(footnote);
 const stats=statsControl?.mount(statsPage);
 menu.el('watch').querySelector('.bm-visual')!.classList.add('pause-watch-visual');
 // Game View: pressing the row (✕ / Enter / a click on it, not its ‹ ›) opens every view at once over the tab.
 const menuPage=menu.el('menu'),backLabel=menuPage.querySelector<HTMLElement>('[data-foot="back"]>span:last-child')!;
 const views=cameraViewControl?createGameViewPicker({get:cameraViewControl.get,set:v=>{cameraViewControl.set(v);menu.refresh();},options:viewOptions},
  {body:menuPage.querySelector('.bm-body')!,stage:root,
   closed:()=>{backLabel.textContent='Resume';if(root.open)menu.focus('pause-game-view');}}):undefined;
 function openViews(){if(!views)return;backLabel.textContent='Back';views.show();}
 const onViewRow=()=>menu.page==='menu'&&menu.focusedRow()?.id==='pause-game-view';
 root.addEventListener('click',e=>{const t=e.target as HTMLElement;if(views&&t.closest('#pause-game-view')&&!t.closest('[data-step],.bm-bar')){e.stopPropagation();e.preventDefault();openViews();}},true);
 menuPage.querySelector('.bm-tabs')?.addEventListener('click',()=>views?.close(),true);

 function show(page:'menu'|'watch'|'places'|'stats'|'changelog',focusId?:string){
  root.dataset.view=page==='menu'?'menu':page==='watch'?'cinema':page==='places'?'locations':page==='changelog'?'changelog':'stats';
  if(page!=='watch'){tuneGeneration++;stopVideo();}
  if(page==='stats')stats?.refresh();
  if(page==='places')placesNote='';
  const here=changeLocation?`pause-location-${changeLocation.current()}`:undefined;
  menu.show(page,undefined,focusId??(page==='places'?here:undefined));
  if(page==='watch')void tune(channel);
 }
 function channelButtons(){cinema.querySelectorAll<HTMLButtonElement>('[data-pvm-channel]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.pvmChannel)===channel)));}
 function emptyChannel(){stopVideo();video.removeAttribute('src');video.load();video.hidden=true;standby.hidden=false;tapeTitle=`Channel ${channel} · No movie assigned`;cinema.querySelector('.pvm-standby-copy small')!.textContent=`STANDBY / CH 0${channel}`;cinema.querySelector('.pvm-standby-copy p')!.textContent='Assign this channel in Audio Settings.';videoStatus='';menu.refresh();}
 async function tune(next:PvmChannel){const ticket=++tuneGeneration;channel=next;channelButtons();stopVideo();videoStatus='Tuning channel '+channel+'…';menu.refresh();try{const rows=await readPvmVideos();if(disposed||ticket!==tuneGeneration||!root.open||root.dataset.view!=='cinema')return;const movie=rows.find(v=>v.channel===channel);if(!movie){emptyChannel();return;}let cached=channelUrls.get(channel);if(!cached||cached.revision!==movie.revision){if(cached)URL.revokeObjectURL(cached.url);cached={url:movie.url??URL.createObjectURL(movie.blob!),revision:movie.revision};channelUrls.set(channel,cached);}load(cached.url,`CH 0${channel} · ${movie.name}`);}catch{if(ticket===tuneGeneration&&!disposed){emptyChannel();videoStatus='Saved channels could not load. Try opening the lounge again.';menu.refresh();}}}
 cinema.querySelectorAll<HTMLButtonElement>('[data-pvm-channel]').forEach(b=>b.onclick=()=>void tune(Number(b.dataset.pvmChannel) as PvmChannel));
 let localUrl='',wasPlaying=false,disposed=false,optionsHeld=true,keyed=false,away=false,previousFocus:HTMLElement|null=null;
 function stopVideo(){video.pause();wasPlaying=false;}
 function load(url:string,title:string){stopVideo();video.src=url;video.hidden=false;standby.hidden=true;tapeTitle=title;videoStatus='';menu.refresh();void video.play().catch(()=>{videoStatus='Press play on the monitor to start your clip.';menu.refresh();});}
 /** Back a step: from the lounge, the places or the stats to the menu, from the menu to the waves. */
 function back(page=menu.page){if(views?.open){views.close();return;}if(page==='watch')show('menu','pause-watch');else if(page==='places')show('menu','pause-change-location');else if(page==='stats')show('menu','pause-stats');else if(page==='changelog')show('menu','pause-changelog');else leave();}
 const cheats=createCheatEntry(),cheatPad=createPadCheatReader(),cheatNote=document.createElement('p');let noticeTimer=0;
 cheatNote.className='pause-cheat';cheatNote.setAttribute('role','status');cheatNote.hidden=true;root.append(cheatNote);
 function cheatInput(input:ReturnType<typeof keyCheatInput>){
  const hit=input&&onCheat?cheats.press(input):undefined;if(!hit)return;
  cheatNote.textContent=onCheat!(hit);cheatNote.hidden=false;clearTimeout(noticeTimer);
  noticeTimer=window.setTimeout(()=>{cheatNote.hidden=true;},6000);
 }
 function close(){views?.close();clearTimeout(noticeTimer);cheatNote.hidden=true;tuneGeneration++;stopVideo();if(root.open)root.close();document.body.classList.remove('pause-lounge-open');previousFocus?.focus({preventScroll:true});}
 function leave(){close();resume();}
 input.onchange=()=>{const file=input.files?.[0];if(!file)return;tuneGeneration++;cinema.querySelectorAll('[data-pvm-channel]').forEach(b=>b.setAttribute('aria-pressed','false'));if(localUrl)URL.revokeObjectURL(localUrl);localUrl=URL.createObjectURL(file);load(localUrl,file.name);input.value='';};
 video.onerror=()=>{videoStatus='This video could not play. Try an MP4 or WebM clip.';menu.refresh();};
 root.addEventListener('cancel',e=>{e.preventDefault();back();});
 const pad=createBrushPad();
 const key=(e:KeyboardEvent)=>{
  if(!root.open||!root.contains(e.target as Node))return;e.stopImmediatePropagation();keyed=true;
  if(!e.repeat&&e.target!==video)cheatInput(keyCheatInput(e.code));
  if(e.target===video&&e.code!=='Escape'&&e.code!=='ArrowUp'&&e.code!=='ArrowDown')return;
  // Space resumes (the game's pause key), except on the places page where it goes.
  if(e.code==='Space'&&menu.page!=='places'&&menu.page!=='stats'){e.preventDefault();if(!e.repeat)leave();return;}
  if(e.repeat&&(e.code==='Escape'||e.code==='Enter'||e.code==='Space'))return;
  if(views?.open){menu.setInput('keys');if(views.key(e)){e.preventDefault();return;}}
  else if((e.code==='Enter'||e.code==='NumpadEnter')&&onViewRow()){e.preventDefault();openViews();return;}
  if(menu.key(e))e.preventDefault();
 };
 window.addEventListener('keydown',key,true);
 const visibility=()=>{if(document.hidden){wasPlaying=!video.paused;video.pause();}else if(wasPlaying&&root.open&&root.dataset.view==='cinema'){wasPlaying=false;void video.play().catch(()=>{});}};
 document.addEventListener('visibilitychange',visibility);
 return {
  /** Repaint the open page (a value changed outside the menu, e.g. songs finished adding). */
  refresh(){if(root.open)menu.refresh();},
  open(){if(disposed||root.open)return;previousFocus=document.activeElement as HTMLElement;pad.reset();optionsHeld=true;cheats.reset();cheatPad.reset();keyed=false;away=false;root.showModal();document.body.classList.add('pause-lounge-open');show('menu','pause-resume');
   if(!video.src&&PAUSE_ARCHIVE_CLIPS.length){video.src=PAUSE_ARCHIVE_CLIPS[0].url;video.hidden=false;standby.hidden=true;tapeTitle=PAUSE_ARCHIVE_CLIPS[0].title;}},close,
  get active(){return root.open;},get watching(){return root.open&&root.dataset.view==='cinema';},get videoAudible(){return root.open&&!video.hidden&&!video.paused&&!video.muted&&video.volume>0;},
  update(gamepad:Gamepad|undefined,now:number){if(!root.open||document.hidden)return;
   // (While a dialog opened from here has focus, the SFX mixer or the session desk, the pad is theirs; back here, buttons
   // still held from closing it don't count.)
   if(!root.contains(document.activeElement)){away=true;return;}if(away){away=false;pad.reset();optionsHeld=true;}
   root.dataset.controller=gamepad?'connected':'waiting';if(gamepad&&!keyed)menu.setInput('pad');const options=!!gamepad?.buttons[9]?.pressed;if(options&&!optionsHeld){optionsHeld=true;leave();return;}optionsHeld=options;if(options)return;for(const input of cheatPad.read(gamepad))cheatInput(input);const intent=pad.read(gamepad,now);if(intent.dy||intent.dx)root.dataset.lastPadInput=`move:${intent.dy||intent.dx}`;if(intent.confirm)root.dataset.lastPadInput='confirm';
   if(views?.open){if(intent.dx||intent.dy||intent.confirm||intent.back)menu.setInput('pad');const rest=views.pad(intent);if(rest)menu.pad(rest);}
   else if(intent.confirm&&onViewRow()){menu.setInput('pad');openViews();}
   else menu.pad(intent);},
  dispose(){disposed=true;clearTimeout(noticeTimer);close();video.removeAttribute('src');video.load();if(localUrl)URL.revokeObjectURL(localUrl);for(const {url} of channelUrls.values())URL.revokeObjectURL(url);channelUrls.clear();window.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);root.remove();},
 };
}
