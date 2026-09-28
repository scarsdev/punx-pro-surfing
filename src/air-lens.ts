import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {AIR_LENS,airLensTarget,advanceAirLens} from './air-lens-optics';

/** Event-driven, depth-aware thin-lens aperture gather. Camera framing is untouched. */
export function createAirLens(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,subjects:T.Object3D[]){
 const color=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:4});
 const mask=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
 const white=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide});
 const size=new T.Vector2(),viewFocus=new T.Vector3(),clear=new T.Color();
 const uniforms={tColor:{value:color.texture},tDepth:{value:color.depthTexture},tMask:{value:mask.texture},tHeroDepth:{value:mask.depthTexture},resolution:{value:size},near:{value:camera.near},far:{value:camera.far},focus:{value:10},strength:{value:0}};
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 vUv;
   uniform sampler2D tColor,tDepth,tMask,tHeroDepth;
   uniform vec2 resolution;
   uniform float near,far,focus,strength;
   float distanceAt(float d){return near*far/(far-d*(far-near));}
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
   void main(){
    vec3 original=texture2D(tColor,vUv).rgb;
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
 let strength=0,enabled=true;
 return {
  set enabled(value:boolean){enabled=value;},
  get enabled(){return enabled;},
  get strength(){return strength;},
  get depthTexture(){return enabled&&strength>0?color.depthTexture??undefined:undefined;},
  render(dt:number,height:number,phase:string,focusPoint:T.Vector3,eligible:boolean){
   strength=eligible?advanceAirLens(strength,airLensTarget(height,phase),dt):0;
   renderer.domElement.dataset.airLens=(enabled?strength:0).toFixed(3);
   if(strength===0||!enabled){renderer.render(scene,camera);return;}
   renderer.getDrawingBufferSize(size);
   if(color.width!==size.x||color.height!==size.y){color.setSize(size.x,size.y);mask.setSize(size.x,size.y);}
   viewFocus.copy(focusPoint).applyMatrix4(camera.matrixWorldInverse);
   uniforms.focus.value=Math.max(.2,-viewFocus.z);uniforms.strength.value=strength;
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
