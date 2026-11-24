import {BARREL_LIP_TOLERANCE,FOAMBALL_WIPEOUT_PRESSURE,barrelDepthPressure,barrelRiskRate} from './barrel-risk';
import {barrelDimensions,breakDistance,breakFrontAt,peelPosition,waveLifecycle,localWaveSettings,localWavePitch,type WaveSettings} from './wave';
import {CLOSEOUTS,closeoutAhead,TEAHUPOO_SPIT,teahupooSpat,waveBackingOff,teahupooPassLetsGo,sampleBreak,breakProgress} from './break-profile';
import {barrelBodyClearance} from './surf-water-contact';
import {racingTube,sectionLeadAt,type LineSection} from './line-sections';
import {riderMaxed} from './rider-upgrades';
/** A fast section a rider can't make as a tube: all of them, but a joined one's racing tube for a rider with every rating
 * maxed (line-sections.ts LINE_SECTIONS.join.race; the user, Nov 11 2026: "only if the players stats are maxxed"). */
const fastFor=(sec:LineSection|undefined)=>sec?.kind==='section'&&!(racingTube(sec)&&riderMaxed());
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
export interface BarrelControl {stall:number;drive?:number;armDrag:number;handContact?:number;curtainDrag?:number;curtainContact?:number;pump?:number}
export interface BarrelExit {id:number;time:number;points:number;depth:number;stallTime:number;pumpCycles:number;exitQuality:number;riskSeconds?:number;riskPoints?:number;
 /** Spat out of Teahupoʻo's end bowl as it shut (break-profile.ts TEAHUPOO_SPIT). */
 spat?:boolean;
 /** How its tube rhythm went (tube-rhythm.ts), when it ran. */
 rhythm?:BarrelRhythm}
/** The tube rhythm's tally for the tube he's in (tube-rhythm.ts; the game keeps it up to date while it runs): its
 * points, how well its prompts were hit (0-1), how many were judged and hit, and the hardest level it reached. */
export interface BarrelRhythm {points:number;accuracy:number;judged:number;hits:number;level:number}
export interface BarrelState {
 stall:number;stallHold:number;drive:number;drag:number;dragRequest:number;curtainRequest:number;clearance:number;headClearance:number;inside:boolean;time:number;danger:number;score:number;completed:number;
 distance:number;cue:string;result:string;resultTime:number;release:number;
 lipContactTime:number;foamDanger:number;depthPressure:number;riskSeconds:number;riskPoints:number;
 /** A Barrel Rocket's burn left (s): fireBarrelRocket. */rocket?:number;
 seed:number;foamRolled:boolean;foamPush:number;foamPushes:number;
 skillLevel:number;depth:number;maxDepth:number;stallTime:number;pumpQuality:number;pumpRequest:number;pumpCycles:number;pumpBoost:number;
 pumpPeak:number;pumpLoad:number;pumpLoaded:boolean;exitWindow:number;bestTime:number;totalTime:number;encounterId:number;lastExit:BarrelExit|null;
 /** Floating over a fast section's whitewater (line-sections.ts). */
 floating?:boolean;
 /** Seconds left riding out of a floater's landing (surf-floater.ts): its section's whitewater can't knock
  * the rider off, and it is not a tube to be inside. */
 floatGrace?:number;
 /** The tube rhythm's tally for this tube (tube-rhythm.ts), while it runs. */
 rhythm?:BarrelRhythm;
}
export const TUBE_MIN_TIME=1.2;
/** A fast section's racing tube for a rider short of every rating maxed: how far past its edge (m of its lead at his
 * column) it shuts down on him in the tube, and what he's told. */
export const RACING_TUBE={past:2,closed:'Closed out by the racing tube — only maxed stats can race it.'};
/** Floating over a fast section's whitewater (line-sections.ts) instead of running into it: up high on the face
 * to get on top (`enter`; the crest line is 2/7, an air launches from .235), and staying above `stay` while
 * over it. */
export const SECTION_FLOAT={enter:.22,stay:.14,
 /** The line it holds the board to on top of the whitewater, and how quickly (s). */line:.235,hold:.15};
