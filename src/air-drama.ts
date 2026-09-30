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

/** A standard (non-super) air lights up once it has earned it: 540° or more
 * of rotation (spin plus flips, 360° per special turn) or two or more tricks
 * and grabs. Returns the fire size, 0 until earned, growing a little with
 * everything stacked beyond that (never the full super-air fire). */
export const AIR_FIRE_ROTATION=540,AIR_FIRE_MOVES=2;
export function airFireEarned(a:{scoringSpin:number;moves:readonly {kind:string;turns?:number}[]}){
 const rotation=Math.abs(a.scoringSpin)*180/Math.PI+a.moves.reduce((sum,m)=>sum+(m.kind==='special'?360*(m.turns??1):0),0);
 const moves=a.moves.length;
 if(rotation<AIR_FIRE_ROTATION&&moves<AIR_FIRE_MOVES)return 0;
 const beyond=Math.max(0,(rotation-AIR_FIRE_ROTATION)/360)+Math.max(0,moves-AIR_FIRE_MOVES);
 return .5+.3*smooth(0,2,beyond);
}
