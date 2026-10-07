import * as THREE from 'three';
import {FLY,stepFly,stick,type FlyInput,type FlyPose} from './fly-camera';
import './fly-around.css';

/**
 * Fly around (the player, Oct 2026: "a fly around option so i can look at beach scenery for accuracy to
 * real life"; "just in still motion"): from the pause menu the game holds still and a free camera flies
 * anywhere over the break, the beach and the coast. Esc, Circle or Options lands back on the pause menu.
 *  - Keyboard: W A S D fly the way you look, E / Space up, Q / C down, Shift fast, Alt slow, the arrow
 *    keys or a mouse drag look round, the wheel sets the speed.
 *  - DualSense: left stick flies, right stick looks, R2 up, L2 down, R1 fast, L1 slow.
 */
const euler=new THREE.Euler(0,0,0,'YXZ');
/** The fly-around mode: `enter` from a paused game, `update` each frame with real (wall) time; it hands
 * the camera back exactly as it was. `onExit` runs when the player leaves it. */
export function createFlyAround(o:{camera:THREE.PerspectiveCamera;canvas:HTMLElement;onExit:()=>void}){
 const {camera,canvas}=o;
 const pose:FlyPose={position:new THREE.Vector3(),velocity:new THREE.Vector3(),yaw:0,pitch:0};
 const keys=new Set<string>();let speed=FLY.speed,active=false,saved:THREE.PerspectiveCamera|undefined,held=new Set<number>(),dragging=-1,lastX=0,lastY=0,turnX=0,turnY=0;
 const help=document.createElement('div');help.className='fly-around-help';help.hidden=true;help.setAttribute('role','status');
 help.innerHTML='<b>FLY AROUND</b><span class="fly-around-keys">W A S D / LEFT STICK FLY · DRAG / RIGHT STICK LOOK · E Q / R2 L2 UP DOWN · SHIFT / R1 FAST · WHEEL SPEED · ESC / ○ BACK</span><span class="fly-around-readout"></span>';
 document.body.append(help);
 const readout=help.querySelector<HTMLElement>('.fly-around-readout')!;
 // Every key goes to the fly camera while it is up, none to the game behind it.
 const used=new Set(['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','KeyC','Space','ShiftLeft','ShiftRight','AltLeft','AltRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
 const keydown=(e:KeyboardEvent)=>{if(!active)return;e.stopImmediatePropagation();
  if(e.code==='Escape'||e.code==='Backspace'){e.preventDefault();if(!e.repeat)leave();return;}
  if(used.has(e.code)){e.preventDefault();keys.add(e.code);}};
 const keyup=(e:KeyboardEvent)=>{if(!active)return;e.stopImmediatePropagation();keys.delete(e.code);};
 const blur=()=>{keys.clear();dragging=-1;};
 const pointerdown=(e:PointerEvent)=>{if(!active||e.button>2)return;e.preventDefault();e.stopImmediatePropagation();dragging=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);canvas.style.cursor='grabbing';};
 const pointermove=(e:PointerEvent)=>{if(!active||e.pointerId!==dragging)return;e.stopImmediatePropagation();turnX+=e.clientX-lastX;turnY+=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;};
 const pointerup=(e:PointerEvent)=>{if(e.pointerId!==dragging)return;dragging=-1;canvas.releasePointerCapture?.(e.pointerId);canvas.style.cursor=active?'grab':'';};
 const wheel=(e:WheelEvent)=>{if(!active)return;e.preventDefault();e.stopImmediatePropagation();speed=Math.max(FLY.speeds[0],Math.min(FLY.speeds[1],speed*Math.pow(1.2,-Math.sign(e.deltaY))));};
 const menu=(e:Event)=>{if(active)e.preventDefault();};
 function listen(on:boolean){
  const m=on?'addEventListener':'removeEventListener';
  window[m]('keydown',keydown as EventListener,true);window[m]('keyup',keyup as EventListener,true);window[m]('blur',blur);
  canvas[m]('pointerdown',pointerdown as EventListener,true);window[m]('pointermove',pointermove as EventListener,true);window[m]('pointerup',pointerup as EventListener,true);window[m]('pointercancel',pointerup as EventListener,true);
  canvas[m]('wheel',wheel as EventListener,{capture:true,passive:false} as AddEventListenerOptions);canvas[m]('contextmenu',menu);
 }
 const pad=()=>navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined;
 function leave(){if(!active)return;active=false;listen(false);keys.clear();dragging=-1;help.hidden=true;document.body.classList.remove('fly-around');canvas.style.cursor='';
  if(saved){const aspect=camera.aspect;camera.copy(saved);camera.aspect=aspect;camera.updateProjectionMatrix();saved=undefined;}
  o.onExit();}
 return {
  get active(){return active;},
  get pose(){return pose;},
  /** Takes over the camera where it is, looking the way it looks. */
  enter(){
   if(active)return;active=true;saved=camera.clone();
   euler.setFromQuaternion(camera.quaternion,'YXZ');pose.position.copy(camera.position);pose.velocity.set(0,0,0);pose.yaw=euler.y;pose.pitch=euler.x;
   camera.clearViewOffset();camera.up.set(0,1,0);camera.fov=FLY.fov;camera.updateProjectionMatrix();
   // A button still down from the menu's choice does not count until it is let go.
   held=new Set();const p=pad();if(p)p.buttons.forEach((b,i)=>{if(b.pressed)held.add(i);});
   keys.clear();turnX=turnY=0;listen(true);help.hidden=false;document.body.classList.add('fly-around');canvas.style.cursor='grab';
  },
  exit:leave,
  /** Each frame, with real time (the game is held still). */
  update(dt:number){
   if(!active)return;
   const p=pad(),button=(i:number)=>{const down=!!p?.buttons[i]?.pressed;if(!down){held.delete(i);return false;}return !held.has(i);},value=(i:number)=>held.has(i)?0:p?.buttons[i]?.value??0;
   if(button(1)||button(9)){held.add(1);held.add(9);leave();return;}
   const k=(code:string)=>keys.has(code)?1:0;
   const input:FlyInput={
    forward:k('KeyW')-k('KeyS')-stick(p?.axes[1]??0),
    right:k('KeyD')-k('KeyA')+stick(p?.axes[0]??0),
    up:k('KeyE')+k('Space')-k('KeyQ')-k('KeyC')+value(7)-value(6),
    yaw:(k('ArrowLeft')-k('ArrowRight')-stick(p?.axes[2]??0))*FLY.look,
    pitch:(k('ArrowUp')-k('ArrowDown')-stick(p?.axes[3]??0))*FLY.look,
    boost:(k('ShiftLeft')||k('ShiftRight')||button(5)?FLY.fast:1)*(k('AltLeft')||k('AltRight')||button(4)?FLY.slow:1),
   };
   // The mouse turns the lens by what it was dragged since the last frame.
   pose.yaw-=turnX*FLY.drag;pose.pitch=Math.max(-1.52,Math.min(1.52,pose.pitch-turnY*FLY.drag));turnX=turnY=0;
   stepFly(pose,input,Math.min(dt,.1),speed);
   // (Nothing else frames the shot while flying: the lens stays the fly camera's.)
   if(camera.fov!==FLY.fov||camera.view?.enabled){camera.clearViewOffset();camera.fov=FLY.fov;camera.updateProjectionMatrix();}
   camera.position.copy(pose.position);camera.quaternion.setFromEuler(euler.set(pose.pitch,pose.yaw,0,'YXZ'));camera.updateMatrixWorld();
   readout.textContent=`${Math.round(speed*input.boost)} M/S · ${Math.round(pose.position.y)} M UP`;
  },
  dispose(){if(active){active=false;listen(false);document.body.classList.remove('fly-around');}help.remove();},
 };
}
