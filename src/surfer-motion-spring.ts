/** Exact critically damped spring for a constant target during one step.
 * Stable at any frame rate; no overshoot, Euler instability or frame allocations. */
export interface MotionSpring {value:number;velocity:number;}
export const motionSpring=(value=0):MotionSpring=>({value,velocity:0});
export function stepMotionSpring(s:MotionSpring,target:number,dt:number,response:number){
 if(!(dt>0)||!Number.isFinite(dt))return s.value;
 const omega=2/response,offset=s.value-target,c=s.velocity+omega*offset,decay=Math.exp(-omega*dt);
 s.value=target+(offset+c*dt)*decay;s.velocity=(s.velocity-omega*c*dt)*decay;
 return s.value;
}
export function resetMotionSpring(s:MotionSpring,value=0){s.value=value;s.velocity=0;}
