import {DEFAULT_OCEAN_TUNING,sanitizeOceanTuning,type OceanTuning} from './open-ocean-settings';
import * as T from 'three';
import {nameRenderTarget} from './render-pass-stats';
import {OCEAN_BANDS,OCEAN_SIZE as N,openOceanSpectrum,type DistantOcean} from './open-ocean-spectrum';

export function createOpenOceanUniforms(){
 const neutral=new T.DataTexture(new Uint8Array(4),1,1);neutral.needsUpdate=true;
 return {ooEnabled:{value:0},ooLong:{value:neutral as T.Texture},ooMid:{value:neutral as T.Texture},ooShort:{value:neutral as T.Texture},ooTime:{value:0},ooWind:{value:new T.Vector2()},ooBoundary:{value:-100},ooAppearance:{value:new T.Vector2(1,1)}};
}
export type OpenOceanUniforms=ReturnType<typeof createOpenOceanUniforms>;
/** Three independent 128-square height/slope FFTs. Shared renderer and game
 * clock; no atmosphere, camera, controls or physics from the reference demo. */
export function createOpenOcean(renderer:T.WebGLRenderer,u:OpenOceanUniforms){
 const neutral=u.ooLong.value,effectiveWind=new T.Vector2();
 let tuning={...DEFAULT_OCEAN_TUNING};
 let choice:DistantOcean='current',gpu:ReturnType<typeof allocate>|undefined,disposed=false,error='',lastTime=NaN,lastWind='',frames=0,passes=0;
 const viewport=new T.Vector4(),scissor=new T.Vector4(),color=new T.Color();
 function release(){u.ooEnabled.value=0;u.ooLong.value=u.ooMid.value=u.ooShort.value=neutral;gpu?.dispose();gpu=undefined;lastTime=NaN;lastWind='';passes=0;}
 function allocate(){
  const owned:{dispose():void}[]=[];
  const own=<V extends {dispose():void}>(v:V):V=>{owned.push(v);return v;};
  try{
   const target=(mips=false)=>{
    const rt=own(nameRenderTarget(new T.WebGLRenderTarget(N,N,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false}),'Open ocean sim'));
    rt.texture.minFilter=mips?T.LinearMipmapLinearFilter:T.NearestFilter;rt.texture.magFilter=mips?T.LinearFilter:T.NearestFilter;
    rt.texture.anisotropy=mips?Math.min(8,renderer.capabilities.getMaxAnisotropy()):1;rt.texture.generateMipmaps=mips;rt.texture.wrapS=rt.texture.wrapT=T.RepeatWrapping;return rt;
   };
   const ping=[target(),target()],surfaces=OCEAN_BANDS.map(()=>target(true));
   const seeds=OCEAN_BANDS.map(()=>{const t=own(new T.DataTexture(new Float32Array(N*N*4),N,N,T.RGBAFormat,T.FloatType));t.needsUpdate=true;return t;});
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(own(new T.PlaneGeometry(2,2)));
   quad.frustumCulled=false;scene.add(quad);
   const material=(uniforms:Record<string,T.IUniform>,fragmentShader:string)=>own(new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false,toneMapped:false}));
   const complex='vec2 cmul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}';
   const spectrum=material({seed:{value:seeds[0]},time:{value:0},patchScale:{value:607}},`
    uniform sampler2D seed;uniform float time,patchScale;${complex}
    void main(){ivec2 id=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(seed,id,0);
     vec2 n=vec2(id);n-=step(vec2(${N/2}.),n)*${N}.;vec2 k=6.28318530718*n/patchScale;
     float w=sqrt(9.81*length(k)),a=w*time;vec2 H=cmul(s.xy,vec2(cos(a),-sin(a)))+cmul(s.zw,vec2(cos(a),sin(a)));
     // Two real fields share one complex transform: height + i*dH/dx.
     gl_FragColor=vec4(H-k.x*H,vec2(-k.y*H.y,k.y*H.x));}`);
   const fft=material({source:{value:ping[0].texture},p:{value:1},horizontal:{value:1}},`
    uniform sampler2D source;uniform int p,horizontal;${complex}
    void main(){ivec2 id=ivec2(gl_FragCoord.xy);int j=horizontal==1?id.x:id.y,k=j&(p-1);
     int i=((j-(j&(2*p-1)))>>1)+k;bool odd=(j&p)!=0;
     ivec2 a=horizontal==1?ivec2(i,id.y):ivec2(id.x,i),b=horizontal==1?ivec2(i+${N/2},id.y):ivec2(id.x,i+${N/2});
     vec4 e=texelFetch(source,a,0),o=texelFetch(source,b,0);float angle=3.14159265359*float(k)/float(p);
     vec2 w=vec2(cos(angle),sin(angle));vec4 v=vec4(cmul(w,o.xy),cmul(w,o.zw));gl_FragColor=odd?e-v:e+v;}`);
   const resolve=material({source:{value:ping[0].texture}},'uniform sampler2D source;void main(){vec4 s=texelFetch(source,ivec2(gl_FragCoord.xy),0);gl_FragColor=vec4(s.xyz,dot(s.yz,s.yz));}');
   const run=(mat:T.ShaderMaterial,rt:T.WebGLRenderTarget)=>{quad.material=mat;renderer.setRenderTarget(rt);renderer.render(scene,camera);passes++;};
   return {surfaces,dispose(){owned.forEach(v=>v.dispose());},render(time:number,wind:T.Vector2,reseed:boolean){
    passes=0;
    for(let band=0;band<OCEAN_BANDS.length;band++){
     if(reseed){(seeds[band].image.data as Float32Array).set(openOceanSpectrum(band,wind.x,wind.y,N,tuning));seeds[band].needsUpdate=true;}
     spectrum.uniforms.seed.value=seeds[band];spectrum.uniforms.time.value=time;spectrum.uniforms.patchScale.value=OCEAN_BANDS[band].length;
     run(spectrum,ping[0]);let src=0;
     for(let axis=1;axis>=0;axis--)for(let p=1;p<N;p*=2){fft.uniforms.source.value=ping[src].texture;fft.uniforms.p.value=p;fft.uniforms.horizontal.value=axis;run(fft,ping[1-src]);src=1-src;}
     resolve.uniforms.source.value=ping[src].texture;run(resolve,surfaces[band]);
    }
   }};
  }catch(e){owned.forEach(v=>v.dispose());throw e;}
 }
 const restored=()=>{release();error='';};renderer.domElement.addEventListener('webglcontextrestored',restored);
 return {
  get tuning(){return {...tuning};},
  setTuning(value:Partial<OceanTuning>){tuning=sanitizeOceanTuning({...tuning,...value});u.ooAppearance.value.set(tuning.detail,tuning.gusts);},
  get choice(){return choice;},setChoice(value:DistantOcean){if(disposed||choice===value)return;choice=value;error='';if(choice==='current')release();},
  prepare(time:number,wind:T.Vector2,visible=true){
   if(disposed||choice!=='spectral'||error||!visible||renderer.getContext().isContextLost()){u.ooEnabled.value=0;return;}
   if(!renderer.extensions.has('EXT_color_buffer_float')){error='Spectral ocean unavailable on this device; current water remains active.';return;}
   if(tuning.followWeather)effectiveWind.copy(wind);else{const angle=tuning.windDirection*Math.PI/180;effectiveWind.set(Math.cos(angle),Math.sin(angle)).multiplyScalar(tuning.windSpeed);}
   u.ooTime.value=time;u.ooWind.value.copy(effectiveWind);
   const windKey=`${effectiveWind.x.toFixed(3)},${effectiveWind.y.toFixed(3)},${tuning.swell},${tuning.swellDirection},${tuning.fetch}`;
   if(gpu&&time===lastTime&&windKey===lastWind){u.ooEnabled.value=1;return;}
   const savedTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
   renderer.getViewport(viewport);renderer.getScissor(scissor);renderer.getClearColor(color);
   const scissorTest=renderer.getScissorTest(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear,tone=renderer.toneMapping,xr=renderer.xr.enabled,onError=renderer.debug.onShaderError;
   try{
    renderer.autoClear=true;renderer.toneMapping=T.NoToneMapping;renderer.xr.enabled=false;renderer.setScissorTest(false);
    renderer.debug.onShaderError=()=>{throw Error('Spectral ocean shader failed; current water remains active.');};
    gpu??=allocate();gpu.render(time,effectiveWind,windKey!==lastWind);
    u.ooLong.value=gpu.surfaces[0].texture;u.ooMid.value=gpu.surfaces[1].texture;u.ooShort.value=gpu.surfaces[2].texture;
    u.ooEnabled.value=1;lastTime=time;lastWind=windKey;frames++;
   }catch(reason){release();error=String(reason);console.warn(error);}
   finally{renderer.debug.onShaderError=onError;renderer.xr.enabled=xr;renderer.toneMapping=tone;renderer.autoClear=auto;renderer.setRenderTarget(savedTarget,face,mip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.setClearColor(color,alpha);}
  },
  get diagnostics(){return {choice,state:error?'fallback':choice==='current'?'original':gpu?'ready':'pending',error,frames,passes:gpu?passes:0,targets:gpu?5:0,textureMiB:gpu?1.5:0};},
  dispose(){if(disposed)return;disposed=true;release();neutral.dispose();renderer.domElement.removeEventListener('webglcontextrestored',restored);}
 };
}
