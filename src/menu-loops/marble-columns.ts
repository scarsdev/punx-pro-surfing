import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {rng} from './waves';
import {canvasTexture} from './kit';

/**
 * Weathered marble Corinthian columns for the menu loops: an attic base, a
 * fluted shaft with entasis and rounded flute ends, and a capital of two rows
 * of lobed acanthus leaves (tips curling out), corner volutes, fleurons and a
 * concave-sided abacus. Everything is merged into one geometry per column
 * with cylindrical UVs (u around from the back, v = height / MARBLE_HEIGHT),
 * so one procedural marble texture (veins, rain streaks, tide mark) dresses
 * every column. The UV seam faces -z, away from a camera looking down -z.
 */
export const MARBLE_HEIGHT=9;

/** Seeded 3D value noise (permutation hash: deterministic and fast). */
export function makeNoise(seed:number){
 const r=rng(seed),p=new Uint8Array(512),val=new Float32Array(256);
 for(let i=0;i<256;i++){p[i]=i;val[i]=r();}
 for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));const t=p[i];p[i]=p[j];p[j]=t;}
 for(let i=0;i<256;i++)p[i+256]=p[i];
 const h=(x:number,y:number,z:number)=>val[p[p[p[x&255]+(y&255)]+(z&255)]];
 const noise=(x:number,y:number,z:number)=>{
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi;
  const u=xf*xf*(3-2*xf),w=yf*yf*(3-2*yf),s=zf*zf*(3-2*zf);
  const a=h(xi,yi,zi),b=h(xi+1,yi,zi),c=h(xi,yi+1,zi),d=h(xi+1,yi+1,zi),e=h(xi,yi,zi+1),f=h(xi+1,yi,zi+1),g=h(xi,yi+1,zi+1),k=h(xi+1,yi+1,zi+1);
  const l1=a+(b-a)*u,l2=c+(d-c)*u,l3=e+(f-e)*u,l4=g+(k-g)*u,m1=l1+(l2-l1)*w,m2=l3+(l4-l3)*w;
  return m1+(m2-m1)*s;
 };
 const fbm=(x:number,y:number,z:number,oct=4)=>{let a=.5,s=0,f=1,n=0;for(let i=0;i<oct;i++){s+=a*noise(x*f+i*17.3,y*f+i*5.1,z*f+i*11.7);n+=a;f*=2.03;a*=.5;}return s/n;};
 return {noise,fbm};
}

const thetaOf=(x:number,z:number)=>Math.atan2(x,z);
const uOf=(x:number,z:number)=>thetaOf(x,z)/(2*Math.PI)+.5;

/** (nu+1) x (nv+1) vertex grid; with wrapU the last column repeats the first
 * position (own UV) and their normals are averaged so the seam is invisible. */
function grid(nu:number,nv:number,at:(i:number,j:number)=>[number,number,number],wrapU:boolean,uv?:(i:number,j:number,p:[number,number,number])=>[number,number]){
 const n=(nu+1)*(nv+1),pos=new Float32Array(n*3),uvs=new Float32Array(n*2),idx:number[]=[];
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
  const k=j*(nu+1)+i,p=at(wrapU&&i===nu?0:i,j);pos.set(p,k*3);
  uvs.set(uv?uv(i,j,p):[wrapU?i/nu:uOf(p[0],p[2]),p[1]/MARBLE_HEIGHT],k*2);
 }
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;idx.push(a,b,c,b,d,c);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uvs,2));g.setIndex(idx);
 g.computeVertexNormals();
 if(wrapU){const nr=g.attributes.normal as T.BufferAttribute,a=new T.Vector3(),b=new T.Vector3();
  for(let j=0;j<=nv;j++){const k0=j*(nu+1),k1=k0+nu;a.fromBufferAttribute(nr,k0);b.fromBufferAttribute(nr,k1);a.add(b).normalize();nr.setXYZ(k0,a.x,a.y,a.z);nr.setXYZ(k1,a.x,a.y,a.z);}}
 return g;
}

