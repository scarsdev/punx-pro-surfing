import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {nameRenderTarget} from './render-pass-stats';
import {DEPTH_TEXTURE_TYPE,depthDistanceGLSL} from './depth-distance';
import {AIR_LENS,airLensTarget,advanceAirLens} from './air-lens-optics';

/** Event-driven, depth-aware thin-lens aperture gather. Camera framing is untouched. Also held at a steady
 * strength by a long-lens camera (Temae's beach cam: render's `steady`), focused on the rider: the far
 * background goes soft as through a real long lens, and the scene is drawn antialiased (4x MSAA). */
export function createAirLens(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,subjects:T.Object3D[]){
 const color=nameRenderTarget(new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,DEPTH_TEXTURE_TYPE),samples:4}),'Air lens');
 const mask=nameRenderTarget(new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,DEPTH_TEXTURE_TYPE)}),'Air lens');
 const white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide});
 const size=new T.Vector2(),viewFocus=new T.Vector3(),clear=new T.Color();
 const uniforms={tColor:{value:color.texture},tDepth:{value:color.depthTexture},tMask:{value:mask.texture},tHeroDepth:{value:mask.depthTexture},resolution:{value:size},near:{value:camera.near},far:{value:camera.far},focus:{value:10},strength:{value:0},haze:{value:0},hazeCentre:{value:new T.Vector2(.5,.5)},hazeTime:{value:0}};
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 vUv;
   uniform sampler2D tColor,tDepth,tMask,tHeroDepth;
   uniform vec2 resolution;
   uniform float near,far,focus,strength,haze,hazeTime;uniform vec2 hazeCentre;
   ${depthDistanceGLSL('distanceAt')}
   float heroAt(vec2 uv){
    float visible=step(distanceAt(texture2D(tHeroDepth,uv).r),distanceAt(texture2D(tDepth,uv).r)+.12);
    return texture2D(tMask,uv).r*visible;
   }
   float radiusAt(float z){
    float separation=max(0.,abs(z-focus)-max(${AIR_LENS.focusBand},focus*${AIR_LENS.focusBandRatio}));
    float falloff=max(${AIR_LENS.falloff}.0,focus*${AIR_LENS.falloffRatio});
    float graduation=1.-exp(-pow(separation/falloff,${AIR_LENS.falloffPower})*${(AIR_LENS.focalLength/.09)**2*(2.8/AIR_LENS.fNumber)}.0);
    float foreground=z<focus?${AIR_LENS.foregroundStrength}:1.;
    return ${AIR_LENS.maxRadius}.0*resolution.x/1920.*graduation*foreground*strength;
   }
   // Air rushing past a fast-moving rider: vertical, streaky refraction around
   // them (not on them), scrolling with the flight. Zero outside big airs.
   vec2 hazeOffset(vec2 uv){
    if(haze<=0.)return vec2(0.);
    vec2 d=(uv-hazeCentre)*vec2(resolution.x/resolution.y,1.);
    float ring=smoothstep(.34,.08,length(d))*smoothstep(.015,.06,length(d));
    float streak=sin(uv.x*resolution.x*.045+sin(uv.y*9.+hazeTime*3.)*2.)*sin(uv.y*resolution.y*.012-hazeTime*38.);
    return vec2(streak*.009,streak*.004)*haze*ring;
   }
   // Faint bright filaments of the same airflow, so it reads over flat water too.
   float hazeGlint(vec2 uv){
    if(haze<=0.)return 0.;
    vec2 d=(uv-hazeCentre)*vec2(resolution.x/resolution.y,1.);
    float ring=smoothstep(.30,.08,length(d))*smoothstep(.02,.07,length(d));
    float line=pow(max(0.,sin(uv.x*resolution.x*.03+sin(uv.y*7.+hazeTime*2.)*3.)),24.);
    float flow=.5+.5*sin(uv.y*resolution.y*.02-hazeTime*30.);
    return line*flow*ring*haze;
   }
   void main(){
    float heroHere=texture2D(tMask,vUv).r;
    vec2 hazeUv=clamp(vUv+hazeOffset(vUv)*(1.-heroHere),vec2(.001),vec2(.999));
    vec3 original=texture2D(tColor,hazeUv).rgb;
    original+=vec3(.10,.12,.13)*hazeGlint(vUv)*(1.-heroHere);
    float hero=heroAt(vUv),depth=distanceAt(texture2D(tDepth,vUv).r);
    float radius=radiusAt(depth);
    vec3 sum=original;float weight=1.;vec3 glow=vec3(0.);
    // Deterministic golden-angle aperture samples: no frame-to-frame grain.
    for(int i=0;i<32;i++){
     float fi=float(i)+.5,angle=fi*2.39996323;
     vec2 aperture=vec2(cos(angle)*.78,sin(angle)*1.35)*sqrt(fi/32.);
     vec2 uv=clamp(vUv+aperture*radius/resolution,vec2(.001),vec2(.999));
     float z=distanceAt(texture2D(tDepth,uv).r);
     // Reject surfer taps and nearer, in-focus silhouettes to avoid bright edge halos.
     float w=(1.-heroAt(uv))*mix(1.,smoothstep(.0,2.,radiusAt(z)),step(z,depth-.5));
     vec3 sampleColor=texture2D(tColor,uv).rgb;
     sum+=sampleColor*w;weight+=w;
     glow+=max(sampleColor-vec3(1.),vec3(0.))*w;
    }
    vec3 filtered=sum/weight+glow/weight*.06*strength*smoothstep(0.,4.,radius);
    // Protect the complete moving surfer and board, including flips and grabs.
    gl_FragColor=vec4(mix(original,filtered,smoothstep(.15,1.5,radius)*(1.-hero)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 const quad=new FullScreenQuad(material);
 let strength=0,enabled=true,applied=0;
 return {
  set enabled(value:boolean){enabled=value;},
  get enabled(){return enabled;},
  get strength(){return strength;},
  /** Drop the focus pull at once (the pause menu's Depth Of Field switched off): a paused game doesn't ease, so a
   * big air's blur held under the menu stayed through Fly Around. */
  rest(){strength=0;applied=0;},
  get depthTexture(){return enabled&&applied>0?color.depthTexture??undefined:undefined;},
  render(dt:number,height:number,phase:string,focusPoint:T.Vector3,eligible:boolean,haze=0,time=0,steady=0){
   strength=eligible?advanceAirLens(strength,airLensTarget(height,phase),dt):0;
   applied=Math.max(strength,steady);
   const hazeNow=eligible?haze:0;
   renderer.domElement.dataset.airLens=(enabled?applied:0).toFixed(3);
   renderer.domElement.dataset.airHaze=(enabled?hazeNow:0).toFixed(3);
   if(applied===0&&hazeNow<=0||!enabled){renderer.render(scene,camera);return;}
   uniforms.haze.value=hazeNow;uniforms.hazeTime.value=time;
   {const p=focusPoint.clone().project(camera);uniforms.hazeCentre.value.set(p.x*.5+.5,p.y*.5+.5);}
   renderer.getDrawingBufferSize(size);
   if(color.width!==size.x||color.height!==size.y){color.setSize(size.x,size.y);mask.setSize(size.x,size.y);}
   viewFocus.copy(focusPoint).applyMatrix4(camera.matrixWorldInverse);
   uniforms.focus.value=Math.max(.2,-viewFocus.z);uniforms.strength.value=applied;
   uniforms.near.value=camera.near;uniforms.far.value=camera.far;
   renderer.domElement.dataset.airLensFocus=uniforms.focus.value.toFixed(2);
   const target=renderer.getRenderTarget(),layers=camera.layers.mask,override=scene.overrideMaterial,background=scene.background,fog=scene.fog,shadow=renderer.shadowMap.autoUpdate;
   const alpha=renderer.getClearAlpha();renderer.getClearColor(clear);
   const saved:Array<[T.Object3D,number]>=[];
   try{
    renderer.setRenderTarget(color);renderer.clear();renderer.render(scene,camera);
    subjects.forEach(root=>root.traverse(object=>{saved.push([object,object.layers.mask]);object.layers.set(30);}));
    camera.layers.set(30);scene.overrideMaterial=white;scene.background=null;scene.fog=null;
    renderer.shadowMap.autoUpdate=false;renderer.setClearColor(0x000000,1);
    renderer.setRenderTarget(mask);renderer.clear();renderer.render(scene,camera);
    camera.layers.mask=layers;scene.overrideMaterial=override;scene.background=background;scene.fog=fog;
    renderer.setRenderTarget(target);quad.render(renderer);
   }finally{
    saved.forEach(([object,mask])=>object.layers.mask=mask);
    camera.layers.mask=layers;scene.overrideMaterial=override;scene.background=background;scene.fog=fog;
    renderer.shadowMap.autoUpdate=shadow;renderer.setClearColor(clear,alpha);renderer.setRenderTarget(target);
   }
  },
  dispose(){color.dispose();mask.dispose();white.dispose();material.dispose();quad.dispose();}
 };
}
