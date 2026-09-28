const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** The drawn wave's first spline segment is the flat apron. Its rising face
 * starts at u=1/7. Release the loaded turn through the lower curve, before
 * crossing that knot; u is normalized so this follows every face height. */
export function faceCarveSupport(u:number){
 const t=clamp((u-1/7)/(.195-1/7),0,1);
 return t*t*(3-2*t);
}
/** Loading the rail draws out the carve. Dissipative resistance above its
 * working speed gives the push time to read; earned projection is for the exit. */
export function faceCarveResistance(forward:number,power:number,faceHeight:number){
 const workingSpeed=clamp(12.5*Math.sqrt(faceHeight/4.2),10,16);
 return clamp(power,0,1)*Math.max(0,forward-workingSpeed)/.25;
}
