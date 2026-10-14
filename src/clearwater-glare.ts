import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {nameRenderTarget} from './render-pass-stats';
import {CINE_LENS_GLSL,type CineLens} from './cine-lens';

/** Visibility is in view-space metres, not nonlinear depth-buffer units. */
export function clearwaterGlareVisibility(surfaceDepth:number,lightDepth:number){
 const tolerance=Math.max(.08,surfaceDepth*.003);
 const t=T.MathUtils.clamp((lightDepth-surfaceDepth-tolerance)/tolerance,0,1);
 return 1-t*t*(3-2*t);
}
const depthGLSL=`
 uniform sampler2D tDepth;uniform float near,far;
 float viewDepth(float d){return near*far/(far-d*(far-near));}
 float glareVisibility(float surfaceDepth,float lightDepth){
  float tolerance=max(.08,surfaceDepth*.003);
  return 1.-smoothstep(tolerance,2.*tolerance,lightDepth-surfaceDepth);
 }
`;
/** B-only depth-tested Gaussian glare. The highlight source carries its depth
 * through the blur so water behind the surfer cannot bloom over his silhouette.
 * Only the last composite applies tone mapping/display colour conversion. */
export function createClearwaterGlare(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
 const size=new T.Vector2(),clear=new T.Color(),viewport=new T.Vector4(),scissor=new T.Vector4();
 let disposed=false;
 let targets:{scene:T.WebGLRenderTarget;bright:T.WebGLRenderTarget;blur:T.WebGLRenderTarget}|undefined;
 const uniforms={tScene:{value:null as T.Texture|null},tBright:{value:null as T.Texture|null},tBlur:{value:null as T.Texture|null},tDepth:{value:null as T.Texture|null},texel:{value:new T.Vector2()},blurTexel:{value:new T.Vector2()},near:{value:camera.near},far:{value:camera.far},
  glareOn:{value:1},gradeTint:{value:new T.Vector3(1,1,1)},cineVignette:{value:0},cineGrain:{value:0},cineAspect:{value:1},cineFrame:{value:0},cinePixel:{value:1},cineFocus:{value:0},cineSoften:{value:0}};
 const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const extract=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
  varying vec2 vUv;uniform sampler2D tScene;uniform vec2 texel;${depthGLSL}
  void main(){vec3 sum=vec3(0.);float depthSum=0.,energy=0.;
   for(int y=0;y<4;y++)for(int x=0;x<4;x++){
    vec2 uv=vUv+(vec2(float(x),float(y))-1.5)*texel;
    vec3 c=texture2D(tScene,uv).rgb;float peak=max(c.r,max(c.g,c.b));
    vec3 light=c*max(0.,peak-2.5)/max(peak,.001);
    // Preserve compact glints without letting one sub-pixel specular sample
    // turn into a screen-sized white bloom after downsampling.
    light*=min(1.,48./max(peak,.001));
    float e=dot(light,vec3(.2126,.7152,.0722));
    sum+=light;depthSum+=viewDepth(texture2D(tDepth,uv).r)*e;energy+=e;
   }
   gl_FragColor=vec4(sum/16.,energy>.00001?depthSum/energy:far);
  }`});
 const blur=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
  varying vec2 vUv;uniform sampler2D tBright;uniform vec2 blurTexel;uniform float far;
  void main(){vec3 sum=vec3(0.);float weight=0.,depthSum=0.,energy=0.;
   for(int i=-6;i<=6;i++){
    float f=float(i),w=exp(-f*f/8.);
    vec4 light=texture2D(tBright,vUv+vec2(f,0.)*blurTexel);
    float e=dot(light.rgb,vec3(.2126,.7152,.0722))*w;
    sum+=light.rgb*w;weight+=w;depthSum+=light.a*e;energy+=e;
   }
   gl_FragColor=vec4(sum/weight,energy>.00001?depthSum/energy:far);
  }`});
 const composite=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
  varying vec2 vUv;uniform sampler2D tScene,tBlur;uniform vec2 texel,blurTexel;uniform float glareOn;uniform vec3 gradeTint;${depthGLSL}${CINE_LENS_GLSL}
  void main(){
   vec3 c=texture2D(tScene,vUv).rgb,glow=vec3(0.);float weight=0.;
   float receiver=viewDepth(texture2D(tDepth,vUv).r);
   // The filmed views' background, softened a little (cine-lens.ts).
   c=cineSoftAt(c,vUv,receiver,tScene,tDepth,texel);
   // Second separable axis is gathered continuously, unlike the previous
   // sparse aperture taps that made a constellation of white blobs.
   for(int i=-6;i<=6;i++){
    float f=float(i),w=exp(-f*f/8.);
    vec4 light=texture2D(tBlur,vUv+vec2(0.,f)*blurTexel);
    glow+=light.rgb*w*glareVisibility(receiver,light.a);weight+=w;
   }
   // The time of day's white balance (water.ts lightingPresets grade: golden hour's warm light), then the filmed
   // views' lens (cine-lens.ts): a vignette, then film grain over the finished picture.
   gl_FragColor=vec4(cineLens((c+glow/weight*.18*glareOn)*gradeTint,vUv),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   gl_FragColor.rgb=cineGrainAt(gl_FragColor.rgb,gl_FragCoord.xy,receiver);
  }`});
 const quad=new FullScreenQuad(extract);
 function release(){targets?.scene.dispose();targets?.bright.dispose();targets?.blur.dispose();targets=undefined;uniforms.tScene.value=uniforms.tBright.value=uniforms.tBlur.value=uniforms.tDepth.value=null;}
 const restore=()=>release();renderer.domElement.addEventListener('webglcontextrestored',restore);
 return {
  /** `enabled`: the clearwater glare; `lens`: the filmed views' softening, vignette and grain (cine-lens.ts). Either runs the pass. */
  render(draw:()=>void,enabled:boolean,depthOverride?:()=>T.DepthTexture|undefined,lens?:CineLens){
   const cine=!!lens&&(lens.vignette>0||lens.grain>0||lens.soften>0);
   if(disposed||!enabled&&!cine){if(targets)release();draw();return;}
   uniforms.glareOn.value=enabled?1:0;uniforms.cineVignette.value=lens?.vignette??0;uniforms.cineGrain.value=lens?.grain??0;uniforms.cineFocus.value=lens?.focus??0;uniforms.cineSoften.value=lens?.soften??0;
   uniforms.cineFrame.value=(uniforms.cineFrame.value+1)%997; // (a new grain every frame)
   renderer.getDrawingBufferSize(size);
   if(!targets){
    const small=()=>nameRenderTarget(new T.WebGLRenderTarget(Math.ceil(size.x/4),Math.ceil(size.y/4),{type:T.HalfFloatType,depthBuffer:false}),'Glare');
    targets={scene:nameRenderTarget(new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType)}),'Main scene'),bright:small(),blur:small()};
    uniforms.tScene.value=targets.scene.texture;uniforms.tBright.value=targets.bright.texture;uniforms.tBlur.value=targets.blur.texture;
   }else if(targets.scene.width!==size.x||targets.scene.height!==size.y){targets.scene.setSize(size.x,size.y);targets.bright.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));targets.blur.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));}
   uniforms.texel.value.set(1/size.x,1/size.y);uniforms.cineAspect.value=size.x/Math.max(1,size.y);uniforms.cinePixel.value=renderer.getPixelRatio();uniforms.blurTexel.value.set(1/targets.bright.width,1/targets.bright.height);
   uniforms.near.value=camera.near;uniforms.far.value=camera.far;
   const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),auto=renderer.autoClear,alpha=renderer.getClearAlpha(),scissorTest=renderer.getScissorTest();
   renderer.getClearColor(clear);renderer.getViewport(viewport);renderer.getScissor(scissor);
   try{
    renderer.autoClear=true;renderer.setScissorTest(false);
    renderer.setRenderTarget(targets.scene);draw();
    // During an airborne lens pass, its scene depth is authoritative: its
    // fullscreen colour composite intentionally does not write outer depth.
    uniforms.tDepth.value=depthOverride?.()??targets.scene.depthTexture;
    renderer.setRenderTarget(targets.bright);quad.material=extract;quad.render(renderer);
    renderer.setRenderTarget(targets.blur);quad.material=blur;quad.render(renderer);
    renderer.setRenderTarget(target,face,mip);quad.material=composite;quad.render(renderer);
   }finally{renderer.setRenderTarget(target,face,mip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;}
  },
  /** The time of day's white balance (linear rgb multipliers; 1,1,1 neutral), applied whenever this pass runs. */
  setGrade(tint:readonly number[]){uniforms.gradeTint.value.fromArray(tint);},
  get diagnostics(){return {passes:targets?3:0,targets:targets?3:0,textureMiB:targets?(targets.scene.width*targets.scene.height*12+targets.bright.width*targets.bright.height*16)/1048576:0};},
  dispose(){if(disposed)return;disposed=true;release();extract.dispose();blur.dispose();composite.dispose();quad.dispose();renderer.domElement.removeEventListener('webglcontextrestored',restore);}
 };
}
