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


/** The pad as the fly controls read it (a standard-mapping Gamepad will do). */
export interface FlyPad {readonly axes:readonly number[];readonly buttons:readonly {readonly pressed:boolean;readonly value:number}[]}
/** The keys the fly camera answers to (a page hands it these and keeps the rest). */
export const FLY_KEYS:ReadonlySet<string>=new Set(['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','KeyC','Space','ShiftLeft','ShiftRight','AltLeft','AltRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
/** The fly camera's controls for any page that flies it (the pause menu's fly-around, the replay studio): keys
 * held, mouse drag and wheel since the last frame, and the pad. W A S D / left stick fly the way it looks, E Q
 * (and Space unless the page uses it) / R2 L2 up and down, the arrows / right stick or a drag look, Shift / R1
 * fast, Alt / L1 slow, the wheel sets the cruising speed. */
export function createFlyControls(o=FLY){
 const keys=new Set<string>(),held=new Set<number>();let turnX=0,turnY=0,speed=o.speed;
 const key=(code:string)=>keys.has(code)?1:0;
 return {
  /** A key went down; true when it is a fly key (the page should keep it from the game). */
  keydown(code:string){if(!FLY_KEYS.has(code))return false;keys.add(code);return true;},
  keyup(code:string){keys.delete(code);},
  /** Mouse drag (px) to turn by. */drag(dx:number,dy:number){turnX+=dx;turnY+=dy;},
  /** The wheel: away speeds up, toward slows down. */wheel(deltaY:number){if(deltaY)speed=Math.max(o.speeds[0],Math.min(o.speeds[1],speed*Math.pow(1.2,-Math.sign(deltaY))));},
  clear(){keys.clear();turnX=turnY=0;},
  /** Buttons down now (the menu choice that opened it) count only once they are let go. */
  hold(pad?:FlyPad){held.clear();pad?.buttons.forEach((b,i)=>{if(b.pressed)held.add(i);});},
  /** A pad button newly down: true once per press. */
  pressed(pad:FlyPad|undefined,i:number){const down=!!pad?.buttons[i]?.pressed;if(!down){held.delete(i);return false;}if(held.has(i))return false;held.add(i);return true;},
  get speed(){return speed;},
  /** Flies the pose by dt. With `look` false (tracking the rider) the turning is the caller's. Returns the speed
   * flown at and whether anything was asked of it this frame. */
  fly(pose:FlyPose,dt:number,pad?:FlyPad,look=true){
   const axis=(i:number)=>stick(pad?.axes[i]??0),trigger=(i:number)=>held.has(i)?0:pad?.buttons[i]?.value??0,button=(i:number)=>!held.has(i)&&!!pad?.buttons[i]?.pressed;
   const input:FlyInput={
    forward:key('KeyW')-key('KeyS')-axis(1),right:key('KeyD')-key('KeyA')+axis(0),
    up:key('KeyE')+key('Space')-key('KeyQ')-key('KeyC')+trigger(7)-trigger(6),
    yaw:(key('ArrowLeft')-key('ArrowRight')-axis(2))*o.look,pitch:(key('ArrowUp')-key('ArrowDown')-axis(3))*o.look,
    boost:(key('ShiftLeft')||key('ShiftRight')||button(5)?o.fast:1)*(key('AltLeft')||key('AltRight')||button(4)?o.slow:1),
   };
   const asked=!!(input.forward||input.right||input.up||input.yaw||input.pitch||turnX||turnY);
   if(look){pose.yaw-=turnX*o.drag;pose.pitch=Math.max(-1.52,Math.min(1.52,pose.pitch-turnY*o.drag));}else{input.yaw=input.pitch=0;}
   turnX=turnY=0;stepFly(pose,input,Math.min(dt,.1),speed,o);
   return {speed:speed*input.boost,asked};
  },
 };
}
export type FlyControls=ReturnType<typeof createFlyControls>;
