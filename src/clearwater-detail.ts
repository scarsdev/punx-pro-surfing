import * as T from 'three';
import {impactRingUniforms} from './impact-rings';
import {nameRenderTarget} from './render-pass-stats';
import {createReefUniforms,reefOpticsDeclarations} from './reef-optics';
import {CLEARWATER_SIZE as N,CLEARWATER_PATCH,clearwaterSpectrum,type WaterModel} from './clearwater-spectrum';

/** Optional gameplay optics; no displacement, collision, camera or time ownership.
 * Spectral equations adapted from Clearwater (c) 2026 Lumaris, MIT. */
export function createClearwaterUniforms(){
 const neutral=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);neutral.needsUpdate=true;
 return {...impactRingUniforms(),cwEnabled:{value:0},cwProbeOn:{value:0},cwMirror:{value:null as T.Texture|null},cwMirrorOn:{value:0},cwMirrorMatrix:{value:new T.Matrix4()},cwMirrorCenter:{value:new T.Vector3()},cwSurface:{value:neutral as T.Texture},cwCaustics:{value:neutral as T.Texture},cwFarCaustics:{value:neutral as T.Texture},cwSunDirection:{value:new T.Vector3(0,1,0)},cwBedMap:{value:neutral as T.Texture},cwSandMap:{value:neutral as T.Texture},cwRockMap:{value:neutral as T.Texture},cwGain:{value:1},cwRegion:{value:new T.Vector3(0,0,24)},cwFaceLines:{value:0},cwReefFace:{value:new T.Vector4(1,0,1,0)},cwFaceCalm:{value:0},cwChop:{value:0},cwRain:{value:0}};
}
export type ClearwaterUniforms=ReturnType<typeof createClearwaterUniforms>;
export function createClearwaterDetail(renderer:T.WebGLRenderer,u:ClearwaterUniforms,reef:ReturnType<typeof createReefUniforms>,sun:{value:T.Vector3},wind:{value:T.Vector2}){
 const neutral=u.cwSurface.value;
 let model:WaterModel='a',disposed=false,error='',frames=0,passes=0,lastKey='';
 let gpu:ReturnType<typeof allocate>|undefined;
 const direction=new T.Vector3(),position=new T.Vector3(),clearColor=new T.Color(),viewport=new T.Vector4(),scissor=new T.Vector4();
 function release(){u.cwEnabled.value=0;u.cwSurface.value=u.cwCaustics.value=u.cwFarCaustics.value=u.cwBedMap.value=u.cwSandMap.value=u.cwRockMap.value=neutral;gpu?.dispose();gpu=undefined;lastKey='';passes=0;}
 function allocate(){
  const owned:{dispose():void}[]=[];
  const own=<V extends {dispose():void}>(v:V):V=>{owned.push(v);return v;};
  try{
   const target=(size:number,mip=false)=>{
    const rt=own(nameRenderTarget(new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,stencilBuffer:false}),'Clearwater sim'));
    rt.texture.minFilter=mip?T.LinearMipmapLinearFilter:T.NearestFilter;rt.texture.magFilter=mip?T.LinearFilter:T.NearestFilter;
    rt.texture.generateMipmaps=mip;rt.texture.wrapS=rt.texture.wrapT=T.RepeatWrapping;return rt;
   };
   const h0=own(new T.DataTexture(clearwaterSpectrum(),N,N,T.RGBAFormat,T.FloatType));h0.needsUpdate=true;
   const ping=[target(N),target(N)],surface=target(N,true),caustics=target(1024,true),farCaustics=target(512,true);
   const bedTexture=(url:string)=>{
    const t=own(new T.TextureLoader().load(url));
    t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
   };
   // Cobble bottoms (Lowers) get river cobbles (Poly Haven's ganges_river_pebbles, CC0: the stones on its
   // beach, cobble-bed.jpg); coral reefs get a living-reef bed
   // (user's reef photo, colour-corrected to albedo, with reef rock patches).
   // Sand, wherever it shows (sand breaks, pockets between reef and rock), is
   // the user's beach-sand photo as a neutral detail map, coloured per location;
   // rock patches (J-Bay) are the user's porous reef-rock photo, made seamless.
   const cobbles=bedTexture('/assets/water/cobble-bed.jpg'),coral=bedTexture('/assets/water/coral-reef-bed.jpg'),sand=bedTexture('/assets/water/sand-bed.jpg'),rock=bedTexture('/assets/water/rock-bed.jpg');
   u.cwBedMap.value=cobbles;u.cwSandMap.value=sand;u.cwRockMap.value=rock;
   caustics.texture.wrapS=caustics.texture.wrapT=T.ClampToEdgeWrapping;
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
   const quad=new T.Mesh(own(new T.PlaneGeometry(2,2)));quad.frustumCulled=false;scene.add(quad);
   const material=(uniforms:Record<string,T.IUniform>,fragmentShader:string)=>own(new T.ShaderMaterial({uniforms,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader,depthTest:false,depthWrite:false,toneMapped:false}));
   const complex='vec2 cmul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}';
   const spectrum=material({uH0:{value:h0},uTime:{value:0}},`
    uniform sampler2D uH0;uniform float uTime;${complex}
    void main(){ivec2 id=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(uH0,id,0);
     vec2 n=vec2(id);n-=step(vec2(${N/2}.),n)*${N}.;vec2 k=6.28318530718*n/${CLEARWATER_PATCH};
     float kl=length(k),w=sqrt(9.81*kl+7.4e-5*kl*kl*kl),w0=6.28318530718/60.;w=floor(w/w0)*w0;
     float c=cos(w*uTime),sn=sin(w*uTime);vec2 H=cmul(s.xy,vec2(c,sn))+cmul(s.zw,vec2(c,-sn));
     gl_FragColor=vec4(H-k.x*H,vec2(-k.y*H.y,k.y*H.x));}`);
   const fft=material({uSrc:{value:ping[0].texture},uP:{value:1},uHoriz:{value:1}},`
    uniform sampler2D uSrc;uniform int uP,uHoriz;${complex}
    void main(){ivec2 id=ivec2(gl_FragCoord.xy);int j=uHoriz==1?id.x:id.y,k=j&(uP-1);
     int i=((j-(j&(2*uP-1)))>>1)+k;bool odd=(j&uP)!=0;
     ivec2 a=uHoriz==1?ivec2(i,id.y):ivec2(id.x,i),b=uHoriz==1?ivec2(i+${N/2},id.y):ivec2(id.x,i+${N/2});
     vec4 x0=texelFetch(uSrc,a,0),x1=texelFetch(uSrc,b,0);float ang=3.14159265359*float(k)/float(uP);
     vec2 w=vec2(cos(ang),sin(ang));vec4 wx=vec4(cmul(w,x1.xy),cmul(w,x1.zw));gl_FragColor=odd?x0-wx:x0+wx;}`);
   const resolve=material({uSrc:{value:ping[0].texture}},'uniform sampler2D uSrc;void main(){vec4 s=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0);gl_FragColor=vec4(s.xyz,dot(s.yz,s.yz));}');
   const causticScene=new T.Scene();
   const causticMaterial=own(new T.ShaderMaterial({uniforms:{...u,...reef,cwSun:sun,cwIor:{value:1.3335},cwChannel:{value:new T.Vector3(1,0,0)}},depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide,transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:`
     uniform sampler2D cwSurface;uniform float cwGain,cwIor;uniform vec3 cwRegion,cwSun;
     ${reefOpticsDeclarations}
     varying vec2 source;varying float valid;
     float bedAt(vec2 p){if(reefBottom.y>.5)return -wavePoolDepth((reefPoolInverse*vec4(p.x,0.,p.y,1.)).xz);return texture2D(reefMap,clamp(reefUV(vec2(p.x*reefShape.z,p.y)),0.,1.)).a*56.-40.;}
     void main(){vec2 p=cwRegion.xy+position.xy*cwRegion.z;
      vec4 a=textureLod(cwSurface,p/${CLEARWATER_PATCH},0.);const mat2 M=mat2(.8,-.6,.6,.8);
      vec4 b=textureLod(cwSurface,M*p/(${CLEARWATER_PATCH}*.41)+.37,0.);
      vec2 slope=(a.yz+.10*transpose(M)*b.yz)*cwGain;
      vec3 P=vec3(p.x,a.x*cwGain,p.y),ray=refract(-cwSun,normalize(vec3(-slope.x,1.,-slope.y)),1./cwIor);
      float floorHeight=bedAt(p),travel=max(0.,P.y-floorHeight)/max(.20,-ray.y);vec3 hit=P+ray*travel;
      for(int j=0;j<3;j++){floorHeight=bedAt(hit.xz);travel=max(0.,P.y-floorHeight)/max(.20,-ray.y);hit=P+ray*travel;}
      vec2 uv=reefUV(vec2(hit.x*reefShape.z,hit.z));
      // A flat floor (the wave pool, reefBottom.y) is lit everywhere; a reef only where its map is.
      valid=(reefBottom.y>.5?1.:reefInside(uv)*reefShape.x)*(1.-step(.0,floorHeight))*(1.-smoothstep(18.,24.,-floorHeight))*smoothstep(.02,.15,cwSun.y);
      source=p;gl_Position=vec4((hit.xz-cwRegion.xy)/cwRegion.z*2.,0.,1.);
     }`,
    fragmentShader:`uniform vec3 cwRegion,cwChannel;varying vec2 source;varying float valid;void main(){vec2 a=dFdx(source),b=dFdy(source);float area=abs(a.x*b.y-a.y*b.x);float energy=clamp(area*pow(1024./cwRegion.z,2.),0.,32.)*valid;gl_FragColor=vec4(cwChannel*energy,1.);}`
   }));
   // Fine receiver mesh and separate RGB refractive indices resolve coloured
   // caustic folds without a painted moving-light texture.
   const grid=new T.Mesh(own(new T.PlaneGeometry(1,1,256,256)),causticMaterial);grid.frustumCulled=false;causticScene.add(grid);
   // A periodic projected field supplies distant shallows; the near receiver
   // above still resolves the real reef height. Nine tiles conserve light
   // crossing the periodic boundary (the same wrap strategy as Clearwater).
   const farScene=new T.Scene();
   // (In the pool it focuses at the floor's depth around the pocket, so it matches the near field across the seam.)
   const farMaterial=own(new T.ShaderMaterial({uniforms:{...u,cwSun:sun,cwIor:causticMaterial.uniforms.cwIor,cwChannel:causticMaterial.uniforms.cwChannel,reefBottom:reef.reefBottom},depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide,transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:`uniform sampler2D cwSurface;uniform float cwGain,cwIor;uniform vec3 cwSun;uniform vec2 reefBottom;varying vec2 source;
     void main(){
      float bedDepth=reefBottom.y>.5?2.:3.6;
      vec2 uv=position.xy+.5;vec4 s=textureLod(cwSurface,uv,0.);
      vec3 P=vec3(uv.x*${CLEARWATER_PATCH},s.x*cwGain,uv.y*${CLEARWATER_PATCH});
      vec3 ray=refract(-cwSun,normalize(vec3(-s.y*cwGain,1.,-s.z*cwGain)),1./cwIor);
      vec3 flatRay=refract(-cwSun,vec3(0.,1.,0.),1./1.3335);
      vec3 hit=P+ray*((-bedDepth-P.y)/min(-.1,ray.y));
      vec2 shift=flatRay.xz*bedDepth/max(.1,-flatRay.y);
      vec2 tile=vec2(float(gl_InstanceID%3-1),float(gl_InstanceID/3-1));
      source=P.xz;gl_Position=vec4(((hit.xz-shift)/${CLEARWATER_PATCH}+tile)*2.-1.,0.,1.);
     }`,
    fragmentShader:`uniform vec3 cwChannel;varying vec2 source;void main(){vec2 a=dFdx(source),b=dFdy(source);float area=abs(a.x*b.y-a.y*b.x);gl_FragColor=vec4(cwChannel*min(area*pow(512./${CLEARWATER_PATCH},2.),32.),1.);}`
   }));
   const periodicGrid=own(new T.InstancedMesh(own(new T.PlaneGeometry(1,1,96,96)),farMaterial,9));periodicGrid.frustumCulled=false;farScene.add(periodicGrid);
   const run=(mat:T.ShaderMaterial,rt:T.WebGLRenderTarget)=>{quad.material=mat;renderer.setRenderTarget(rt);renderer.render(scene,camera);passes++;};
   return {surface,caustics,farCaustics,cobbles,coral,dispose(){owned.forEach(r=>r.dispose());},render(time:number){
    spectrum.uniforms.uTime.value=time*.9;passes=0;run(spectrum,ping[0]);let src=0;
    for(const horizontal of [1,0])for(let p=1;p<N;p*=2){fft.uniforms.uSrc.value=ping[src].texture;fft.uniforms.uP.value=p;fft.uniforms.uHoriz.value=horizontal;run(fft,ping[1-src]);src=1-src;}
    resolve.uniforms.uSrc.value=ping[src].texture;run(resolve,surface);
    renderer.setRenderTarget(caustics);renderer.setClearColor(0,0);renderer.clear();
    renderer.autoClear=false;
    for(let channel=0;channel<3;channel++){
     causticMaterial.uniforms.cwIor.value=[1.3315,1.3335,1.3365][channel];
     causticMaterial.uniforms.cwChannel.value.set(channel===0?1:0,channel===1?1:0,channel===2?1:0);
     renderer.render(causticScene,camera);passes++;
    }
    renderer.setRenderTarget(farCaustics);renderer.clear();
    for(let channel=0;channel<3;channel++){
     causticMaterial.uniforms.cwIor.value=[1.3315,1.3335,1.3365][channel];
     causticMaterial.uniforms.cwChannel.value.set(channel===0?1:0,channel===1?1:0,channel===2?1:0);
     renderer.render(farScene,camera);passes++;
    }
    renderer.autoClear=true;
   }};
  }catch(reason){owned.forEach(r=>r.dispose());throw reason;}
 }
 const contextRestored=()=>{release();error='';};
 renderer.domElement.addEventListener('webglcontextrestored',contextRestored);
 return {
  get model(){return model;},
  setModel(value:WaterModel){if(disposed||value===model)return;model=value;error='';if(model==='a')release();},
  prepare(time:number,camera:T.Camera,visible=true){
   if(disposed||model==='a'||error||!visible){u.cwEnabled.value=0;return;}
   if(renderer.getContext().isContextLost()){u.cwEnabled.value=0;return;}
   if(!renderer.extensions.has('EXT_color_buffer_float')){error='This device cannot render B water; A remains active.';return;}
   camera.getWorldPosition(position);camera.getWorldDirection(direction);
   const distance=Math.min(50,Math.max(0,-position.y/Math.min(-.15,direction.y)));
   u.cwRegion.value.set(Math.round((position.x+direction.x*distance)/2)*2,Math.round((position.z+direction.z*distance)/2)*2,24);
   u.cwSunDirection.value.copy(sun.value);
   u.cwGain.value=.75+Math.min(1.5,wind.value.length()/5.144)*.45;
   const key=[time,u.cwRegion.value.x,u.cwRegion.value.y,u.cwGain.value,reef.reefMap.value.id,...reef.reefDrift.value,...reef.reefBounds.value,...reef.reefShape.value,...sun.value].join(',');
   if(gpu&&lastKey===key){u.cwEnabled.value=1;u.cwBedMap.value=reef.reefBottom.value.x>1.5?gpu.coral:gpu.cobbles;return;}
   const savedTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
   renderer.getViewport(viewport);renderer.getScissor(scissor);const scissorTest=renderer.getScissorTest(),alpha=renderer.getClearAlpha();renderer.getClearColor(clearColor);
   const auto=renderer.autoClear,tone=renderer.toneMapping,xr=renderer.xr.enabled,onError=renderer.debug.onShaderError;
   try{
    renderer.autoClear=true;renderer.toneMapping=T.NoToneMapping;renderer.xr.enabled=false;renderer.setScissorTest(false);
    renderer.debug.onShaderError=()=>{throw new Error('B water shader could not compile; A remains active.');};
    gpu??=allocate();u.cwSurface.value=gpu.surface.texture;u.cwCaustics.value=gpu.caustics.texture;u.cwFarCaustics.value=gpu.farCaustics.texture;
    u.cwBedMap.value=reef.reefBottom.value.x>1.5?gpu.coral:gpu.cobbles;
    gpu.render(time);u.cwEnabled.value=1;lastKey=key;frames++;
   }catch(reason){release();error=String(reason);console.warn('Clearwater B unavailable:',reason);}
   finally{renderer.debug.onShaderError=onError;renderer.xr.enabled=xr;renderer.toneMapping=tone;renderer.autoClear=auto;renderer.setRenderTarget(savedTarget,face,mip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.setClearColor(clearColor,alpha);}
  },
  get diagnostics(){return {model,state:error?'fallback':model==='a'?'original':gpu?'ready':'pending',error,frames,passes:gpu?passes:0,targets:gpu?5:0,textureMiB:gpu?16.34:0};},
  dispose(){if(disposed)return;disposed=true;release();neutral.dispose();renderer.domElement.removeEventListener('webglcontextrestored',contextRestored);}
 };
}
