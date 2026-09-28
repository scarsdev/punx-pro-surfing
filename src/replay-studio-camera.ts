import {PerspectiveCamera,Vector3} from 'three';
import type {ReplayCameraOptions} from './clip-store';
import type {SessionReplaySample} from './session-replay';
/** Absolute camera evaluation makes scrubbing repeatable; no simulation or spring clocks are touched. */
export function applyStudioCamera(camera:PerspectiveCamera,sample:SessionReplaySample,options:ReplayCameraOptions){
 const focus=new Vector3(...sample.target).add(new Vector3(...options.pan));focus.y+=.65;
 const forward=new Vector3(Math.cos(sample.heading),0,Math.sin(sample.heading)),side=new Vector3(-forward.z,0,forward.x);
 const position=focus.clone(),distance=Math.max(2,Math.min(65,options.distance));
 if(options.mode==='free'){
  position.add(new Vector3(Math.sin(options.yaw)*Math.cos(options.pitch),Math.sin(options.pitch),Math.cos(options.yaw)*Math.cos(options.pitch)).multiplyScalar(distance));
 }else if(options.mode==='drone'){
  position.addScaledVector(forward,-distance*.75).addScaledVector(side,distance*.6);position.y+=distance*.8;
 }else if(options.mode==='water'){
  position.addScaledVector(forward,distance*.35).addScaledVector(side,distance*.85);position.y=sample.waterLevel+.45;
 }else{
  position.addScaledVector(forward,-distance*.4).addScaledVector(side,distance);position.y=Math.max(sample.waterLevel+1.1,focus.y+distance*.12);
 }
 const t=sample.worldTime,amount=options.shake*.12;
 position.x+=amount*(Math.sin(t*17.1)+.35*Math.sin(t*43.7));position.y+=amount*.6*Math.sin(t*23.3);position.z+=amount*.5*Math.sin(t*29.9);
 camera.clearViewOffset();camera.position.copy(position);camera.up.set(0,1,0);camera.fov=options.fov;camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
}
