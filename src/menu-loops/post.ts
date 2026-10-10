import * as T from 'three';

/**
 * The dreamy 90s-render finish: energy-conserving bloom, four-point star
 * sparkles on glints, warm film halation, (optional, off by default: soft-focus edges and chromatic
 * aberration; the user found them a blur 'filter' over the loops, Oct 2026), filmic tone curve, cobalt/peach split toning and vignette.
 * Grain is not baked (it would bloat the video); the menu adds it live.
 */
export type PostSettings={
 exposure:number;
 bloom:number;
 stars:number;starThreshold:number;starAngle:number;starLength:number;starArms:2|3;
 halation:number;halationTint:T.Color;halationThreshold:number;
 softFocus:number;aberration:number;
 saturation:number;contrast:number;
 shadowTint:T.Color;highlightTint:T.Color;split:number;
 lift:T.Color;gain:T.Color;
 vignette:number;
 /** Gentle haze laid over everything (milky film look). */
 haze:number;hazeColor:T.Color;
 /** Multiplies the linear image from bottom to top (light falloff, warm/cool sweep). */
 bottomTint:T.Color;topTint:T.Color;
 /** Retro colour crunch: quantise each sRGB channel to this many levels (0 = off). */
 posterize:number;
};
export const DEFAULT_POST:PostSettings={
 exposure:1,bloom:.06,stars:.55,starThreshold:4,starAngle:.25,starLength:.9,starArms:2,
 halation:.35,halationTint:new T.Color(1,.35,.18),halationThreshold:.9,
 softFocus:0,aberration:0,saturation:1.15,contrast:1.05,
 shadowTint:new T.Color(.25,.3,1),highlightTint:new T.Color(1,.75,.6),split:.06,
 lift:new T.Color(.012,.012,.03),gain:new T.Color(1,1,1),vignette:.35,haze:.0,hazeColor:new T.Color(.6,.7,1),bottomTint:new T.Color(1,1,1),topTint:new T.Color(1,1,1),posterize:0,
};

