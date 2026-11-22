import * as T from 'three';
import {NAGI_CHOP,NAGI_DOMAINS,NAGI_SIZE as N,nagiParametersForWind,nagiSpectra,nagiWhitecapGain} from './nagi-ocean-spectrum';

/** Water model D's open ocean: NAGI ocean study's GPU sea, (c) 2026 NAGI
 * contributors, MIT (THIRD_PARTY_NOTICES/NAGI.md). Three 256-square FFT
 * cascades evolved at 30 Hz and blended every frame into displacement, normal
 * and Jacobian (wave-folding) fields, plus NAGI's whitecap history: foam
 * raised where crests fold, carried for a second or two, over a 400 m window
 * in front of the camera. Shares the game's renderer, clock, wind and camera;
 * NAGI's own scene, sky, controls and whale are not included.
 * The water reads one array texture (one texture unit, against the 16 the
 * water shaders may use): layers 0-2 the long, middle and short cascades'
 * normal and folding, layer 3 the long cascade's displacement, layer 4 the
 * whitecap history for the wave sheets, which have no unit left for it (each
 * texel a 2x2 block of it, one per channel: NAGI_FOAM_TEXEL). */
export const NAGI_LAYER_SWELL=3,NAGI_LAYER_FOAM=4;
/** Samples of the break line (break-line-calm.ts), four to a uniform vec4. */
export const NAGI_LINE_SAMPLES=64;
export function createNagiOceanUniforms(){
 const neutral=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);neutral.needsUpdate=true;
 const neutralLayers=new T.DataArrayTexture(new Uint8Array([127,255,127,255,127,255,127,255,127,255,127,255,0,0,0,0,71,71,71,71]),1,1,5);neutralLayers.needsUpdate=true;
 return {noEnabled:{value:0},noCascades:{value:neutralLayers as T.Texture},
  noFoam:{value:neutral as T.Texture},noFoamAnchor:{value:new T.Vector2()},noFoamReady:{value:0},
  /** Wind-sea heading (unit, world xz): whitecaps form on the downwind faces. */
  noWind:{value:new T.Vector2(0,1)},noWindSpeed:{value:7},
  /** Whitecap strength for the local wind (nagiWhitecapGain). */
  noWhitecaps:{value:0},
  /** 1 where a trade-wind sea runs offshore (trade-winds.ts): more whitecaps, and the rough sea's
   * darker, bluer reflection. */
  noTrade:{value:0},
  /** Share of the open sea's chop inside the surf zone (1, or less where a trade sea runs outside it). */
  noInside:{value:1},
  /** Seabed depth (m) where the trade sea takes over, over 4 m (trade-winds.ts). */
  noTradeDeep:{value:7},
  /** World z of the surf sheet's seaward edge: the long swell builds offshore of it (as ooBoundary). */
  noBoundary:{value:-100},
  /** The break line (break-line-calm.ts): its wave-local z at NAGI_LINE_SAMPLES even steps along x. Frame: the first
   * sample's x, 1/step (0: no line, whitecaps everywhere), handedness, an A-frame's peak x (-1e6: none). Ends: x where
   * the line's effect has eased in, and where it starts and has finished easing out. */
  noLine:{value:new Float32Array(NAGI_LINE_SAMPLES)},noLineFrame:{value:new T.Vector4(0,0,1,-1e6)},noLineEnds:{value:new T.Vector4(0,1,2,3)}};
}
export type NagiOceanUniforms=ReturnType<typeof createNagiOceanUniforms>;

