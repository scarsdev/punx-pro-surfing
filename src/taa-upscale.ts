import * as T from 'three';
import {nameRenderTarget} from './render-pass-stats';

// Temporal upscaling (TAAU), a prototype after Solstice's taa.wgsl (MIT, github.com/SamG-Coder/solstice): the scene is
// drawn at `scale` of the screen's pixels, the camera jittered by a different sub-pixel each frame, and a resolve pass
// rebuilds the full-resolution picture from this frame's samples and last frame's picture moved to where it now is.
// - Reprojection follows the camera only (depth, this frame's and last frame's view-projection): the water, the rider and
//   the spray move in the world, and what they leave behind is kept from ghosting by clipping last frame's colour to the
//   range of this frame's 3x3 neighbourhood (YCoCg variance clipping), as Solstice and most TAA do.
// - History is read with a 5-tap Catmull-Rom filter (nearly bicubic, so it doesn't blur over time), blended in tonemapped
//   weights so one bright glint can't dominate.
// While engaged, renderer.getDrawingBufferSize answers the scene's smaller size, so every pass sized from it (the
// see-through copy, soft particles, spray points) matches the frame it draws into; outputSize() is the screen's.

export const TAA_UPSCALE={
 /** The scene's share of the screen's pixels on each axis (2/3: HIGH's 1.5 density drawn at MEDIUM's 1). */
 scale:2/3,
 /** This frame's share of the picture (the rest is history): low keeps detail, high follows motion. Without motion
  * vectors (the rider and the water move with the camera), .12 smeared the rider and the caustics in motion; .3 didn't. */
 blend:.3,
 /** Sub-pixel positions cycled through (Halton 2,3). */
 samples:16,
 /** How far history may stray outside this frame's neighbourhood, in standard deviations (tighter ghosts less). */
 clip:.75,
};

const halton=(i:number,b:number)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b);}return r;};
/** Frame `frame`'s sub-pixel offset of the camera, in scene pixels (each axis -0.5 to 0.5, Halton 2,3). */
export function jitterAt(frame:number,samples=TAA_UPSCALE.samples):[number,number]{const i=frame%samples+1;return [halton(i,2)-.5,halton(i,3)-.5];}

const RESOLVE=`
uniform sampler2D tCurrent,tDepth,tHistory;uniform vec2 innerSize,outSize,jitter;uniform mat4 invViewProj,prevViewProj;
uniform float blend,clipSigma,reset;varying vec2 vUv;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 compress(vec3 c){return c/(1.+luma(c));}
vec3 decompress(vec3 c){return c/max(1.-luma(c),1e-4);}
vec3 toYCoCg(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 fromYCoCg(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
// Five-tap Catmull-Rom (Jimenez), in tonemapped space.
vec3 history(vec2 uv){
 vec2 p=uv*outSize,t1=floor(p-.5)+.5,f=p-t1;
 vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
 vec2 w12=w1+w2,o12=w2/w12,t0=(t1-1.)/outSize,t3=(t1+2.)/outSize;vec2 tc12=(t1+o12)/outSize;
 vec3 c=vec3(0.);
 c+=compress(texture2D(tHistory,vec2(tc12.x,t0.y)).rgb)*(w12.x*w0.y);
 c+=compress(texture2D(tHistory,vec2(t0.x,tc12.y)).rgb)*(w0.x*w12.y);
 c+=compress(texture2D(tHistory,tc12).rgb)*(w12.x*w12.y);
 c+=compress(texture2D(tHistory,vec2(t3.x,tc12.y)).rgb)*(w3.x*w12.y);
 c+=compress(texture2D(tHistory,vec2(tc12.x,t3.y)).rgb)*(w12.x*w3.y);
 float w=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
 return max(c/w,0.);
}
void main(){
 // This output pixel among the scene's jittered samples (each texel's sample sits at its centre plus the jitter).
 vec2 p=vUv*innerSize-.5-jitter;ivec2 base=ivec2(floor(p+.5)),last=ivec2(innerSize)-1;
 vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.);float wsum=0.;
 #ifdef USE_REVERSED_DEPTH_BUFFER
 float nearest=0.;
 #else
 float nearest=1.;
 #endif
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 q=clamp(base+ivec2(x,y),ivec2(0),last);
  vec3 c=compress(max(texelFetch(tCurrent,q,0).rgb,0.));vec3 yc=toYCoCg(c);
  vec2 d=vec2(q)-p;float w=exp(-2.29*dot(d,d));
  sum+=c*w;wsum+=w;m1+=yc;m2+=yc*yc;
  float z=texelFetch(tDepth,q,0).r;
  #ifdef USE_REVERSED_DEPTH_BUFFER
  nearest=max(nearest,z);
  #else
  nearest=min(nearest,z);
  #endif
 }
 vec3 current=sum/wsum;
 // Where this point was last frame (the camera's move alone).
 #ifdef USE_REVERSED_DEPTH_BUFFER
 float ndcZ=nearest;
 #else
 float ndcZ=nearest*2.-1.;
 #endif
 vec4 world=invViewProj*vec4(vUv*2.-1.,ndcZ,1.);world/=world.w;
 vec4 prev=prevViewProj*world;vec2 prevUv=prev.xy/prev.w*.5+.5;
 bool outside=any(lessThan(prevUv,vec2(0.)))||any(greaterThan(prevUv,vec2(1.)))||prev.w<=0.;
 if(reset>.5||outside){gl_FragColor=vec4(decompress(current),1.);return;}
 // Last frame's colour, clipped to this frame's neighbourhood.
 vec3 mean=m1/9.,sigma=sqrt(max(m2/9.-mean*mean,0.));
 vec3 lo=mean-clipSigma*sigma,hi=mean+clipSigma*sigma;
 vec3 h=toYCoCg(history(prevUv));
 vec3 centre=.5*(lo+hi),ext=max(.5*(hi-lo),vec3(1e-4)),off=h-centre,unit=abs(off/ext);
 float k=max(unit.x,max(unit.y,unit.z));if(k>1.)h=centre+off/k;
 vec3 result=mix(fromYCoCg(h),current,blend);
 gl_FragColor=vec4(decompress(result),1.);
}`;

