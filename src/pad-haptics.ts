/** Basic pad haptics (the user, Nov 21 2026: "also lets add some basic haptic feedback for the PS5 controller").
 * Short effects through the Gamepad API's `vibrationActuator.playEffect('dual-rumble', …)`, which drives a DualSense's
 * two rumble motors in Chrome and Safari on macOS (Firefox's older `hapticActuators[0].pulse` as a fallback). `strong` is
 * the big low motor, `weak` the small high one, both 0..1; times in ms. Every effect is short: no constant buzzing. The
 * only held ones (a hard carve's rail load, the lip throwing over in the tube) are faint, and a carve's stops after
 * HAPTIC_CARVE.max seconds. Off in Pause › Controls (VIBRATION, and its strength), saved with the other settings. Ride
 * effects stop while paused, in replays and when the tab is hidden; menu ticks play in menus (the pause menu too).
 * Without a pad, or a browser that can't rumble one, everything here does nothing. Adaptive triggers and the DualSense's
 * HD haptics need WebHID: not here. */
import type {MoveSound} from './surf-action-audio';

export type HapticEvent='popup'|'landing'|'landing-sketchy'|'reentry'|'snap'|'floater-landing'|'blowout'|'spit'|'lip-clip'|'wipeout'
 |'stacked'|'gnarly'|'crazy'|'combo-letter'|'combo-complete'|'menu-move'|'menu-confirm'|'menu-back'|'rhythm-hit'|'rhythm-perfect'|'rhythm-miss';
/** One rumble: `delay` after the effect starts, `duration` long. */
export interface HapticPulse {readonly delay:number;readonly duration:number;readonly strong:number;readonly weak:number}
/** `ride` effects are held back while paused, in replays and with the tab hidden; `menu` ones only with the tab hidden.
 * `priority`: a pattern still playing is never cut by a lower one (a menu tick never cuts a wipeout). `floor`: what an
 * `amount` of 0 plays at (a share of the pulses' strength; 1 = fixed); `stretch`: lengths grow with the amount too. */
