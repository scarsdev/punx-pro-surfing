import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {nameRenderTarget} from './render-pass-stats';

/** The light the moving surface throws down through the water, baked into one small tiling texture a frame while the lens is
 * under (the user, Nov 15 2026, after abyssal-garden's underwater scene: its caustics come from a texture drawn once a
 * frame, not worked out at every pixel). Breakwater's own pattern, not that scene's (whose caustic is a Shadertoy
 * function under a non-commercial licence): the bright lines are the edges between drifting cells, as where the
 * surface's little lenses focus the sun into a net, the cells' points wandering on their own slow circles, the net
 * bent by a gentle swirl. Every frequency is whole across the tile, so it repeats without a seam.
 *  r: the fine net, as it lands on the bed (two nets, the finer fainter, bright where they cross);
 *  g: a broad soft version, for the shafts the light draws through the water (underwater.ts uwCaustic).
 * Values are stored halved (RGBA8): read them back ×2. */
export const UNDERWATER_CAUSTICS={
 /** The texture (texels across); cells across the tile for the fine nets and the broad one. */
 size:256,fine:7,finer:11,broad:3,
 /** Line sharpness (higher: thinner lines) of each. */
 sharp:70,sharper:110,soft:14,
 /** How far the cells' points wander (share of a cell) and how fast (rad/s, varied ±40% per cell). */
 wander:.36,speed:.75,
};

const C=UNDERWATER_CAUSTICS;
const fragmentShader=`
varying vec2 vUv;uniform float cTime;
vec2 cHash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
// The gap between the nearest and second-nearest of a tiling field of drifting points, n across: zero on the cells' edges.
float cEdge(vec2 uv,float n,float t,float seed){
 vec2 p=uv*n,i=floor(p),f=fract(p);float d1=8.,d2=8.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 o=vec2(float(x),float(y)),h=cHash(mod(i+o,n)+seed);
  vec2 q=o+.5+${C.wander.toFixed(2)}*sin(t*${C.speed.toFixed(2)}*(.6+.8*h.yx)+6.2831853*h)-f;
  float d=dot(q,q);
  if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;
 }
 return sqrt(d2)-sqrt(d1);
}
void main(){
 float t=cTime;
 // (A swirl of whole waves across the tile: the net bends and breathes without a seam.)
 vec2 uv=vUv+.025*vec2(sin(6.2831853*(2.*vUv.y+vUv.x)+t*.7),sin(6.2831853*(3.*vUv.x-vUv.y)-t*.55));
 float a=cEdge(uv,${C.fine.toFixed(1)},t,0.),b=cEdge(uv+.31,${C.finer.toFixed(1)},t*1.3,17.),s=cEdge(vUv,${C.broad.toFixed(1)},t*.6,41.);
 float la=exp(-a*a*${C.sharp.toFixed(1)}),lb=exp(-b*b*${C.sharper.toFixed(1)}),ls=exp(-s*s*${C.soft.toFixed(1)});
 float fine=la*.85+lb*.45+la*lb*1.2;
 gl_FragColor=vec4(min(fine,2.)*.5,ls*.5,0.,1.);
}`;

export function createUnderwaterCaustics(renderer:T.WebGLRenderer){
 const target=nameRenderTarget(new T.WebGLRenderTarget(C.size,C.size,{depthBuffer:false,generateMipmaps:true,
  minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping}),'Underwater caustics');
 const material=new T.ShaderMaterial({uniforms:{cTime:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader,depthTest:false,depthWrite:false,toneMapped:false});
 const quad=new FullScreenQuad(material);
 let baked=-1;
 return {
  texture:target.texture,
  /** Draws the pattern for `time` (s), once per time. */
  bake(time:number){
   if(time===baked)return;baked=time;
   material.uniforms.cTime.value=time;
   const was=renderer.getRenderTarget(),auto=renderer.autoClear;
   try{renderer.autoClear=false;renderer.setRenderTarget(target);quad.render(renderer);}finally{renderer.setRenderTarget(was);renderer.autoClear=auto;}
  },
  dispose(){target.dispose();material.dispose();quad.dispose();},
 };
}
