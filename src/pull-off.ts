import {breakFinishProgress,breakPosition,waveBackingOff,type BreakProfile} from './break-profile';
import {SNAPPER_SUPERBANK} from './break-pacing';
import {sampleTravellingWave,type WaveSettings} from './wave';
import {aerialSurface} from './surf-aerial';

/**
 * Pulling off the back of the wave at its end (the user, Oct 31 2026: "allow the surfer to pull out of the barrel - so
 * the last 5 seconds before the game auto straightens the users line toward the beach signalling the end of the wave
 * make the barrel slow right down and give the user a pull off option where they pull off the back of the wave and
 * paddle back out (we dont need to see the paddle back out just the pull off and over the shoulder animation. Maybe
 * surfer hits X 3x fast to pull off").
 *
 * Then the references, the user's clips of two Teahupoʻo exits, one for each stance (pullOffStyle). Goofy, frontside
 * there, facing the wave: Medina's ("medina goofy exit.mp4"): out of the tube he turns straight up the face, launches off
 * the top of it, kicks the board away and flies on up above the wave with his arms up, the board tumbling away below
 * him, and drops out the back. Natural, backside there: John John Florence's ("JJF NATURAL FOOT EXAMPLE EXIT"): out of
 * the tube in its spray he rides out over the backing-off shoulder into the channel, standing up tall as he glides to
 * a stop (PULL_OFF `channel`).
 *
 * Offered from `lead` s before the ride's end at his pace down the line, and on past it while the wave backs off
 * (break-profile.ts waveBackingOff; Teahupoʻo's barrel slows right down into its pass there, TEAHUPOO_PASS `slow`), in
 * the tube (he pulls out of it: main.ts) or out of it. ✕ (Shift) `taps` times within `within` s pulls off: he turns
 * round straight up the face (`turn` s) to its top in `climb` s, nose up to `climbPitch`, and launches off it at `launch`
 * m/s up and `back` m/s on out to sea, his way on along the line (`carry`) dying; in the air he lets the board go, it
 * kicked away below him (`kick`) tumbling (`tumble` rad/s), his arms up (the Fist Pump exit's clip, AirTrick_fist-pump,
 * over `claim` s). On his way down he comes down out the back onto the water as the wave rolls on in under him (out
 * of a thick-lipped tube he punches up through its hood: only the water under him on his way down stops him), and the
 * ride's over there (main.ts: banked as ridden, no straightening in toward the beach), or at `out` s at the latest.
 * Riding out into the channel he turns `angle` rad off the line out to sea over `turn` s, gliding on at his pace
 * fading over `glide` s, the wave rolling on under him over its shoulder, and stands up tall (`stand`) from `rise` s;
 * `out` s in, it's over.
 *
 * At Snapper the wave runs on past the end of the point down the Superbank to Kirra (break-pacing.ts SNAPPER_SUPERBANK):
 * past the point he may pull off whenever he likes, or ride it all the way (the user, Nov 2 2026: "so the surfer can if
 * they choose to surf all the way to kirra"). The prompt shows for `superbank` s as he rides past the point (and at the
 * end, as everywhere), not the whole way down: taps still count anywhere past it.
 */
export const PULL_OFF={lead:5,taps:3,within:.9,climb:.7,turn:.6,carry:.7,climbPitch:.75,launch:10,back:3,gravity:9.81,kick:{forward:1.2,drop:3.2,side:.6},tumble:{flip:7,roll:3},claim:1,out:3.2,pitch:.6,channel:{angle:.55,turn:1.5,glide:1.6,stand:.85,rise:[.4,2] as const,out:3.4},superbank:6} as const;
/** How he pulls off (PULL_OFF): frontside, facing the wave, launched off its top (Medina's); backside, his back to it,
 * riding out over its shoulder into the channel (John John Florence's). */
export type PullOffStyle='launch'|'channel';
export const pullOffStyle=(backside:boolean):PullOffStyle=>backside?'channel':'launch';

