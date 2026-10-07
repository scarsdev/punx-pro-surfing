import * as THREE from 'three';

/** The fly-around camera's flight (fly-around.ts drives it from the keys, mouse and pad). */
export const FLY={
 /** Cruising speed (m/s), and how much Shift / R1 and Alt / L1 change it; the wheel's range for it. */speed:14,fast:5,slow:.2,speeds:[2,240] as const,
 /** Turning (rad/s at full stick or an arrow key), radians per pixel of mouse drag. */look:1.9,drag:.0032,
 /** How quickly it takes up the speed asked of it (1/s): a glide, not a jolt. */ease:7,
 /** The lens while flying (degrees), and the lowest it goes (m: under the sea is the reef's). */fov:60,floor:-25,
 /** Stick deadzone. */deadzone:.15,
};
/** What the controls ask for this frame: fly (-1..1 along the look, across it, and up), turn (rad/s), and the speed scale. */
export interface FlyInput {forward:number;right:number;up:number;yaw:number;pitch:number;boost:number}
export interface FlyPose {position:THREE.Vector3;velocity:THREE.Vector3;yaw:number;pitch:number}

const look=new THREE.Vector3(),across=new THREE.Vector3(),want=new THREE.Vector3();
/** The way the lens looks at this yaw and pitch (three.js cameras look down -z). */
export function flyLook(yaw:number,pitch:number,out=new THREE.Vector3()){return out.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));}
/** Advances the pose by dt: W flies the way the lens looks (pitch included), A/D across it level, E/Q straight up and down. */
export function stepFly(pose:FlyPose,input:FlyInput,dt:number,speed:number,o=FLY){
 if(!(dt>0))return pose;
 pose.yaw+=input.yaw*dt;pose.pitch=Math.max(-1.52,Math.min(1.52,pose.pitch+input.pitch*dt));
 flyLook(pose.yaw,pose.pitch,look);across.set(Math.cos(pose.yaw),0,-Math.sin(pose.yaw));
 want.copy(look).multiplyScalar(input.forward).addScaledVector(across,input.right);want.y+=input.up;
 if(want.lengthSq()>1)want.normalize();want.multiplyScalar(speed*input.boost);
 pose.velocity.lerp(want,1-Math.exp(-o.ease*dt));
 pose.position.addScaledVector(pose.velocity,dt);
 if(pose.position.y<o.floor){pose.position.y=o.floor;pose.velocity.y=Math.max(0,pose.velocity.y);}
 return pose;
}
/** A stick axis with its deadzone taken out, still reaching 1 at full throw. */
export const stick=(v:number,dead=FLY.deadzone)=>Math.abs(v)<dead?0:Math.sign(v)*(Math.abs(v)-dead)/(1-dead);

