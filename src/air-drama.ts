/** Camera and screen cues that sell a big air's speed and height: a wide-angle
 * punch off the lip, a camera that lags the rider's rise, and heat-haze style
 * air distortion while the rider is moving fast vertically. */
export const AIR_PUNCH_DEGREES=11,AIR_LAG_MAX=2.6;
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};

/** 0-1 lens punch: snaps in over 60 ms at launch, eases back out through the hang. */
export function airPunch(flightTime:number){
 if(!(flightTime>=0))return 0;
 return smooth(0,.06,flightTime)*(1-smooth(.14,.75,flightTime));
}
/** 0-1 air distortion from vertical speed: strong on the rocket and the slam, gone in the hang. */
export function airHaze(verticalSpeed:number){return smooth(6,15,Math.abs(verticalSpeed));}

/** The height the camera aims at. While the rider rockets up it trails (up to
 * AIR_LAG_MAX metres, so they stay in frame), then catches up through the hang
 * and fall; on the ground it is exact. */
export function createCameraLift(){
 let y=NaN;
 return {
  update(riderY:number,airborne:boolean,rising:boolean,dt:number){
   if(!airborne||y!==y||!(dt>0)){y=riderY;return y;}
   const tau=rising?.26:.1;
   y+=(riderY-y)*(1-Math.exp(-dt/tau));
   y=Math.max(y,riderY-AIR_LAG_MAX);
   return y;
  },
  reset(){y=NaN;},
 };
}

/** Standard (non-super) airs above this apex get a small rail fire, growing a
 * little with height; 0 below it. `apex` in metres above the launch. */
export const STANDARD_AIR_FIRE_APEX=4.2;
export function standardAirFire(apex:number){
 return apex>=STANDARD_AIR_FIRE_APEX?.45+.2*smooth(STANDARD_AIR_FIRE_APEX,5.6,apex):0;
}