const QUAD_VERTEX='precision highp float;in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Evolve, FFT and blend passes as in NAGI's spectral-ocean.js. The blend's
// whitecap heading follows the game's wind instead of NAGI's fixed one, and
// it writes one of its two outputs per pass (uOutput: 0 normal and folding,
// 1 displacement), each into its layer of the array.
const EVOLVE_FRAGMENT=`precision highp float;precision highp int;
uniform sampler2D uInitial,uFrequency;uniform float uTime;uniform int uSize,uLogSize;out vec4 result;
int reverseIndex(int v){int r=0;for(int i=0;i<9;i++){if(i>=uLogSize)break;r=(r<<1)|(v&1);v>>=1;}return r;}
vec2 multiplyComplex(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
void main(){ivec2 outputIndex=ivec2(gl_FragCoord.xy),index=ivec2(reverseIndex(outputIndex.x),outputIndex.y);vec4 seed=texelFetch(uInitial,index,0);vec2 opposite=texelFetch(uInitial,(ivec2(uSize)-index)%uSize,0).xy;
 float k=length(seed.zw)+.0001;float omega=texelFetch(uFrequency,index,0).r;float phase=omega*uTime;vec2 e=vec2(cos(phase),-sin(phase));
 vec2 h=multiplyComplex(seed.xy,e)+multiplyComplex(vec2(opposite.x,-opposite.y),vec2(e.x,-e.y));
 result=vec4(h*(1.+seed.z/k),vec2(h.y,-h.x)*seed.w/k);
}`;
const FFT_FRAGMENT=`precision highp float;precision highp int;
uniform sampler2D uInput;uniform int uStage,uLogSize;uniform bool uHorizontal,uFinalize,uPair,uReorderY;
out vec4 result;
vec2 cmul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec4 rotatePair(vec4 value,vec2 w){return vec4(cmul(value.xy,w),cmul(value.zw,w));}
int reverseIndex(int v){int r=0;for(int i=0;i<9;i++){if(i>=uLogSize)break;r=(r<<1)|(v&1);v>>=1;}return r;}
vec4 loadAt(ivec2 p,int index){ivec2 q=uHorizontal?ivec2(index,p.y):ivec2(p.x,index);if(uReorderY)q.y=reverseIndex(q.y);return texelFetch(uInput,q,0);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);int index=uHorizontal?p.x:p.y;int span=1<<uStage;int halfSpan=span>>1;
 if(uPair){
  int outerSpan=span<<1,j=index%span,j1=j%halfSpan,base=(index/outerSpan)*outerSpan+j1;
  float phase1=6.28318530718*float(j1)/float(span),phase2=6.28318530718*float(j)/float(outerSpan);
  vec2 w1=vec2(cos(phase1),sin(phase1)),w2=vec2(cos(phase2),sin(phase2));float sign1=j<halfSpan?1.:-1.;
  vec4 a=loadAt(p,base)+sign1*rotatePair(loadAt(p,base+halfSpan),w1);
  vec4 b=loadAt(p,base+span)+sign1*rotatePair(loadAt(p,base+span+halfSpan),w1);
  result=a+((index%outerSpan)<span?1.:-1.)*rotatePair(b,w2);
 }else{
  int j=index%halfSpan,base=(index/span)*span+j;float phase=6.28318530718*float(j)/float(span);vec2 w=vec2(cos(phase),sin(phase));
  vec4 a=loadAt(p,base),b=rotatePair(loadAt(p,base+halfSpan),w);result=a+((index%span)<halfSpan?b:-b);
 }
 if(uFinalize)result*=((p.x+p.y)&1)==0?1.:-1.;
}`;
const BLEND_FRAGMENT=`precision highp float;precision highp int;
uniform sampler2D uField0,uField1;uniform float uAlpha,uChop,uDomain;uniform int uSize,uOutput;uniform vec2 uWind;
out vec4 result;
vec3 displacement(ivec2 p){p=(p+ivec2(uSize))%uSize;vec4 f=mix(texelFetch(uField0,p,0),texelFetch(uField1,p,0),uAlpha);return vec3(f.y*uChop,-f.x,f.z*uChop);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float cell=uDomain/float(uSize);vec3 d=displacement(p),dx=(displacement(p+ivec2(1,0))-displacement(p-ivec2(1,0)))/(2.*cell),dz=(displacement(p+ivec2(0,1))-displacement(p-ivec2(0,1)))/(2.*cell);
 vec3 tx=vec3(1,0,0)+dx,tz=vec3(0,0,1)+dz,n=normalize(cross(tz,tx));
 float eigen=.5*(tx.x+tz.z-sqrt(max((tx.x-tz.z)*(tx.x-tz.z)+4.*tx.z*tz.x,0.)));
 float compression=clamp(1.-eigen,0.,1.)*smoothstep(0.,.2,dot(n.xz,uWind));
 result=uOutput==1?vec4(d.y,d.x,d.z,0.):vec4(n*.5+.5,1.-compression);
}`;
// NAGI's foam history: whitecaps raised where the sea folds or faces downwind,
// fading with a 1.48 s time constant, in a window that follows the camera.
// (Into the layers for the wave sheets, whole: a 2x2 block of it in each texel's four channels.)
const FOAM_COPY_FRAGMENT=`precision highp float;uniform sampler2D uFoam;out vec4 result;
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2;result=vec4(texelFetch(uFoam,p,0).r,texelFetch(uFoam,p+ivec2(1,0),0).r,texelFetch(uFoam,p+ivec2(0,1),0).r,texelFetch(uFoam,p+ivec2(1,1),0).r);}`;
const FOAM_FRAGMENT=`precision highp float;precision highp sampler2DArray;
uniform sampler2DArray uCascades;uniform sampler2D uPrevious;uniform vec2 uAnchor,uDelta,uWind;uniform float uDt;
in vec2 vUv;out vec4 result;
void main(){vec2 world=(vUv-.5)*400.+uAnchor;
 vec4 a=textureLod(uCascades,vec3(world/1024.+.5,0.),0.),b=textureLod(uCascades,vec3(world/96.+.5,1.),0.),c=textureLod(uCascades,vec3(world/9.+.5,2.),4.5);
 vec2 slope=(a.xz+b.xz+c.xz)*2.-3.;vec3 n=normalize(vec3(slope.x,1.,slope.y));float compression=max(3.-a.a-b.a-c.a,0.);
 float source=.99*smoothstep(.15,.5,compression)+1.10*sqrt(max(dot(n.xz,uWind),0.));
 vec2 previousUV=vUv+uDelta/400.;float inside=step(0.,previousUV.x)*step(previousUV.x,1.)*step(0.,previousUV.y)*step(previousUV.y,1.);
 float old=texture(uPrevious,clamp(previousUV,0.,1.)).r*inside,retention=exp(-min(uDt,.05)/1.48);
 result=vec4(max(mix(source,old,retention),0.),0.,0.,1.);
}`;
/** Time-averaged whitecap history over open sea: where the history starts
 * after a camera cut, and the value used past its window. */
