import * as T from 'three';
import {rng} from '../waves';
import {canvasTexture} from '../kit';

/**
 * Painted ground for the retro-hills / retro-lagoon / jungle-float loops: tiling
 * canvas textures (grass, sand, pale stone path) and a terrain material that
 * splats them by per-vertex weights, with a noise-broken edge so the borders
 * read ragged and crisp instead of smeared.
 */

/** Draws `f(x,y)` at every wrap offset that can touch the tile, so blobs cross
 * the edges and the tile repeats without seams. */
function wrapDraw(size:number,x:number,y:number,r:number,f:(x:number,y:number)=>void){
 for(const dx of [-size,0,size])for(const dy of [-size,0,size]){
  const px=x+dx,py=y+dy;if(px+r<0||px-r>size||py+r<0||py-r>size)continue;f(px,py);
 }
}

/** Per-pixel noise over the whole tile (wraps trivially). */
function grain(g:CanvasRenderingContext2D,size:number,amount:number,seed:number){
 const R=rng(seed),img=g.getImageData(0,0,size,size),d=img.data;
 for(let i=0;i<d.length;i+=4){const n=(R()-.5)*amount;d[i]=Math.max(0,Math.min(255,d[i]+n));d[i+1]=Math.max(0,Math.min(255,d[i+1]+n));d[i+2]=Math.max(0,Math.min(255,d[i+2]+n));}
 g.putImageData(img,0,0);
}

/** Lumpy lawn: green blotches, blade flecks and a few pink/tan specks (the
 * "flowers and dirt" of a 90s grass map). */
export function grassTexture(o:{seed:number;base:string;light:string;dark:string;specks?:string[];speckDensity?:number;size?:number}){
 const S=o.size??512;
 return canvasTexture(S,S,g=>{
  const R=rng(o.seed);
  g.fillStyle=o.base;g.fillRect(0,0,S,S);
  for(let i=0;i<900;i++){
   const x=R()*S,y=R()*S,r=6+R()*26,c=R()<.5?o.light:o.dark;
   g.globalAlpha=.07+R()*.1;g.fillStyle=c;
   wrapDraw(S,x,y,r,(px,py)=>{g.beginPath();g.ellipse(px,py,r,r*(.6+R()*.5),R()*3,0,Math.PI*2);g.fill();});
  }
  for(let i=0;i<14000;i++){
   const x=R()*S,y=R()*S,l=2+R()*5;g.globalAlpha=.25+R()*.35;g.strokeStyle=R()<.55?o.light:o.dark;g.lineWidth=1;
   g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*2,y-l);g.stroke();
  }
  g.globalAlpha=1;
  const specks=o.specks??[];
  for(let i=0;i<(o.speckDensity??500)&&specks.length;i++){
   const x=R()*S,y=R()*S,r=.8+R()*1.6;g.globalAlpha=.55+R()*.4;g.fillStyle=specks[Math.floor(R()*specks.length)];
   wrapDraw(S,x,y,r,(px,py)=>{g.beginPath();g.arc(px,py,r,0,Math.PI*2);g.fill();});
  }
  g.globalAlpha=1;grain(g,S,26,o.seed+1);
 });
}

/** Fine pale sand with sparse darker grains. */
export function sandTexture(o:{seed:number;base:string;light:string;dark:string;size?:number}){
 const S=o.size??512;
 return canvasTexture(S,S,g=>{
  const R=rng(o.seed);
  g.fillStyle=o.base;g.fillRect(0,0,S,S);
  for(let i=0;i<500;i++){const x=R()*S,y=R()*S,r=8+R()*30;g.globalAlpha=.05+R()*.07;g.fillStyle=R()<.5?o.light:o.dark;wrapDraw(S,x,y,r,(px,py)=>{g.beginPath();g.arc(px,py,r,0,Math.PI*2);g.fill();});}
  for(let i=0;i<5000;i++){const x=R()*S,y=R()*S;g.globalAlpha=.3+R()*.5;g.fillStyle=R()<.7?o.dark:o.light;g.fillRect(x,y,1+R()*1.4,1+R()*1.4);}
  g.globalAlpha=1;grain(g,S,30,o.seed+2);
 });
}