export const LIP_CONTACT_PENETRATION=BARREL_LIP_TOLERANCE; // Ignore skin-level grazing / proxy noise (metres).
type LipRider={x:number;u:number;reason:string;compression?:number;aerial?:{finishAirLanded?:boolean}};
function failLipContact(b:BarrelState,m:LipRider,body:{head:number;chest:number},dt:number){
 if(Math.min(body.head,body.chest)>=-LIP_CONTACT_PENETRATION)return false;
 b.clearance=Math.min(body.head,body.chest);b.headClearance=body.head;b.lipContactTime=dt;
 m.reason=body.head<-LIP_CONTACT_PENETRATION?'Head hit the barrel lip — wipeout.':'Body hit the barrel lip — wipeout.';
 b.cue=b.result=m.reason;b.resultTime=4;b.danger=1;b.inside=false;b.foamPush=0;
 return true;
}
/** Mandatory collision independent of optional barrel controls/scoring. Check
 * before launch/assistance too, so a button cannot rescue an existing overlap. */
export function checkBarrelLipCollision(b:BarrelState,m:LipRider,dt:number,time:number,s:WaveSettings){
 if(dt<=0||m.reason||m.u<=1/7||m.u>=2/7)return false;
 // (Teahupoʻo's final air, landed, flew over the end bowl as it shut: its lip comes down behind the rider.)
 if(m.aerial?.finishAirLanded)return false;
 // (A Barrel Rocket burning: nothing in the tube takes him down.)
 if((b.rocket??0)>0)return false;
 // (Past the ride's end the wave is backing off: no tube, and the one he was in lets him out, never down on him: stepBarrel.)
 if(s.profile&&!s.secret&&waveBackingOff(s.profile,m.x))return false;
 const wave=waveLifecycle(time,s);
 // (In Teahupoʻo's end bowl its spit holds the lip off the rider in its tube: stepBarrel.)
 if(b.inside&&s.profile&&!s.secret&&teahupooSpat(s.profile,peelPosition(wave.peelTime,s)))return false;
 const shape=barrelDimensions(s,m.x),d=breakDistance(m.x,wave.peelTime,s);
 if(wave.breaking<=.96||localWaveSettings(s,m.x).hollow<=.15||localWavePitch(s,m.x)<=.7||d<0||d>=shape.closure+shape.closureLength*.45)return false;
 // (Floating over a fast section's top, not under its lip, or riding out of a floater's landing: stepBarrel.)
 if((b.floatGrace??0)>0||sectionFloat(b,m,wave.peelTime,s,true))return false;
 return failLipContact(b,m,barrelBodyClearance(m.x,m.u,time,s,m.compression),dt);
}
/** Whether the rider floats over a section's broken water now: on top of it high on the face, or still up on it
 * since getting there. A fast section always; a backdoor section, a wedge or a backwash ramp too, coming at it high
 * rather than tucked in low under its lip (the user, Oct 2026: "so that the user can chose to floater the section or
 * strap in tight for a backdoor barrel"), but not once inside its barrel. (A fast section's racing tube, raced by a
 * maxed-out rider, as a backdoor.) */
function sectionFloat(b:BarrelState,m:{x:number;u:number},peelTime:number,s:WaveSettings,grounded:boolean){
 if(!grounded||!s.profile||s.secret||m.u<SECTION_FLOAT.stay)return false;
 const front=breakFrontAt(m.x,peelTime,s),kind=front.section?.kind,fast=fastFor(front.section);
 if(front.distance<0||!fast&&!((kind==='backdoor'||kind==='wedge'||kind==='ramp'||kind==='section')&&!b.inside))return false;
 return m.u>=SECTION_FLOAT.enter||!!b.floating;
}
export const createBarrelState=(seed=1):BarrelState=>({stall:0,stallHold:0,drive:0,drag:0,dragRequest:0,curtainRequest:0,clearance:Infinity,headClearance:Infinity,inside:false,time:0,danger:0,lipContactTime:0,foamDanger:0,depthPressure:0,riskSeconds:0,riskPoints:0,score:0,completed:0,distance:0,cue:'Down: tail stall · Up in tube: drive · L1 / R1: walls',result:'',resultTime:0,release:0,seed:seed>>>0,foamRolled:false,foamPush:0,foamPushes:0,skillLevel:0,depth:0,maxDepth:0,stallTime:0,pumpQuality:0,pumpRequest:0,pumpCycles:0,pumpBoost:0,pumpPeak:0,pumpLoad:0,pumpLoaded:false,exitWindow:0,bestTime:0,totalTime:0,encounterId:0,lastExit:null});
export function barrelStallStrength(heldSeconds:number){
 const t=clamp(heldSeconds/.20);return .65+.15*t*t*(3-2*t);
}
/** Tail pressure bites immediately; the short settle is pose/force smoothing,
 * not a hold-to-charge mechanic. Partial stick pressure feathers the brake. */
