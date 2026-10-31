import * as THREE from 'three';
import {shadowsPending} from './water-probe';
import {nameRenderTarget} from './render-pass-stats';

/** The surfer reflected in the water (user, Oct 2026: "will our surfer reflect on the water?"):
 * each frame the surfer and board alone are drawn from the camera mirrored about the water's
 * plane where they ride (the face's own tilt at the board: three.js Reflector's oblique-clipped
 * mirror camera), into a half-size target. Clearwater's water (clearwater-optics.ts cwWater)
 * shows it through its projection, rippled by the surface and only near the surfer, where the
 * face is close to that plane. The scene's probe (water-probe.ts) can't hold the surfer: it is
 * seen from near the camera, so anything this close would land in the wrong place. */
export const SURFER_MIRROR={
 /** Render layer the surfer (and the lights) are drawn on for it. */
 layer:29,
 /** Target size as a share of the drawing buffer. */
 scale:.5,
 /** Fades out between these distances (m) from the surfer, where the face curves off the plane. */
 near:5,far:14,
};
const corner=new THREE.Vector4();
/** Make `clip` (view space, the kept side positive) the near plane of projection elements `p` (Lengyel's oblique
 * near plane, as three.js Reflector), for three's usual -1..1 depth or its reversed depth (near 1, far 0). */
export function obliqueNearPlane(p:number[],clip:THREE.Vector4,reversed:boolean){
 if(reversed){
  // The new depth row is (0,0,-1,0) - clip, scaled so the far plane still runs through the far corner opposite it.
  corner.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,p[10]/p[14]);
  clip.multiplyScalar(1/clip.dot(corner));p[2]=-clip.x;p[6]=-clip.y;p[10]=-1-clip.z;p[14]=-clip.w;
 }else{
  corner.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
  clip.multiplyScalar(2/clip.dot(corner));p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;
 }
}
export function createSurferMirror(renderer:THREE.WebGLRenderer){
 const target=nameRenderTarget(new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType}),'Surfer mirror');
 const virtual=new THREE.PerspectiveCamera(),matrix=new THREE.Matrix4(),center=new THREE.Vector3();
 const size=new THREE.Vector2(),view=new THREE.Vector3(),look=new THREE.Vector3(),aim=new THREE.Vector3(),eye=new THREE.Vector3();
 const rotation=new THREE.Matrix4(),plane=new THREE.Plane(),clip=new THREE.Vector4(),clear=new THREE.Color();
 virtual.layers.set(SURFER_MIRROR.layer);
 let active=false;
 return {
  get texture(){return target.texture;},
  /** World positions to the target's uv (its projection), and the surfer it fades round. */
  matrix,center,
  /** Drawn this frame. */
  get active(){return active;},
  /** Mirror `camera` about the plane through `point` with `normal` (world) and draw the surfer's layer. */
  render(scene:THREE.Scene,camera:THREE.PerspectiveCamera,point:THREE.Vector3,normal:THREE.Vector3){
   active=false;
   if(shadowsPending(renderer,scene))return false;
   camera.getWorldPosition(eye);view.subVectors(point,eye);
   if(view.dot(normal)>0)return false; // the camera is under the plane
   renderer.getDrawingBufferSize(size);
   const w=Math.max(1,Math.round(size.x*SURFER_MIRROR.scale)),h=Math.max(1,Math.round(size.y*SURFER_MIRROR.scale));
   if(target.width!==w||target.height!==h)target.setSize(w,h);
   view.reflect(normal).negate().add(point);
   rotation.extractRotation(camera.matrixWorld);
   look.set(0,0,-1).applyMatrix4(rotation).add(eye);
   aim.subVectors(point,look).reflect(normal).negate().add(point);
   virtual.position.copy(view);virtual.up.set(0,1,0).applyMatrix4(rotation).reflect(normal);virtual.lookAt(aim);
   // (Marked reversed with the camera: three would otherwise rebuild the projection, oblique plane and all, on its first draw.)
   (virtual as unknown as {_reversedDepth:boolean})._reversedDepth=camera.reversedDepth;
   virtual.near=camera.near;virtual.far=camera.far;virtual.updateMatrixWorld();virtual.projectionMatrix.copy(camera.projectionMatrix);
   matrix.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
   // Clip what's under the water's plane (the oblique near plane).
   plane.setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(virtual.matrixWorldInverse);
   clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
   obliqueNearPlane(virtual.projectionMatrix.elements,clip,camera.reversedDepth);
   const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),background=scene.background,fog=scene.fog,shadow=renderer.shadowMap.autoUpdate;
   renderer.getClearColor(clear);
   try{
    scene.background=null;scene.fog=null;renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0x000000,0);
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,virtual);
   }finally{renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha);scene.background=background;scene.fog=fog;renderer.shadowMap.autoUpdate=shadow;}
   center.copy(point);active=true;
   return true;
  },
  dispose(){target.dispose();},
 };
}
