import type {BreakId} from './break-profile';

/**
 * Where the sun (and moon) really is at each break for each time of day (user, Oct 2026: "can we alter our game to have
 * sunsets and golden hour and morning sun locations and directions to suit where theyd be IRL. Atm im at snapper and the
 * sun is setting in the east lol"). The sky presets (water.ts) used to put a low sun out to sea behind the wave
 * whatever the coast, so an east-facing break like Snapper got its sunset over the Pacific. Now each time of day is a
 * sun height, found on the real sky over the break: the morning sun ~16 deg up in the east, midday the real noon sun,
 * golden hour ~8 deg up in the west, the sunset ~2 deg up in the west, on today's date at the break's latitude. The
 * compass is turned into the scene by the break's real down-the-line and shoreward bearings (the coast build's frame,
 * public/assets/terrain/<id>/meta.json): down the line is the wave's peel, +x times its hand; shoreward is +z.
 */
export interface BreakCompass {
 /** Latitude (deg) of the peak. */
 lat:number;
 /** Unit (east, north) down the line, the way the wave peels. */
 downLine:readonly [number,number];
 /** Unit (east, north) shoreward. */
 shoreward:readonly [number,number];
 /** The compass bearing (deg) the swell comes from, where the coast is placed by its peak with the swell turned off the
  * build's shoreward to it (real-coast.ts swellTurn: compassSwellTurn). The scene's shoreward (+z) is then the swell's
  * travel, not the build's shoreward. */
 swellFrom?:number;
}
/** The coast build's frames (meta.json frame lat0, c, s; sun-position.test.ts keeps them in step). */
export const BREAK_COMPASS:Record<BreakId,BreakCompass>={
 cloudbreak:{lat:-17.873,downLine:[-.766,.6428],shoreward:[.6428,.766]},
 jbay:{lat:-34.0297,downLine:[-.0942,.9956],shoreward:[-.9956,-.0942]},
 snapper:{lat:-28.1618,downLine:[-.9563,.2924],shoreward:[-.2924,-.9563]},
 hts:{lat:-2.395,downLine:[.0596,.9982],shoreward:[-.9982,.0596]},
 'desert-point':{lat:-8.745,downLine:[.6439,.7651],shoreward:[.7651,-.6439]},
 teahupoo:{lat:-17.8678,downLine:[-.8387,.5446],shoreward:[.5446,.8387]},
 'skeleton-bay':{lat:-22.9375,downLine:[.7652,.6438],shoreward:[.6438,-.7652]},
 'g-land':{lat:-8.7301,downLine:[.8856,.4645],shoreward:[.4645,-.8856]},
 nias:{lat:.5681,downLine:[.529,.8486],shoreward:[-.8486,.529]},
 temae:{lat:-17.4897,downLine:[-.8792,.4765],shoreward:[-.4765,-.8792]},
 // (Sunset's swell from the NW, its classic groundswell: real-coast.ts.)
 sunset:{lat:21.68,downLine:[-.6785,-.7346],shoreward:[.7346,-.6785],swellFrom:315},
 pipeline:{lat:21.6664,downLine:[.6949,.7191],shoreward:[.7191,-.6949]},
 waimea:{lat:21.6438,downLine:[-.3007,-.9537],shoreward:[.9537,-.3007]},
 duranbah:{lat:-28.1672,downLine:[-.3811,.9245],shoreward:[-.9245,-.3811]},
 lowers:{lat:33.3826,downLine:[.9697,-.2441],shoreward:[.2441,.9697]},
 macaronis:{lat:-2.7898,downLine:[-.079,.9969],shoreward:[.9969,.079]},
 beran:{lat:7.4759,downLine:[-.9945,.1045],shoreward:[-.1045,-.9945]},
 angourie:{lat:-29.484,downLine:[-.866,.5],shoreward:[-.5,-.866]},
};

/** How far (deg) the swell is turned off the build's shoreward, + toward its down the line (real-coast.ts swellTurn): 0
 * without a swellFrom. */
export function compassSwellTurn(compass:BreakCompass){
 if(compass.swellFrom===undefined)return 0;
 const s=compass.shoreward,d=compass.downLine,sea=Math.atan2(-s[0],-s[1])/RAD,turn=((compass.swellFrom-sea)%360+540)%360-180;
 // (Down the line clockwise of shoreward, a right's frame: a swell from further clockwise travels toward it.)
 return turn*Math.sign(d[0]*s[1]-d[1]*s[0]);
}
/** Each time of day as a height on the real sky (deg) and which side of noon; the moon low, on whichever side of a full
 * moon's night (rising opposite the sunset, or setting opposite the sunrise before dawn) is further out to sea. */
