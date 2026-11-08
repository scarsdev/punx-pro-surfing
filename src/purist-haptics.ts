/** PURIST: the controller's rumble is the feel of the board (purist has no HUD): the fins chattering as they near their
 * grip, a buzz through a slide as big as its spray, a knock as the fins bite back in out of a slide, a thump landing an
 * air, a long shake wiping out. Chrome's Gamepad vibrationActuator ('dual-rumble'); silent on a pad without one. Tune
 * PURIST_HAPTICS here. */
export interface PuristHapticState {
 /** The fins' grip used (surf-hydrodynamics usage: over 1 they are slipping), their hold (purist dynamic control),
  * the slide's spray (0-1) and how far the board is off its travel (rad). */
 gripUsage:number;finHold:number;slideSpray:number;slip:number;
 airPhase:string;grounded:boolean;reason:string;
}
type Effect={duration:number;startDelay?:number;strongMagnitude:number;weakMagnitude:number};
export interface HapticPad {vibrationActuator?:{playEffect?:(type:'dual-rumble',params:Effect)=>Promise<unknown>;reset?:()=>Promise<unknown>}|null}

export const PURIST_HAPTICS={
 /** Fin chatter (weak motor) from this grip used to full at chatterFull, at most `chatter`. */
 chatterFrom:.75,chatterFull:1.3,chatter:.4,
 /** A slide's buzz at full spray (weak motor). */
 slide:.5,
 /** Pulses (strong motor, weak motor, ms): the fins biting back in, an air landed, a wipeout. */
 catchPulse:[.55,.3,90] as const,landPulse:[.8,.5,140] as const,wipePulse:[1,1,420] as const,
 /** How often the rumble is refreshed (ms). */
 frameMs:100,
} as const;

const clamp=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};

/** What the motors should do now (strong, weak), and the events this state starts (pure: the tests read it). */
export function puristRumble(s:PuristHapticState){
 const H=PURIST_HAPTICS;
 const chatter=s.grounded?H.chatter*smooth((s.gripUsage-H.chatterFrom)/(H.chatterFull-H.chatterFrom)):0;
 return {strong:0,weak:Math.max(chatter,H.slide*clamp(s.slideSpray))};
}

export function createPuristHaptics(){
 let last=-Infinity,free=false,lastAir='grounded',lastReason='',playing=false;
 let pulse:{strong:number;weak:number;until:number}|null=null;
 const start=(p:readonly [number,number,number],now:number)=>{pulse={strong:p[0],weak:p[1],until:now+p[2]};last=-Infinity;};
 return {
  /** Each frame: the pad (undefined: none) and the ride (null: not riding / paused: the motors stop). */
  update(pad:HapticPad|undefined,s:PuristHapticState|null,now:number){
   const act=pad?.vibrationActuator;
   if(!act?.playEffect)return;
   if(!s){if(playing){void act.reset?.()?.catch(()=>{});playing=false;}free=false;pulse=null;lastReason='';lastAir='grounded';return;}
   const H=PURIST_HAPTICS;
   // The fins let go out of line, then biting back in: the knock.
   if(s.grounded&&s.finHold<.5&&Math.abs(s.slip)>.3)free=true;
   if(free&&s.finHold>.75){free=false;start(H.catchPulse,now);}
   if(lastAir!=='landing'&&s.airPhase==='landing')start(H.landPulse,now);
   if(s.reason&&!lastReason)start(H.wipePulse,now);
   lastAir=s.airPhase;lastReason=s.reason;
   if(now-last<H.frameMs)return;
   last=now;
   let {strong,weak}=puristRumble(s);
   if(pulse&&pulse.until>now){strong=Math.max(strong,pulse.strong);weak=Math.max(weak,pulse.weak);}else pulse=null;
   if(strong<.02&&weak<.02){if(playing){void act.reset?.()?.catch(()=>{});playing=false;}return;}
   void act.playEffect('dual-rumble',{duration:H.frameMs+40,strongMagnitude:clamp(strong),weakMagnitude:clamp(weak)}).catch(()=>{});
   playing=true;
  },
 };
}
