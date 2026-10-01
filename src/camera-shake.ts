/** A small, always-on candid camera shake for every view: slow operator drift
 * plus a faint fast tremor, in radians (pitch, yaw, roll). Smooth sums of
 * incommensurate sines, so it never repeats visibly and never jerks. */
export const CAMERA_SHAKE=.0035;
export function cameraShake(t:number,amount=CAMERA_SHAKE):[number,number,number]{
 const s=Math.sin;
 const pitch=.55*s(t*.61+1.3)+.3*s(t*1.37+.4)+.15*s(t*5.3+2.1);
 const yaw=.55*s(t*.47+.2)+.3*s(t*1.13+2.7)+.15*s(t*4.7+.9);
 const roll=.6*s(t*.39+3.1)+.4*s(t*.93+1.7);
 return [pitch*amount,yaw*amount,roll*amount*.6];
}
