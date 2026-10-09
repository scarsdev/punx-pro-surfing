import * as T from 'three';
import {rng} from '../waves';
import {fbm3} from '../rocks';

/**
 * Landscape pieces for the waterfall scenes: displaced cliff walls with
 * strata and a rounded rim onto a plateau, a natural rock arch, heightfield
 * terrain with baked colour, and ledge finders for planting.
 */

/** A cliff face swept along a base polyline: vertical-ish face (strata
 * ledges, bulges, roughness) from below the water up to `height(u)`, a rounded
 * rim, then a plateau running back. Face normal = left of travel * face. */
export function cliffWall(o:{
 path:[number,number][];face?:1|-1;seed:number;
 /** Closed loop (a mesa): the path is closed and the face points away from its centroid. */
 closed?:boolean;
 height:(u:number,len:number)=>number;
 bottom?:number;plateau?:number;rim?:number;step?:number;
 rough?:number;bulge?:number;bulgeFreq?:number;
 strata?:{depth:number;spacing:number};
 /** Face leans back (m per m of height). */
 lean?:number;
 /** Extra outward offset (negative = recess) at arc length u and height y. */
 offset?:(u:number,y:number,len:number)=>number;
 /** Scales the noise displacement (0 = smooth face), e.g. behind a waterfall. */
 smooth?:(u:number,y:number,len:number)=>number;
}){
 const R=rng(o.seed),off=new T.Vector3(R()*100,R()*100,R()*100),step=o.step??.35;
 const path=o.closed?[...o.path,o.path[0]]:o.path;
 // Resample the path by arc length.
 const segs:{a:T.Vector2;b:T.Vector2;l:number}[]=[];let len=0;
 for(let i=0;i<path.length-1;i++){const a=new T.Vector2(...path[i]),b=new T.Vector2(...path[i+1]),l=a.distanceTo(b);segs.push({a,b,l});len+=l;}
 const at=(u:number)=>{let s=o.closed?((u%len)+len)%len:Math.max(0,Math.min(len,u));for(const g of segs){if(s<=g.l)return g.a.clone().lerp(g.b,s/g.l);s-=g.l;}return segs[segs.length-1].b.clone();};
 let face=o.face??1;
 if(o.closed){
  const cx=o.path.reduce((s,p)=>s+p[0],0)/o.path.length,cz=o.path.reduce((s,p)=>s+p[1],0)/o.path.length;
  let d=0;for(let k=0;k<16;k++){const u=k/16*len,c=at(u),t=at(u+.05).sub(at(u-.05)).normalize();d+=(-t.y)*(c.x-cx)+t.x*(c.y-cz);}
  face=d>=0?1:-1;
 }
 const cols=Math.max(2,Math.ceil(len/step));
 const bottom=o.bottom??-4,rim=o.rim??1.4,plateau=o.plateau??6,lean=o.lean??.05;
 const rough=o.rough??.5,bulge=o.bulge??1.4,bf=o.bulgeFreq??.06;
 const pos:number[]=[],col:number[]=[],idx:number[]=[];let rows=0;
 let maxTop=-1e9;for(let i=0;i<=cols;i++)maxTop=Math.max(maxTop,o.height(i/cols*len,len));
 const fr=Math.max(4,Math.ceil((maxTop-rim-bottom)/step));
 for(let i=0;i<=cols;i++){
  const u=i/cols*len,c=at(u),t=at(u+.05).sub(at(u-.05)).normalize(),n=new T.Vector2(-t.y,t.x).multiplyScalar(face);
  const top=o.height(u,len);
  const prof:[number,number,number][]=[];// d, y, faceWeight
  for(let k=0;k<=fr;k++){const y=bottom+(top-rim-bottom)*k/fr;prof.push([-(Math.max(y,0))*lean,y,1]);}
  const d0=-(top-rim)*lean;
  for(let k=1;k<=6;k++){const ph=k/6*Math.PI/2;prof.push([d0-rim+rim*Math.cos(ph),top-rim+rim*Math.sin(ph),1-k/6]);}
  const pr=Math.max(3,Math.ceil(plateau/(step*1.6)));
  for(let k=1;k<=pr;k++)prof.push([d0-rim-plateau*k/pr,top,0]);
  rows=prof.length;
  for(const [d,y,fw] of prof){
   const wx=c.x+n.x*d,wz=c.y+n.y*d;
   const big=(fbm3(wx*bf+off.x,y*bf*.9+off.y,wz*bf+off.z)-.5)*2*bulge;
   const rib=(fbm3(wx*bf*4+off.z,y*bf*.5,wz*bf*4+off.y,3)-.5)*2*bulge*.45;
   const fine=(fbm3(wx*.7+off.y,y*.9+off.z,wz*.7+off.x,4)-.5)*2*rough;
   const sm=o.smooth?.(u,y,len)??1;
   let disp=(big+rib+fine)*sm+(o.offset?.(u,y,len)??0);
   let cav=big*.5+rib+fine;
   if(o.strata){
    const layer=Math.sin(y/o.strata.spacing*Math.PI*2+fbm3(wx*.08+off.z,0,wz*.08)*4);
    const sd=o.strata.depth*Math.max(0,layer)*(.6+.8*fbm3(wx*.3,y*.2,wz*.3));disp-=sd;cav-=sd*1.2;
   }
   const ty=y+(1-fw)*(fbm3(wx*.25+off.x,3,wz*.25)-.5)*1.4;
   const dd=d+disp*fw;
   pos.push(c.x+n.x*dd,ty,c.y+n.y*dd);
   rockTint(wx,ty,wz,cav*fw,off,col);
  }
 }
 for(let i=0;i<cols;i++)for(let k=0;k<rows-1;k++){const a=i*rows+k,b=a+rows;idx.push(a,a+1,b,b,a+1,b+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
 orientOut(g,(i)=>{const col=Math.floor(i/rows),u=col/cols*len,t=at(u+.05).sub(at(u-.05)).normalize();return new T.Vector3(-t.y*face,0,t.x*face);},rows);
 return g;
}

/** Per-vertex rock tint: dark cavities, wet base, water stains, warm/pale patches. */
function rockTint(x:number,y:number,z:number,cav:number,off:T.Vector3,out:number[]){
 const ao=.5+.5*Math.min(1,Math.max(0,(cav+1.1)/1.7));
 const wet=y<.7?.55+.45*Math.min(1,Math.max(0,(y+.2)/.9)):1;
 const stain=Math.min(1,Math.max(0,(fbm3(x*.45+off.x,y*.04,z*.45+off.z,3)-.56)*5));
 const patch=fbm3(x*.07+off.y,y*.07,z*.07+off.x,3);
 const k=ao*wet;
 const r=(1+(patch-.5)*.26)*k*(1-stain*.42),g=(.97+(patch-.5)*.16)*k*(1-stain*.36),b=(.95+(patch-.5)*.1)*k*(1-stain*.48);
 out.push(r,g,b);
}

/** Flip the winding if most normals point the wrong way. */
function orientOut(g:T.BufferGeometry,want:(i:number)=>T.Vector3,stride=1){
 const n=g.attributes.normal;let d=0;
 for(let i=0;i<n.count;i+=stride){const w=want(i);d+=n.getX(i)*w.x+n.getY(i)*w.y+n.getZ(i)*w.z;}
 if(d<0){const ix=g.index!.array as Uint32Array|Uint16Array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}g.index!.needsUpdate=true;g.computeVertexNormals();}
}

/** A natural rock arch: a fat displaced tube over a semi-elliptic curve whose
 * legs stand in the water. `span` = inner opening width, `rise` = inner height. */
export function rockArch(o:{seed:number;center:T.Vector3;across:T.Vector3;span:number;rise:number;radius:number;depth?:number;rough?:number;strata?:{depth:number;spacing:number}}){
 const R=rng(o.seed),off=new T.Vector3(R()*100,R()*100,R()*100);
 const a=o.across.clone().setY(0).normalize(),hw=o.span/2+o.radius,hh=o.rise+o.radius*.9;
 const pts:T.Vector3[]=[];
 for(let i=0;i<=24;i++){const th=Math.PI*(1-i/24),x=Math.cos(th)*hw,y=Math.sin(th)*hh;pts.push(o.center.clone().addScaledVector(a,x).setY(o.center.y+y));}
 pts.unshift(pts[0].clone().setY(o.center.y-4));pts.push(pts[pts.length-1].clone().setY(o.center.y-4));
 const curve=new T.CatmullRomCurve3(pts,false,'centripetal');
 const g=new T.TubeGeometry(curve,220,o.radius,40,false);
 // Squash the tube front-to-back into a slab (depth) and displace.
 const p=g.attributes.position,nrm=g.attributes.normal,v=new T.Vector3(),nn=new T.Vector3(),fwd=new T.Vector3().crossVectors(a,new T.Vector3(0,1,0)).normalize();
 const depth=o.depth??o.radius*1.6,rough=o.rough??.45,col:number[]=[];
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);nn.fromBufferAttribute(nrm,i);
  // Thicken toward the top of the arch (rock above) and widen the legs at the waterline.
  const along=v.clone().sub(o.center);const fz=along.dot(fwd);
  v.addScaledVector(fwd,fz*(depth/o.radius-1));
  const big=(fbm3(v.x*.18+off.x,v.y*.18+off.y,v.z*.18+off.z)-.5)*2*o.radius*.5;
  const fine=(fbm3(v.x*.8+off.y,v.y*.8+off.z,v.z*.8+off.x,4)-.5)*2*rough;
  let d=big+fine;
  if(o.strata){const layer=Math.sin(v.y/o.strata.spacing*Math.PI*2+fbm3(v.x*.1,0,v.z*.1)*4);d-=o.strata.depth*Math.max(0,layer);}
  v.addScaledVector(nn,d);
  p.setXYZ(i,v.x,v.y,v.z);
  rockTint(v.x,v.y,v.z,d-big*.5,off,col);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.computeVertexNormals();
 return g;
}