const VERT=/* glsl */`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const pass=(fragmentShader:string,uniforms:Record<string,T.IUniform>)=>new T.ShaderMaterial({vertexShader:VERT,fragmentShader,uniforms,depthTest:false,depthWrite:false});

export class PostChain{
 readonly hdr:T.WebGLRenderTarget;
 private quad:T.Mesh;private scene=new T.Scene();private cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 private down:T.WebGLRenderTarget[]=[];private up:T.WebGLRenderTarget[]=[];
 private bright:T.WebGLRenderTarget;private starTmp:T.WebGLRenderTarget;private starArm:T.WebGLRenderTarget[]=[];
 private mDown:T.ShaderMaterial;private mUp:T.ShaderMaterial;private mBright:T.ShaderMaterial;private mStreak:T.ShaderMaterial;private mFinal:T.ShaderMaterial;
 settings:PostSettings;
 constructor(public width:number,public height:number,public outWidth:number,public outHeight:number,settings:Partial<PostSettings>={}){
  this.settings={...DEFAULT_POST,...settings};
  const rt=(w:number,h:number,samples=0)=>new T.WebGLRenderTarget(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)),{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,samples});
  this.hdr=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,samples:4,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  let w=width/2,h=height/2;for(let i=0;i<7;i++){this.down.push(rt(w,h));this.up.push(rt(w,h));w/=2;h/=2;}
  this.bright=rt(width/4,height/4);this.starTmp=rt(width/4,height/4);for(let i=0;i<3;i++)this.starArm.push(rt(width/4,height/4));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  this.quad=new T.Mesh(g);this.quad.frustumCulled=false;this.scene.add(this.quad);
  this.mDown=pass(/* glsl */`uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uClampMax;varying vec2 vUv;
   vec3 s(vec2 o){return min(texture2D(tSrc,vUv+o*uTexel).rgb,vec3(uClampMax));}
   void main(){
    vec3 a=s(vec2(-2,-2)),b=s(vec2(0,-2)),c=s(vec2(2,-2)),d=s(vec2(-1,-1)),e=s(vec2(1,-1)),f=s(vec2(-2,0)),g=s(vec2(0,0)),h=s(vec2(2,0)),i=s(vec2(-1,1)),j=s(vec2(1,1)),k=s(vec2(-2,2)),l=s(vec2(0,2)),m=s(vec2(2,2));
    vec3 r=(d+e+i+j)*.125+(a+b+f+g)*.03125+(b+c+g+h)*.03125+(f+g+k+l)*.03125+(g+h+l+m)*.03125;
    gl_FragColor=vec4(r,1.);}`,{tSrc:{value:null},uTexel:{value:new T.Vector2()},uClampMax:{value:6e4}});
  this.mUp=pass(/* glsl */`uniform sampler2D tSmall,tCur;uniform vec2 uTexel;uniform float uRadius;varying vec2 vUv;
   void main(){
    vec3 s=vec3(0.);vec2 t=uTexel*uRadius;
    s+=texture2D(tSmall,vUv+vec2(-t.x,-t.y)).rgb+texture2D(tSmall,vUv+vec2(t.x,-t.y)).rgb+texture2D(tSmall,vUv+vec2(-t.x,t.y)).rgb+texture2D(tSmall,vUv+vec2(t.x,t.y)).rgb;
    s+=2.*(texture2D(tSmall,vUv+vec2(0.,-t.y)).rgb+texture2D(tSmall,vUv+vec2(0.,t.y)).rgb+texture2D(tSmall,vUv+vec2(-t.x,0.)).rgb+texture2D(tSmall,vUv+vec2(t.x,0.)).rgb);
    s+=4.*texture2D(tSmall,vUv).rgb;
    gl_FragColor=vec4(s/16.+texture2D(tCur,vUv).rgb,1.);}`,{tSmall:{value:null},tCur:{value:null},uTexel:{value:new T.Vector2()},uRadius:{value:1}});
  this.mBright=pass(/* glsl */`uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uThreshold;varying vec2 vUv;
   void main(){vec3 c=vec3(0.);for(int x=0;x<2;x++)for(int y=0;y<2;y++)c+=texture2D(tSrc,vUv+(vec2(x,y)-.5)*uTexel).rgb;c*=.25;
    float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*max(l-uThreshold,0.)/max(l,1e-4),1.);}`,{tSrc:{value:null},uTexel:{value:new T.Vector2()},uThreshold:{value:4}});
  this.mStreak=pass(/* glsl */`uniform sampler2D tSrc;uniform vec2 uDir;uniform float uStep,uAtten;varying vec2 vUv;
   void main(){vec3 c=texture2D(tSrc,vUv).rgb;float w=1.;
    for(int i=1;i<4;i++){float k=pow(uAtten,uStep*float(i));c+=k*(texture2D(tSrc,vUv+uDir*uStep*float(i)).rgb+texture2D(tSrc,vUv-uDir*uStep*float(i)).rgb);w+=2.*k;}
    gl_FragColor=vec4(c/w*1.6,1.);}`,{tSrc:{value:null},uDir:{value:new T.Vector2()},uStep:{value:1},uAtten:{value:.9}});
  this.mFinal=pass(/* glsl */`
   uniform sampler2D tHdr,tBloom,tSoft,tHal,tStar0,tStar1,tStar2;uniform vec2 uOutTexel;
   uniform float uPosterize,uLevels,uExposure,uBloom,uStars,uHalation,uHalThreshold,uSoftFocus,uAberration,uSaturation,uContrast,uSplit,uVignette,uHaze,uAspect;
   uniform vec3 uHalTint,uShadowTint,uHighTint,uLift,uGain,uHazeColor,uBottomTint,uTopTint;
   varying vec2 vUv;
   vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
   vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
   float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   void main(){
    vec2 cc=vUv-.5;float r2=dot(cc*vec2(uAspect,1.),cc*vec2(uAspect,1.))/(uAspect*uAspect*.25+.25);
    vec2 ca=cc*uAberration*(.4+r2);
    vec3 col=vec3(texture2D(tHdr,vUv+ca).r,texture2D(tHdr,vUv).g,texture2D(tHdr,vUv-ca).b);
    vec3 bloom=texture2D(tBloom,vUv).rgb/uLevels;
    vec3 soft=texture2D(tSoft,vUv).rgb/(uLevels-1.);
    col=mix(col,soft,clamp(uSoftFocus*(.25+.95*r2),0.,1.));
    col=mix(col,bloom,uBloom);
    vec3 hal=texture2D(tHal,vUv).rgb/(uLevels-2.);float hl=max(hal.r,max(hal.g,hal.b));
    col+=uHalTint*hal*max(hl-uHalThreshold,0.)/max(hl,1e-4)*uHalation;
    col+=(texture2D(tStar0,vUv).rgb+texture2D(tStar1,vUv).rgb+texture2D(tStar2,vUv).rgb)*uStars;
    col*=uExposure*mix(uBottomTint,uTopTint,smoothstep(0.,1.,vUv.y));
    col=aces(col);
    col=pow(col,vec3(uContrast));
    float l=dot(col,vec3(.2126,.7152,.0722));
    col=max(mix(vec3(l),col,uSaturation),0.);
    col+=uShadowTint*uSplit*(1.-l)*(1.-l)*.5+uHighTint*uSplit*l*l*.5-uSplit*.25;
    col=mix(col,uHazeColor,uHaze*(1.-l*.5));
    col=uLift+col*(uGain-uLift);
    col*=mix(1.,smoothstep(1.45,.15,r2),uVignette);
    col=srgb(clamp(col,0.,1.));
    col+=(hash(vUv*913.1+.37)-.5)/255.;
    if(uPosterize>0.)col=floor(col*uPosterize+.5+(hash(vUv*577.3+.11)-.5)*.35)/uPosterize;
    gl_FragColor=vec4(col,1.);
   }`,{tHdr:{value:null},tBloom:{value:null},tSoft:{value:null},tHal:{value:null},tStar0:{value:null},tStar1:{value:null},tStar2:{value:null},uOutTexel:{value:new T.Vector2()},
   uPosterize:{value:0},uLevels:{value:7},uExposure:{value:1},uBloom:{value:0},uStars:{value:0},uHalation:{value:0},uHalThreshold:{value:1},uSoftFocus:{value:0},uAberration:{value:0},uSaturation:{value:1},uContrast:{value:1},uSplit:{value:0},uVignette:{value:0},uHaze:{value:0},uAspect:{value:width/height},
   uHalTint:{value:new T.Color()},uShadowTint:{value:new T.Color()},uHighTint:{value:new T.Color()},uLift:{value:new T.Color()},uGain:{value:new T.Color(1,1,1)},uHazeColor:{value:new T.Color()},uBottomTint:{value:new T.Color(1,1,1)},uTopTint:{value:new T.Color(1,1,1)}});
 }
 private run(renderer:T.WebGLRenderer,m:T.ShaderMaterial,target:T.WebGLRenderTarget|null){this.quad.material=m;renderer.setRenderTarget(target);renderer.render(this.scene,this.cam);}
 render(renderer:T.WebGLRenderer){
  const s=this.settings;
  // Bloom pyramid (no threshold: all light spreads a little, glints a lot).
  let src:T.Texture=this.hdr.texture,sw=this.width,sh=this.height;
  for(let i=0;i<this.down.length;i++){
   this.mDown.uniforms.tSrc.value=src;this.mDown.uniforms.uTexel.value.set(1/sw,1/sh);this.mDown.uniforms.uClampMax.value=i===0?300:6e4;
   this.run(renderer,this.mDown,this.down[i]);src=this.down[i].texture;sw=this.down[i].width;sh=this.down[i].height;
  }
  const last=this.down.length-1;
  for(let i=last-1;i>=0;i--){
   const small=i===last-1?this.down[last]:this.up[i+1];
   this.mUp.uniforms.tSmall.value=small.texture;this.mUp.uniforms.tCur.value=this.down[i].texture;this.mUp.uniforms.uTexel.value.set(1/small.width,1/small.height);
   this.run(renderer,this.mUp,this.up[i]);
  }
  // Star sparkles from the brightest glints only.
  this.mBright.uniforms.tSrc.value=this.down[0].texture;this.mBright.uniforms.uTexel.value.set(1/this.down[0].width,1/this.down[0].height);this.mBright.uniforms.uThreshold.value=s.starThreshold;
  this.run(renderer,this.mBright,this.bright);
  const arms=s.starArms,bw=this.bright.width,bh=this.bright.height;
  for(let a=0;a<3;a++){
   const res=this.starArm[a];
   if(a>=arms){renderer.setRenderTarget(res);renderer.setClearColor(0,0);renderer.clear();continue;}
   const ang=s.starAngle+a*Math.PI/arms,dir=new T.Vector2(Math.cos(ang)/bw,Math.sin(ang)/bh);
   const chain:[T.WebGLRenderTarget,T.WebGLRenderTarget][]=[[this.bright,res],[res,this.starTmp],[this.starTmp,res]];
   chain.forEach(([from,to],it)=>{
    this.mStreak.uniforms.tSrc.value=from.texture;this.mStreak.uniforms.uDir.value.copy(dir);this.mStreak.uniforms.uStep.value=Math.pow(4,it);this.mStreak.uniforms.uAtten.value=.82+.14*s.starLength;
    this.run(renderer,this.mStreak,to);
   });
  }
  const f=this.mFinal.uniforms;
  f.tHdr.value=this.hdr.texture;f.tBloom.value=this.up[0].texture;f.tSoft.value=this.up[1].texture;f.tHal.value=this.up[2].texture;f.tStar0.value=this.starArm[0].texture;f.tStar1.value=this.starArm[1].texture;f.tStar2.value=this.starArm[2].texture;
  f.uOutTexel.value.set(1/this.outWidth,1/this.outHeight);f.uLevels.value=this.down.length;
  f.uPosterize.value=s.posterize;f.uExposure.value=s.exposure;f.uBloom.value=s.bloom;f.uStars.value=s.stars;f.uHalation.value=s.halation;f.uHalThreshold.value=s.halationThreshold;f.uSoftFocus.value=s.softFocus;f.uAberration.value=s.aberration;
  f.uSaturation.value=s.saturation;f.uContrast.value=s.contrast;f.uSplit.value=s.split;f.uVignette.value=s.vignette;f.uHaze.value=s.haze;
  f.uHalTint.value.copy(s.halationTint);f.uShadowTint.value.copy(s.shadowTint);f.uHighTint.value.copy(s.highlightTint);f.uLift.value.copy(s.lift);f.uGain.value.copy(s.gain);f.uHazeColor.value.copy(s.hazeColor);f.uBottomTint.value.copy(s.bottomTint);f.uTopTint.value.copy(s.topTint);
  this.run(renderer,this.mFinal,null);
 }
}