/** Packed pale stones with blue-grey gaps (a gravel/cobble path). */
export function stoneTexture(o:{seed:number;gap:string;stones:string[];size?:number;count?:number;min?:number;max?:number}){
 const S=o.size??512;
 return canvasTexture(S,S,g=>{
  const R=rng(o.seed);
  g.fillStyle=o.gap;g.fillRect(0,0,S,S);
  const n=o.count??1400,mn=o.min??5,mx=o.max??14;
  for(let i=0;i<n;i++){
   const x=R()*S,y=R()*S,rx=mn+R()*(mx-mn),ry=rx*(.6+R()*.4),a=R()*Math.PI,c=o.stones[Math.floor(R()*o.stones.length)];
   wrapDraw(S,x,y,rx+2,(px,py)=>{
    g.save();g.translate(px,py);g.rotate(a);
    g.globalAlpha=.5;g.fillStyle='rgba(30,30,60,.6)';g.beginPath();g.ellipse(1.5,2,rx,ry,0,0,Math.PI*2);g.fill();
    g.globalAlpha=1;const gr=g.createRadialGradient(-rx*.35,-ry*.4,0,0,0,rx*1.1);gr.addColorStop(0,'#ffffff');gr.addColorStop(.35,c);gr.addColorStop(1,c);
    g.fillStyle=gr;g.beginPath();g.ellipse(0,0,rx,ry,0,0,Math.PI*2);g.fill();g.restore();
   });
  }
  grain(g,S,22,o.seed+3);
 });
}

/** Ground splat: three tiling maps (world-xz scaled) mixed by a per-vertex
 * `aMix` (x = sand, y = path), the edges thresholded through a noise map. */
export function splatMaterial(o:{grass:T.Texture;sand:T.Texture;path?:T.Texture;noise:T.Texture;
 /** Texture repeats per metre. */
 scale:{grass:number;sand:number;path?:number};
 /** Edge raggedness (0 = soft blend). */
 rough?:number;
 /** Wet darkening below this height (the waterline). */
 wetY?:number;wetColor?:T.Color;
 roughness?:number;key?:string}){
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:o.roughness??.95});
 const u={uGrassMap:{value:o.grass},uSandMap:{value:o.sand},uPathMap:{value:o.path??o.sand},uSplatNoise:{value:o.noise},
  uSplatScale:{value:new T.Vector3(o.scale.grass,o.scale.sand,o.scale.path??o.scale.sand)},uSplatRough:{value:o.rough??.5},
  uWetY:{value:o.wetY??-1e4},uWetColor:{value:o.wetColor??new T.Color(.7,.68,.62)}};
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,u);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aMix;varying vec3 vMix;varying vec3 vSplatW;')
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvMix=aMix;vSplatW=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uGrassMap,uSandMap,uPathMap,uSplatNoise;uniform vec3 uSplatScale,uWetColor;uniform float uSplatRough,uWetY;varying vec3 vMix;varying vec3 vSplatW;')
   .replace('#include <map_fragment>',`
    vec2 sxz=vSplatW.xz;
    vec3 gC=texture2D(uGrassMap,sxz*uSplatScale.x).rgb;
    vec3 sC=texture2D(uSandMap,sxz*uSplatScale.y).rgb;
    vec3 pC=texture2D(uPathMap,sxz*uSplatScale.z).rgb;
    float sn=texture2D(uSplatNoise,sxz*.23).r*.65+texture2D(uSplatNoise,sxz*.9+.31).r*.35;
    float ks=smoothstep(.46,.54,vMix.x+(sn-.82)*uSplatRough);
    float kp=smoothstep(.46,.54,vMix.y+(sn-.82)*uSplatRough*1.2);
    vec3 splat=mix(mix(gC,sC,ks),pC,kp);
    splat*=mix(uWetColor,vec3(1.),smoothstep(uWetY-.25,uWetY+.12,vSplatW.y));
    diffuseColor.rgb*=splat;`);
 };
 const key='ml-splat|'+(o.key??'');
 m.customProgramCacheKey=()=>key;
 return m;
}