/** Heightfield terrain with per-vertex colour. */
export function heightfield(o:{x0:number;x1:number;z0:number;z1:number;step:number;h:(x:number,z:number)=>number;color:(x:number,z:number,y:number,slope:number,out:T.Color)=>void}){
 const nx=Math.ceil((o.x1-o.x0)/o.step),nz=Math.ceil((o.z1-o.z0)/o.step);
 const g=new T.PlaneGeometry(o.x1-o.x0,o.z1-o.z0,nx,nz).rotateX(-Math.PI/2).translate((o.x0+o.x1)/2,0,(o.z0+o.z1)/2);
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,o.h(p.getX(i),p.getZ(i)));
 g.computeVertexNormals();
 const n=g.attributes.normal,col=new Float32Array(p.count*3),c=new T.Color();
 for(let i=0;i<p.count;i++){o.color(p.getX(i),p.getZ(i),p.getY(i),1-n.getY(i),c);col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;}
 g.setAttribute('color',new T.BufferAttribute(col,3));
 return g;
}

/** Points on a mesh's upward-facing surfaces (ledges, rims, plateaus) for planting. */
export function ledgePoints(g:T.BufferGeometry,o:{seed:number;minUp:number;count:number;minY?:number;maxY?:number;filter?:(p:T.Vector3,n:T.Vector3)=>number}){
 const R=rng(o.seed),p=g.attributes.position,n=g.attributes.normal,cand:{p:T.Vector3;n:T.Vector3;w:number}[]=[];
 for(let i=0;i<p.count;i++){
  const ny=n.getY(i);if(ny<o.minUp)continue;
  const v=new T.Vector3().fromBufferAttribute(p,i);if(v.y<(o.minY??-1e9)||v.y>(o.maxY??1e9))continue;
  const nv=new T.Vector3().fromBufferAttribute(n,i);
  const w=o.filter?o.filter(v,nv):1;if(w>0)cand.push({p:v,n:nv,w});
 }
 const out:{p:T.Vector3;n:T.Vector3}[]=[];if(!cand.length)return out;
 const total=cand.reduce((s,c)=>s+c.w,0);
 for(let k=0;k<o.count;k++){let x=R()*total;for(const c of cand){x-=c.w;if(x<=0){out.push({p:c.p.clone(),n:c.n.clone()});break;}}}
 return out;
}

