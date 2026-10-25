import {Group,Vector2,type Material,type Object3D} from 'three';

/** A-frame breaks (Lowers, Duranbah): the wave and its effects, reflected about
 * the peak, draw the opposite shoulder. The ride itself stays one-directional;
 * picking the other shoulder mirrors the whole wave world (handedness).
 *
 * Every source is authored in wave space with an identity transform, so a
 * vertex's local x is its position along the wave. Each patched material draws
 * only local x >= peak (billboards: by their centre, `userData.aFrameX`); the reflected copy (same geometry, same material) then
 * fills the other side, meeting the original exactly at the peak. */
const MAIN=/void\s+main\s*\(\s*\)\s*\{/;
export function createAFrameMirror(sources:readonly Object3D[]){
 const clip={value:new Vector2()}; // x: enabled, y: peak x in wave space
 const root=new Group();root.name='A-frame opposite shoulder';root.scale.x=-1;root.visible=false;
 const pairs:[Object3D,Object3D][]=[];
 const patched=new WeakSet<Material>();
 const materials=(o:Object3D)=>{const m=(o as {material?:Material|Material[]}).material;return m?Array.isArray(m)?m:[m]:[];};
 function patch(m:Material){
  if(patched.has(m))return;patched.add(m);
  const previous=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey.bind(m);
  m.onBeforeCompile=(shader,renderer)=>{
   previous(shader,renderer);
   shader.uniforms.aFrameClip=clip;
   // Instanced billboards place each quad at a centre attribute; clip by that.
   const x=(m.userData.aFrameX as string|undefined)??'position.x';
   shader.vertexShader='varying float vAFrameX;\n'+shader.vertexShader.replace(MAIN,`$&\n vAFrameX=${x};`);
   shader.fragmentShader='uniform vec2 aFrameClip;varying float vAFrameX;\n'+shader.fragmentShader.replace(MAIN,'$&\n if(aFrameClip.x>.5&&vAFrameX<aFrameClip.y)discard;');
  };
  // Keep patched programs apart from unpatched materials of the same type.
  m.customProgramCacheKey=()=>key()+'|a-frame-clip';
  m.needsUpdate=true;
 }
 for(const source of sources){
  source.traverse(o=>materials(o).forEach(patch));
  const copy=source.clone(true);root.add(copy);
  const a:Object3D[]=[],b:Object3D[]=[];source.traverse(o=>a.push(o));copy.traverse(o=>b.push(o));
  a.forEach((o,i)=>pairs.push([o,b[i]]));
 }
 const copies=new Map(pairs);
 return {root,clip,
  /** The mirrored copy of a source (or any of its descendants). */
  copyOf(source:Object3D){return copies.get(source);},
  /** Clip another material (e.g. a depth pass override) to the ridden side. */
  clipMaterial:patch,
  /** Call each frame after the sources update (their geometry, visibility and
   * transforms may change). `peak` is in wave space. */
  update(enabled:boolean,peak:number){
   clip.value.set(enabled?1:0,peak);root.visible=enabled;if(!enabled)return;
   root.position.x=2*peak;
   for(const [source,copy] of pairs){
    copy.visible=source.visible;copy.position.copy(source.position);copy.quaternion.copy(source.quaternion);copy.scale.copy(source.scale);
    const s=source as {geometry?:unknown;material?:unknown},c=copy as {geometry?:unknown;material?:unknown};
    if(s.geometry)c.geometry=s.geometry;
    if(s.material){c.material=s.material;materials(copy).forEach(patch);}
   }
  },
 };
}

/** Seconds of steering toward the other shoulder before switching to it: a
 * deliberate hold by default, a quicker lean once up and dropping (paddling,
 * the board's nose decides instead: paddleNoseSwitchesShoulder). */
export const SHOULDER_SWITCH_SECONDS=.4,SHOULDER_DROP_SWITCH_SECONDS=.25;
/** Paddling, the board's own nose picks the shoulder: turned past straight in toward the other shoulder by this
 * sine of the angle (and still toward the beach), the rider goes that way. The mirrored heading lands as far the
 * other side of straight in, so a nose has to swing back across to switch again. */
export const PADDLE_SHOULDER_SWITCH=.2;
export const paddleNoseSwitchesShoulder=(heading:number)=>Math.cos(heading)<-PADDLE_SHOULDER_SWITCH&&Math.sin(heading)<0;
/** The same world direction once the wave is mirrored onto the other shoulder (wave-local x flips). */
export const mirroredPaddleHeading=(heading:number)=>Math.atan2(Math.sin(heading),-Math.cos(heading));
/** The choice stays open through the pop-up and the drop, until the first
 * bottom turn: 1.6 s of riding, or earlier once the rail is really loaded down
 * the current shoulder. Leaning toward the other shoulder loads the rail too,
 * so that lean (wave-local rail below -0.6) never counts as the commitment. */
export const DROP_CHOICE_SECONDS=1.6,DROP_CHOICE_MAX_BANK=.45;
export function shoulderChoiceOpen(phase:'paddling'|'popup'|'riding'|'missed',ridingFor:number,bank:number,localRail=0){
 if(phase==='paddling'||phase==='popup')return true;
 return phase==='riding'&&ridingFor<DROP_CHOICE_SECONDS&&(Math.abs(bank)<DROP_CHOICE_MAX_BANK||localRail<-.6);
}
/** Holding wave-local rail below -0.6 (toward the other shoulder, whichever way
 * the break faces) for `seconds` picks it. Returns the new hold time and whether
 * to switch now (hold then resets). */
export function stepShoulderChoice(hold:number,localRail:number,dt:number,seconds=SHOULDER_SWITCH_SECONDS){
 const next=localRail<-.6?hold+dt:0;
 return next>=seconds?{hold:0,switch:true}:{hold:next,switch:false};
}