export function stepBarrelStall(b:BarrelState,requested:number,dt:number,grounded=true){
 if(!Number.isFinite(dt)||dt<=0)return;
 if(!grounded){b.stallHold=0;b.stall=0;return;}
 const input=clamp(requested);
 b.stallHold=input>.01?Math.min(.20,b.stallHold+dt):0;
 const target=input>.01?input*barrelStallStrength(b.stallHold):0;
 b.stall+=(target-b.stall)*(1-Math.exp(-dt/.045));
 if(input<=.01&&b.stall<.0001)b.stall=0;
}
/** Bounded arcade projection through cover. Forward pressure adds exitward
 * acceleration, not a position snap; it tapers to zero above the drive ceiling. */
export function barrelExitAcceleration(along:number,drive:number,peelSpeed:number){
 const ceiling=Math.max(12,peelSpeed*1.65);
 return 6.5*clamp(drive)*clamp((ceiling-along)/3);
}
/** Compression stores one stroke. A release spends it once; holding the
 * tuck or tapping it rapidly cannot provide repeated pulses. */
export function stepBarrelPump(b:BarrelState,compression:number,dt:number){
 if(!b.inside||dt<=0||!Number.isFinite(dt))return;
 b.pumpBoost=Math.max(0,b.pumpBoost-dt);
 b.pumpQuality=Math.max(0,b.pumpQuality-dt*.7);
 const tuck=clamp(compression);b.pumpRequest=tuck;
 if(tuck>.68){
  b.pumpPeak=Math.max(b.pumpPeak,tuck);b.pumpLoad=Math.min(.6,b.pumpLoad+dt);
  if(b.pumpLoad>=.18)b.pumpLoaded=true;
 }else if(tuck<.48){
  if(b.pumpLoaded){
   b.pumpQuality=clamp((b.pumpPeak-.48)/.37)*clamp(b.pumpLoad/.32);
   b.pumpCycles++;b.pumpBoost=.65;
  }
  b.pumpPeak=0;b.pumpLoad=0;b.pumpLoaded=false;
 }
}
/** Bounded loss of drive to turbulent water. Skill reduces that loss, but
 * never reverses the board or cancels a physical water collision. */
export function barrelTurbulenceAcceleration(b:BarrelState,along:number,peelSpeed:number){
 if(!b.inside||along<=0)return 0;
 const control=1-.4*clamp(b.drive)-.18*clamp(b.pumpQuality)-.055*clamp(b.skillLevel,0,2);
 return -(4.8+4*b.depth)*control*clamp(along/Math.max(3,peelSpeed));
}
export function barrelPumpAcceleration(b:BarrelState,along:number,peelSpeed:number){
 if(!b.inside||b.pumpBoost<=0)return 0;
 return (2.4+clamp(b.skillLevel,0,2)*.65)*b.pumpQuality*Math.min(1,b.pumpBoost/.2)*clamp((Math.max(10,peelSpeed*1.45)-along)/3);
}
/** Earned once per encounter. Timing a real pump at the closing curtain is
 * deterministic; an unlock never grants immunity to the lip or infinite rescue. */
export function tryFoamballPush(b:BarrelState,distance:number,closure:number){
 if(!b.inside||b.foamRolled||b.skillLevel<2||distance<closure-3||b.pumpBoost<=.25||b.pumpQuality<.5||b.stall>.2)return false;
 b.foamRolled=true;b.foamPush=.8;b.foamPushes++;
 b.foamDanger=Math.max(0,b.foamDanger-.4);b.danger=Math.max(0,b.danger-.4);
 return true;
}
/** Pure breakdown shared by telemetry and the authoritative trick scorer. */
/** (`rhythmPoints`: the tube rhythm's, tube-rhythm.ts, paid when the tube banks.) */
export function barrelDisciplinePoints(time:number,depth:number,stallTime:number,pumpCycles:number,exitQuality=1,riskPoints=0,rhythmPoints=0){
 const duration=clamp(time,0,30),deep=clamp(depth),precision=clamp(stallTime,0,6),pumps=clamp(pumpCycles,0,8);
 return Math.round((250+duration*190)*(1+deep*.65)+precision*160+pumps*45+250*clamp(exitQuality)+clamp(riskPoints,0,27000)+clamp(rhythmPoints,0,60000));
}
export function foamballAcceleration(b:BarrelState,along:number){
 return b.foamPush>0?9*Math.min(1,b.foamPush/.2)*clamp((17-along)/3):0;
}
/** Arcade brake/line assist, not measured hand drag. Only dissipates velocity;
 * never snaps position to a tube line or accelerates a slow board to peel speed. */