/** Lathe from (radius, height) points, seam at the back, cylindrical UVs. */
function lathe(profile:[number,number][],segs:number,displace?:(x:number,y:number,z:number,r:number)=>number){
 return grid(segs,profile.length-1,(i,j)=>{
  const th=-Math.PI+2*Math.PI*i/segs,[r0,y]=profile[j];
  const s0=Math.sin(th),c0=Math.cos(th);
  const r=r0+(displace?displace(s0*r0,y,c0*r0,r0):0);
  return [s0*r,y,c0*r];
 },true);
}

/** Tube along a curve with a radius that varies along it. */
function taperedTube(curve:T.Curve<T.Vector3>,samples:number,radius:(t:number)=>number,radial=10){
 const frames=curve.computeFrenetFrames(samples,false),pts=curve.getSpacedPoints(samples);
 return grid(radial,samples,(i,j)=>{
  const a=2*Math.PI*i/radial,r=radius(j/samples),N=frames.normals[j],B=frames.binormals[j],P=pts[j];
  return [P.x+r*(Math.cos(a)*N.x+Math.sin(a)*B.x),P.y+r*(Math.cos(a)*N.y+Math.sin(a)*B.y),P.z+r*(Math.cos(a)*N.z+Math.sin(a)*B.z)];
 },true,(i,j,p)=>[uOf(p[0],p[2]),p[1]/MARBLE_HEIGHT]);
}

function withCylUv(g:T.BufferGeometry){
 const p=g.attributes.position,uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){uv[i*2]=uOf(p.getX(i),p.getZ(i));uv[i*2+1]=p.getY(i)/MARBLE_HEIGHT;}
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 return g;
}
function indexed(g:T.BufferGeometry){
 if(!g.attributes.normal)g.computeVertexNormals();
 for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal'&&k!=='uv')g.deleteAttribute(k);
 return g.index?g:mergeVertices(g,1e-5);
}

export type ColumnOptions={
 seed:number;
 /** Total height from the bottom of the plinth to the top of the abacus (m). */
 height:number;
 /** Lower shaft radius (m). */
 radius:number;
 flutes?:number;
 /** Breaks the shaft off at this height (a ruined stump, no capital). */
 broken?:number;
 /** Weathering: chips and pitting. */
 wear?:number;
 /** Detail scale (1 = hero, .5 = distance). */
 detail?:number;
};

