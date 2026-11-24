import * as T from 'three';
import {FXAA_GLSL} from './fxaa';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {nameRenderTarget} from './render-pass-stats';
import {DEPTH_TEXTURE_TYPE,depthDistanceGLSL} from './depth-distance';
import {UNDERWATER_GLSL,underwaterUniforms} from './underwater';
import {CINE_LENS_GLSL,type CineLens} from './cine-lens';
import {POOL_DOF_GATHER,POOL_DOF_PREFILTER,POOL_LENS,POOL_LENS_GLSL,poolFilmedGrain} from './pool-lens';
import {CAS_GLSL,casAmount} from './cas-sharpen';
import {WEB_OCEAN_PICTURE,WEB_OCEAN_SUNSET,webOceanBalance,webOceanBloomDown,webOceanBloomUp,webOceanPictureGLSL} from './web-ocean-picture';
import type {TemporalUpscale} from './taa-upscale';
/** What clearwater-glare needs of underwater-life.ts: its layer drawn against the scene's depth (or nothing, off). */
type UnderwaterLifeLayer={render(depth:T.Texture|null,width:number,height:number):void};

/** Visibility is in view-space metres, not nonlinear depth-buffer units. */
export function clearwaterGlareVisibility(surfaceDepth:number,lightDepth:number){
 const tolerance=Math.max(.08,surfaceDepth*.003);
 const t=T.MathUtils.clamp((lightDepth-surfaceDepth-tolerance)/tolerance,0,1);
 return 1-t*t*(3-2*t);
}
const depthGLSL=`
 uniform sampler2D tDepth;uniform float near,far;
${depthDistanceGLSL('viewDepth')}
 float glareVisibility(float surfaceDepth,float lightDepth){
  float tolerance=max(.08,surfaceDepth*.003);
  return 1.-smoothstep(tolerance,2.*tolerance,lightDepth-surfaceDepth);
 }
`;
/** B-only depth-tested Gaussian glare. The highlight source carries its depth
 * through the blur so water behind the surfer cannot bloom over his silhouette.
 * Only the last composite applies tone mapping/display colour conversion. */