export const NAGI_FOAM_MEAN=.28;
/** Window of the foam history (m) and its resolution: twice the cascades', so it packs into their layer (NAGI_LAYER_FOAM). */
const FOAM_WINDOW=400,FOAM_SIZE=2*N,FOAM_CELL=FOAM_WINDOW/FOAM_SIZE;
/** The whitecap history at `uv` (its window, 0..1) on a wave sheet, read from its layer of the cascades as the sea reads
 * it (bilinear, edges clamped). */
export const NAGI_FOAM_TEXEL=`
float noFoamTexel(ivec2 i){
 i=clamp(i,ivec2(0),ivec2(${FOAM_SIZE-1}));vec4 t=texelFetch(noCascades,ivec3(i>>1,${NAGI_LAYER_FOAM}),0);ivec2 s=i&1;
 return s.y==0?(s.x==0?t.r:t.g):(s.x==0?t.b:t.a);
}
float noFoamLayer(vec2 uv){
 vec2 p=uv*${FOAM_SIZE}.-.5,f=fract(p);ivec2 i=ivec2(floor(p));
 return mix(mix(noFoamTexel(i),noFoamTexel(i+ivec2(1,0)),f.x),mix(noFoamTexel(i+ivec2(0,1)),noFoamTexel(i+ivec2(1,1)),f.x),f.y);
}`;
/** Spectrum snapshots per second; frames in between blend two snapshots. */
const RATE=30;
const LOG=Math.log2(N);