export interface HapticSpec {readonly label:string;readonly channel:'ride'|'menu';readonly priority:number;readonly pulses:readonly HapticPulse[];readonly floor?:number;readonly stretch?:boolean}
const P=(delay:number,duration:number,strong:number,weak:number):HapticPulse=>({delay,duration,strong,weak});
/** The table, at full strength (VIBRATION STRENGTH HIGH); MEDIUM and LOW scale it by HAPTIC_LEVELS. */
export const HAPTIC_EFFECTS:Readonly<Record<HapticEvent,HapticSpec>>={
 popup:{label:'Pop-up: caught the wave',channel:'ride',priority:3,pulses:[P(0,110,.6,.3)]},
 landing:{label:'Air landed clean (bigger with height)',channel:'ride',priority:3,floor:.45,stretch:true,pulses:[P(0,150,.75,.4)]},
 'landing-sketchy':{label:'Air landed sketchy: a heavier thud and a wobble',channel:'ride',priority:4,floor:.6,stretch:true,pulses:[P(0,220,1,.55),P(260,90,.3,.45)]},
 reentry:{label:'Re-entry hit at the lip: a sharp snap',channel:'ride',priority:3,pulses:[P(0,60,.35,.9)]},
 snap:{label:'Snap / fin blast at the lip',channel:'ride',priority:3,pulses:[P(0,55,.3,.85)]},
 'floater-landing':{label:'Floater landed',channel:'ride',priority:3,pulses:[P(0,100,.5,.35)]},
 blowout:{label:'Barrel blowout blast',channel:'ride',priority:4,pulses:[P(0,180,.85,.7),P(200,140,.45,.35)]},
 spit:{label:'Spat out of the barrel',channel:'ride',priority:4,pulses:[P(0,150,.55,.8)]},
 'lip-clip':{label:'Clipped by the lip',channel:'ride',priority:5,pulses:[P(0,120,1,1)]},
 wipeout:{label:'Wipeout: big rumble, then a fade (bigger with severity)',channel:'ride',priority:5,floor:.65,pulses:[P(0,240,1,.8),P(240,200,.7,.45),P(440,200,.45,.25),P(640,240,.25,.1)]},
 stacked:{label:'STACKED callout',channel:'ride',priority:3,pulses:[P(0,45,.3,.55),P(95,45,.3,.55)]},
 gnarly:{label:'GNARLY callout',channel:'ride',priority:3,pulses:[P(0,50,.35,.6),P(95,50,.45,.7),P(190,70,.6,.85)]},
 crazy:{label:'CRAZY!!! callout',channel:'ride',priority:4,pulses:[P(0,50,.4,.65),P(90,50,.5,.75),P(180,50,.6,.85),P(270,170,.95,1)]},
 'combo-letter':{label:'C-O-M-B-O letter picked up',channel:'ride',priority:2,pulses:[P(0,35,0,.45)]},
 'combo-complete':{label:'All five C-O-M-B-O letters',channel:'ride',priority:3,pulses:[P(0,40,0,.5),P(90,120,.45,.8)]},
 'menu-move':{label:'Menu: selection moved',channel:'menu',priority:1,pulses:[P(0,30,.05,.32)]},
 'menu-confirm':{label:'Menu: confirm',channel:'menu',priority:1,pulses:[P(0,60,.3,.55)]},
 'menu-back':{label:'Menu: back',channel:'menu',priority:1,pulses:[P(0,35,.1,.3)]},
 'rhythm-hit':{label:'Barrel rhythm: hit',channel:'ride',priority:2,pulses:[P(0,40,.15,.45)]},
 'rhythm-perfect':{label:'Barrel rhythm: perfect',channel:'ride',priority:2,pulses:[P(0,45,.3,.7),P(80,35,.2,.5)]},
 'rhythm-miss':{label:'Barrel rhythm: miss',channel:'ride',priority:2,pulses:[P(0,120,.5,.1)]},
};
export const HAPTIC_EVENTS=Object.keys(HAPTIC_EFFECTS) as HapticEvent[];
/** The held rumbles, at full strength: a hard carve's (rising with the rail load) and the tube's (the lip throwing over,
 * deeper = more). Low motor mostly, faint. */
export const HAPTIC_HOLDS={carve:{strong:.45,weak:.12,floor:.3},barrel:{strong:.24,weak:0,floor:.5}} as const;
export type HapticHold=keyof typeof HAPTIC_HOLDS;
/** A carve's held rumble: from `start` of the rail load (|bank| over its range, HAPTIC_CARVE.bank) till it eases below
 * `end`, at most `max` s; another needs the rail let off below `rearm` first. */
export const HAPTIC_CARVE={bank:[.28,.72] as const,start:.45,end:.3,rearm:.25,max:.45,speed:3};
/** A held rumble is sent as overlapping `length` ms effects, one each `every` ms. */
const HOLD_REFRESH={every:90,length:130};

export type HapticLevel='low'|'medium'|'high';
export const HAPTIC_LEVELS:Readonly<Record<HapticLevel,number>>={low:.5,medium:.75,high:1};
export interface HapticSettings {on:boolean;level:HapticLevel}
export const HAPTIC_DEFAULTS:Readonly<HapticSettings>={on:true,level:'medium'};
export const HAPTICS_STORAGE_KEY='breakwater-vibration-v1';
type Store=Pick<Storage,'getItem'|'setItem'>;
export function readHapticSettings(storage?:Store):HapticSettings{
 try{const raw=JSON.parse(storage?.getItem(HAPTICS_STORAGE_KEY)??'null') as Partial<HapticSettings>|null;
  return {on:typeof raw?.on==='boolean'?raw.on:HAPTIC_DEFAULTS.on,level:raw?.level&&raw.level in HAPTIC_LEVELS?raw.level:HAPTIC_DEFAULTS.level};
 }catch{return {...HAPTIC_DEFAULTS};}
}
export function saveHapticSettings(storage:Store|undefined,settings:HapticSettings){try{storage?.setItem(HAPTICS_STORAGE_KEY,JSON.stringify(settings));}catch{}}