/** Fine grey noise tile for detail maps (multiplies baked vertex colour). */
export function detailNoise(seed:number,size=512){
 const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d')!;const R=rng(seed);
 const img=g.createImageData(size,size);
 // Periodic value noise so the tile wraps without seams.
 const hh=(x:number,y:number)=>{const s=Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453;return s-Math.floor(s);};
 const pn=(x:number,y:number,per:number)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const m=(a:number)=>((a%per)+per)%per;const a=hh(m(xi),m(yi)),b=hh(m(xi+1),m(yi)),cc=hh(m(xi),m(yi+1)),d=hh(m(xi+1),m(yi+1));return a+(b-a)*u+(cc-a)*v+(a-b-cc+d)*u*v;};
 const pf=(x:number,y:number,per:number,oct:number)=>{let s=0,a=.5,f=1;for(let i=0;i<oct;i++){s+=a*pn(x*f,y*f,per*f);f*=2;a*=.5;}return s/(1-Math.pow(.5,oct));};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const f=pf(x/size*16,y/size*16,16,4)*.6+pf(x/size*64,y/size*64,64,3)*.4;
  const v=Math.round(255*Math.min(1,Math.max(0,.82+(f-.5)*.7+(R()-.5)*.06)));
  const i=(y*size+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;
 }
 g.putImageData(img,0,0);
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;t.anisotropy=16;
 return t;
}
