import {isExtensionAir} from './surf-air-tricks';
import {AIR_TRICKS,SAFE_AIR_SPECIALS,MAX_AIR_SPECIALS,AIR_TRICK_CATCH_TIME,MERMAID_TRICK_SPEED,airTrickLastChance,airTrickRate,airTrickTargetTurns,airTrickTimingValue,airTrickTimingWindow,airTrickTimingGrade,type AirTrickState} from './surf-air-tricks';
import {airTrickPace} from './air-trick-pace';

const cycleValue=(t:AirTrickState)=>airTrickTimingValue(t,true)-(isExtensionAir(t.id)||t.retryReset?0:(airTrickTargetTurns(t)-1)*360);
const meterWindow=(t:AirTrickState)=>airTrickTimingWindow(t.retryReset?'backflip':t.id);
export function airTrickTimeNeeded(t:AirTrickState){
 if(!t.id||t.phase!=='executing')return 0;
 const w=airTrickTimingWindow(t.id),remaining=Math.max(0,w.cleanMin-cycleValue(t));
 const rate=isExtensionAir(t.id)?1:airTrickRate(t.id)*180/Math.PI;
 return remaining/(rate*(t.mermaidGrace?MERMAID_TRICK_SPEED:1))+AIR_TRICK_CATCH_TIME*airTrickPace();
}

/** Feedback observes the exact catch predicate; it cannot complete a trick. */
export function airTrickCue(t:AirTrickState){
 const count=t.completed?.length??0;
 if(t.multi&&count===SAFE_AIR_SPECIALS){
  if(t.phase==='caught')return {stage:'risk',label:'4 CAUGHT · LAND, OR TAP A 5TH AND RISK WIPEOUT',progress:1};
  if(t.catchMode==='auto')return {stage:'risk',label:'RISK TRICK 5 · MUST CATCH BEFORE TOUCHDOWN',progress:Math.min(1,t.heldTime/(t.autoDuration??1))};
 }
 if(t.multi&&count>=MAX_AIR_SPECIALS)return {stage:'caught',label:'5 CAUGHT · LINE UP AND LAND',progress:1};
 if(t.catchMode==='auto'){
  const progress=t.phase==='caught'?1:Math.min(1,t.heldTime/(t.autoDuration??1));
  return {stage:t.phase==='caught'?'caught':t.phase==='recovering'?'recovering':t.phase==='executing'?'rotate':'idle',
   label:t.message||(t.queuedTrick?'TRICK QUEUED':'TAP □ / △ + DIRECTION · AUTO CATCH'),progress};
 }
 const button=t.id&&AIR_TRICKS[t.id].family==='triangle'?'△':'□';
 const value=cycleValue(t),w=meterWindow(t);
 const forwardProgress=Math.max(0,Math.min(1,Number.isFinite(value)?value/w.max:0));
 const progress=t.retryReset?1-forwardProgress:forwardProgress;
 if(!t.id)return {stage:'idle',label:'Choose a trick after takeoff',progress:0};
 if(airTrickLastChance(t)&&t.phase!=='recovering'){
  const timing=airTrickTimingGrade(t);
  return {stage:timing?'ready':'retry',label:timing?`${timing.toUpperCase()} · PRESS ${button} NOW`:`PRESS ${button} IN THE LEFT BAND · SAVE IT`,progress};
 }
 if(t.phase==='failed')return {stage:'failed',label:t.message,progress};
 if(t.phase==='recovering')return {stage:'recovering',label:`${t.timing?.toUpperCase()??'CLEAN'} CATCH · CENTRE THE STICK`,progress};
 if(t.phase==='caught')return {stage:'caught',label:t.message==='Release the grab before starting another special'?'RELEASE THE GRAB BEFORE A NEW SPECIAL':t.multi&&((t.remainingTime??0)>.65)?(t.completed?.length??0)>=MAX_AIR_SPECIALS?'CAUGHT · ○ GRAB OR LAND':'CAUGHT · NEW □ / △ TRICK / ○ GRAB':`${t.timing?.toUpperCase()??'CLEAN'} CATCH · LAND AND RIDE OUT`,progress};
 const timing=airTrickTimingGrade(t);
 if(timing)return {stage:'ready',label:timing==='perfect'?'PERFECT · RELEASE NOW':timing==='sloppy'?'SLOPPY · RELEASE TO CATCH':`RELEASE ${button==='△'?'TRIANGLE':'SQUARE'} NOW`,progress};
 if(value>w.cleanMax+w.buffer)return {stage:'late',label:'TOO LATE · OVER-ROTATED',progress};
 if((t.remainingTime??Infinity)<airTrickTimeNeeded(t))return {stage:'risk',label:'LOW AIRTIME · CATCH AT NEXT BAND',progress};
 if(isExtensionAir(t.id))return {stage:'extend',label:'EXTEND · KEEP HOLDING',progress};
 if(progress>.76)return {stage:'spot',label:'SPOT THE LANDING · GET READY',progress};
 return {stage:progress<.22?'load':'rotate',label:progress<.22?'TUCK · KEEP HOLDING':'ROTATING · KEEP HOLDING',progress};
}

/** Paint only from shared game rules, never hard-code a second CSS window. */
export function paintAirTrickMeter(track:HTMLElement,t:AirTrickState){
 const w=meterWindow(t),centre=(w.cleanMin+w.cleanMax)/2;
 const values:Record<string,number>={'clean-start':w.cleanMin,'clean-width':w.cleanMax-w.cleanMin,
  'early-start':w.cleanMin-w.buffer,'late-start':w.cleanMax,'buffer-width':w.buffer,
  'perfect-start':centre-w.perfectHalf,'perfect-width':w.perfectHalf*2};
 if(t.retryReset){
  values['clean-start']=w.max-w.cleanMax;
  values['early-start']=w.max-w.cleanMin;
  values['late-start']=w.max-w.cleanMax-w.buffer;
  values['perfect-start']=w.max-centre-w.perfectHalf;
 }
 for(const [name,value] of Object.entries(values))track.style.setProperty(`--${name}`,`${value/w.max*100}%`);
 track.style.setProperty('--catch-progress',`${airTrickCue(t).progress*100}%`);
 track.dataset.kind=t.retryReset?'recatch':isExtensionAir(t.id)?'extension':'rotation';
 track.dataset.direction=t.retryReset?'reverse':'forward';
 track.setAttribute('aria-valuemax',String(w.max));
 track.setAttribute('aria-valuenow',String(Math.max(0,Math.min(w.max,cycleValue(t)||0))));
 track.dataset.turns=String(airTrickTargetTurns(t));
}
