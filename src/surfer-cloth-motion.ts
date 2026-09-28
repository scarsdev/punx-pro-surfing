import {motionSpring,resetMotionSpring,stepMotionSpring} from './surfer-motion-spring';
/** Two inexpensive fabric response bands: wet hem mass trails a turn, while
 * cuffs and short hems catch faster gusts. Phase integrates speed rather than
 * multiplying the elapsed game clock, so acceleration cannot teleport folds. */
export function createClothMotion(){
 const hemX=motionSpring(),hemZ=motionSpring(),cuffX=motionSpring(),cuffZ=motionSpring(),strength=motionSpring();
 const result={hemX:0,hemZ:0,cuffX:0,cuffZ:0,strength:0,phase:0,fold:0};let last=NaN;
 const clear=()=>{last=NaN;result.phase=result.fold=0;};
 return {clear,result,update(time:number,speed:number,x:number,z:number){
  const force=Math.min(1.65,Math.max(0,speed)/13),length=Math.hypot(x,z)||1;
  const tx=x/length*force,tz=z/length*force;
  if(!Number.isFinite(last)||time<last){
   resetMotionSpring(hemX,tx);resetMotionSpring(cuffX,tx);resetMotionSpring(hemZ,tz);resetMotionSpring(cuffZ,tz);resetMotionSpring(strength,force);
   result.phase=result.fold=0;last=time;
  }
  // A background-tab gap advances no more than one render step. Never wind
  // the fabric clock through time the player did not see.
  const dt=Math.max(0,Math.min(.05,time-last));last=time;
  const before=strength.value;
  result.strength=stepMotionSpring(strength,force,dt,.18);
  result.hemX=stepMotionSpring(hemX,tx,dt,.30);result.hemZ=stepMotionSpring(hemZ,tz,dt,.30);
  result.cuffX=stepMotionSpring(cuffX,tx,dt,.12);result.cuffZ=stepMotionSpring(cuffZ,tz,dt,.12);
  const speedBand=(before+result.strength)*.5;
  result.phase+=dt*(18+speedBand*6);result.fold+=dt*(6+speedBand*2.5);
  return result;
 }};
}
