import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

/** Display-space CRT finish, isolated from both geography and the HTML controls. */
export function createAtlasCRT(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera){
  const composer=new EffectComposer(renderer);
  const scenePass=new RenderPass(scene,camera),outputPass=new OutputPass();
  const material=new THREE.ShaderMaterial({
    name:'Atlas CRT display',toneMapped:false,depthTest:false,depthWrite:false,
    uniforms:{tDiffuse:{value:null},resolution:{value:new THREE.Vector2()},strength:{value:.7},time:{value:0}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      uniform sampler2D tDiffuse;
      uniform vec2 resolution;
      uniform float strength,time;
      varying vec2 vUv;
      float noise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 p=vUv*2.0-1.0;
        // Mild tube curvature. Only the extreme corners leave the image.
        vec2 uv=(p*(1.0+strength*.022*dot(p,p)))*.5+.5;
        vec2 pixel=1.0/resolution;
        float spread=strength*(.65+1.2*dot(p,p));
        vec3 center=texture2D(tDiffuse,uv).rgb;
        vec3 left=texture2D(tDiffuse,uv-vec2(pixel.x*1.7,0.0)).rgb;
        vec3 right=texture2D(tDiffuse,uv+vec2(pixel.x*1.7,0.0)).rgb;
        vec3 color=mix(center,(center*2.0+left+right)*.25,strength*.85);
        color.r=mix(color.r,texture2D(tDiffuse,uv+vec2(pixel.x*spread,0.0)).r,strength*.7);
        color.b=mix(color.b,texture2D(tDiffuse,uv-vec2(pixel.x*spread,0.0)).b,strength*.7);
        // Low-cost horizontal phosphor bleed from bright foam and sunlit beaches.
        vec3 bleed=(texture2D(tDiffuse,uv+vec2(pixel.x*4.0,0.0)).rgb+
                    texture2D(tDiffuse,uv-vec2(pixel.x*4.0,0.0)).rgb)*.5;
        color+=max(bleed-vec3(.6),0.0)*strength*.13;
        // Screen-fixed scanlines use CSS pixels, retaining their scale on retina displays.
        float scan=.5+.5*cos(vUv.y*resolution.y*2.0943951);
        color*=1.0-strength*.17*scan;
        vec3 phosphor=.5+.5*cos(vec3(0.0,2.0943951,4.1887902)+vUv.x*resolution.x*2.0943951);
        color*=1.0-strength*.055*phosphor;
        float grain=noise(floor(vUv*resolution)+floor(time*12.0)*vec2(13.1,7.7))-.5;
        color+=grain*strength*.035;
        float luma=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(luma),color,1.0-strength*.1);
        color=color*(1.0+strength*.075)+vec3(.009,.012,.008)*strength;
        color*=1.0-strength*.24*smoothstep(.35,1.7,dot(p,p));
        vec2 edge=min(uv,1.0-uv);
        float mask=smoothstep(0.0,.004,min(edge.x,edge.y));
        gl_FragColor=vec4(mix(vec3(.012,.017,.014),color,mask),1.0);
      }`,
  });
  const crtPass=new ShaderPass(material);
  // CRT needs display-encoded colour: tone mapping and sRGB conversion happen first.
  composer.addPass(scenePass);composer.addPass(outputPass);composer.addPass(crtPass);
  function resize(width:number,height:number){
    composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(width,height);
    material.uniforms.resolution.value.set(width,height);
  }
  const size=renderer.getSize(new THREE.Vector2());resize(size.x,size.y);
  return {
    render(time:number,strength:number,enabled:boolean){
      if(!enabled||strength<=0){renderer.render(scene,camera);return;}
      material.uniforms.time.value=time;
      material.uniforms.strength.value=THREE.MathUtils.clamp(strength,0,1);
      composer.render();
    },
    resize,
    dispose(){scenePass.dispose();outputPass.dispose();crtPass.dispose();composer.dispose();},
  };
}
