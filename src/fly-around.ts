import * as THREE from 'three';
import {FLY,createFlyControls,type FlyPose} from './fly-camera';
import type {FlyLook} from './cine-lens';
import './fly-around.css';

/**
 * Fly around (the player, Oct 2026: "a fly around option so i can look at beach scenery for accuracy to
 * real life"; "just in still motion"): from the pause menu the game holds still and a free camera flies
 * anywhere over the break, the beach and the coast. Esc, Circle or Options lands back on the pause menu.
 *  - Keyboard: W A S D fly the way you look, E / Space up, Q / C down, Shift fast, Alt slow, the arrow
 *    keys or a mouse drag look round, the wheel sets the speed, F the lens (FILM or CLEAR: cine-lens.ts, FLY_LOOK).
 *  - DualSense: left stick flies, right stick looks, R2 up, L2 down, R1 fast, L1 slow, Triangle the lens.
 *  - Dev server: P / Square saves the view in the 16:9 frame as the break's Change Location photo (`photo`;
 *    location-photos.ts; the user, Oct 30 2026, taking their own).
 * (The replay studio flies the same camera through replays: replay-studio.ts.)
 */
const euler=new THREE.Euler(0,0,0,'YXZ');
/** The fly-around mode: `enter` from a paused game, `update` each frame with real (wall) time; it hands
 * the camera back exactly as it was. `onExit` runs when the player leaves it; `look`, its lens. */
export function createFlyAround(o:{camera:THREE.PerspectiveCamera;canvas:HTMLElement;onExit:()=>void;look?:{get:()=>FlyLook;set:(look:FlyLook)=>void};
 /** Asks for the break's location photo to be taken from the next frame drawn (the game answers with `notice`). */photo?:()=>void}){
 const {camera,canvas}=o,controls=createFlyControls();
 const pose:FlyPose={position:new THREE.Vector3(),velocity:new THREE.Vector3(),yaw:0,pitch:0};
 let active=false,saved:THREE.PerspectiveCamera|undefined,dragging=-1,lastX=0,lastY=0;
 const help=document.createElement('div');help.className='fly-around-help';help.hidden=true;help.setAttribute('role','status');
 help.innerHTML='<b>FLY AROUND</b><span class="fly-around-keys">W A S D / LEFT STICK FLY · DRAG / RIGHT STICK LOOK · E Q / R2 L2 UP DOWN · SHIFT / R1 FAST · WHEEL SPEED · ESC / ○ BACK</span><span class="fly-around-look"></span><span class="fly-around-photo"></span><span class="fly-around-readout"></span>';
 document.body.append(help);
 // What the photo keeps: the middle 16:9 of the screen, the rest dimmed.
 const frame=document.createElement('div');frame.className='fly-around-frame';frame.hidden=true;frame.setAttribute('aria-hidden','true');document.body.append(frame);
 const photoLine=help.querySelector<HTMLElement>('.fly-around-photo')!;let noticeUntil=0;
 const showPhoto=(text='P / □ LOCATION PHOTO')=>{photoLine.hidden=!o.photo;photoLine.textContent=text;};
 const takePhoto=()=>{if(!o.photo)return;o.photo();showPhoto('SAVING PHOTO…');noticeUntil=Infinity;};
 const readout=help.querySelector<HTMLElement>('.fly-around-readout')!,lens=help.querySelector<HTMLElement>('.fly-around-look')!;
 const showLook=()=>{lens.hidden=!o.look;if(o.look)lens.textContent=`F / △ LENS: ${o.look.get()==='film'?'FILM':'CLEAR'}`;};
 const switchLook=()=>{if(!o.look)return;o.look.set(o.look.get()==='film'?'clear':'film');showLook();};
 // Every key goes to the fly camera while it is up, none to the game behind it.
 const keydown=(e:KeyboardEvent)=>{if(!active)return;e.stopImmediatePropagation();
  if(e.code==='Escape'||e.code==='Backspace'){e.preventDefault();if(!e.repeat)leave();return;}
  if(e.code==='KeyP'&&o.photo){e.preventDefault();if(!e.repeat)takePhoto();return;}
  if(e.code==='KeyF'&&o.look){e.preventDefault();if(!e.repeat)switchLook();return;}
  if(controls.keydown(e.code))e.preventDefault();};
 const keyup=(e:KeyboardEvent)=>{if(!active)return;e.stopImmediatePropagation();controls.keyup(e.code);};
 const blur=()=>{controls.clear();dragging=-1;};
 const pointerdown=(e:PointerEvent)=>{if(!active||e.button>2)return;e.preventDefault();e.stopImmediatePropagation();dragging=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);canvas.style.cursor='grabbing';};
 const pointermove=(e:PointerEvent)=>{if(!active||e.pointerId!==dragging)return;e.stopImmediatePropagation();controls.drag(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;};
 const pointerup=(e:PointerEvent)=>{if(e.pointerId!==dragging)return;dragging=-1;canvas.releasePointerCapture?.(e.pointerId);canvas.style.cursor=active?'grab':'';};
 const wheel=(e:WheelEvent)=>{if(!active)return;e.preventDefault();e.stopImmediatePropagation();controls.wheel(e.deltaY);};
 const menu=(e:Event)=>{if(active)e.preventDefault();};
 function listen(on:boolean){
  const m=on?'addEventListener':'removeEventListener';
  window[m]('keydown',keydown as EventListener,true);window[m]('keyup',keyup as EventListener,true);window[m]('blur',blur);
  canvas[m]('pointerdown',pointerdown as EventListener,true);window[m]('pointermove',pointermove as EventListener,true);window[m]('pointerup',pointerup as EventListener,true);window[m]('pointercancel',pointerup as EventListener,true);
  canvas[m]('wheel',wheel as EventListener,{capture:true,passive:false} as AddEventListenerOptions);canvas[m]('contextmenu',menu);
 }
 const pad=()=>navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined;
 function leave(){if(!active)return;active=false;listen(false);controls.clear();dragging=-1;help.hidden=true;frame.hidden=true;document.body.classList.remove('fly-around');canvas.style.cursor='';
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
   controls.clear();controls.hold(pad());listen(true);showLook();showPhoto();noticeUntil=0;frame.hidden=!o.photo;help.hidden=false;document.body.classList.add('fly-around');canvas.style.cursor='grab';
  },
  exit:leave,
  /** Each frame, with real time (the game is held still). */
  update(dt:number){
   if(!active)return;
   const p=pad();
   if(controls.pressed(p,1)||controls.pressed(p,9)){leave();return;}
   if(controls.pressed(p,3))switchLook();
   if(controls.pressed(p,2))takePhoto();
   if(performance.now()>noticeUntil){noticeUntil=Infinity;showPhoto();}
   const flown=controls.fly(pose,dt,p);
   // (Nothing else frames the shot while flying: the lens stays the fly camera's.)
   if(camera.fov!==FLY.fov||camera.view?.enabled){camera.clearViewOffset();camera.fov=FLY.fov;camera.updateProjectionMatrix();}
   camera.position.copy(pose.position);camera.quaternion.setFromEuler(euler.set(pose.pitch,pose.yaw,0,'YXZ'));camera.updateMatrixWorld();
   readout.textContent=`${Math.round(flown.speed)} M/S · ${Math.round(pose.position.y)} M UP`;
  },
  /** A word on the photo (saved, or why not), for a few seconds. */
  notice(text:string){showPhoto(text);noticeUntil=performance.now()+3500;},
  dispose(){if(active){active=false;listen(false);document.body.classList.remove('fly-around');}help.remove();frame.remove();},
 };
}