export function barrelBrake(along:number,across:number,stall:number,drag:number,rail:number,peelSpeed:number,dt:number){
 const brake=Math.exp(-3.8*clamp(stall)*dt);
 along*=brake;across*=brake;
 const trim=Math.max(.7,peelSpeed*.88);
 if(along>trim)along=trim+(along-trim)*Math.exp(-4*clamp(drag,0,1.5)*dt);
 across*=Math.exp(-9*clamp(drag)*(1-clamp(Math.abs(rail))*.85)*dt);
 return {along,across};
}
/** Warnings/failure follow metre clearance and the drawn closure, not a fixed
 * high/low lane. Steering alone never causes a fictitious rail collision. */
/** Out of the tube: banked as a clean exit if he'd been in it long enough and it let him out well enough (labelled
 * `label`), and the barrel's over. */
function bankTubeExit(b:BarrelState,label:string,spat=false){
 if(b.time>=TUBE_MIN_TIME&&b.exitWindow>=.35){
  const points=barrelDisciplinePoints(b.time,b.maxDepth,b.stallTime,b.pumpCycles,b.exitWindow,b.riskPoints,b.rhythm?.points??0);
  b.score+=points;b.completed++;b.bestTime=Math.max(b.bestTime,b.time);b.totalTime+=b.time;
  b.lastExit={id:b.encounterId,time:b.time,points,depth:b.maxDepth,stallTime:b.stallTime,pumpCycles:b.pumpCycles,exitQuality:b.exitWindow,riskSeconds:b.riskSeconds,riskPoints:b.riskPoints,...spat?{spat:true}:{},...b.rhythm?{rhythm:{...b.rhythm}}:{}};
  b.result=`${label} ${b.time.toFixed(1)} s · +${points}`;
 }else b.result=b.time<TUBE_MIN_TIME?'Quick cover — hold the tube longer for a score':'Missed exit — straighten and carry more speed';
 b.resultTime=4;b.inside=false;b.danger=0;b.foamDanger=0;b.lipContactTime=0;
 b.foamPush=0;
}
/** A Barrel Rocket (barrel-rockets.ts): fired in the tube, however deep, it drives him down the line out through it for
 * up to `seconds` (surf-dynamics.ts: `accel` m/s^2 up to `speed` x the peel's pace, `floor` m/s at least, level on his
 * line), and while it burns nothing in the tube takes him down: no lip, no foamball, no section shutting on him, and it
 * stays his tube until he's out of its mouth, spat out (`exit`: the exit's quality at least), the burn `after` s more. */
export const BARREL_ROCKET={seconds:4,accel:34,speed:2.2,floor:21,exit:.9,after:.45} as const;
export function fireBarrelRocket(b:BarrelState){
 if(!b.inside||(b.rocket??0)>0)return false;
 b.rocket=BARREL_ROCKET.seconds;b.foamDanger=0;b.danger=0;b.foamPush=0;b.lipContactTime=0;return true;
}
/** Pulled out of the tube over its back as the wave ends (pull-off.ts): out of it on purpose, its exit judged at least
 * TEAHUPOO_SPIT `exit` as the wave lets him go there, banked as a clean one if he'd been in it long enough. */
