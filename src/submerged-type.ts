/**
 * The menus' type drawn into their background loop (WebGL2). Pages lay out their text as usual and mark
 * it: [data-gl] single-line text (data-gl="deep" for the title type that sits in the scene, otherwise
 * surface type), [data-gl-rect] hairlines and [data-gl-img] images (the STAB logo). This pass hides those DOM glyphs (html[data-submerged-type])
 * and paints them into the loop's own image:
 * - over a top-down water loop the type lies under the surface: it bends with the water's real ripples
 *   (the slope of the video's own moving light), catches its caustic light and drops a shadow below;
 * - over the other loops it stays sharp and takes the scene's light and halation.
 * A soft shade under the type keeps it legible without panels. Without WebGL2 the DOM text simply shows.
 */
export type TypeMedia=HTMLVideoElement|HTMLImageElement;
export interface SubmergedTypeFrame{
 /** The loop now showing and the one fading out (fade 0 → 1 over the change). */
 current?:TypeMedia;previous?:TypeMedia;fade:number;
 /** 1 for a top-down water loop (the type goes under its surface), else 0. */
 submerged:number;
 /** Whether the loop is moving (the ripples' clock stops with it). */
 playing:boolean;
 /** Darkening laid over the scene under the type: uniform veil and extra vignette (0-1). */
 veil?:number;vignette?:number;
}
export interface SubmergedTypeOptions{root:ParentNode;frame:()=>SubmergedTypeFrame;cream?:string}
export interface SubmergedTypeHandle{readonly canvas:HTMLCanvasElement;invalidate():void;dispose():void}

/** Fraction of the video's width and height a cover-fitted frame shows. */
export function coverFraction(videoAspect:number,screenAspect:number):[number,number]{
 return screenAspect>videoAspect?[1,videoAspect/screenAspect]:[screenAspect/videoAspect,1];
}
/** The type's pixel density: the screen's (at most 2), capped so the canvas stays near 5 megapixels. */
export function typePixelRatio(dpr:number,width:number,height:number,maxPixels=5.3e6){
 const want=Math.min(2,Math.max(1,dpr||1));
 return Math.max(.75,Math.min(want,Math.sqrt(maxPixels/Math.max(1,width*height))));
}
export const SUBMERGED_ATTR='submergedType';
/** The soft shadow under surface type. */
export const TYPE_EDGE='rgba(4,16,32,.5)';