export function createClearwaterGlare(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
 const size=new T.Vector2(),clear=new T.Color(),viewport=new T.Vector4(),scissor=new T.Vector4(),output=new T.Vector2();
 let disposed=false;
 // Temporal upscaling (taa-upscale.ts, a prototype): the scene drawn smaller and jittered, rebuilt at full size for the composite.
 let upscale:TemporalUpscale|undefined;
 let underwaterLife:UnderwaterLifeLayer|undefined;
 let targets:{scene:T.WebGLRenderTarget;bright:T.WebGLRenderTarget;blur:T.WebGLRenderTarget}|undefined;
 // The wave pool's long lens (pool-lens.ts): its two quarter-resolution targets, made the first time it's on.
 let dof:{source:T.WebGLRenderTarget;gather:T.WebGLRenderTarget}|undefined;
 const uniforms={tScene:{value:null as T.Texture|null},tBright:{value:null as T.Texture|null},tBlur:{value:null as T.Texture|null},tDepth:{value:null as T.Texture|null},texel:{value:new T.Vector2()},blurTexel:{value:new T.Vector2()},near:{value:camera.near},far:{value:camera.far},
  glareOn:{value:1},gradeTint:{value:new T.Vector3(1,1,1)},casAmount:{value:0},
  // Water on the lens (lens-drops.ts): its drops' normal map, on, and a near splash's sheet (strength, how far down).
  tLensWater:{value:null as T.Texture|null},lensWaterOn:{value:0},lensSheet:{value:0},lensSheetAt:{value:0},lensWet:{value:0},lensDrain:{value:0},
  // Water model E's picture (web-ocean's composite): on, exposure, bloom strength, the bloom chain's top level.
  eoLook:{value:0},eoExposure:{value:WEB_OCEAN_PICTURE.exposure as number},eoBalance:{value:new T.Vector3(...webOceanBalance([1,1,1]))},eoVeil:{value:new T.Vector3()},eoBloom:{value:WEB_OCEAN_PICTURE.bloom as number},tBloom:{value:null as T.Texture|null},bloomTexel:{value:new T.Vector4()},cineVignette:{value:0},cineGrain:{value:0},cineAspect:{value:1},cineFrame:{value:0},cinePixel:{value:1},cineFocus:{value:0},cineSoften:{value:0},
  cineGrainAll:{value:0},cineGrade:{value:0},cineDof:{value:0},cineDofFrom:{value:0},tDof:{value:null as T.Texture|null},tDofSource:{value:null as T.Texture|null},dofTexel:{value:new T.Vector2()},dofRadius:{value:1}};
 const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 Object.assign(uniforms,underwaterUniforms); // (the composite's underwater volume, underwater.ts)
 const extract=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
  varying vec2 vUv;uniform sampler2D tScene;uniform vec2 texel;${depthGLSL}
  void main(){vec3 sum=vec3(0.);float depthSum=0.;
   for(int y=0;y<4;y++)for(int x=0;x<4;x++){
    vec2 uv=vUv+(vec2(float(x),float(y))-1.5)*texel;
    vec3 c=texture2D(tScene,uv).rgb;float peak=max(c.r,max(c.g,c.b));
    vec3 light=c*max(0.,peak-2.5)/max(peak,.001);
    // Preserve compact glints without letting one sub-pixel specular sample
    // turn into a screen-sized white bloom after downsampling.
    light*=min(1.,48./max(peak,.001));
    float e=dot(light,vec3(.2126,.7152,.0722));
    sum+=light;depthSum+=viewDepth(texture2D(tDepth,uv).r)*e;
   }
   // (Its depth carried weighted by its brightness, as a share of far: filtered between a lit texel and an empty one,
   // a divided-out depth blended with far's and hid the glow in stripes 4 px apart, in blocks along a lip ~700 m off
   // through Angourie's Carpark lens. The composite divides it out after filtering.)
   gl_FragColor=vec4(sum/16.,depthSum/(16.*far));
  }`});
 const blur=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
  varying vec2 vUv;uniform sampler2D tBright;uniform vec2 blurTexel;
  void main(){vec3 sum=vec3(0.);float weight=0.,depthSum=0.;
   for(int i=-6;i<=6;i++){
    float f=float(i),w=exp(-f*f/8.);
    vec4 light=texture2D(tBright,vUv+vec2(f,0.)*blurTexel);
    sum+=light.rgb*w;weight+=w;depthSum+=light.a*w;
   }
   gl_FragColor=vec4(sum/weight,depthSum/weight);
  }`});
 const dofPrefilter=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
  varying vec2 vUv;uniform sampler2D tScene;uniform vec2 texel;${depthGLSL}${POOL_LENS_GLSL}${POOL_DOF_PREFILTER}`});
 const dofGather=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`
  varying vec2 vUv;${POOL_LENS_GLSL}${POOL_DOF_GATHER}`});
 const composite=new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,fragmentShader:`
  varying vec2 vUv;uniform sampler2D tScene,tBlur,tLensWater;uniform vec2 texel,blurTexel;uniform float glareOn,lensWaterOn,lensSheet,lensSheetAt,lensWet,lensDrain;uniform vec3 gradeTint;${depthGLSL}${CAS_GLSL}${CINE_LENS_GLSL}${POOL_LENS_GLSL}${webOceanPictureGLSL}${UNDERWATER_GLSL}${FXAA_GLSL}
  void main(){
   // (Edge-smoothed: this target has no multisampling, fxaa.ts.)
   vec3 c=fxaa(tScene,vUv,texel),glow=vec3(0.);float weight=0.;
   float receiver=viewDepth(texture2D(tDepth,vUv).r);
   // Sharpened by what the browser's upscale will blur (cas-sharpen.ts), but not an edge FXAA just smoothed (it hands
   // back the very pixel where it found none): sharpened again, the stair-steps would come back.
   if(c==texture2D(tScene,vUv).rgb)c=casSharpen(tScene,vUv,texel,c);
   // The filmed views' background, softened a little (cine-lens.ts).
   c=cineSoftAt(c,vUv,receiver,tScene,tDepth,texel);
   // The wave pool's long lens (pool-lens.ts): the land behind the rider melted into a heavy blur.
   c=poolDofAt(c,vUv,receiver);
   // Under the water (underwater.ts): its light dying along the ray, the sun's shafts, the waterline at the lens.
   c=underwaterVolume(c,vUv,receiver);
   // Water on the lens (lens-drops.ts). Wet glass first: the whole picture a touch soft while the lens is streaming,
   // and a near splash's sheet smearing and lifting it where it's washing down. Then each drop, out of focus on the
   // glass: the world through it turned over (the sky in the bottom of a drop below the horizon), blurred, with faint
   // colour fringes, gathering light in its middle and dark along its upper edge. (No outline and no glint: they read as
   // bubbles.)
   if(lensWaterOn>.5){
    if(lensWet>.001){vec2 s=texel*2.5;c=mix(c,(texture2D(tScene,vUv+s).rgb+texture2D(tScene,vUv-s).rgb+texture2D(tScene,vUv+vec2(s.x,-s.y)).rgb+texture2D(tScene,vUv-vec2(s.x,-s.y)).rgb)*.25*1.02+.008,lensWet*.6);}
    if(lensSheet>.001){
     // (Or the lens's own water draining off as it comes up out of the sea: wet below an edge that runs down, ragged
     // where it pulls away in runnels.)
     float down=1.-vUv.y,edge=smoothstep(lensSheetAt-.3,lensSheetAt,down);
     if(lensDrain>.5)edge=smoothstep(lensSheetAt-.12,lensSheetAt,down+.035*sin(vUv.x*37.)*sin(vUv.x*11.+lensSheetAt*3.));
     float wash=lensSheet*(lensDrain>.5?edge:1.-edge);
     if(wash>.001&&lensDrain>.5){
      // (A film running down: the picture smeared smoothly along the fall, bent sideways in runnels.)
      vec2 bend=vec2(.005*sin(vUv.x*67.+vUv.y*11.)*sin(vUv.x*23.-lensSheetAt*5.),0.);vec3 smear=vec3(0.);
      for(int k=0;k<8;k++){float f=float(k)/7.-.5;smear+=texture2D(tScene,clamp(vUv+bend+vec2(f*.002,f*.022)*wash,vec2(0.),vec2(1.))).rgb;}
      c=mix(c,smear*.125*1.03+.02,wash*.8);}
     else if(wash>.001){vec2 s=vec2(.003,.016)*wash;
      vec3 smear=(texture2D(tScene,vUv+s).rgb+texture2D(tScene,vUv-s).rgb+texture2D(tScene,vUv+s*vec2(-1.,2.)).rgb+texture2D(tScene,vUv-s*vec2(-1.,2.)).rgb)*.25;
      c=mix(c,smear*1.04+.025,wash*.85);}
    }
    vec4 w=texture2D(tLensWater,vUv);float h=w.b;
    if(h>.004){
     vec2 n=(w.rg-.5)*2.;n.y=-n.y;float slope=length(n);
     // (A fish-eye: toward its rim it sees far round, so the bottom of a drop below the horizon holds the bright sky.)
     vec2 uv=clamp(vUv-n*(.16+.38*dot(n,n)),vec2(0.),vec2(1.)),blur=texel*(2.+4.*h),fringe=n*.006;
     vec3 through=vec3(texture2D(tScene,uv+fringe).r,texture2D(tScene,uv).g,texture2D(tScene,uv-fringe).b)*2.;
     for(int k=0;k<6;k++){float a=float(k)*1.0472;through+=texture2D(tScene,uv+vec2(cos(a),sin(a))*blur).rgb;}
     through*=.125*(.95+.08*h-.3*smoothstep(.45,1.,slope)*smoothstep(-.1,.8,n.y));
     c=mix(c,through,smoothstep(0.,.35,h));
    }
   }
   // Second separable axis is gathered continuously, unlike the previous
   // sparse aperture taps that made a constellation of white blobs.
   for(int i=-6;i<=6;i++){
    float f=float(i),w=exp(-f*f/8.);
    vec4 light=texture2D(tBlur,vUv+vec2(0.,f)*blurTexel);
    float lit=dot(light.rgb,vec3(.2126,.7152,.0722));
    glow+=light.rgb*w*glareVisibility(receiver,lit>1e-6?light.a/lit*far:far);weight+=w;
   }
   // The time of day's white balance (water.ts lightingPresets grade: golden hour's warm light), then the filmed
   // views' lens (cine-lens.ts): a vignette, then film grain over the finished picture.
   if(eoLook>.5){
    // E: web-ocean's bloom, exposure, vignette, white balance (golden hour's warm grade kept) and AgX (display-referred: back to linear for the
    // colour-space conversion below), then the filmed views' lens.
    // (The time of day's exposure carries over: toneMappingExposure is 1 but for golden hour, sunset and night.)
    gl_FragColor=vec4(pow(eoPicture(mix(c,texture2D(tBloom,vUv).rgb/8.,eoBloom)*eoExposure*toneMappingExposure,vUv,texel,cineFrame),vec3(2.2)),1.);
    gl_FragColor.rgb=cineLens(gl_FragColor.rgb,vUv);
   }else{
   gl_FragColor=vec4(cineLens((c+glow/weight*.18*glareOn)*gradeTint,vUv),1.);
   #include <tonemapping_fragment>
   }
   #include <colorspace_fragment>
   // V6 · Reef's grade (reef-look.ts), before the grain.
   gl_FragColor.rgb=cineGradeAt(gl_FragColor.rgb);
   gl_FragColor.rgb=cineGrainAt(gl_FragColor.rgb,gl_FragCoord.xy,receiver);
  }`});
 const quad=new FullScreenQuad(extract);
 // E's bloom (web-ocean post.js): a Karis-weighted 13-tap downsample chain of 8 levels from half resolution, each
 // tent-upsampled and added into the level above.
 const bloomDown=new T.ShaderMaterial({uniforms:{src:{value:null},bloomTexel:uniforms.bloomTexel},vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:webOceanBloomDown});
 const bloomUp=new T.ShaderMaterial({uniforms:{src:{value:null},bloomTexel:uniforms.bloomTexel},vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:webOceanBloomUp,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation});
 let bloom:T.WebGLRenderTarget[]=[];
 const releaseBloom=()=>{bloom.forEach(t=>t.dispose());bloom=[];uniforms.tBloom.value=null;};
 function runBloom(){
  const w=Math.max(1,targets!.scene.width>>1),h=Math.max(1,targets!.scene.height>>1);
  if(!bloom.length||bloom[0].width!==w||bloom[0].height!==h){
   releaseBloom();
   for(let m=0;m<WEB_OCEAN_PICTURE.bloomLevels;m++)bloom.push(nameRenderTarget(new T.WebGLRenderTarget(Math.max(1,w>>m),Math.max(1,h>>m),{type:T.HalfFloatType,depthBuffer:false}),'E bloom'));
   uniforms.tBloom.value=bloom[0].texture;
  }
  for(let m=0;m<bloom.length;m++){
   const src=m===0?targets!.scene:bloom[m-1];
   bloomDown.uniforms.src.value=src.texture;uniforms.bloomTexel.value.set(1/src.width,1/src.height,m===0?1:0,0);
   renderer.setRenderTarget(bloom[m]);quad.material=bloomDown;quad.render(renderer);
  }
  renderer.autoClear=false;
  for(let m=bloom.length-1;m>0;m--){
   bloomUp.uniforms.src.value=bloom[m].texture;uniforms.bloomTexel.value.set(1/bloom[m].width,1/bloom[m].height,1,1);
   renderer.setRenderTarget(bloom[m-1]);quad.material=bloomUp;quad.render(renderer);
  }
  renderer.autoClear=true;
 }
 const releaseDof=()=>{dof?.source.dispose();dof?.gather.dispose();dof=undefined;uniforms.tDof.value=uniforms.tDofSource.value=null;};
 function release(){releaseBloom();releaseDof();targets?.scene.dispose();targets?.bright.dispose();targets?.blur.dispose();targets=undefined;uniforms.tScene.value=uniforms.tBright.value=uniforms.tBlur.value=uniforms.tDepth.value=null;}
 const restore=()=>release();renderer.domElement.addEventListener('webglcontextrestored',restore);
 return {
  /** `enabled`: the clearwater glare; `lens`: the filmed views' softening, vignette and grain (cine-lens.ts), and the
   * wave pool's long lens (pool-lens.ts). Either runs the pass. */
  render(draw:()=>void,enabled:boolean,depthOverride?:()=>T.DepthTexture|undefined,lens?:CineLens){
   const cine=!!lens&&(lens.vignette>0||lens.grain>0||lens.soften>0||lens.dof>0||lens.grainAll>0||lens.grade>0),water=uniforms.lensWaterOn.value>.5;
   if(disposed||!enabled&&!cine&&!water){if(targets)release();draw();return;}
   uniforms.glareOn.value=enabled?1:0;uniforms.cineVignette.value=lens?.vignette??0;uniforms.cineGrain.value=lens?poolFilmedGrain(lens):0;uniforms.cineFocus.value=lens?.focus??0;uniforms.cineSoften.value=lens?.soften??0;
   uniforms.cineGrainAll.value=lens?.grainAll??0;uniforms.cineGrade.value=lens?.grade??0;uniforms.cineDof.value=lens?.dof??0;uniforms.cineDofFrom.value=lens?.dofFrom??0;
   uniforms.cineFrame.value=(uniforms.cineFrame.value+1)%997; // (a new grain every frame)
   renderer.getDrawingBufferSize(size);
   if(!targets){
    const small=()=>nameRenderTarget(new T.WebGLRenderTarget(Math.ceil(size.x/4),Math.ceil(size.y/4),{type:T.HalfFloatType,depthBuffer:false}),'Glare');
    targets={scene:nameRenderTarget(new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(size.x,size.y,DEPTH_TEXTURE_TYPE)}),'Main scene'),bright:small(),blur:small()};
    uniforms.tScene.value=targets.scene.texture;uniforms.tBright.value=targets.bright.texture;uniforms.tBlur.value=targets.blur.texture;
   }else if(targets.scene.width!==size.x||targets.scene.height!==size.y){targets.scene.setSize(size.x,size.y);targets.bright.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));targets.blur.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));}
   uniforms.texel.value.set(1/size.x,1/size.y);uniforms.cineAspect.value=size.x/Math.max(1,size.y);uniforms.cinePixel.value=renderer.getPixelRatio();uniforms.casAmount.value=casAmount((globalThis.devicePixelRatio||1)/renderer.getPixelRatio());uniforms.blurTexel.value.set(1/targets.bright.width,1/targets.bright.height);
   uniforms.near.value=camera.near;uniforms.far.value=camera.far;
   const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),auto=renderer.autoClear,alpha=renderer.getClearAlpha(),scissorTest=renderer.getScissorTest();
   renderer.getClearColor(clear);renderer.getViewport(viewport);renderer.getScissor(scissor);
   try{
    renderer.autoClear=true;renderer.setScissorTest(false);
    const up=upscale?.engaged?upscale:undefined;
    renderer.setRenderTarget(targets.scene);if(up)up.jitter(camera);try{draw();}finally{if(up)up.unjitter(camera);}
    // During an airborne lens pass, its scene depth is authoritative: its
    // fullscreen colour composite intentionally does not write outer depth.
    uniforms.tDepth.value=depthOverride?.()??targets.scene.depthTexture;
    // Under the water: its bubbles and specks, drawn against this depth, for the composite to lay over (underwater-life.ts).
    underwaterLife?.render(uniforms.tDepth.value,size.x,size.y);
    if(uniforms.cineDof.value>0){
     const w=Math.ceil(size.x/4),h=Math.ceil(size.y/4);
     if(!dof){
      const quarter=()=>nameRenderTarget(new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false}),'Pool lens');
      dof={source:quarter(),gather:quarter()};uniforms.tDofSource.value=dof.source.texture;uniforms.tDof.value=dof.gather.texture;
     }else if(dof.source.width!==w||dof.source.height!==h){dof.source.setSize(w,h);dof.gather.setSize(w,h);}
     uniforms.dofTexel.value.set(1/w,1/h);uniforms.dofRadius.value=POOL_LENS.radius*h;
     renderer.setRenderTarget(dof.source);quad.material=dofPrefilter;quad.render(renderer);
     renderer.setRenderTarget(dof.gather);quad.material=dofGather;quad.render(renderer);
    }else if(dof)releaseDof();
    if(uniforms.eoLook.value>.5)runBloom();
    else{
     if(bloom.length)releaseBloom();
     renderer.setRenderTarget(targets.bright);quad.material=extract;quad.render(renderer);
     renderer.setRenderTarget(targets.blur);quad.material=blur;quad.render(renderer);
    }
    if(up){
     // The composite reads the full-size picture rebuilt from this frame and the last (texel at the screen's size).
     uniforms.tScene.value=up.resolve(targets.scene.texture,uniforms.tDepth.value as T.DepthTexture|null,camera);up.outputSize(output);uniforms.texel.value.set(1/output.x,1/output.y);
    }
    renderer.setRenderTarget(target,face,mip);quad.material=composite;quad.render(renderer);
    if(up){uniforms.tScene.value=targets.scene.texture;uniforms.texel.value.set(1/size.x,1/size.y);}
   }finally{renderer.setRenderTarget(target,face,mip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;}
  },
  /** Temporal upscaling for the scene (taa-upscale.ts), or none. */
  setUpscale(u:TemporalUpscale|undefined){upscale=u;},
  /** The water's life round the lens under the water (underwater-life.ts), or none. */
  setUnderwaterLife(l:UnderwaterLifeLayer|undefined){underwaterLife=l;},
  /** The time of day's white balance (linear rgb multipliers; 1,1,1 neutral), applied whenever this pass runs; `sunset`:
   * E's sunset look in its place (WEB_OCEAN_SUNSET: gold, brighter, a little haze). */
  setGrade(tint:readonly number[],sunset=false){uniforms.gradeTint.value.fromArray(tint);
   uniforms.eoBalance.value.fromArray(sunset?WEB_OCEAN_SUNSET.balance:webOceanBalance(tint));
   uniforms.eoExposure.value=WEB_OCEAN_PICTURE.exposure*(sunset?WEB_OCEAN_SUNSET.exposure:1);
   uniforms.eoBloom.value=WEB_OCEAN_PICTURE.bloom*(sunset?WEB_OCEAN_SUNSET.bloom:1);
   if(sunset)uniforms.eoVeil.value.fromArray(WEB_OCEAN_SUNSET.veil);else uniforms.eoVeil.value.set(0,0,0);},
  /** Water on the lens (lens-drops.ts): its drops' map (none: a dry lens, and the pass needn't run for it), how wet the
   * glass is (0-1: the picture softened), and a near splash's sheet washing down (strength 0-1; how far down, 0 top to 1
   * bottom), or with `drain` the lens's own water draining off it as it comes up out of the sea (wet below that edge). */
  lensWater(map:T.Texture|null,wet=0,sheet=0,sheetAt=0,drain=false){uniforms.tLensWater.value=map;uniforms.lensWaterOn.value=map?1:0;uniforms.lensWet.value=map?wet:0;uniforms.lensSheet.value=map?sheet:0;uniforms.lensSheetAt.value=sheetAt;uniforms.lensDrain.value=drain?1:0;},
  /** Water model E's picture (web-ocean's bloom, exposure and AgX) in place of the glare and tone mapping. */
  setWebOceanLook(on:boolean){uniforms.eoLook.value=on?1:0;},
  get diagnostics(){return {passes:targets?3+(dof?2:0):0,targets:targets?3+(dof?2:0):0,textureMiB:targets?(targets.scene.width*targets.scene.height*12+targets.bright.width*targets.bright.height*16+(dof?dof.source.width*dof.source.height*16:0))/1048576:0};},
  dispose(){if(disposed)return;disposed=true;release();extract.dispose();blur.dispose();dofPrefilter.dispose();dofGather.dispose();composite.dispose();bloomDown.dispose();bloomUp.dispose();quad.dispose();renderer.domElement.removeEventListener('webglcontextrestored',restore);}
 };
}
