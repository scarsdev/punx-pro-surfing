import * as THREE from 'three';

// Perspective depth, in camera-space metres. Keep CPU tests and GLSL equivalent.
export function linearDepth(depth:number,near:number,far:number){return near*far/(far-depth*(far-near));}
export function contactFade(gap:number,distance:number){const t=Math.max(0,Math.min(1,gap/distance));return t*t*(3-2*t);}
const declarations=`uniform sampler2D softDepth;
uniform vec2 softResolution;uniform float softNear,softFar,softDistance,softEnabled;
float softLinear(float d){return softNear*softFar/(softFar-d*(softFar-softNear));}
float softContact(){
 if(softEnabled<.5)return 1.;
 float d=texture2D(softDepth,gl_FragCoord.xy/softResolution).x;
 return smoothstep(0.,softDistance,softLinear(d)-softLinear(gl_FragCoord.z));
}`;

export function createSoftParticles(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera,excluded:THREE.Object3D[]){
 const target=new THREE.WebGLRenderTarget(1,1,{depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),stencilBuffer:false});
 const depthMaterial=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});
 depthMaterial.colorWrite=false;
 const uniforms={softDepth:{value:target.depthTexture},softResolution:{value:new THREE.Vector2()},softNear:{value:camera.near},softFar:{value:camera.far},softDistance:{value:.3},softEnabled:{value:1}};
 const visible=new Array<boolean>(excluded.length);
 return {
  enabled:true,
  attach(material:THREE.ShaderMaterial,distance=.3){
   Object.assign(material.uniforms,uniforms);material.uniforms.softDistance={value:distance};
   material.fragmentShader=declarations+'\n'+material.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.a *= softContact();\n#include <tonemapping_fragment>');
   material.needsUpdate=true;
  },
  renderDepth(){
   uniforms.softEnabled.value=this.enabled?1:0;if(!this.enabled)return;
   renderer.getDrawingBufferSize(uniforms.softResolution.value);
   const {x,y}=uniforms.softResolution.value;
   if(target.width!==x||target.height!==y)target.setSize(x,y);
   uniforms.softNear.value=camera.near;uniforms.softFar.value=camera.far;
   const oldTarget=renderer.getRenderTarget(),oldOverride=scene.overrideMaterial;
   const shadowAutoUpdate=renderer.shadowMap.autoUpdate;
   for(let i=0;i<excluded.length;i++){visible[i]=excluded[i].visible;excluded[i].visible=false;}
   try{renderer.shadowMap.autoUpdate=false;scene.overrideMaterial=depthMaterial;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);}
   finally{renderer.shadowMap.autoUpdate=shadowAutoUpdate;scene.overrideMaterial=oldOverride;renderer.setRenderTarget(oldTarget);for(let i=0;i<excluded.length;i++)excluded[i].visible=visible[i];}
  },
  dispose(){target.dispose();depthMaterial.dispose();},
 };
}
