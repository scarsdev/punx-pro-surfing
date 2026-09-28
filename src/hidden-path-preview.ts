import {barrelStallStrength} from './surf-barrel';
import {isAirborne} from './surf-aerial';
import type {DynamicRide} from './surf-dynamics';
import type {HiddenPath} from './surf-hidden-path';
import {peelPosition,waveLifecycle,type WaveSettings} from './wave';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Input-only encounter preview. Never changes positions, contact or rewards. */
export function hiddenPreviewInput(m:DynamicRide,path:HiddenPath,t:number,s:WaveSettings){
 // With slower peel, brake immediately, then drive out after establishing
 // cover. Waiting three seconds first would outrun the pocket entirely.
 const riding=path.phase==='riding',tube=riding&&path.remaining>5&&m.barrel.time<.6&&m.barrel.completed===0;
 const d=peelPosition(waveLifecycle(t,s).peelTime,s)-m.x;
 const target=tube?.190:.195;
 // Translate the pilot's requested brake strength into the same held-input
 // curve as the player, without changing position or granting instant braking.
 const stallGain=barrelStallStrength(m.barrel.stallHold);
 const heading=riding?clamp((target-m.u)*17,-.65,.8):path.phase==='complete'?0:m.x<path.entrance-9?.1:1.05;
 return {rail:isAirborne(m.aerial)?0:clamp((heading-m.heading)*1.4-m.yawRate*.55,-.7,.7),
  held:(path.phase==='forming'||path.phase==='open')&&m.u<.242&&m.aerial.armed,
  crouch:tube?.7:.35,drive:riding&&!tube?1:0,stall:tube?Math.min(1,clamp((m.velocityAlong-s.speed-(d-4)*.8)*.08,0,.45)/stallGain):0};
}