export function createTemporalUpscale(renderer:T.WebGLRenderer){
 const outSize=new T.Vector2(),innerSize=new T.Vector2();
 const original=renderer.getDrawingBufferSize.bind(renderer);
 let engaged=false,frame=0,ping=0,valid=false;
 const make=(name:string)=>nameRenderTarget(new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter}),name);
 const histories=[make('TAA history A'),make('TAA history B')];
 const prevViewProj=new T.Matrix4(),viewProj=new T.Matrix4(),saved=new T.Matrix4(),savedInverse=new T.Matrix4();
 const uniforms={tCurrent:{value:null as T.Texture|null},tDepth:{value:null as T.Texture|null},tHistory:{value:null as T.Texture|null},
  innerSize:{value:new T.Vector2()},outSize:{value:new T.Vector2()},jitter:{value:new T.Vector2()},invViewProj:{value:new T.Matrix4()},prevViewProj:{value:prevViewProj},
  blend:{value:TAA_UPSCALE.blend},clipSigma:{value:TAA_UPSCALE.clip},reset:{value:1}};
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,glslVersion:null,
  vertexShader:'varying vec2 vUv;void main(){vUv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(vUv*2.-1.,0.,1.);}',fragmentShader:RESOLVE});
 const triangle=new T.BufferGeometry();triangle.setDrawRange(0,3);
 const mesh=new T.Mesh(triangle,material);mesh.frustumCulled=false;
 const ortho=Object.assign(new T.Camera(),{updateProjectionMatrix(){}});
 // While engaged, the passes that size themselves from the drawing buffer get the scene's size.
 renderer.getDrawingBufferSize=(target:T.Vector2)=>{original(target);if(engaged)target.set(Math.max(1,Math.round(target.x*TAA_UPSCALE.scale)),Math.max(1,Math.round(target.y*TAA_UPSCALE.scale)));return target;};
 return {
  get engaged(){return engaged;},
  /** Before the frame's passes: whether this frame is upscaled (else every pass is full size and history restarts). */
  engage(on:boolean){if(engaged!==on){engaged=on;valid=false;}},
  /** The screen's own size (the drawing buffer's), and the scene's while engaged. */
  outputSize(target:T.Vector2){return original(target);},
  innerSize(target:T.Vector2){return renderer.getDrawingBufferSize(target);},
  /** Offsets the camera by this frame's sub-pixel, for the scene's draw. */
  jitter(camera:T.PerspectiveCamera){
   renderer.getDrawingBufferSize(innerSize);
   const [jx,jy]=jitterAt(frame);
   uniforms.jitter.value.set(jx,jy);
   saved.copy(camera.projectionMatrix);savedInverse.copy(camera.projectionMatrixInverse);
   camera.projectionMatrix.elements[8]+=jx*2/innerSize.x;camera.projectionMatrix.elements[9]+=jy*2/innerSize.y;
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  },
  /** Back to the unjittered camera after the scene's draw. */
  unjitter(camera:T.PerspectiveCamera){camera.projectionMatrix.copy(saved);camera.projectionMatrixInverse.copy(savedInverse);},
  /** The full-resolution picture rebuilt from the scene just drawn (colour and depth) and the last one. */
  resolve(color:T.Texture,depth:T.Texture|null,camera:T.PerspectiveCamera){
   original(outSize);renderer.getDrawingBufferSize(innerSize);
   for(const h of histories)if(h.width!==outSize.x||h.height!==outSize.y){h.setSize(outSize.x,outSize.y);valid=false;}
   const read=histories[ping],write=histories[1-ping];
   camera.updateMatrixWorld();viewProj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   uniforms.invViewProj.value.copy(viewProj).invert();
   uniforms.tCurrent.value=color;uniforms.tDepth.value=depth;uniforms.tHistory.value=read.texture;
   uniforms.innerSize.value.copy(innerSize);uniforms.outSize.value.copy(outSize);uniforms.blend.value=TAA_UPSCALE.blend;uniforms.clipSigma.value=TAA_UPSCALE.clip;
   uniforms.reset.value=valid&&depth?0:1;
   const previous=renderer.getRenderTarget();
   renderer.setRenderTarget(write);renderer.render(mesh,ortho);renderer.setRenderTarget(previous);
   prevViewProj.copy(viewProj);valid=true;ping=1-ping;frame++;
   return write.texture;
  },
  dispose(){renderer.getDrawingBufferSize=original;histories.forEach(h=>h.dispose());material.dispose();triangle.dispose();},
 };
}
export type TemporalUpscale=ReturnType<typeof createTemporalUpscale>;