export const SKY_TIMES={
 morning:{side:'am',elevation:16.6},
 midday:{side:'noon',elevation:NaN},
 golden:{side:'pm',elevation:8},
 afternoon:{side:'pm',elevation:1.7},
 moonlight:{side:'moon',elevation:4.3},
} as const;
export type SkyTime=keyof typeof SKY_TIMES;

const RAD=Math.PI/180;
/** The sun's declination (deg) on `date`. */
export function solarDeclination(date:Date){
 const start=Date.UTC(date.getUTCFullYear(),0,0),day=(date.getTime()-start)/864e5;
 return 23.44*Math.sin(2*Math.PI*(284+day)/365);
}
/** The sun as a unit (east, north, up) at latitude `lat` and declination `dec` (deg), hour angle `h` (deg, - morning). */
function sunAt(lat:number,dec:number,h:number):[number,number,number]{
 const p=lat*RAD,d=dec*RAD,H=h*RAD;
 return [-Math.cos(d)*Math.sin(H),Math.cos(p)*Math.sin(d)-Math.sin(p)*Math.cos(d)*Math.cos(H),Math.sin(p)*Math.sin(d)+Math.cos(p)*Math.cos(d)*Math.cos(H)];
}
/** The hour angle (deg, >= 0) when the sun stands `elevation` deg up (clamped where it never gets that high or low). */
function hourAngleAt(lat:number,dec:number,elevation:number){
 const p=lat*RAD,d=dec*RAD,c=(Math.sin(elevation*RAD)-Math.sin(p)*Math.sin(d))/(Math.cos(p)*Math.cos(d));
 return Math.acos(Math.max(-1,Math.min(1,c)))/RAD;
}
/** A unit (east, north, up) `elevation` deg up toward compass (east, north) `toward`. */
function lift(toward:readonly [number,number],elevation:number):[number,number,number]{
 const l=Math.hypot(toward[0],toward[1])||1,c=Math.cos(elevation*RAD);
 return [toward[0]/l*c,toward[1]/l*c,Math.sin(elevation*RAD)];
}
/** Where the sun (or moon) stands over the break at this time of day on `date`, as a unit (east, north, up). */
export function skyCompass(compass:BreakCompass,time:SkyTime,date=new Date()):[number,number,number]{
 const t=SKY_TIMES[time],dec=solarDeclination(date);
 if(t.side==='noon')return sunAt(compass.lat,dec,0);
 if(t.side==='moon'){
  // Opposite the sun on the horizon: rising at dusk (opposite the sunset), or setting before dawn (opposite the sunrise).
  const h=hourAngleAt(compass.lat,dec,0),rise=sunAt(compass.lat,dec,h),set=sunAt(compass.lat,dec,-h);
  const sea=(v:readonly number[])=>-(v[0]*compass.shoreward[0]+v[1]*compass.shoreward[1]);
  const dusk:[number,number]=[-rise[0],-rise[1]],dawn:[number,number]=[-set[0],-set[1]];
  return lift(sea(dusk)>=sea(dawn)?dusk:dawn,t.elevation);
 }
 const h=hourAngleAt(compass.lat,dec,t.elevation),v=sunAt(compass.lat,dec,t.side==='am'?-h:h);
 // (Its true height, whatever the clamp did: the preset's light is tuned to it.)
 return lift([v[0],v[1]],t.elevation);
}
/** A compass (east, north, up) direction in the scene (world x, y, z) at a break whose wave peels along world +x times
 * `hand` (the native hand; an A-frame's other shoulder mirrors its coast back, so its sky keeps the native hand). */
export function compassToScene(compass:BreakCompass,hand:number,v:readonly [number,number,number]):[number,number,number]{
 // (The scene's frame: the build's turned with the swell, as the coast is placed: compassSwellTurn.)
 const t=compassSwellTurn(compass)*RAD,c=Math.cos(t),sn=Math.sin(t),d=compass.downLine,s=compass.shoreward;
 const downLine=[d[0]*c-s[0]*sn,d[1]*c-s[1]*sn],shoreward=[s[0]*c+d[0]*sn,s[1]*c+d[1]*sn];
 const along=v[0]*downLine[0]+v[1]*downLine[1],shore=v[0]*shoreward[0]+v[1]*shoreward[1];
 // (Kept to its level length, so the height holds exactly through the bearings' rounding.)
 const level=Math.hypot(v[0],v[1]),k=level/(Math.hypot(along,shore)||1);
 return [along*hand*k,v[2],shore*k];
}
/** The sun (or moon) for this time of day at the break, in the scene (unit world x, y, z). */
export function breakSkySun(id:BreakId,hand:number,time:SkyTime,date=new Date()):[number,number,number]{
 const compass=BREAK_COMPASS[id];
 return compassToScene(compass,hand,skyCompass(compass,time,date));
}