export function createNagiOcean(renderer:T.WebGLRenderer,u:NagiOceanUniforms){
 const neutral=u.noFoam.value,neutralLayers=u.noCascades.value;
 let active=false,gpu:ReturnType<typeof allocate>|undefined,disposed=false,error='',lastTime=NaN,windX=NaN,windZ=NaN,frames=0,passes=0,transforms=0;
 const viewport=new T.Vector4(),scissor=new T.Vector4(),color=new T.Color(),clearFoam=new T.Color(),look=new T.Vector3(),eye=new T.Vector3();
 function release(){
  u.noEnabled.value=0;u.noFoamReady.value=0;
  u.noCascades.value=neutralLayers;u.noFoam.value=neutral;
  gpu?.dispose();gpu=undefined;lastTime=NaN;windX=windZ=NaN;passes=0;
 }
 function allocate(){
  const owned:{dispose():void}[]=[];
  const own=<V extends {dispose():void}>(v:V):V=>{owned.push(v);return v;};
  try{
   const gl=renderer.getContext(),checked=new WeakSet<T.WebGLRenderTarget>();
   const exact={type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,stencilBuffer:false};
   const target=()=>own(new T.WebGLRenderTarget(N,N,exact));
   // The cascades are transformed one after another, so they share the FFT ping-pong pair.
   const ping=[target(),target()];
   const cascades=NAGI_DOMAINS.map(domain=>{
    const initial=own(new T.DataTexture(new Float32Array(N*N*4),N,N,T.RGBAFormat,T.FloatType));
    const frequency=own(new T.DataTexture(new Float32Array(N*N),N,N,T.RedFormat,T.FloatType));
    return {domain,initial,frequency,original:new Float32Array(N*N*4),snapshots:[target(),target()]};
   });
   const layers=own(new T.WebGLArrayRenderTarget(N,N,NAGI_LAYER_FOAM+1,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:false,depthBuffer:false,stencilBuffer:false,anisotropy:Math.min(8,renderer.capabilities.getMaxAnisotropy())}));
   const foam=[0,1].map(()=>own(new T.WebGLRenderTarget(FOAM_SIZE,FOAM_SIZE,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false})));
   // (Under reversed depth three calls updateProjectionMatrix() on a camera the first time it draws with it, r187; a bare
   // Camera has none and threw, which left D without its ocean. Its identity projection needs no update.)
   const scene=new T.Scene(),camera=Object.assign(new T.Camera(),{updateProjectionMatrix(){}}),quad=new T.Mesh(own(new T.PlaneGeometry(2,2)));
   quad.frustumCulled=false;scene.add(quad);
   const material=(fragmentShader:string,uniforms:Record<string,T.IUniform>)=>own(new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:QUAD_VERTEX,fragmentShader,uniforms,depthTest:false,depthWrite:false}));
   const evolve=material(EVOLVE_FRAGMENT,{uInitial:{value:null},uFrequency:{value:null},uTime:{value:0},uSize:{value:N},uLogSize:{value:LOG}});
   const fft=material(FFT_FRAGMENT,{uInput:{value:null},uStage:{value:1},uHorizontal:{value:true},uFinalize:{value:false},uPair:{value:true},uReorderY:{value:false},uLogSize:{value:LOG}});
   const blend=material(BLEND_FRAGMENT,{uField0:{value:null},uField1:{value:null},uAlpha:{value:0},uChop:{value:NAGI_CHOP},uDomain:{value:0},uSize:{value:N},uOutput:{value:0},uWind:{value:u.noWind.value}});
   const foamPass=material(FOAM_FRAGMENT,{uCascades:{value:layers.texture},uPrevious:{value:foam[0].texture},uAnchor:{value:u.noFoamAnchor.value},uDelta:{value:new T.Vector2()},uWind:{value:u.noWind.value},uDt:{value:0}});
   const foamCopy=material(FOAM_COPY_FRAGMENT,{uFoam:{value:null}});
   const draw=(mat:T.Material,rt:T.WebGLRenderTarget,layer=0)=>{
    quad.material=mat;renderer.setRenderTarget(rt,layer);
    if(!checked.has(rt)){if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('D ocean render target incomplete; C water remains.');checked.add(rt);}
    renderer.render(scene,camera);passes++;
   };
   // Phases are rebased every two minutes (on the CPU) so float precision holds over a long session.
   let phaseBase=-1,firstTime=NaN,nextTime=NaN,current=0,foamRead=0,foamTime=NaN,foamPrimed=false,stepped=false;
   function rebase(time:number){
    const base=Math.floor(time/120)*120;if(base===phaseBase)return;
    for(const c of cascades){
     const data=c.initial.image.data as Float32Array,source=c.original,omega=c.frequency.image.data as Float32Array;
     for(let i=0;i<data.length;i+=4){const phase=-omega[i/4]*base,cs=Math.cos(phase),sn=Math.sin(phase);data[i]=source[i]*cs-source[i+1]*sn;data[i+1]=source[i]*sn+source[i+1]*cs;data[i+2]=source[i+2];data[i+3]=source[i+3];}
     c.initial.needsUpdate=true;
    }
    phaseBase=base;
   }
   function transform(time:number,snapshot:number){
    rebase(time);transforms++;
    for(const c of cascades){
     evolve.uniforms.uInitial.value=c.initial;evolve.uniforms.uFrequency.value=c.frequency;evolve.uniforms.uTime.value=time-phaseBase;
     draw(evolve,ping[0]);let read=0;
     fft.uniforms.uHorizontal.value=true;fft.uniforms.uFinalize.value=false;fft.uniforms.uReorderY.value=false;
     for(let stage=1;stage<=LOG;stage+=2){fft.uniforms.uStage.value=stage;fft.uniforms.uPair.value=stage<LOG;fft.uniforms.uInput.value=ping[read].texture;draw(fft,ping[1-read]);read=1-read;}
     fft.uniforms.uHorizontal.value=false;
     for(let stage=1;stage<=LOG;stage+=2){
      const final=stage+1>=LOG;
      fft.uniforms.uStage.value=stage;fft.uniforms.uPair.value=stage<LOG;fft.uniforms.uReorderY.value=stage===1;fft.uniforms.uFinalize.value=final;
      fft.uniforms.uInput.value=ping[read].texture;draw(fft,final?c.snapshots[snapshot]:ping[1-read]);if(!final)read=1-read;
     }
    }
   }
   return {
    seed(windX:number,windZ:number){
     const parameters=nagiParametersForWind(windX,windZ),spectra=nagiSpectra(parameters);
     cascades.forEach((c,i)=>{c.original.set(spectra[i].data);(c.frequency.image.data as Float32Array).set(spectra[i].frequency);c.frequency.needsUpdate=true;});
     u.noWind.value.set(Math.cos(parameters.windDirection),Math.sin(parameters.windDirection));u.noWindSpeed.value=parameters.windSpeed;u.noWhitecaps.value=nagiWhitecapGain(windX,windZ);
     phaseBase=-1;firstTime=NaN;foamPrimed=false;
    },
    update(time:number){
     const step=1/RATE;
     if(!(time>=firstTime)||time-nextTime>.25){firstTime=time;nextTime=time+step;current=0;transform(firstTime,0);transform(nextTime,1);}
     else if(time>nextTime){firstTime=nextTime;current=1-current;nextTime=Math.max(firstTime+step,time+step*.5);transform(nextTime,1-current);}
     blend.uniforms.uAlpha.value=Math.max(0,Math.min(1,(time-firstTime)/(nextTime-firstTime)));
     // Three rebuilds the array's mipmaps after a pass into it: only after the last one.
     for(let pass=0;pass<=NAGI_LAYER_SWELL;pass++){
      const c=cascades[pass===NAGI_LAYER_SWELL?0:pass];
      blend.uniforms.uField0.value=c.snapshots[current].texture;blend.uniforms.uField1.value=c.snapshots[1-current].texture;blend.uniforms.uDomain.value=c.domain;
      blend.uniforms.uOutput.value=pass===NAGI_LAYER_SWELL?1:0;layers.texture.generateMipmaps=pass===NAGI_LAYER_SWELL;
      draw(blend,layers,pass);
     }
    },
    /** One step of the whitecap history, its window `ax`,`az` (snapped to the foam grid), copied into its layer. */
    foam(time:number,ax:number,az:number){
     const read=step(time,ax,az);
     if(stepped){foamCopy.uniforms.uFoam.value=read;layers.texture.generateMipmaps=false;draw(foamCopy,layers,NAGI_LAYER_FOAM);}
     return read;
    },
    layers,
    dispose(){owned.forEach(v=>v.dispose());},
   };
   function step(time:number,ax:number,az:number){
    const anchor=u.noFoamAnchor.value,dx=ax-anchor.x,dz=az-anchor.y,dt=time-foamTime;
    anchor.set(ax,az);foamTime=time;stepped=true;
    if(!foamPrimed||!(dt>=0)||dt>1||Math.abs(dx)>200||Math.abs(dz)>200){
     for(const rt of foam){renderer.setRenderTarget(rt);clearFoam.setRGB(NAGI_FOAM_MEAN,0,0,T.LinearSRGBColorSpace);renderer.setClearColor(clearFoam,1);renderer.clear();}
     foamRead=0;foamPrimed=true;return foam[0].texture;
    }
    if(dt===0&&dx===0&&dz===0){stepped=false;return foam[foamRead].texture;}
    const write=1-foamRead;
    foamPass.uniforms.uPrevious.value=foam[foamRead].texture;(foamPass.uniforms.uDelta.value as T.Vector2).set(dx,dz);foamPass.uniforms.uDt.value=dt;
    draw(foamPass,foam[write]);foamRead=write;return foam[foamRead].texture;
   }
  }catch(reason){owned.forEach(v=>v.dispose());throw reason;}
 }
 const restored=()=>{release();error='';};
 renderer.domElement.addEventListener('webglcontextrestored',restored);
 return {
  get active(){return active;},
  setActive(value:boolean){if(disposed||active===value)return;active=value;error='';if(!active)release();},
  /** Advance the sea for this frame. `wind`: world-space m/s (x, z). */
  prepare(time:number,wind:T.Vector2,camera:T.Camera,visible=true){
   if(disposed||!active||error||!visible||renderer.getContext().isContextLost()){u.noEnabled.value=0;return;}
   if(!renderer.extensions.has('EXT_color_buffer_float')){error='This device cannot render the D ocean; C water remains active.';u.noEnabled.value=0;return;}
   // Reseed only for a real change of wind (0.25 m/s steps): building the spectra takes ~50 ms.
   const qx=Math.round(wind.x*4)/4,qz=Math.round(wind.y*4)/4,reseed=qx!==windX||qz!==windZ;
   camera.getWorldPosition(eye);camera.getWorldDirection(look);
   const reach=look.y<-.01?-eye.y/look.y:0;
   const ax=Math.round((eye.x+Math.max(-152,Math.min(152,look.x*reach)))/FOAM_CELL)*FOAM_CELL,az=Math.round((eye.z+Math.max(-152,Math.min(152,look.z*reach)))/FOAM_CELL)*FOAM_CELL;
   if(gpu&&time===lastTime&&!reseed&&ax===u.noFoamAnchor.value.x&&az===u.noFoamAnchor.value.y){u.noEnabled.value=1;return;}
   const savedTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
   renderer.getViewport(viewport);renderer.getScissor(scissor);renderer.getClearColor(color);
   const scissorTest=renderer.getScissorTest(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear,tone=renderer.toneMapping,xr=renderer.xr.enabled,onError=renderer.debug.onShaderError;
   try{
    renderer.autoClear=true;renderer.toneMapping=T.NoToneMapping;renderer.xr.enabled=false;renderer.setScissorTest(false);
    renderer.debug.onShaderError=()=>{throw Error('D ocean shader failed; C water remains active.');};
    passes=0;gpu??=allocate();
    if(reseed){gpu.seed(qx,qz);windX=qx;windZ=qz;}
    gpu.update(time);
    u.noCascades.value=gpu.layers.texture;
    u.noFoam.value=gpu.foam(time,ax,az);u.noFoamReady.value=1;
    u.noEnabled.value=1;lastTime=time;frames++;
   }catch(reason){release();error=String(reason);console.warn('D ocean unavailable:',reason);}
   finally{renderer.debug.onShaderError=onError;renderer.xr.enabled=xr;renderer.toneMapping=tone;renderer.autoClear=auto;renderer.setRenderTarget(savedTarget,face,mip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.setClearColor(color,alpha);}
  },
  get diagnostics(){return {active,state:error?'fallback':!active?'off':gpu?'ready':'pending',error,frames,passes:gpu?passes:0,transforms,targets:gpu?11:0,textureMiB:gpu?18.9:0};},
  dispose(){if(disposed)return;disposed=true;release();neutral.dispose();neutralLayers.dispose();renderer.domElement.removeEventListener('webglcontextrestored',restored);}
 };
}