const VS=`#version 300 es
out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FS=`#version 300 es
precision highp float;
uniform sampler2D uCur,uPrev,uDeep,uUi;uniform vec2 uRes,uCoverC,uCoverP;uniform float uTime,uSub,uDpr,uFade,uHasCur,uHasPrev,uVeil,uVig;
in vec2 vUv;out vec4 o;
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 scene(vec2 uv,float lod){
 vec3 c=uHasCur>.5?textureLod(uCur,.5+(uv-.5)*uCoverC,lod).rgb:vec3(.012,.05,.1);
 if(uHasPrev>.5&&uFade<1.)c=mix(textureLod(uPrev,.5+(uv-.5)*uCoverP,lod).rgb,c,uFade);
 return c;
}
void main(){
 vec2 px=1./uRes;
 // The page's veil darkens the scene only, under the type.
 float vig=length((vUv-.5)*vec2(uRes.x/uRes.y,1.));
 vec3 bg=scene(vUv,0.)*(1.-uVeil)*mix(1.,smoothstep(1.25,.25,vig),.22+uVig);
 // The water's own moving light, blurred, as a height field: its slope bends the type with the real ripples.
 vec2 e=px*8.*uDpr;
 float gx=L(scene(vUv+vec2(e.x,0.),3.))-L(scene(vUv-vec2(e.x,0.),3.));
 float gy=L(scene(vUv+vec2(0.,e.y),3.))-L(scene(vUv-vec2(0.,e.y),3.));
 vec2 q=vUv*uRes/uDpr;
 vec2 wob=vec2(sin(q.y*.045+uTime*1.3)+.6*sin(q.x*.023-uTime*.8),cos(q.x*.037-uTime*1.1)+.6*cos(q.y*.019+uTime*.6));
 vec2 nd=vec2(gx,gy)*10.;nd*=min(1.,1.6/max(length(nd),1e-4));nd+=wob*.35;
 // (Gently: a mark in the water stays crisp, just disturbed by the surface.)
 vec2 dD=nd*px*uDpr*1.1*uSub,dU=nd*px*uDpr*.3*uSub;
 float here=L(scene(vUv,1.));
 vec3 col=bg;
 // Legibility without panels: a soft shade under the type, deeper over bright ground; in water, its shadow below.
 // (Wider and deeper than it was, up to 70% over bright sky, water and sand: the user found the home menu "just to
 // hard to see and read" over the bright loops, Oct 2026.)
 float shade=textureLod(uUi,vUv,5.5).a*1.1+textureLod(uUi,vUv,4.5).a*.9+textureLod(uUi,vUv,3.).a*.5+textureLod(uDeep,vUv,5.).a*.45;
 col*=1.-(.4+.3*smoothstep(.35,.8,here))*clamp(shade,0.,1.);
 col*=1.-.3*uSub*textureLod(uDeep,vUv+dD*.6+vec2(-4.,7.)*px*uDpr,3.6).a;
 // Title type: refracted, caught by the light, a hair of chromatic fringe.
 float ca=.9*px.x*uDpr*(.4+.6*uSub);
 vec4 d=texture(uDeep,vUv+dD);float dr=texture(uDeep,vUv+dD+vec2(ca,0.)).a,db=texture(uDeep,vUv+dD-vec2(ca,0.)).a;
 vec3 dc=d.rgb/max(d.a,1e-4)*mix(.94+.2*here,.86+.42*here,uSub)*mix(vec3(1.),clamp(bg*1.3+.62,0.,1.25),.14*uSub);
 col=vec3(mix(col.r,dc.r,dr),mix(col.g,dc.g,d.a),mix(col.b,dc.b,db));
 vec4 u=texture(uUi,vUv+dU);vec3 uc=u.rgb/max(u.a,1e-4)*mix(.96+.12*here,.9+.25*here,uSub);
 col=mix(col,uc,u.a);
 // The scene's halation on the type.
 col+=vec3(1.,.8,.66)*(textureLod(uDeep,vUv+dD,3.).a*.2+textureLod(uUi,vUv,3.).a*.02)*(.6+.8*here);
 o=vec4(col,1.);
}`;

export function createSubmergedType(parent:HTMLElement,options:SubmergedTypeOptions):SubmergedTypeHandle|undefined{
 const canvas=document.createElement('canvas');canvas.className='submerged-type';canvas.setAttribute('aria-hidden','true');
 const context=canvas.getContext('webgl2',{antialias:false,premultipliedAlpha:false,alpha:false,powerPreference:'low-power'});
 if(!context)return undefined;
 const gl:WebGL2RenderingContext=context;
 const shader=(type:number,source:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)??'shader');return s;};
 let program:WebGLProgram;
 try{program=gl.createProgram()!;gl.attachShader(program,shader(gl.VERTEX_SHADER,VS));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)??'link');}
 catch(e){console.warn('Menu type pass unavailable:',e);return undefined;}
 gl.useProgram(program);
 const U=(name:string)=>gl.getUniformLocation(program,name);
 const uniforms={cur:U('uCur'),prev:U('uPrev'),deep:U('uDeep'),ui:U('uUi'),res:U('uRes'),coverC:U('uCoverC'),coverP:U('uCoverP'),time:U('uTime'),sub:U('uSub'),dpr:U('uDpr'),fade:U('uFade'),hasCur:U('uHasCur'),hasPrev:U('uHasPrev'),veil:U('uVeil'),vig:U('uVig')};
 const texture=(unit:number)=>{const t=gl.createTexture()!;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));return t;};
 const tex={cur:texture(0),prev:texture(1),deep:texture(2),ui:texture(3)};
 gl.uniform1i(uniforms.cur,0);gl.uniform1i(uniforms.prev,1);gl.uniform1i(uniforms.deep,2);gl.uniform1i(uniforms.ui,3);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 const layers={deep:document.createElement('canvas'),ui:document.createElement('canvas')};
 const ctx={deep:layers.deep.getContext('2d')!,ui:layers.ui.getContext('2d')!};
 const cream=options.cream??'#f4eee6';
 parent.append(canvas);
 document.documentElement.dataset[SUBMERGED_ATTR]='on';

 // Which media each texture holds and when it last changed, so a still image uploads once.
 const held={cur:undefined as TypeMedia|undefined,prev:undefined as TypeMedia|undefined,curTime:-1,prevTime:-1};
 const ready=(m:TypeMedia|undefined)=>!!m&&(m instanceof HTMLVideoElement?m.readyState>=2&&m.videoWidth>0:m.complete&&m.naturalWidth>0);
 const aspect=(m:TypeMedia)=>m instanceof HTMLVideoElement?m.videoWidth/m.videoHeight:m.naturalWidth/m.naturalHeight;
 function upload(unit:number,t:WebGLTexture,m:TypeMedia,slot:'cur'|'prev'){
  const time=m instanceof HTMLVideoElement?m.currentTime:0;
  if(held[slot]===m&&held[`${slot}Time`]===time)return;
  held[slot]=m;held[`${slot}Time`]=time;
  gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.generateMipmap(gl.TEXTURE_2D);}catch{held[slot]=undefined;}
 }
 function alphaOf(el:Element){let a=1;for(let n:Element|null=el;n&&n!==document.documentElement;n=n.parentElement){const cs=getComputedStyle(n);if(cs.display==='none'||cs.visibility==='hidden')return 0;a*=parseFloat(cs.opacity);if(a<.003)return 0;}return a;}
 type Item={el:HTMLElement;rect:DOMRect;alpha:number;deep:boolean;kind:'text'|'rect'|'img'};
 let signature='',fontsVersion=0;
 const onFonts=()=>{fontsVersion++;};
 document.fonts?.addEventListener?.('loadingdone',onFonts);
 function collect(){
  const items:Item[]=[];
  for(const el of options.root.querySelectorAll<HTMLElement>('[data-gl],[data-gl-rect],[data-gl-img]')){
   const rect=el.getBoundingClientRect();if(!rect.width||!rect.height||rect.bottom<0||rect.top>innerHeight)continue;
   const alpha=alphaOf(el);if(!alpha)continue;
   const kind=el.hasAttribute('data-gl-rect')?'rect':el.hasAttribute('data-gl-img')?'img':'text';
   // (An image joins once it has loaded, which changes the signature and repaints.)
   if(kind==='img'&&!(el instanceof HTMLImageElement&&el.complete&&el.naturalWidth))continue;
   items.push({el,rect,alpha,kind,deep:(kind==='rect'?el.dataset.glRect:kind==='img'?el.dataset.glImg:el.dataset.gl)==='deep'});
  }
  return items;
 }
 function paint(items:Item[],W:number,H:number,ratio:number){
  for(const k of ['deep','ui'] as const){const c=layers[k];if(c.width!==W||c.height!==H){c.width=W;c.height=H;}const g=ctx[k];g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,W/ratio,H/ratio);g.textBaseline='middle';}
  for(const it of items){
   const g=ctx[it.deep?'deep':'ui'],cs=getComputedStyle(it.el),r=it.rect;
   g.globalAlpha=it.alpha;g.fillStyle=cs.getPropertyValue('--gl-color').trim()||cream;
   if(it.kind==='rect'){g.fillRect(r.left,r.top,r.width,r.height);continue;}
   if(it.kind==='img'){g.drawImage(it.el as HTMLImageElement,r.left,r.top,r.width,r.height);continue;}
   g.font=`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
   (g as CanvasRenderingContext2D&{letterSpacing:string}).letterSpacing=cs.letterSpacing==='normal'?'0px':cs.letterSpacing;
   const text=(it.el.textContent??'').trim(),y=r.top+r.height/2,right=cs.textAlign==='right'||cs.textAlign==='end';
   const x=right?r.right-(parseFloat(cs.letterSpacing)||0):r.left+(parseFloat(cs.paddingLeft)||0);g.textAlign=right?'right':'left';
   // Surface type sits on a soft, faint shadow so it reads on any ground: bright sky, sand, white water (user, Oct
   // 2026: the home menu was "just to hard to see and read"; a hard dark outline looked cheap).
   if(!it.deep){g.save();g.shadowColor=TYPE_EDGE;g.shadowBlur=Math.max(3,parseFloat(cs.fontSize)*.4)*ratio;g.shadowOffsetY=ratio;g.fillText(text,x,y);g.restore();}
   else g.fillText(text,x,y);
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  for(const [unit,t,k] of [[2,tex.deep,'deep'],[3,tex.ui,'ui']] as const){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,layers[k]);gl.generateMipmap(gl.TEXTURE_2D);}
 }
 let raf=0,disposed=false,clock=0,last=performance.now(),sub=-1;
 function frame(now:number){
  raf=requestAnimationFrame(frame);
  if(document.hidden)return;
  const f=options.frame(),dt=Math.min(.1,(now-last)/1000);last=now;
  if(f.playing)clock+=dt;
  const ratio=typePixelRatio(devicePixelRatio,innerWidth,innerHeight),W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;signature='';}
  gl.viewport(0,0,W,H);
  const items=collect();
  const sig=`${W}x${H}/${fontsVersion}/`+items.map(it=>`${it.kind==='img'?(it.el as HTMLImageElement).currentSrc:it.el.textContent}@${it.rect.left|0},${it.rect.top|0},${it.rect.width|0},${it.rect.height|0}:${it.alpha.toFixed(3)}`).join('|');
  if(sig!==signature){signature=sig;paint(items,W,H,ratio);}
  const hasCur=ready(f.current),hasPrev=ready(f.previous)&&f.fade<1;
  if(hasCur)upload(0,tex.cur,f.current!,'cur');
  if(hasPrev)upload(1,tex.prev,f.previous!,'prev');
  const sa=W/H,[cx,cy]=hasCur?coverFraction(aspect(f.current!),sa):[1,1],[px,py]=hasPrev?coverFraction(aspect(f.previous!),sa):[1,1];
  sub=sub<0?f.submerged:sub+(f.submerged-sub)*Math.min(1,dt*3);
  gl.uniform2f(uniforms.res,W,H);gl.uniform2f(uniforms.coverC,cx,cy);gl.uniform2f(uniforms.coverP,px,py);
  gl.uniform1f(uniforms.time,clock);gl.uniform1f(uniforms.sub,sub);gl.uniform1f(uniforms.dpr,ratio);gl.uniform1f(uniforms.fade,f.fade);
  gl.uniform1f(uniforms.hasCur,hasCur?1:0);gl.uniform1f(uniforms.hasPrev,hasPrev?1:0);gl.uniform1f(uniforms.veil,f.veil??0);gl.uniform1f(uniforms.vig,f.vignette??0);
  gl.drawArrays(gl.TRIANGLES,0,3);
 }
 raf=requestAnimationFrame(frame);
 const handle:SubmergedTypeHandle={canvas,invalidate(){signature='';},dispose(){
  if(disposed)return;disposed=true;cancelAnimationFrame(raf);document.fonts?.removeEventListener?.('loadingdone',onFonts);
  canvas.removeEventListener('webglcontextlost',lost);
  gl.getExtension('WEBGL_lose_context')?.loseContext();canvas.remove();
  if(!document.querySelector('canvas.submerged-type'))delete document.documentElement.dataset[SUBMERGED_ATTR];
 }};
 // A lost context hands the type back to the DOM.
 const lost=(e:Event)=>{e.preventDefault();handle.dispose();};
 canvas.addEventListener('webglcontextlost',lost);
 return handle;
}