export function columnGeometry(o:ColumnOptions){
 const R=o.radius,F=o.flutes??24,{fbm}=makeNoise(o.seed),wear=o.wear??1,det=o.detail??1;
 const parts:T.BufferGeometry[]=[];
 const Rt=R*.84,Hc=R*2.6,abH=R*.4;
 const yb=R*1.32,yt=o.broken!==undefined?o.broken:o.height-Hc;
 const chip=(x:number,y:number,z:number)=>{
  const k=fbm(x*2.6+3,y*2.6,z*2.6,3);
  return (fbm(x*9,y*9,z*9,3)-.5)*.008*wear-Math.max(0,k-.64)*.14*wear;
 };

 // Attic base: plinth, torus, scotia, torus, fillet (stands on the sea floor).
 const plinth=new T.BoxGeometry(R*2.7,R*.45,R*2.7,6,2,6).translate(0,R*.225,0);
 {const p=plinth.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=(fbm(x*5+9,y*5,z*5,3)-.5)*.03*wear;p.setXYZ(i,x*(1+d),y,z*(1+d));}}
 parts.push(indexed(withCylUv(plinth)));
 const base:[number,number][]=[[0,R*.45],[R*1.12,R*.45]];
 for(let i=0;i<=8;i++){const a=-Math.PI/2+Math.PI*i/8;base.push([R*1.13+R*.18*Math.cos(a),R*.63+R*.18*Math.sin(a)]);}
 for(let i=0;i<=6;i++){const a=Math.PI*i/6;base.push([R*1.1-R*.07*Math.sin(a),R*.81+R*.18*i/6]);}
 for(let i=0;i<=6;i++){const a=-Math.PI/2+Math.PI*i/6;base.push([R*1.05+R*.1*Math.cos(a),R*1.09+R*.1*Math.sin(a)]);}
 base.push([R*1.02,R*1.2],[R*1.01,yb+.01]);
 parts.push(lathe(base,Math.round(96*det),(x,y,z)=>chip(x,y,z)*.6));

 // Fluted shaft: non-uniform angular samples put vertices on the fillet edges.
 const P=2*Math.PI/F,e=.41,pat=[-.5,-e,-e*.86,-e*.64,-e*.36,0,e*.36,e*.64,e*.86,e];
 const thetas:number[]=[];for(let k=0;k<F;k++)for(const f of pat)thetas.push(-Math.PI+(k+.5+f)*P);thetas.push(Math.PI);
 const nu=thetas.length-1,fade=R*.42,topFade=o.broken===undefined;
 const ys:number[]=[];
 const pushRange=(a:number,b:number,n:number)=>{for(let i=0;i<n;i++)ys.push(a+(b-a)*i/n);};
 const ybreakMax=o.broken!==undefined?o.broken+.32:yt;
 pushRange(yb,yb+fade,Math.round(12*det));
 if(topFade){pushRange(yb+fade,yt-fade,Math.round(30*det));pushRange(yt-fade,yt,Math.round(12*det));ys.push(yt);}
 else{pushRange(yb+fade,ybreakMax,Math.round(30*det));ys.push(ybreakMax);}
 const radiusAt=(y:number)=>{const s=(y-yb)/(o.height-Hc-yb);return R*(1-.16*Math.pow(Math.max(0,s),1.5)+.012*Math.sin(Math.PI*Math.min(1,Math.max(0,s))));};
 const breakY=(x:number,z:number)=>o.broken!==undefined?o.broken+(fbm(x*3.1+7,0,z*3.1,4)-.5)*.4+.12*Math.sin(Math.atan2(x,z)+.7):Infinity;
 const shaftAt=(th:number,y:number):[number,number,number]=>{
  const s0=Math.sin(th),c0=Math.cos(th);
  let r=radiusAt(y);
  const by=breakY(s0*r,c0*r);y=Math.min(y,by);
  let phi=((th+Math.PI)/P)%1-.5;if(phi<-.5)phi+=1;
  const s=Math.min((y-yb)/fade,topFade?(yt-y)/fade:9);
  const hw=e*Math.sqrt(Math.max(0,1-Math.pow(1-Math.min(Math.max(s,0),1),2)));
  if(Math.abs(phi)<hw){const q=phi/hw;r-=R*P*hw*.62*Math.sqrt(Math.max(0,1-q*q));}
  r+=chip(s0*r,y,c0*r);
  return [s0*r,y,c0*r];
 };
 parts.push(grid(nu,ys.length-1,(i,j)=>shaftAt(thetas[i],ys[j]),true,(i,j,p)=>[(thetas[i]+Math.PI)/(2*Math.PI),p[1]/MARBLE_HEIGHT]));
 if(o.broken!==undefined){
  // Jagged break surface: polar cap whose height follows the break line.
  const K=10;
  parts.push(grid(nu,K,(i,j)=>{
   const th=thetas[i],edge=shaftAt(th,ybreakMax),f=1-j/K,x=edge[0]*f,z=edge[2]*f;
   const y=j===0?edge[1]:breakY(x,z)+(fbm(x*14,5,z*14,3)-.5)*.04;
   return [x,y,z];
  },true,(i,j,p)=>[p[0]*.3+.5,p[2]*.3+.5]));
  return finish(parts);
 }

 // Astragal ring under the capital.
 const astr:[number,number][]=[];for(let i=0;i<=10;i++){const a=-Math.PI/2+Math.PI*i/10;astr.push([Rt*1.02+R*.07*Math.cos(a),yt-R*.06+R*.07*Math.sin(a)]);}
 parts.push(lathe(astr,Math.round(96*det),(x,y,z)=>chip(x,y,z)*.5));

 // Capital: bell + two rows of acanthus leaves as a displaced cylinder grid.
 const y0=yt,Hb=Hc-abH,bell=(s:number)=>Rt*(1+.27*Math.pow(s,1.7));
 type Leaf={c:number;s0:number;s1:number;w:number;a:number};
 const leaves:Leaf[]=[];
 for(let k=0;k<8;k++){
  leaves.push({c:-Math.PI+(k+.5)*Math.PI/4,s0:-.02,s1:.44,w:.38,a:R*.36});
  leaves.push({c:-Math.PI+k*Math.PI/4,s0:.02,s1:.74,w:.33,a:R*.44});
 }
 const leafAt=(th:number,s:number)=>{
  let best=0,dy=0,rib=0;
  for(const L of leaves){
   const q=(s-L.s0)/(L.s1-L.s0);if(q<0||q>1)continue;
   let d=th-L.c;d-=Math.round(d/(2*Math.PI))*2*Math.PI;
   const lobes=1+.2*Math.sin(q*Math.PI*9+L.c*3)*Math.min(1,q*3);
   const wq=L.w*(.8+.45*q-.65*q*q*q)*lobes;
   const u=Math.abs(d)/Math.max(wq,1e-3);if(u>=1)continue;
   const curl=Math.max(0,(q-.7)/.3);
   const cup=Math.sqrt(1-u*u)*.8+.2*(1-u);
   const veins=1+.14*Math.sin(u*Math.PI*5-q*Math.PI*8)*(1-curl);
   const fingers=1+.18*Math.sin(d*60+q*9)*u;
   let ex=L.a*(.18+.82*Math.pow(q,1.25))*cup*veins*fingers+L.a*.3*curl*cup;
   ex+=L.a*.08*Math.exp(-(u*u)/.012)*(1-curl);
   if(ex>best){best=ex;dy=-curl*curl*R*.2*cup;rib=u;}
  }
  return {ex:best,dy,rib};
 };
 const NU=Math.round(256*det),NV=Math.round(84*det);
 parts.push(grid(NU,NV,(i,j)=>{
  const th=-Math.PI+2*Math.PI*i/NU,s=j/NV,l=leafAt(th,s);
  const sn=Math.sin(th),cs=Math.cos(th);
  let r=bell(s)+l.ex;const y=y0+s*Hb+l.dy;
  r+=(fbm(sn*r*7,y*7,cs*r*7,3)-.5)*.022*wear+(l.ex>0?(fbm(sn*r*30,y*30,cs*r*30,2)-.5)*.03:0);
  return [sn*r,y,cs*r];
 },true));
 // Bell lip under the abacus.
 const lip:[number,number][]=[];for(let i=0;i<=8;i++){const a=-Math.PI/2+Math.PI*i/8;lip.push([bell(1)+R*.03*Math.cos(a),y0+Hb-R*.04+R*.04*Math.sin(a)]);}
 parts.push(lathe(lip,Math.round(96*det)));

 // Abacus: two stacked concave-sided slabs with chamfered corners.
 const abacus=(hw:number,h:number,y:number,inset:number)=>{
  // Each side: chamfer start -> concave arc (control pulled in by 2*inset) -> chamfer end.
  const ch=hw*.16,s=new T.Shape(),C=[new T.Vector2(hw,hw),new T.Vector2(-hw,hw),new T.Vector2(-hw,-hw),new T.Vector2(hw,-hw)];
  for(let k=0;k<4;k++){
   const a=C[k],b=C[(k+1)%4],dir=b.clone().sub(a).normalize();
   const st=a.clone().addScaledVector(dir,ch),en=b.clone().addScaledVector(dir,-ch);
   const mid=a.clone().add(b).multiplyScalar(.5),ctl=mid.multiplyScalar(1-2*inset/hw);
   if(k===0)s.moveTo(st.x,st.y);else s.lineTo(st.x,st.y);
   s.quadraticCurveTo(ctl.x,ctl.y,en.x,en.y);
  }
  s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:h-.024,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:2,curveSegments:Math.round(16*det)});
  g.rotateX(-Math.PI/2).translate(0,y+.012,0);
  const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),yy=p.getY(i),z=p.getZ(i),d=chip(x,yy,z)*.7;p.setXYZ(i,x*(1+d/hw),yy,z*(1+d/hw));}
  g.computeVertexNormals();
  return indexed(withCylUv(g));
 };
 const yAb=y0+Hb,hwA=R*1.42;
 parts.push(abacus(hwA*.96,abH*.42,yAb,R*.2));
 parts.push(abacus(hwA,abH*.58,yAb+abH*.42,R*.22));

 // Corner volutes: stalks rising out of the upper leaves, curling outward and
 // down into a spiral under each abacus corner. Plus face helices + fleurons.
 const vol=(ang:number,reach:number,top:number,rho0:number,tube:number,startS:number,startOut:number,turns:number)=>{
  const sn=Math.sin(ang),cs=Math.cos(ang),out=(a:number,b:number)=>new T.Vector3(sn*a,b,cs*a);
  const cA=reach-rho0*.9,cB=top-rho0;
  const pts:T.Vector3[]=[];
  const sA=bell(startS)+startOut,sB=y0+startS*Hb;
  for(let i=0;i<=8;i++){const t=i/8,a=sA+(cA-sA)*t*t*.9,b=sB+(cB+rho0-sB)*Math.sin(t*Math.PI/2);pts.push(out(a,b));}
  for(let i=1;i<=28;i++){const t=i/28,phi=Math.PI/2-t*turns*2*Math.PI,rho=rho0*(1-.78*t);pts.push(out(cA+rho*Math.cos(phi),cB+rho*Math.sin(phi)));}
  const curve=new T.CatmullRomCurve3(pts,false,'centripetal');
  return taperedTube(curve,Math.round(48*det),t=>tube*(1-.55*t)*(t<.05?.8+t*4:1),Math.max(6,Math.round(10*det)));
 };
 for(let k=0;k<4;k++){
  const ang=Math.PI/4+k*Math.PI/2;
  parts.push(vol(ang,hwA*1.34,yAb-.005,R*.26,R*.11,.52,R*.18,1.0));
  for(const sgn of [-1,1]){
   const a2=k*Math.PI/2+sgn*.2;
   parts.push(vol(a2,bell(1)+R*.12,yAb-.01,R*.13,R*.065,.62,R*.12,.95));
  }
  const fl=new T.IcosahedronGeometry(R*.16,Math.max(1,Math.round(2*det)));
  {const p=fl.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),pet=1+.25*Math.cos(Math.atan2(y,x)*5);p.setXYZ(i,x*pet,y*pet,z*.55+(fbm(x*30,y*30,z*30,2)-.5)*.01);}}
  fl.translate(0,0,hwA-R*.22+R*.1).rotateY(k*Math.PI/2).translate(0,yAb+abH*.65,0);
  fl.computeVertexNormals();
  parts.push(indexed(withCylUv(fl)));
 }
 return finish(parts);
}

