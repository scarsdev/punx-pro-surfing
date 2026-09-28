/** Metres in world space; 90 mm f/2.8, 36 mm sensor. Art-directed aperture sampling,
 * not a measured Leica prescription or a simulation of individual glass elements. */
export const AIR_LENS={focalLength:.09,fNumber:2.8,sensorWidth:.036,maxRadius:22,focusBand:2.5,focusBandRatio:.18,falloff:24,falloffRatio:2.4,falloffPower:1.2,foregroundStrength:.5};
export function airLensTarget(height:number,phase:string):number{
 if((phase!=='launch'&&phase!=='flight')||!Number.isFinite(height))return 0;
 const t=Math.min(1,Math.max(0,(height-.8)/2.8));return t*t*(3-2*t);
}
export function advanceAirLens(current:number,target:number,dt:number):number{
 if(!Number.isFinite(dt)||dt<=0)return current;
 const next=current+(target-current)*(1-Math.exp(-Math.min(dt,.1)*(target>current?9:16)));
 return target===0&&next<.002?0:next;
}
export function lensRadius(depth:number,focus:number,width:number,strength=1):number{
 if(depth<=0||focus<=AIR_LENS.focalLength||!Number.isFinite(depth+focus+width+strength))return 0;
 // A soft optical-depth band preserves nearby water. Unlike the old hard-clamped
 // CoC gain, this shoulder keeps increasing over tens of metres into the scene.
 const separation=Math.max(0,Math.abs(depth-focus)-Math.max(AIR_LENS.focusBand,focus*AIR_LENS.focusBandRatio));
 const falloff=Math.max(AIR_LENS.falloff,focus*AIR_LENS.falloffRatio);
 const opticalScale=(AIR_LENS.focalLength/.09)**2*(2.8/AIR_LENS.fNumber);
 const graduation=1-Math.exp(-Math.pow(separation/falloff,AIR_LENS.falloffPower)*opticalScale);
 const foreground=depth<focus?AIR_LENS.foregroundStrength:1;
 return AIR_LENS.maxRadius*width/1920*graduation*foreground*Math.max(0,Math.min(1,strength));
}
