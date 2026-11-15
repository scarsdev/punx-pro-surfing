import {effectLight} from './effect-light';
import {sharedTexture} from './shared-texture';
import * as T from 'three';
import {windDrift,type WindVector} from './wind';

const RAIL_CURL_ALPHA=.3;
const random=(n:number)=>{const x=Math.sin(n*73.193+29.731)*43758.5453;return x-Math.floor(x);};
/** Mid-scale aerated water between the surface trail and individual droplets.
 * Every curl is evaluated from its water contact, not the current board pose. */
export function createRailSprayCurls(stations:number){
 const count=stations*3,centres=new Float32Array(count*3),sizes=new Float32Array(count*3),axes=new Float32Array(count*3),states=new Float32Array(count*4);
 const geometry=new T.InstancedBufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));geometry.setIndex([0,1,2,0,2,3]);
 geometry.setAttribute('curlCentre',new T.InstancedBufferAttribute(centres,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('curlSize',new T.InstancedBufferAttribute(sizes,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('curlAxis',new T.InstancedBufferAttribute(axes,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('curlState',new T.InstancedBufferAttribute(states,4).setUsage(T.DynamicDrawUsage));geometry.instanceCount=0;
 const empty=new T.Texture();let disposed=false,used=0;
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{atlas:{value:empty},ready:{value:0},effectLight},
  vertexShader:`attribute vec3 curlCentre,curlSize,curlAxis;attribute vec4 curlState;varying vec2 vUV;varying vec4 state;
   void main(){vUV=position.xy*.5+.5;state=curlState;vec4 p=modelViewMatrix*vec4(curlCentre,1.);
    vec2 direction=(modelViewMatrix*vec4(curlAxis,0.)).xy;
    float angle=atan(direction.y,direction.x)-1.570796+curlSize.z;
    float c=cos(angle),s=sin(angle);p.xy+=mat2(c,-s,s,c)*(position.xy*curlSize.xy*.5);
    gl_Position=projectionMatrix*p;}`,
  fragmentShader:`uniform vec3 effectLight;uniform sampler2D atlas;uniform float ready;varying vec2 vUV;varying vec4 state;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
   void main(){if(ready<.5||state.z<.002)discard;
    vec2 uv=vUV;uv.x=mix(uv.x,1.-uv.x,step(.5,fract(state.y*.173)));
    float edge=sin(uv.x*3.14159)*sin(uv.y*3.14159);
    uv+=vec2(sin(uv.y*19.+state.x*3.1+state.y),cos(uv.x*17.-state.x*2.3+state.y))*.025*edge;
    vec4 rect=vec4(0.,.49,.563,.38);
    if(state.w>.5)rect=vec4(.57,.46,.40,.54);
    if(state.w>1.5)rect=vec4(0.,.015,.50,.478);
    if(state.w>2.5)rect=vec4(.50,.015,.495,.447);
    vec4 tex=texture2D(atlas,rect.xy+clamp(uv,0.,1.)*rect.zw);
    float margin=smoothstep(0.,.04,vUV.x)*(1.-smoothstep(.96,1.,vUV.x))*smoothstep(0.,.05,vUV.y)*(1.-smoothstep(.97,1.,vUV.y));
    float scatter=noise(vUV*vec2(31.,39.)+vec2(state.y,-state.x*3.));
    float breakup=1.-smoothstep(.22,.95,state.x)*smoothstep(.36,.67,scatter);
    // A faint mist at the rail now; the thrown curtain (surf-wake plume) carries
    // the turn's spray, and full-strength stamped splashes read as spiky grass.
    float alpha=tex.a*state.z*margin*breakup*${RAIL_CURL_ALPHA};if(alpha<.008)discard;
    float luma=dot(tex.rgb,vec3(.25,.60,.15));
    vec3 colour=mix(vec3(.035,.23,.29),vec3(.96,.99,1.),smoothstep(.035,.84,luma));
    colour=mix(colour,tex.rgb*1.25,.32);
    gl_FragColor=vec4(colour*effectLight,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});material.allowOverride=false;
 // (Shared with the impact clouds: one copy of the sheet, shared-texture.ts.)
 const variants=typeof document==='undefined'?undefined:sharedTexture('/textures/barrel-rebound-variants.png',t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;},texture=>{material.uniforms.atlas.value=texture;material.uniforms.ready.value=1;});
 const mesh=new T.Mesh(geometry,material);mesh.name='Aerated rail curls';mesh.frustumCulled=false;mesh.renderOrder=4;
 const position=new T.Vector3(),velocity=new T.Vector3(),axis=new T.Vector3();
 return {mesh,begin(){used=0;states.fill(0);},emit(origin:T.Vector3,waterVelocity:T.Vector3,outward:T.Vector3,normal:T.Vector3,age:number,load:number,birth:number,wind:WindVector){
  if(load<.12||age<0||age>1.35)return;
  for(let lobe=0;lobe<3&&used<count;lobe++){
   const seed=Math.round(birth*120)*37+lobe*91,r=random(seed),q=random(seed+7),life=.82+q*.42,elapsed=age-random(seed+13)*.045,progress=elapsed/life;
   if(progress<0||progress>=1)continue;
   const growth=1-Math.exp(-elapsed*11),crest=lobe===1,fringe=lobe===2;
   const size=(.30+.85*load)*(.16+.84*growth);
   const width=(crest?.85:1.32)*(.70+r*.65)*size,height=(crest?1.65:.75)*(.72+q*.60)*size;
   velocity.copy(waterVelocity).addScaledVector(outward,(1.8+r*2.4)*load).addScaledVector(normal,(crest?3.3:1.6)*(.35+load*.65));
   position.copy(origin).addScaledVector(velocity,elapsed).addScaledVector(outward,(q-.5)*.22*growth);position.y-=4.905*elapsed*elapsed;
   const drift=windDrift(elapsed,fringe?.55:.16);position.x+=wind[0]*drift;position.z+=wind[1]*drift;
   // Keep the base seated near the thrown water without following the board.
   position.addScaledVector(normal,height*.26);
   position.toArray(centres,used*3);sizes.set([width,height,(r-.5)*(fringe?2.8:1.5)+elapsed*(q-.5)],used*3);
   // Orient the texture along the real ejection arc in camera space, rather
   // than making a row of identical upright splash stamps.
   axis.copy(outward).multiplyScalar(2+load).addScaledVector(normal,3.5);axis.y-=9.81*elapsed*.25;axis.toArray(axes,used*3);
   const envelope=T.MathUtils.smoothstep(elapsed,0,.055)*Math.pow(1-progress,.75);
   states.set([elapsed,seed,envelope*load*(fringe?.30:crest?.94:1.),Math.floor(random(seed+29)*4)],used*4);used++;
  }
 },commit(){geometry.instanceCount=used;for(const attribute of Object.values(geometry.attributes))if(attribute instanceof T.InstancedBufferAttribute)attribute.needsUpdate=true;},
 dispose(){disposed=true;variants?.release();empty.dispose();geometry.dispose();material.dispose();mesh.removeFromParent();}};
}