export function pullOutOfTube(b:BarrelState){
 if(!b.inside)return false;
 b.exitWindow=Math.max(b.exitWindow,TEAHUPOO_SPIT.exit);bankTubeExit(b,'Pulled out!');
 return true;
}
export function stepBarrel(b:BarrelState,m:{x:number;u:number;course:number;reason:string;compression?:number;speed?:number;aerial?:{finishAirLanded?:boolean}},dt:number,time:number,s:WaveSettings,grounded=true){
 if(dt<=0||!Number.isFinite(dt)||m.reason)return;
 b.foamPush=Math.max(0,b.foamPush-dt);
 b.resultTime=Math.max(0,b.resultTime-dt);
 const wave=waveLifecycle(time,s),shape=barrelDimensions(s,m.x),local=localWaveSettings(s,m.x);
 b.floatGrace=Math.max(0,(b.floatGrace??0)-dt);
 b.floating=b.floatGrace>0||sectionFloat(b,m,wave.peelTime,s,grounded);
 // Floating: up on top of the whitewater, not sliding down into it (the barrel line holds a tube line the same way).
 // (Not riding out of a floater's landing at the bottom.)
 if(b.floating&&!(b.floatGrace??0))m.u+=(SECTION_FLOAT.line-m.u)*(1-Math.exp(-dt/SECTION_FLOAT.hold));
 // (Metres past the front breaking the rider's column: the curl, or a section down the line breaking early.)
 const d=breakDistance(m.x,wave.peelTime,s);b.distance=d;
 const formed=wave.breaking>.96&&local.hollow>.15&&localWavePitch(s,m.x)>.7;
 const body=barrelBodyClearance(m.x,m.u,time,s,m.compression);
 b.clearance=Math.min(body.head,body.chest);b.headClearance=body.head;
 // High on a fast section's broken water (line-sections.ts) the rider floats over its top, not under its lip.
 // A fast section is no tube to make: it races off and comes down on whoever is under it. (A joined one's racing tube is,
 // for a rider with every rating maxed: fastFor.)
 const floating=b.floating,front=s.profile&&!s.secret?breakFrontAt(m.x,wave.peelTime,s):undefined;
 const fastSection=front?.front!=='curl'&&fastFor(front?.section);
 // Teahupoʻo's end bowl shutting (break-profile.ts TEAHUPOO_SPIT): no new tube to get into; the one he's in carries him
 // on through it under its spit (`spitting`: no lip or foamball down on him, nor let go of as it bends), to the pass,
 // where it spits him out as the wave backs off (`backingOff`).
 const spat=!!s.profile&&!s.secret&&teahupooSpat(s.profile,peelPosition(wave.peelTime,s)),rocketing=(b.rocket??0)>0,spitting=(spat||rocketing)&&b.inside;
 if(rocketing){b.rocket=Math.max(0,(b.inside?b.rocket!:Math.min(b.rocket!,BARREL_ROCKET.after))-dt);b.foamDanger=0;}
 // Past the ride's end the wave backs off (break-profile.ts WAVE_END): no new tube to get into, and when the one he's in
 // can no longer hold him (no longer formed, its lip down to him, or at Teahupoʻo throwing no more: teahupooPassLetsGo),
 // it lets him out clean, never down on him. The wave ends his ride, not a mark.
 const backingOff=!!s.profile&&!s.secret&&waveBackingOff(s.profile,m.x);
 const runningOut=b.inside&&grounded&&backingOff&&(!formed||b.clearance<0||teahupooPassLetsGo(s.profile!,m.x));
 // Where the tube bursts into a stretch of rolling whitewater ahead of him (break-pacing.ts: Waimea's mega barrel
 // "explodes and dissipates into foam" at 40% of the ride), his column stops barrelling under him: not deep in it, he
 // has made it, and it lets him out as the wave backing off does (it was 'Left barrel cover', unscored, after 10 s in).
 const burstOut=b.inside&&grounded&&!formed&&!backingOff&&d<shape.closure&&!!s.profile&&!s.secret&&(sampleBreak(s.profile,breakProgress(s.profile,m.x)).whitewater??0)>.5;
 const covered=!spat&&!backingOff&&!floating&&!fastSection&&formed&&grounded&&d>=1&&d<shape.closure+shape.closureLength*.45&&m.u>1/7&&m.u<2/7;
 if(!b.inside&&covered){
  b.inside=true;b.time=0;b.depthPressure=b.riskSeconds=b.riskPoints=0;b.danger=0;b.foamDanger=0;b.lipContactTime=0;b.result='';b.foamRolled=false;b.foamPush=0;
  b.depth=b.maxDepth=b.stallTime=b.pumpQuality=b.pumpCycles=b.pumpBoost=b.pumpPeak=b.pumpLoad=0;b.pumpLoaded=false;b.exitWindow=0;b.encounterId++;b.rhythm=undefined;
  // A rider who enters from already-broken water has no open entry line.
  if(d>shape.closure+1){m.reason='Over the falls — enter beside the curling apex, toward the shoulder.';b.cue=b.result=m.reason;b.resultTime=4;b.inside=false;b.danger=1;return;}
 }
 // Proximity only warns; actual head/torso overlap ends the ride this step.
 // Keep the small geometric tolerance, but never grant a contact grace period.
 // (Teahupoʻo's final air, landed, flew over the end bowl as it shut: its lip comes down behind the rider.)
 const contact=!floating&&formed&&grounded&&!m.aerial?.finishAirLanded&&d>=0&&(covered||b.inside)&&m.u>1/7&&m.u<2/7&&b.clearance<-LIP_CONTACT_PENETRATION;
 b.lipContactTime=contact?b.lipContactTime+dt:0;
 if(contact&&!runningOut&&!spitting){
  failLipContact(b,m,body,dt);
  return;
 }
 // Under a fast section's racing tube past its edge (line-sections.ts LINE_SECTIONS.join.race), in the tube as it races
 // off ahead of him or low on the face as its lip pitches over him: only a rider with every rating maxed can race it; it
 // shuts down on anyone else (he can still float it, hit its lip or boost an air: those ride above it).
 const underRace=formed&&!spat&&!backingOff&&d>=1&&m.u>1/7&&m.u<2/7;
 if((b.inside||underRace)&&grounded&&!floating&&fastSection&&racingTube(front?.section)&&sectionLeadAt(front!.section!,m.x)>=RACING_TUBE.past&&!spitting&&!runningOut){
  m.reason=RACING_TUBE.closed;b.cue=b.result=m.reason;b.resultTime=4;b.danger=1;b.inside=false;b.foamPush=0;return;
 }
 // Riding into a section down the line once it has come down (line-sections.ts): its whitewater knocks a
 // rider off low on the face. Float it over the top (high on it), boost an air over it, or get there first.
 // (A fast section once its lip has landed; a backdoor section once it has closed up behind its barrel.)
 if(grounded&&!b.inside&&!floating&&front&&front.front!=='curl'&&Math.cos(m.course)>.2&&d>(fastSection?shape.contact:shape.closure)){
  m.reason=fastSection?'Ran into the section — △ float it or boost an air over it.':'The section closed on you — get under its lip sooner.';
  b.cue=b.result=m.reason;b.resultTime=4;b.danger=1;return;
 }
 // Metres to the next closeout section ahead of the peel (break-profile.ts CLOSEOUTS).
 const closing=s.profile&&!s.secret?closeoutAhead(s.profile,peelPosition(wave.peelTime,s)):Infinity;
 if(b.inside){
  b.time+=dt;
  // Peel speed 12 m down the line: what the lip is about to do.
  const ahead=localWaveSettings(s,peelPosition(wave.peelTime,s)+12).speed;
  stepBarrelPump(b,m.compression??.65,dt);
  b.depth=clamp(d/Math.max(1,shape.closure));b.maxDepth=Math.max(b.maxDepth,b.depth);
  const deep=clamp((d-shape.closure)/Math.max(2,shape.closureLength*.35));
  const lipWarning=.6*clamp((.3-b.clearance)/.3);
  const sideways=clamp((Math.abs(Math.sin(m.course))-.35)/.55);
  if(grounded&&formed)tryFoamballPush(b,d,shape.closure);
  // The foamball keeps its own pressure meter. A harmless near miss cannot
  // fill that meter and later masquerade as either a lip or foamball impact.
  const pressure=deep*(b.foamPush>0?.25:1);
  b.foamDanger=clamp(b.foamDanger+dt*(pressure>.15?pressure*1.2:-.65));
  b.danger=Math.max(b.foamDanger,lipWarning);
  b.depthPressure=barrelDepthPressure(d,shape.closure,shape.closureLength,b.foamDanger);
  const alignment=clamp(1-Math.abs(Math.sin(m.course))/.6);
  b.exitWindow=d<3?alignment*clamp((.95-b.foamDanger)/.55)*clamp((m.speed??local.speed*1.2)/Math.max(4,local.speed)):0;
  // A controlled stall counts only under meaningful cover and pressure.
  if(b.stall>.08&&b.stall<.5&&b.depth>.25&&b.depth<.9&&b.foamDanger<.75&&alignment>.5)b.stallTime+=dt;
  if(rocketing)b.cue='BARREL ROCKET — hold your line';
  else if(spitting&&!backingOff)b.cue='The bowl spits round you — ride it on through to the pass';
  else if(b.foamPush>0)b.cue='Foamball burst! Drive through the opening';
  // A closeout about to reach the peel ends the wave: it outranks every other tube cue.
  else if(closing<CLOSEOUTS.warn)b.cue=s.profile?.id==='teahupoo'?'The end bowl shuts ahead — drive out round it, or ride the tube on through':'Closeout ahead — the wave is ending, get out of the tube now';
  else if(backingOff)b.cue='The wave is backing off — ride it out, it lets you go';
  else if(b.foamDanger>.45||d>shape.closure-2)b.cue=b.skillLevel>=2?'Foam closing — compress, release, then drive':'Foam closing — release stall and pump toward the exit';
  // The section ahead (peel surges, racing / slow sections): the lip about to
  // run away from the rider's speed, or to hang back and spit them out.
  else if(ahead>(m.speed??ahead)*1.15+.5)b.cue='Lip racing ahead — drive to keep up';
  else if(ahead<(m.speed??ahead)*.8-.3&&d<shape.closure*.6)b.cue='Section slowing — stall to stay covered';
  else if(b.clearance<.3)b.cue='Lip close — tuck down (R3) or ease down the face';
  else if(sideways>.3)b.cue='Turn toward the exit';
  else if(d<3)b.cue=b.time<TUBE_MIN_TIME?'Brief cover — stall gently to stay deeper':b.exitWindow>.5?'Exit open — point down the line and drive':'Exit narrowing — straighten your line';
  else if(b.stall>.08)b.cue=b.stall<.5?'Precision stall — release before the foam reaches you':'Deep stall — release now to recover speed';
  else if(b.pumpLoaded)b.cue='Pump loaded — release compression to accelerate';
  else if(b.pumpBoost>.2)b.cue='Pump! Carry speed toward the light';
  else if(b.drag>.2)b.cue='Fingers in water — feather the drag before the foam closes';
  else if(Math.max(b.dragRequest,b.curtainRequest)>.2)b.cue='Reaching for water — move closer to the wall';
  else b.cue='Compress to tuck · release to pump · Down to stall';
  // (Any wave backing off past its end lets him out clean, as its tube runs out: at Teahupoʻo, in the pass past its end
  // bowl, spat out.)
  const letOut=runningOut||burstOut,spatOut=runningOut&&s.profile?.id==='teahupoo';
  if(!letOut&&(!grounded||!formed&&!spitting||m.u<=1/7||m.u>=2/7)){
   b.result='Left barrel cover';b.resultTime=2;b.inside=false;b.danger=0;b.foamDanger=0;b.lipContactTime=0;b.foamPush=0;
  }else if((d<-.8||letOut)&&grounded){
   if(letOut)b.exitWindow=Math.max(b.exitWindow,TEAHUPOO_SPIT.exit);
   if(rocketing){b.exitWindow=Math.max(b.exitWindow,BARREL_ROCKET.exit);b.rocket=Math.min(b.rocket??0,BARREL_ROCKET.after);}
   bankTubeExit(b,rocketing?'Rocketed out!':spatOut?'Spat out!':'Clean barrel!',spatOut||rocketing);
  }else if(b.foamDanger>=FOAMBALL_WIPEOUT_PRESSURE&&!spitting){
   m.reason='Caught by the foamball — release stall/drag earlier.';
   b.result=m.reason;b.resultTime=4;b.inside=false;b.foamPush=0;
  }
  if(b.inside&&covered&&!m.reason){
   const rate=barrelRiskRate(b.depthPressure),credited=Math.min(dt,Math.max(0,30-b.riskSeconds));
   if(rate>0){b.riskSeconds+=credited;b.riskPoints+=rate*credited;}
  }
 }else{
  b.exitWindow=0;b.pumpBoost=0;
  b.foamDanger=Math.max(0,b.foamDanger-dt);
  b.danger=Math.max(0,b.danger-dt);
  b.cue=closing<CLOSEOUTS.warn&&d>-CLOSEOUTS.warn?'Closeout ahead — the wave ends here, straighten out':!formed?'Tube not formed here yet':d<-1?'Ahead of pocket — hold Down to let it catch you':d>shape.closure?'Behind the open tube — drive toward the exit':'Find the low-middle face line';
 }
}
