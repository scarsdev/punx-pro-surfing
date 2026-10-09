import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from './waves';
import {canvasTexture} from './kit';
import {makeNoise} from './marble-columns';

/**
 * Chunky, chipped limestone slabs for a stepping-stone path: a finely
 * subdivided rounded box, cut by a few random planes near its edges and
 * corners (flat broken facets, like split stone), then weathered with noise
 * (lumpy sides, a gently worn top).
 */
export type SlabOptions={seed:number;size:T.Vector3;
 /** Number of chip planes. */
 chips?:number;
 /** Max chip depth (m). */
 chipDepth?:number;
 /** Edge rounding radius (m). */
 round?:number;
 /** Weathering amplitude. */
 wear?:number;
};

export function slabGeometry(o:SlabOptions){
 const r=rng(o.seed*7+3),{fbm}=makeNoise(o.seed+101);
 const {x:w,y:h,z:d}=o.size,res=30;
 const box=new T.BoxGeometry(w,h,d,Math.ceil(w*res),Math.ceil(h*res),Math.ceil(d*res));
 box.deleteAttribute('uv');box.deleteAttribute('normal');
 const g=mergeVertices(box,1e-6);
 const p=g.attributes.position,v=new T.Vector3(),inner=new T.Vector3(),dir=new T.Vector3();
 const rd=o.round??.07,wear=o.wear??1,cd=o.chipDepth??.16;
 const planes:{n:T.Vector3;d:number}[]=[];
 for(let i=0;i<(o.chips??8);i++){
  const n=new T.Vector3((r()<.5?-1:1)*(.25+r()*.75),r()<.8?.15+r()*.85:-r()*.4,(r()<.5?-1:1)*(.25+r()*.75)).normalize();
  const sup=Math.abs(n.x)*w/2+Math.abs(n.y)*h/2+Math.abs(n.z)*d/2;
  planes.push({n,d:sup-(.03+r()*cd)});
 }
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);
  inner.set(T.MathUtils.clamp(v.x,-w/2+rd,w/2-rd),T.MathUtils.clamp(v.y,-h/2+rd,h/2-rd),T.MathUtils.clamp(v.z,-d/2+rd,d/2-rd));
  dir.copy(v).sub(inner);
  if(dir.lengthSq()>1e-12){dir.normalize();v.copy(inner).addScaledVector(dir,rd);}
  for(const pl of planes){const s=v.dot(pl.n)-pl.d;if(s>0)v.addScaledVector(pl.n,-s*.97);}
  const top=T.MathUtils.smoothstep(v.y,h/2-.05,h/2);
  const lump=(fbm(v.x*2.2,v.y*2.2,v.z*2.2,4)-.5)*.04*wear;
  const fine=(fbm(v.x*11,v.y*11,v.z*11,3)-.5)*.008*wear;
  const amt=(lump+fine)*(1-top*.85);
  v.addScaledVector(dir.lengthSq()>.5?dir:new T.Vector3(0,1,0),amt);
  if(top>0)v.y+=((fbm(v.x*1.3+5,0,v.z*1.3,3)-.5)*.04+(fbm(v.x*7,1,v.z*7,2)-.5)*.006)*wear*top;
  p.setXYZ(i,v.x,v.y,v.z);
 }
 g.computeVertexNormals();
 g.computeBoundingSphere();
 return g;
}

/** Tileable 2D value-noise fbm (lattice wraps every `period` cells). */
function tileFbm(seed:number){
 const r=rng(seed),N=256,val=new Float32Array(N*N);for(let i=0;i<val.length;i++)val[i]=r();
 const at=(i:number,j:number,P:number)=>val[(((i%P)+P)%P)*N+(((j%P)+P)%P)];
 const noise=(x:number,y:number,P:number)=>{
  const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const a=at(xi,yi,P),b=at(xi+1,yi,P),c=at(xi,yi+1,P),d=at(xi+1,yi+1,P);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
 };
 return (x:number,y:number,base:number,oct=5)=>{let s=0,a=.5,n=0,P=base;for(let i=0;i<oct;i++){s+=a*noise(x*P,y*P,P);n+=a;a*=.5;P*=2;}return s/n;};
}

/** Warm limestone with ochre lichen blotches, grime and pits (tileable). */
export function limestoneTexture(seed:number,size=1024,o:{base?:[number,number,number];lichen?:[number,number,number];lichenAmount?:number}={}){
 const f=tileFbm(seed),r=rng(seed+9),img=new Uint8ClampedArray(size*size*4);
 const [bR,bG,bB]=o.base??[.95,.84,.75],[lR,lG,lB]=o.lichen??[.86,.56,.22],la=o.lichenAmount??1;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=i/size,y=j/size;
  const big=f(x,y,4,5),mid=f(x+.37,y+.11,16,4),fine=f(x+.7,y+.3,64,3);
  const lich=Math.max(0,f(x+.21,y+.63,8,5)-.58)*4.2*la;
  const grime=Math.max(0,.5-f(x+.5,y+.9,6,5))*1.6;
  let R0=bR,G0=bG,B0=bB;
  const v=1+.16*(big-.5)+.12*(mid-.5)+.07*(fine-.5);R0*=v;G0*=v;B0*=v;
  R0-=grime*.22;G0-=grime*.24;B0-=grime*.22;
  if(lich>0){const l=Math.min(1,lich)*(.65+.35*fine);R0+=(lR-R0)*l;G0+=(lG-G0)*l;B0+=(lB-B0)*l;}
  const k=(j*size+i)*4;img[k]=255*R0;img[k+1]=255*G0;img[k+2]=255*B0;img[k+3]=255;
 }
 // Pits and dark specks.
 for(let n=0;n<size*size/2500;n++){
  const i=Math.floor(r()*size),j=Math.floor(r()*size),rad=.6+r()*r()*1.8,dk=.7+r()*.22;
  const R2=Math.ceil(rad);
  for(let dy=-R2;dy<=R2;dy++)for(let dx=-R2;dx<=R2;dx++){if(dx*dx+dy*dy>rad*rad)continue;const k=((((j+dy)%size+size)%size)*size+(((i+dx)%size+size)%size))*4;img[k]*=dk;img[k+1]*=dk;img[k+2]*=dk;}
 }
 return canvasTexture(size,size,g=>g.putImageData(new ImageData(img,size,size),0,0));
}
