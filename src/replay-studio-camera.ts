import {Euler,PerspectiveCamera,Vector3} from 'three';
import type {ReplayCameraOptions,ReplayFlyCamera} from './clip-store';
import type {SessionReplaySample} from './session-replay';
const flyEuler=new Euler(0,0,0,'YXZ');
/** The fly camera's pose at a clip time: its recorded move (eased between keys, held at its ends), else where it stands. */
export function flyPoseAt(fly:ReplayFlyCamera,time:number):[number,number,number,number,number]{
 const p=fly.path;if(!p||p.length<12)return [...fly.pose];
 const n=p.length/6;if(time<=p[0])return [p[1],p[2],p[3],p[4],p[5]];
 if(time>=p[(n-1)*6]){const k=(n-1)*6;return [p[k+1],p[k+2],p[k+3],p[k+4],p[k+5]];}
 let lo=0,hi=n-1;while(lo+1<hi){const mid=(lo+hi)>>>1;if(p[mid*6]<=time)lo=mid;else hi=mid;}
 const a=lo*6,b=hi*6,k=p[b]>p[a]?(time-p[a])/(p[b]-p[a]):0,mix=(i:number)=>p[a+i]+(p[b+i]-p[a+i])*k;
 return [mix(1),mix(2),mix(3),mix(4),mix(5)];
}
/** Where a camera stands and looks, as a fly camera pose (world x, y, z, yaw, pitch). */
export function flyPoseOf(camera:PerspectiveCamera):[number,number,number,number,number]{
 flyEuler.setFromQuaternion(camera.quaternion,'YXZ');return [camera.position.x,camera.position.y,camera.position.z,flyEuler.y,flyEuler.x];
}
/** The point a replay's cameras frame: the rider, a little above the board. */
export function studioFocus(sample:SessionReplaySample,options:ReplayCameraOptions,out=new Vector3()){
 out.set(...sample.target);if(options.mode!=='fly')out.add(new Vector3(...options.pan));out.y+=.65;return out;
}
/** Absolute camera evaluation makes scrubbing repeatable; no simulation or spring clocks are touched. */
export function applyStudioCamera(camera:PerspectiveCamera,sample:SessionReplaySample,options:ReplayCameraOptions){
 const focus=studioFocus(sample,options);
 const forward=new Vector3(Math.cos(sample.heading),0,Math.sin(sample.heading)),side=new Vector3(-forward.z,0,forward.x);
 const position=focus.clone(),distance=Math.max(2,Math.min(65,options.distance));
 const t=sample.worldTime,amount=options.shake*.12;
 const shake=()=>{position.x+=amount*(Math.sin(t*17.1)+.35*Math.sin(t*43.7));position.y+=amount*.6*Math.sin(t*23.3);position.z+=amount*.5*Math.sin(t*29.9);};
 if(options.mode==='fly'&&options.fly){
  // Flown: where it stands (or its recorded move at this moment), looking its own way or keeping the rider framed.
  const [x,y,z,yaw,pitch]=flyPoseAt(options.fly,sample.time);position.set(x,y,z);shake();
  camera.clearViewOffset();camera.position.copy(position);camera.up.set(0,1,0);camera.fov=options.fov;
  if(options.fly.track)camera.lookAt(focus);else camera.quaternion.setFromEuler(flyEuler.set(pitch,yaw,0,'YXZ'));
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return;
 }
 if(options.mode==='free'){
  position.add(new Vector3(Math.sin(options.yaw)*Math.cos(options.pitch),Math.sin(options.pitch),Math.cos(options.yaw)*Math.cos(options.pitch)).multiplyScalar(distance));
 }else if(options.mode==='drone'){
  position.addScaledVector(forward,-distance*.75).addScaledVector(side,distance*.6);position.y+=distance*.8;
 }else if(options.mode==='water'){
  position.addScaledVector(forward,distance*.35).addScaledVector(side,distance*.85);position.y=sample.waterLevel+.45;
 }else{
  position.addScaledVector(forward,-distance*.4).addScaledVector(side,distance);position.y=Math.max(sample.waterLevel+1.1,focus.y+distance*.12);
 }
 shake();
 camera.clearViewOffset();camera.position.copy(position);camera.up.set(0,1,0);camera.fov=options.fov;camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
