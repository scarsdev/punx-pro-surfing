/** The select screen's show (user, Nov 2026: "a more alive player select"): every surfer arrives out of a spout of
 * whitewater, landing low and standing up into his idle; left alone, the camera comes in on his face; locked in, it
 * drops to his feet, where the pedestal reads SURFER LOCKED. Pure timings here, the scene in select-stage.ts and
 * player-select-preview.ts. MOTION OFF skips all of it. */
export const SELECT_SHOW={
 /** Seconds for the spout to climb over the surfer (the swap happens behind it, at its top). */
 rise:.62,
 /** Seconds for it to burst outward and fall once the new surfer stands in it. */
 fall:.6,
 /** Seconds after the swap till the last of the thrown spray has fallen. */
 settle:1.2,
 /** Seconds from the landing crouch to the idle stance. */
 stand:.85,
 /** The lock-in, start to the screen closing: the salute, then the drop to the feet. Plain: MOTION OFF's (the salute only). */
 lock:1.5,lockPlain:.62,
 /** The close-up: seconds idle before the first, its ease in/out, its hold, and how often it comes round. */
 closeStart:7,closeEase:1.8,closeHold:5,closeCycle:18,
 /** The drop to the feet inside the lock-in. */
 dropStart:.5,dropEnd:1.05,
 /** The board stage (select-boards.ts): BOARD LOCKED, start to the screen closing, and the white-out that ends it. */
 boardLock:1.3,boardFlash:.45,
} as const;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
/** How high the spout stands (0 to 1), `age` seconds after it began: up fast, easing at the top. */
export function spoutRise(age:number){return 1-(1-clamp(age/SELECT_SHOW.rise))**2;}
/** How far the spout has burst and fallen (0 to 1), `since` seconds after the swap. */
export function spoutFall(since:number){return since<0?0:clamp(since/SELECT_SHOW.fall);}
/** The landing: 1 deep in the crouch he lands in, 0 standing in his idle; he holds the crouch a beat, then rises. */
/** How wide the surfer stands inside the spout (1: himself): the one leaving is drawn into its core as it climbs
 * over him, the one arriving swells out of it. `rise`: spoutRise; `since`: seconds since the swap (-1 before). */
export function spoutSqueeze(rise:number,since:number){return since<0?1-.62*smooth(.45,1,rise):.38+.62*smooth(0,.32,since);}
export function landing(since:number){return 1-smooth(.12,1,since/SELECT_SHOW.stand);}
/** How far the camera is into its close-up (0 to 1) after `idle` seconds on one surfer. */
export function closeUp(idle:number){
 const {closeStart,closeEase,closeHold,closeCycle}=SELECT_SHOW;if(idle<closeStart)return 0;
 const phase=(idle-closeStart)%closeCycle;return smooth(0,closeEase,phase)*(1-smooth(closeEase+closeHold,2*closeEase+closeHold,phase));
}
/** How far the camera has dropped to the feet (0 to 1), `lockAge` seconds into the lock-in. */
export function lockDrop(lockAge:number){return smooth(SELECT_SHOW.dropStart,SELECT_SHOW.dropEnd,lockAge);}

type Shot={azimuth:number;radius:number;height:number;target:[number,number,number]};
const mix=(a:number,b:number,k:number)=>a+(b-a)*k;
const blend=(a:Shot,b:Shot,k:number):Shot=>({azimuth:mix(a.azimuth,b.azimuth,k),radius:mix(a.radius,b.radius,k),height:mix(a.height,b.height,k),target:[mix(a.target[0],b.target[0],k),mix(a.target[1],b.target[1],k),mix(a.target[2],b.target[2],k)]});
/** The wide shot's bearing: a three-quarter front view, from his leading side. */
export const SELECT_CAMERA_AZIMUTH=Math.atan2(-.42,.91);
/** Where the select camera stands and looks. Wide: the whole board across the frame, face and chest to camera.
 * Close (`close` 0 to 1): head and chest, drifting slowly round toward the way he looks (`facing` 1 natural, -1
 * goofy). Drop (`drop` 0 to 1): low over the pedestal, his feet and the words on it. */
/* (The feet shot gives way to the board stage's as `board` rises.) */
export function selectCamera(o:{aspect:number;time:number;close:number;drop:number;facing:number;board?:number}){
 const distance=o.aspect<.65?6.1:5.3;
 const wide:Shot={azimuth:SELECT_CAMERA_AZIMUTH,radius:distance*Math.hypot(.42,.91),height:1.45,target:[0,.8,0]};
 // (Looking to his left, so he stands mid-screen, clear of his name: the roster steps back for it.)
 const bearing=SELECT_CAMERA_AZIMUTH+.5*(o.facing>0?1:.1)+.16*Math.sin(o.time*.4);
  // (From a little above his eyes, so the beach lies open behind him: the pool's rim, the sand, the shore.)
 const near:Shot={azimuth:bearing,radius:3,height:1.72,target:[-Math.cos(bearing)*.3,1.26,Math.sin(bearing)*.3]};
 // (Back far enough for the whole pedestal: the roster steps out, and the words on it run across the screen.)
 const feet:Shot={azimuth:SELECT_CAMERA_AZIMUTH,radius:4.6,height:1.35,target:[0,.1,0]};
 // The board stage (`board` 0 to 1): back and up, the quiver standing round the pedestal.
 const rack:Shot={azimuth:SELECT_CAMERA_AZIMUTH,radius:7.6,height:2,target:[.3,.95,0]};
 const shot=blend(blend(blend(wide,near,o.close),feet,o.drop),rack,o.board??0);
 return {position:[Math.sin(shot.azimuth)*shot.radius,shot.height,Math.cos(shot.azimuth)*shot.radius] as [number,number,number],target:shot.target};
}