function finish(parts:T.BufferGeometry[]){
 const g=mergeGeometries(parts.map(p=>{const q=p.index?p:mergeVertices(p,1e-5);return q;}),false)!;
 g.computeBoundingSphere();g.computeBoundingBox();
 return g;
}

/** Marble map + bump for the columns: ivory stone with faint warm veining,
 * grey-brown rain streaks under the capital, a tide mark at the waterline
 * (`waterline` = height of the sea surface above the column base) and sparse
 * ochre lichen. Periodic around u. */
export function marbleTextures(seed:number,o:{waterline:number;tint?:[number,number,number];w?:number;h?:number}){
 const W=o.w??512,H=o.h??2048,{fbm,noise}=makeNoise(seed),Rc=.34;
 const col=new Uint8ClampedArray(W*H*4),bump=new Uint8ClampedArray(W*H*4);
 const tint=o.tint??[1,1,1];
 const cosT=new Float32Array(W),sinT=new Float32Array(W);
 for(let i=0;i<W;i++){const a=2*Math.PI*i/W;cosT[i]=Math.cos(a)*Rc;sinT[i]=Math.sin(a)*Rc;}
 const r=rng(seed+5);
 for(let j=0;j<H;j++){
  const y=(1-j/(H-1))*MARBLE_HEIGHT;
  const capital=Math.min(1,Math.max(0,(y-4.2)/2.6));
  const tide=Math.exp(-Math.pow((y-o.waterline-.12)/.22,2));
  const under=y<o.waterline?1:0;
  for(let i=0;i<W;i++){
   const X=cosT[i],Z=sinT[i];
   const n1=fbm(X*1.6,y*.7,Z*1.6,4);
   const vein=Math.pow(1-Math.abs(Math.sin((y*.55+X*1.4+Z*.6+n1*5.5)*Math.PI)),26);
   const vein2=Math.pow(1-Math.abs(Math.sin((y*.9-X*1.1+n1*8+3.1)*Math.PI)),40);
   const cloud=fbm(X*5,y*2.5,Z*5,4);
   const streakN=fbm(X*14,y*.18,Z*14,3);
   const streak=Math.max(0,streakN-.42)*2.4*(.35+.65*capital)*(.6+.4*fbm(X*3,y*.6,Z*3,2));
   const grime=fbm(X*3.5+11,y*1.6,Z*3.5,4);
   const lich=Math.max(0,fbm(X*6+31,y*3,Z*6,4)-.7)*4;
   let R0=.95,G0=.9,B0=.85;
   const v=1-.07*(cloud-.5)*2;R0*=v;G0*=v;B0*=v;
   const vs=.28*vein+.16*vein2;R0-=vs*.32;G0-=vs*.36;B0-=vs*.36;
   const s=Math.min(1,streak*.6+Math.max(0,grime-.55)*1.1);R0-=s*.3;G0-=s*.34;B0-=s*.36;
   const td=tide*(.45+.4*grime);R0-=td*.3;G0-=td*.3;B0-=td*.34;
   if(under){R0*=.86;G0*=.9;B0*=.84;}
   if(lich>0){const l=Math.min(1,lich)*.6;R0+=(.84-R0)*l;G0+=(.68-G0)*l;B0+=(.42-B0)*l;}
   const k=(j*W+i)*4;
   col[k]=255*Math.min(1,R0*tint[0]);col[k+1]=255*Math.min(1,G0*tint[1]);col[k+2]=255*Math.min(1,B0*tint[2]);col[k+3]=255;
   const pit=noise(X*90,y*90,Z*90);
   const b=.6+.25*(cloud-.5)-.25*Math.max(0,pit-.72)*4-.12*Math.max(0,grime-.55)-.1*vein;
   bump[k]=bump[k+1]=bump[k+2]=255*Math.min(1,Math.max(0,b));bump[k+3]=255;
  }
 }
 // A few chips and pock marks.
 for(let n=0;n<1400;n++){
  const i=Math.floor(r()*W),j=Math.floor(r()*H),rad=1+r()*3;
  for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){if(dx*dx+dy*dy>rad*rad)continue;const k=(((j+dy+H)%H)*W+((i+dx+W)%W))*4;bump[k]=bump[k+1]=bump[k+2]=bump[k]*.55;col[k]*=.93;col[k+1]*=.92;col[k+2]*=.92;}
 }
 const map=canvasTexture(W,H,g=>{g.putImageData(new ImageData(col,W,H),0,0);});
 const bmp=canvasTexture(W,H,g=>{g.putImageData(new ImageData(bump,W,H),0,0);},{srgb:false});
 for(const t of [map,bmp]){t.wrapS=T.RepeatWrapping;t.wrapT=T.ClampToEdgeWrapping;}
 return {map,bump:bmp};
}