/** Whether the pull-off is offered at x, his pace down the line `pace` m/s (out of the tube: main.ts). */
export function pullOffOffered(p:BreakProfile|undefined,x:number,pace:number){
 if(!p||!Number.isFinite(x))return false;
 if(waveBackingOff(p,x)||pastSnapperPoint(p,x))return true;
 return nearRideEnd(p,x,pace);
}
/** Whether the pull-off prompt shows at x (where it's offered): at the end of the ride, and as he rides on past the end
 * of Snapper's point (PULL_OFF `superbank`). */
export function pullOffPrompted(p:BreakProfile|undefined,x:number,pace:number){
 if(!p||!Number.isFinite(x))return false;
 if(waveBackingOff(p,x)||nearRideEnd(p,x,pace))return true;
 return pastSnapperPoint(p,x)&&pace>.5&&(x-snapperPointX(p))/pace<=PULL_OFF.superbank;
}
const nearRideEnd=(p:BreakProfile,x:number,pace:number)=>{const end=breakPosition(p,breakFinishProgress(p));return pace>.5&&end-x>=0&&(end-x)/pace<=PULL_OFF.lead;};
const snapperPointX=(p:BreakProfile)=>breakPosition(p,SNAPPER_SUPERBANK.point/SNAPPER_SUPERBANK.length);
/** Past the end of Snapper's point, out on the Superbank (SNAPPER_SUPERBANK). */
export const pastSnapperPoint=(p:BreakProfile,x:number)=>p.id==='snapper'&&x>=snapperPointX(p);

/** ✕ taps toward a pull-off: fed ✕ held each frame, the game's time and whether it's offered; true on the tap that
 * completes `taps` within `within` s. Taps made where it isn't offered don't count. */
export function createPullOffTaps(){
 let held=false;const taps:number[]=[];
 const prune=(now:number)=>{while(taps.length&&now-taps[0]>PULL_OFF.within)taps.shift();};
 return {
  step(down:boolean,now:number,offered:boolean){
   const pressed=down&&!held;held=down;
   if(!offered){taps.length=0;return false;}
   prune(now);if(!pressed)return false;
   taps.push(now);if(taps.length<PULL_OFF.taps)return false;
   taps.length=0;return true;
  },
  /** Taps toward it so far (the HUD's pips). */
  count(now:number){prune(now);return taps.length;},
  reset(){held=false;taps.length=0;},
 };
}

const ease=(t:number)=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};
const turnTo=(from:number,to:number)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from));

/** The crest of the wave in column x at time `time` (its highest u past `from`). */
export function pullOffCrest(x:number,from:number,time:number,s:WaveSettings){
 let best=from,top=-Infinity;
 for(let u=from;u<=.95;u+=.005){const y=sampleTravellingWave(x,u,time,s)[1];if(y>top){top=y;best=u;}else if(y<top-.5)break;}
 return best;
}

/** The top of the water at wave-space (x, z) at `time`: the highest of the wave's surfaces over it (its face, its lip's
 * top, its back), or the sea's. */
export function waveTop(x:number,z:number,time:number,s:WaveSettings,from=.15){
 let top=-Infinity,prev=sampleTravellingWave(x,from,time,s);
 for(let u=from+.015;u<=1.0001;u+=.015){
  const p=sampleTravellingWave(x,u,time,s),dz=p[2]-prev[2];
  if((prev[2]-z)*(p[2]-z)<=0)top=Math.max(top,Math.abs(dz)>1e-6?prev[1]+(p[1]-prev[1])*(z-prev[2])/dz:Math.max(p[1],prev[1]));
  prev=p;
 }
 return Number.isFinite(top)?top:0;
}

