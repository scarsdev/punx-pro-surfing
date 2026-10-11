import {breakPeelTime,closeoutStartX} from './break-profile';
import {peelPosition,resolveSessionWaveSettings,type WaveSettings} from './wave';

/**
 * The closeout warning (user, Oct 2026: "as a user of the game i have no idea that the section is incoming ... maybe
 * the camera should auto-rotate a little to let the user know theres something different approaching"). A few
 * seconds before the peel runs into this wave's closeout (break-profile.ts closeoutSections), the camera swings
 * round behind the rider to look down the line at the wall standing up, holds there, then eases most of the way
 * back so the rider can straighten out or kick out, still keeping an eye on the wall; it lets go once the wave
 * has shut down on them. A rider who has run on past where it starts has the wall stand up behind them and race
 * at them (the peel runs through the shut-down wave at several times its pace): the automatic camera looks back
 * over their shoulder at it instead. The 'Closeout incoming' sound (audio slot sfx:closeout-incoming) plays as
 * it starts.
 */
export const CLOSEOUT_CUE={
 /** Seconds before the peel reaches the closeout that the camera starts to turn, and how long it takes. */
 lead:5,turn:1.1,
 /** Seconds it holds the look down the line, then takes to ease back to `rest` of it. */
 hold:1.3,back:1,rest:.4,
 /** Seconds to let go once the wave has shut down. */
 fade:.6,
 /** The point looked at: this far (m) ahead of the rider at least (behind them, half as far), at this share up
  * the face (the wall's lip). */
 reach:12,u:4/7,
 /** Automatic camera: its orbit swings toward this yaw (rad; more negative is further round behind the
  * rider, looking down the line), rises this much (m), aims this share of the way to the wall and keeps
  * this share of the way to it in frame (more pulls the camera far back and the rider gets small). */
 yaw:-1.15,lift:1.2,aim:.1,fit:.15,
 /** Follow cameras: their offset swings this far round behind the rider (rad) and the aim leads this far (m). */
 swing:.75,followLead:3.5,
} as const;
const ease=(t:number)=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};
/** 0-1: how far the camera is turned toward the closeout, `secs` seconds before the peel reaches it (negative after). */
export function closeoutCueWeight(secs:number){
 const c=CLOSEOUT_CUE;
 if(!Number.isFinite(secs)||secs>c.lead||secs<-c.fade)return 0;
 if(secs<0)return c.rest*(1-ease(-secs/c.fade));
 const age=c.lead-secs;
 if(age<c.turn)return ease(age/c.turn);
 if(age<c.turn+c.hold)return 1;
 return 1-(1-c.rest)*ease((age-c.turn-c.hold)/c.back);
}
/** Seconds until this wave's closeout shuts it down on a rider at wave x `riderX` (the peel, at peel time
 * `peelTime`, runs into it, or on through it to the rider): Infinity if it has none. */
export function closeoutSeconds(peelTime:number,settings:WaveSettings,riderX=-Infinity){
 const s=resolveSessionWaveSettings(settings);
 if(!s.profile||s.secret)return Infinity;
 const x=closeoutStartX(s.profile);
 return Number.isFinite(x)?breakPeelTime(s.profile,Math.max(x,riderX),s.speed)-peelTime:Infinity;
}
/** The camera's turn toward this wave's closeout now (peel time `peelTime`, rider at wave x `riderX`): how far
 * (0-1) and the wave x it looks at; undefined while none is coming. */
export function closeoutCue(peelTime:number,settings:WaveSettings,riderX:number){
 const weight=closeoutCueWeight(closeoutSeconds(peelTime,settings,riderX)),s=resolveSessionWaveSettings(settings);
 if(!(weight>0)||!s.profile)return undefined;
 const x=closeoutStartX(s.profile);
 // Ahead: where it stands up, down the line. Behind: where it stands up, then its front racing at the rider.
 return {weight,x:x>riderX?Math.max(x,riderX+CLOSEOUT_CUE.reach):Math.min(Math.max(x,peelPosition(peelTime,settings)),riderX-CLOSEOUT_CUE.reach/2)};
}