const clamp01=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0,r3=(v:number)=>Math.round(v*1000)/1000;
/** An event's pulses at `amount` (0..1: a landing's height and how sketchy, a wipeout's severity) and strength `level`. */
export function hapticEffect(event:HapticEvent,amount=1,level:HapticLevel='medium'):HapticPulse[]{
 const spec=HAPTIC_EFFECTS[event],k=HAPTIC_LEVELS[level],size=spec.floor===undefined?1:spec.floor+(1-spec.floor)*clamp01(amount);
 const length=spec.stretch?.6+.4*size:1;
 return spec.pulses.map(p=>({delay:Math.round(p.delay*length),duration:Math.round(p.duration*length),strong:r3(clamp01(p.strong*size*k)),weak:r3(clamp01(p.weak*size*k))}));
}
export function holdEffect(kind:HapticHold,level01:number,level:HapticLevel='medium'){
 const h=HAPTIC_HOLDS[kind],k=HAPTIC_LEVELS[level],size=h.floor+(1-h.floor)*clamp01(level01);
 return {strong:r3(h.strong*size*k),weak:r3(h.weak*size*k)};
}
/** Who may rumble now: off, a hidden tab and no pad stop everything; pause and replays stop the ride's effects only. */
export function hapticGate(settings:HapticSettings,channel:'ride'|'menu',state:{hidden:boolean;suppressed:boolean}){
 return settings.on&&!state.hidden&&(channel==='menu'||!state.suppressed);
}
/** How an air came down: its peak height (m), the landing's angle off the line (rad), its impact speed (m/s) and a
 * tail-first catch. `height` 0..1 sizes the thud; `sketchy` picks the heavier one. */
export function landingFeel(peak:number,angle:number,impact:number,tailFirst=false){
 const deg=Math.abs(angle)*180/Math.PI,sketch=clamp01((deg-12)/25)+(tailFirst?.4:0)+.5*clamp01((impact-6)/6);
 return {height:clamp01((peak-.4)/3.6),sketchy:sketch>=.5};
}
/** A move's SFX moment (surf-action-audio.ts moveSoundEvents) and the haptic it plays, if any. */
export const MOVE_HAPTICS:Partial<Record<MoveSound,HapticEvent>>={'sfx:reentry':'reentry','sfx:snap':'snap','sfx:fin-blast':'snap','sfx:floater-landing':'floater-landing'};

interface Actuator {playEffect?:(type:string,params:Record<string,number>)=>Promise<unknown>;reset?:()=>Promise<unknown>;effects?:readonly string[];type?:string}
export interface HapticPad {connected:boolean;mapping:string;id?:string;vibrationActuator?:Actuator|null;hapticActuators?:readonly {pulse?:(value:number,duration:number)=>Promise<unknown>}[]}
/** What the ride observer reads off the surfer's motion (surf-dynamics.ts DynamicSurfMotion). */
export interface HapticRide {
 takeoff?:{phase:string}|null;reason?:string;bank:number;speed:number;
 aerial:{phase:string;landings:number;height:number;impact:number;landingAngle:number;tailFirst?:boolean};
 barrel:{inside:boolean;depth:number;lastExit?:{id:number;spat?:boolean}|null};
 blowout:{active:boolean;age:number;id:number};
}
export interface HapticWipeout {active:boolean;impact:boolean;severity:number}
export interface HapticLogEntry {at:number;event:string;strong:number;weak:number;duration:number}
const LIP_REASON=/lip|roof|falls/i;
/** A pattern's later pulse whose timer comes this late (a long frame, a stalled tab) is dropped, never played stale. */
const LATE_MS=250;