export interface PullOffStart {x:number;u:number;crest:number;speed:number;heading:number;style?:PullOffStyle}
/** Where the pull-off has him `age` s in (PULL_OFF), at game time `time`, in wave space: his position, heading (0 along
 * +x, +π/2 out to sea) and the board's pitch (nose up the face). Off the top: `flight` s in the air, the board's
 * `board` offset (m, in his frame: along its nose, up, across) and tumble (rad about its nose and its width), the claim
 * clip's time, and whether he's down on the water yet. */
export function samplePullOff(start:PullOffStart,age:number,time:number,s:WaveSettings){
 if(start.style==='channel')return sampleChannelRide(start,age,time,s);
 const c=PULL_OFF,t=Math.max(0,age),dir=Math.sign(Math.cos(start.heading))||1;
 const carried=(k:number)=>start.x+dir*start.speed*c.carry*(1-Math.exp(-k/c.carry));
 // Round straight up the face, still angled a touch down the line the way he was going.
 const sea=Math.PI/2-.15*dir,heading=start.heading+(turnTo(start.heading,sea)-start.heading)*ease(t/c.turn);
 if(t<=c.climb){
  // Up the face to its top, his nose up it and up harder as he nears the top (a hollow face is near vertical there).
  const u=start.u+(start.crest-start.u)*ease(t/c.climb);
  return {position:sampleTravellingWave(carried(t),u,time,s),heading,pitch:c.climbPitch*ease(t/c.climb),flight:0,board:null,claim:0,down:false};
 }
 // Off the top: up and on out to sea, the wave rolling on in under him.
 const k=t-c.climb,lip=sampleTravellingWave(carried(c.climb),start.crest,time-k,s),x=carried(t);
 const y=lip[1]+c.launch*k-c.gravity*k*k/2,z=lip[2]-c.back*k,down=c.launch<c.gravity*k&&y<=waveTop(x,z,time,s);
 const kicked=ease(k/.35);
 return {position:[x,y,z] as [number,number,number],heading,pitch:c.climbPitch*(1-kicked),flight:k,
  board:{offset:[c.kick.forward*k,-(c.kick.drop*k*k+.4*kicked),c.kick.side*k] as [number,number,number],flip:c.tumble.flip*k*kicked,roll:c.tumble.roll*k*kicked},
  claim:Math.min(1,k/c.claim),down};
}
/** Riding out over the shoulder into the channel (PULL_OFF `channel`): on the water where his glide takes him (the face
 * he rides, its front, while the wave rolls on in under him; the top of it, over its shoulder), standing up tall. */
function sampleChannelRide(start:PullOffStart,age:number,time:number,s:WaveSettings){
 const c=PULL_OFF.channel,t=Math.max(0,age),dir=Math.sign(Math.cos(start.heading))||1;
 const target=(dir>0?0:Math.PI)+dir*c.angle,headingAt=(k:number)=>start.heading+(turnTo(start.heading,target)-start.heading)*ease(k/c.turn);
 // His glide along his heading from where he was on the face (closed form per step: his way on fading over `glide`).
 const from=sampleTravellingWave(start.x,start.u,time-t,s);let x=from[0],z=from[2];
 const steps=Math.max(1,Math.ceil(t/.05)),dt=t/steps;
 for(let i=0;i<steps;i++){const k=(i+.5)*dt,v=start.speed*Math.exp(-k/c.glide),h=headingAt(k);x+=Math.cos(h)*v*dt;z-=Math.sin(h)*v*dt;}
 const heading=headingAt(t),y=(at:number,az:number)=>aerialSurface(at,az,time,s)?.position.y??waveTop(at,az,time,s);
 const nx=Math.cos(heading),nz=-Math.sin(heading),slope=(y(x+nx*.6,z+nz*.6)-y(x-nx*.6,z-nz*.6))/1.2;
 return {position:[x,y(x,z),z] as [number,number,number],heading,pitch:Math.max(-PULL_OFF.pitch,Math.min(PULL_OFF.pitch,Math.atan(slope))),
  standing:c.stand*ease((t-c.rise[0])/(c.rise[1]-c.rise[0])),flight:0,board:null,claim:0,down:false};
}