export function createPadHaptics(deps:{pads:()=>readonly (HapticPad|null)[];storage?:Store;now?:()=>number;schedule?:(run:()=>void,ms:number)=>unknown;cancel?:(handle:unknown)=>void;hidden?:()=>boolean}){
 const now=deps.now??(()=>typeof performance!=='undefined'?performance.now():Date.now());
 const schedule=deps.schedule??((run:()=>void,ms:number)=>setTimeout(run,ms)),cancel=deps.cancel??((h:unknown)=>clearTimeout(h as ReturnType<typeof setTimeout>));
 const hidden=deps.hidden??(()=>typeof document!=='undefined'&&document.hidden);
 let settings=readHapticSettings(deps.storage),suppressed=false,pad:HapticPad|undefined,looked=-Infinity;
 let busyUntil=-Infinity,busyPriority=-1,timers:unknown[]=[],tour:unknown[]=[],nextHold=-Infinity,rode=false;
 const holds:Record<HapticHold,number>={carve:0,barrel:0};
 const log:HapticLogEntry[]=[];
 // The ride observer's last look: a new motion object is a new ride, read without firing.
 let ride:HapticRide|undefined,landings=0,peak=0,blowId=-1,exitId=-1,carveArmed=true,carveFor=-1,wiped=false,ended='';
 const actuatorOf=(p:HapticPad|undefined)=>p?.vibrationActuator?.playEffect?p.vibrationActuator:undefined;
 const canRumble=(p:HapticPad|undefined)=>!!actuatorOf(p)||!!p?.hapticActuators?.[0]?.pulse;
 /** The first standard pad (the one the game reads), looked up at most once a frame. */
 function findPad(at=now()){
  if(at-looked<8)return pad;looked=at;
  try{pad=deps.pads().find((p):p is HapticPad=>!!p&&p.connected&&p.mapping==='standard')??undefined;}catch{pad=undefined;}
  return pad;
 }
 function send(event:string,strong:number,weak:number,duration:number){
  const p=findPad();if(!p)return false;
  try{
   const a=actuatorOf(p);
   if(a)void a.playEffect!('dual-rumble',{startDelay:0,duration,strongMagnitude:strong,weakMagnitude:weak})?.catch?.(()=>{});
   else if(p.hapticActuators?.[0]?.pulse)void p.hapticActuators[0].pulse(Math.max(strong,weak),duration)?.catch?.(()=>{});
   else return false;
  }catch{return false;}
  log.push({at:Math.round(now()),event,strong,weak,duration});if(log.length>200)log.shift();
  return true;
 }
 function clearTimers(){for(const t of timers)cancel(t);timers=[];}
 /** Everything off now: pending pulses dropped, the motors stopped. */
 function stop(){
  clearTimers();for(const t of tour)cancel(t);tour=[];busyUntil=-Infinity;busyPriority=-1;holds.carve=holds.barrel=0;nextHold=-Infinity;
  try{void actuatorOf(pad)?.reset?.()?.catch?.(()=>{});}catch{}
 }
 function play(event:HapticEvent,amount:number,force=false){
  const spec=HAPTIC_EFFECTS[event],at=now();
  if(!force&&!hapticGate(settings,spec.channel,{hidden:hidden(),suppressed}))return false;
  if(!canRumble(findPad(at)))return false;
  if(at<busyUntil&&spec.priority<busyPriority)return false;
  clearTimers();
  const pulses=hapticEffect(event,amount,settings.level);
  busyUntil=at+Math.max(...pulses.map(p=>p.delay+p.duration));busyPriority=spec.priority;
  for(const p of pulses){
   if(p.delay<=0)send(event,p.strong,p.weak,p.duration);
   else{const due=at+p.delay;timers.push(schedule(()=>{if(now()-due<=LATE_MS&&(force||hapticGate(settings,spec.channel,{hidden:hidden(),suppressed})))send(event,p.strong,p.weak,p.duration);},p.delay));}
  }
  return true;
 }
 const api={
  /** Play an event's effect (HAPTIC_EFFECTS): `amount` 0..1 where it scales (landings, wipeouts). False when nothing
   * could play: off, gated, no pad that rumbles, or a bigger effect still going. The barrel rhythm's
   * `haptics.pulse('rhythm-hit'|'rhythm-perfect'|'rhythm-miss')`. */
  pulse(event:HapticEvent,amount=1){return play(event,amount);},
  /** A menu reader's intent (brush-menu.ts createBrushPad, player-select-input.ts): a tick for a move, a firmer one to
   * confirm. */
  menu(intent:{dx:number;dy:number;confirm:boolean;back:boolean;tab?:number}){
   if(intent.confirm)play('menu-confirm',1);else if(intent.back)play('menu-back',1);else if(intent.dx||intent.dy||intent.tab)play('menu-move',1);
  },
  /** Once a frame (main.ts frame()): `held` = paused or a replay showing; the wipeout's impact (surfer-lab.ts); why the
   * ride ended (surfMotion.reason: the lip's clip). Sends the held rumbles and stops everything when the ride's effects
   * get held back. */
  frame(at:number,held:boolean,wipeout?:HapticWipeout,reason?:string){
   const wasHeld=suppressed||!settings.on;suppressed=held||hidden();
   if(suppressed&&!wasHeld)stop();
   if(settings.on)findPad(at);
   const impact=!!wipeout?.active&&!!wipeout.impact;
   const why=reason??'';if(why&&!ended&&LIP_REASON.test(why))play('lip-clip',1);ended=why;
   if(impact&&!wiped)play('wipeout',wipeout!.severity);
   wiped=impact;
   if(!rode){holds.carve=holds.barrel=0;}rode=false;
   const level=Math.max(holds.carve,holds.barrel);
   if(level<=0||!hapticGate(settings,'ride',{hidden:hidden(),suppressed})||at<busyUntil||at<nextHold||!canRumble(pad))return;
   const kind:HapticHold=holds.carve>=holds.barrel?'carve':'barrel',h=holdEffect(kind,holds[kind],settings.level);
   nextHold=at+HOLD_REFRESH.every;send(kind,h.strong,h.weak,HOLD_REFRESH.length);
  },
  /** Something can rumble on the ride now (VIBRATION on, not held back, a pad that rumbles): main.ts works out the
   * step's move moments for rideStep only then. */
  get live(){return settings.on&&!suppressed&&canRumble(pad);},
  /** Every physics step of a ride once he is riding (main.ts, beside actionAudio.moveStep; the takeoff steps apart, and
   * main.ts pulses 'popup' there): landings, lip hits, the carve's rail load, the tube, blowouts and spits. `moves`: the
   * step's move SFX moments (moveSoundEvents). */
  rideStep(m:HapticRide,dt:number,moves?:readonly MoveSound[]){
   const a=m.aerial,flying=a.phase==='launch'||a.phase==='flight',takeoff=m.takeoff?.phase??'riding';
   if(m!==ride){ride=m;landings=a.landings;peak=0;blowId=m.blowout.active&&m.blowout.age>=0?m.blowout.id:-1;exitId=m.barrel.lastExit?.id??-1;carveArmed=true;carveFor=-1;}
   rode=true;
   if(flying)peak=Math.max(peak,a.height);
   if(a.landings>landings){const feel=landingFeel(peak,a.landingAngle,a.impact,a.tailFirst);play(feel.sketchy?'landing-sketchy':'landing',feel.height);peak=0;}
   landings=a.landings;if(a.phase==='grounded'&&!flying)peak=0;
   if(m.blowout.active&&m.blowout.age>=0&&m.blowout.id!==blowId){blowId=m.blowout.id;play('blowout',1);}
   const exit=m.barrel.lastExit;if(exit&&exit.id!==exitId){exitId=exit.id;if(exit.spat)play('spit',1);}
   if(moves)for(const id of moves){const e=MOVE_HAPTICS[id];if(e)play(e,1);}
   // The held rumbles: a hard carve's rail load, and the lip throwing over him in the tube.
   const grounded=a.phase==='grounded'&&!m.reason&&takeoff==='riding';
   const load=clamp01((Math.abs(m.bank)-HAPTIC_CARVE.bank[0])/(HAPTIC_CARVE.bank[1]-HAPTIC_CARVE.bank[0]));
   const carving=grounded&&!m.barrel.inside&&m.speed>HAPTIC_CARVE.speed;
   if(!carving||load<HAPTIC_CARVE.rearm)carveArmed=true;
   if(carveFor<0&&carving&&carveArmed&&load>=HAPTIC_CARVE.start){carveFor=0;carveArmed=false;}
   if(carveFor>=0){carveFor+=Math.max(0,dt);if(!carving||load<HAPTIC_CARVE.end||carveFor>HAPTIC_CARVE.max)carveFor=-1;}
   holds.carve=carveFor>=0?load:0;
   holds.barrel=grounded&&m.barrel.inside?Math.max(.01,clamp01(m.barrel.depth)):0;
  },
  stop,
  get settings():HapticSettings{return {...settings};},
  set(next:Partial<HapticSettings>){
   settings={on:typeof next.on==='boolean'?next.on:settings.on,level:next.level&&next.level in HAPTIC_LEVELS?next.level:settings.level};
   saveHapticSettings(deps.storage,settings);if(!settings.on)stop();
  },
  /** Feel the strength just picked (the pause menu's VIBRATION rows). */
  preview(){return settings.on&&!hidden()&&play('popup',1,true);},
  /** Dev (__breakwaterDev.haptics): an event played past the pause/replay/off gates (`'all'`: each in turn, 1.1 s
   * apart); nothing: what the pad and browser offer, the settings and the last effects sent. */
  dev(event?:HapticEvent|'all'){
   if(event==='all'){HAPTIC_EVENTS.forEach((e,i)=>tour.push(schedule(()=>{busyUntil=-Infinity;play(e,1,true);},i*1100)));return HAPTIC_EVENTS.map((e,i)=>`${(i*1.1).toFixed(1)} s ${e}: ${HAPTIC_EFFECTS[e].label}`);}
   if(event){if(!(event in HAPTIC_EFFECTS))return `unknown haptic event: ${event}. Events: ${HAPTIC_EVENTS.join(', ')}`;busyUntil=-Infinity;return play(event,1,true)?hapticEffect(event,1,settings.level):'no pad that rumbles (press a button on the pad with the game focused)';}
   const p=findPad(),a=actuatorOf(p);looked=-Infinity;
   return {pad:p?.id??null,actuator:a?{type:a.type??'?',effects:a.effects??null,dualRumble:a.effects?a.effects.includes('dual-rumble'):'not listed (try an event)'}:p?.hapticActuators?.length?'hapticActuators (pulse)':null,
    settings:{...settings},held:suppressed,events:HAPTIC_EVENTS,
    ride:ride?{takeoff:ride.takeoff?.phase??'riding',air:ride.aerial.phase,landings:ride.aerial.landings,bank:+ride.bank.toFixed(2),inside:ride.barrel.inside,blowout:ride.blowout.active?+ride.blowout.age.toFixed(2):null,carve:+holds.carve.toFixed(2),barrel:+holds.barrel.toFixed(2)}:null,
    log:log.slice(-40)};
  },
  get log():readonly HapticLogEntry[]{return log;},
 };
 return api;
}
export type PadHaptics=ReturnType<typeof createPadHaptics>;

const browserStore=(()=>{try{return typeof localStorage!=='undefined'?localStorage:undefined;}catch{return undefined;}})();
/** The game's one pad haptics (menus, the ride, the barrel rhythm). */
export const haptics=createPadHaptics({pads:()=>typeof navigator!=='undefined'&&navigator.getGamepads?Array.from(navigator.getGamepads()) as unknown as (HapticPad|null)[]:[],storage:browserStore});
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)haptics.stop();});
