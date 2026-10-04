import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Card foliage: crowns built from many small textured leaf cards (alpha-cut
 * leaf clusters painted procedurally into one atlas) instead of solid
 * low-poly blobs. Card normals point out from the crown centre so a crown
 * lights as a soft volume with a lit side and a shaded side, the way real
 * canopy reads from a distance. Unit-height geometry; instances scale it.
 */
export type FoliageCell='broadleaf'|'needle'|'frond'|'scrub';
const CELLS:Record<FoliageCell,[number,number]>={broadleaf:[0,0],needle:[1,0],frond:[0,1],scrub:[1,1]};

function rnd(seed:number){return()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};}

/** 1024x1024 atlas: four 512 cells of alpha-cut foliage painted on a canvas. */
export function foliageAtlas(){
 const S=512,c=document.createElement('canvas');c.width=c.height=S*2;const g=c.getContext('2d')!;
 const r=rnd(7);
 const leaf=(x:number,y:number,len:number,wid:number,ang:number,col:string)=>{
  g.save();g.translate(x,y);g.rotate(ang);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.5,-wid,len,0);g.quadraticCurveTo(len*.5,wid,0,0);g.fillStyle=col;g.fill();
  g.strokeStyle='rgba(20,40,10,.12)';g.lineWidth=.6;g.beginPath();g.moveTo(0,0);g.lineTo(len*.9,0);g.stroke();g.restore();
 };
 // Leaf greens (sRGB): yellow-green highlights to deep green, bright enough after linearisation.
 const shade=(l:number)=>{const k=Math.round((.5+.5*l)*255);return `rgb(${Math.round(k*(.55+.15*l))},${k},${Math.round(k*(.32+.1*l))})`;};
 // Broadleaf cluster: hundreds of leaves in a rounded clump, darker inside.
 {const [ox,oy]=[0,0];for(let i=0;i<900;i++){const a=r()*Math.PI*2,d=Math.sqrt(r())*S*.43,x=ox+S/2+Math.cos(a)*d,y=oy+S/2+Math.sin(a)*d*.9;
  leaf(x,y,22+r()*14,9+r()*5,r()*Math.PI*2,shade(.5+.35*(1-d/(S*.43))+.15*r()));}}
 // Needle plume (ironwood): drooping strands of fine needles.
 {const ox=S,oy=0;for(let s=0;s<140;s++){let x=ox+S/2+(r()-.5)*S*.6,y=oy+S*.12+r()*S*.2,ang=Math.PI/2+(r()-.5)*.9;
  g.strokeStyle=`rgba(${105+r()*40|0},${130+r()*40|0},${85+r()*30|0},${.8+r()*.2})`;g.lineWidth=1.6+r()*1.6;g.beginPath();g.moveTo(x,y);
  for(let k=0;k<18;k++){ang+=(r()-.45)*.15;x+=Math.cos(ang)*12;y+=Math.sin(ang)*12;g.lineTo(x,y);if(y>oy+S*.95)break;}g.stroke();}}
 // Palm frond: a rachis with long leaflets both sides, tips drooping (along +x).
 {const ox=0,oy=S;for(let i=0;i<70;i++){const t=i/70,x=ox+16+t*(S-40),y=oy+S/2,len=(S*.42)*Math.sin((t*.9+.08)*Math.PI);
  for(const side of [-1,1])leaf(x,y,len,4.5,side*(1.05-.25*t)+(r()-.5)*.08,shade(.38+.3*r()+.12*(1-t)));}
  g.strokeStyle='rgb(150,140,90)';g.lineWidth=5;g.beginPath();g.moveTo(ox+10,oy+S/2);g.lineTo(ox+S-20,oy+S/2);g.stroke();}
 // Scrub: small grey-green leaves in a loose ball.
 {const ox=S,oy=S;for(let i=0;i<1200;i++){const a=r()*Math.PI*2,d=Math.sqrt(r())*S*.44,x=ox+S/2+Math.cos(a)*d,y=oy+S/2+Math.sin(a)*d;
  const k=(.45+.45*r())*255|0;leaf(x,y,9+r()*8,3+r()*2,r()*Math.PI*2,`rgb(${k*.78|0},${k*.86|0},${k*.6|0})`);}}
 // Solid white swatch (uv ~.488) for trunks and nuts, tinted by vertex colour.
 g.fillStyle='#fff';g.fillRect(S-26,S-26,22,22);
 const t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;
 return t;
}

/** Cards scattered through an ellipsoid crown; normals from the crown centre for soft volume lighting. */
function crownCards(cell:FoliageCell,cx:number,cy:number,cz:number,rx:number,ry:number,count:number,size:number,seed:number,droop=0){
 const r=rnd(seed),pos:number[]=[],nor:number[]=[],uv:number[]=[],col:number[]=[],idx:number[]=[];
 const [cu,cv]=CELLS[cell];
 for(let i=0;i<count;i++){
  // Points biased to the crown's surface (where leaves catch light).
  const u=r()*Math.PI*2,v=Math.acos(2*r()-1),k=Math.cbrt(.35+.65*r());
  const px=cx+Math.sin(v)*Math.cos(u)*rx*k,py=cy+Math.cos(v)*ry*k-droop*Math.max(0,Math.sin(v)*Math.cos(u))*0,pz=cz+Math.sin(v)*Math.sin(u)*rx*k;
  const n=new THREE.Vector3((px-cx)/rx,(py-cy)/ry+.35,(pz-cz)/rx).normalize();
  // Card orientation: random, tilted so cards are not edge-on to everything.
  const a=r()*Math.PI,b=(r()-.5)*1.2,s=size*(.7+.6*r());
  const ax=new THREE.Vector3(Math.cos(a),b,Math.sin(a)).normalize(),ay=new THREE.Vector3(0,1,0).cross(ax).normalize().add(new THREE.Vector3(0,.6,0)).normalize();
  // Volume: outer, upward-facing leaves catch light; the crown's core and underside sit in shade.
  const base=pos.length/3,shade=(.5+.42*k*k)*(.72+.4*Math.max(0,n.y));
  for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   pos.push(px+ax.x*sx*s/2+ay.x*sy*s/2,py+ax.y*sx*s/2+ay.y*sy*s/2-(droop*(sy<0?s*.3:0)),pz+ax.z*sx*s/2+ay.z*sy*s/2);
   nor.push(n.x,n.y,n.z);uv.push((cu+(sx+1)/2)*.5,(cv+(1-sy)/2)*.5);col.push(shade,shade,shade);
  }
  idx.push(base,base+1,base+2,base,base+2,base+3);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);return g;
}
/** A bark-coloured trunk: uv on the atlas's white swatch, coloured by vertex colour. */
function trunk(h:number,r0:number,r1:number,lean:number,color:number){
 const g=new THREE.CylinderGeometry(r1,r0,h,6,4,true).translate(0,h/2,0);const p=g.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i)/h;p.setX(i,p.getX(i)+lean*y*y);}
 g.computeVertexNormals();
 const c=new THREE.Color(color),col=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)c.toArray(col,i*3);g.setAttribute('color',new THREE.BufferAttribute(col,3));
 const uv=new Float32Array(p.count*2).fill(.488);g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 return g;
}
const merge=(parts:THREE.BufferGeometry[])=>{const g=mergeGeometries(parts.map(p=>p.index?p.toNonIndexed():p))!;parts.forEach(p=>p.dispose());return g;};

/** Unit-height card trees. Width ~ crown diameter / height. */
export function cardTree(kind:'broadleaf'|'monkeypod'|'sycamore'|'ironwood'|'shrub'|'scrub'|'naupaka'|'norfolk',seed=1):THREE.BufferGeometry{
 // Norfolk Island pine: a straight trunk carrying flat, evenly spaced tiers of needles, widest
 // a third of the way up, the top a narrow spire.
 if(kind==='norfolk'){const parts:THREE.BufferGeometry[]=[trunk(.97,.018,.006,0,0x6a5444)];
  for(let k=0;k<11;k++){const t=k/10,y=.2+t*.76,r=.03+.2*Math.sin(Math.min(1,(1-t)*1.35)*Math.PI*.5)*(1-t*.55);parts.push(crownCards('needle',0,y,0,r,.022+.01*(1-t),Math.round(10+40*r),.1+.12*r,seed+k*7,1));}
  return merge(parts);}
 if(kind==='monkeypod')return merge([trunk(.45,.035,.02,.02,0x4a3c30),crownCards('broadleaf',0,.62,0,.85,.22,60,.55,seed),crownCards('broadleaf',.3,.55,.2,.45,.16,18,.45,seed+5)]);
 if(kind==='broadleaf')return merge([trunk(.5,.03,.018,.04,0x4e4032),crownCards('broadleaf',0,.66,0,.42,.32,50,.46,seed)]);
 if(kind==='sycamore')return merge([trunk(.55,.03,.015,.06,0xb8ad98),crownCards('broadleaf',.04,.66,0,.36,.34,44,.42,seed),crownCards('broadleaf',-.12,.52,.1,.22,.18,14,.34,seed+3)]);
 if(kind==='ironwood'){
  const parts:THREE.BufferGeometry[]=[trunk(.85,.02,.009,.07,0x5a4a3c)];
  for(let k=0;k<6;k++){const y=.35+k*.11,x=(k%2?-1:1)*.06+.07*(k/6);parts.push(crownCards('needle',x,y,(k%3-1)*.05,.12-.01*k,.12,16,.22,seed+k,1));}
  return merge(parts);
 }
 if(kind==='naupaka')return crownCards('broadleaf',0,.35,0,.6,.35,28,.42,seed);
 if(kind==='scrub')return crownCards('scrub',0,.42,0,.5,.42,20,.5,seed);
 return crownCards('scrub',0,.45,0,.48,.45,22,.48,seed);
}

/** Coconut palm: curved ringed trunk, arching textured fronds, nuts. Unit height. */
export function cardPalm(seed=1){
 const r=rnd(seed),parts:THREE.BufferGeometry[]=[];
 const lean=.12+.12*r(),bend=(y:number)=>lean*y*y;
 const t=new THREE.CylinderGeometry(.016,.026,.92,7,10,true).translate(0,.46,0);const p=t.attributes.position,tc=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const y=p.getY(i);p.setX(i,p.getX(i)+bend(y));const ring=.8+.2*Math.round((Math.sin(y*160)+1)/2);tc.set([.5*ring,.45*ring,.38*ring],i*3);}
 t.setAttribute('color',new THREE.BufferAttribute(tc,3));t.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(p.count*2).fill(.488),2));t.computeVertexNormals();parts.push(t);
 const top=new THREE.Vector3(bend(.92),.92,0);
 const fronds=11+(r()*3|0);
 for(let f=0;f<fronds;f++){
  const az=f/fronds*Math.PI*2+r()*.3,len=.3+.08*r(),up=.35-.5*(f%3)/2,dir=new THREE.Vector3(Math.cos(az),0,Math.sin(az));
  const side=new THREE.Vector3(-dir.z,0,dir.x),pos:number[]=[],uv:number[]=[],nor:number[]=[],col:number[]=[],idx:number[]=[];const N=8,w=.11;
  for(let i=0;i<=N;i++){const s=i/N,c=top.clone().addScaledVector(dir,len*s).add(new THREE.Vector3(0,len*(up*s-.9*s*s),0));
   for(const sd of [-1,1]){const q=c.clone().addScaledVector(side,sd*w*Math.sin(Math.min(1,s*1.2+.15)*Math.PI*.9));pos.push(q.x,q.y-.02*Math.abs(sd)*s,q.z);uv.push((0+s)*.5,(1+(sd<0?0:1))*.5);nor.push(0,1,0);const k=.8+.25*r();col.push(k,k,k);}
   if(i<N){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);parts.push(g);
 }
 for(let i=0;i<4;i++){const s=new THREE.SphereGeometry(.018,5,4).translate(top.x+Math.cos(i*1.6)*.02,top.y-.025,top.z+Math.sin(i*1.6)*.02);const c=new Float32Array(s.attributes.position.count*3);for(let k=0;k<c.length;k+=3)c.set([.45,.38,.18],k);s.setAttribute('color',new THREE.BufferAttribute(c,3));s.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(s.attributes.position.count*2).fill(.488),2));parts.push(s);}
 return merge(parts);
}

/** Shared material for card foliage. */
export function foliageMaterial(atlas:THREE.Texture,toon=false):THREE.Material{
 const opts={map:atlas,vertexColors:true,alphaTest:.42,side:THREE.DoubleSide,alphaToCoverage:true} as const;
 const m=toon?new THREE.MeshToonMaterial(opts):new THREE.MeshStandardMaterial({...opts,roughness:.82,metalness:0});
 // Distant cards: mip levels average leaf alpha away and crowns vanish. Rescale
 // alpha around the cut by its screen-space rate (sharp, coverage-preserving edges)
 // and keep far, small leaves at least half covered.
 const prev=m.onBeforeCompile;
 m.onBeforeCompile=(shader,r)=>{prev.call(m,shader,r);shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
  float fa=diffuseColor.a*(1.+3.*clamp(fwidth(vMapUv.x)*256.-.5,0.,1.));
  diffuseColor.a=clamp((fa-.42)/max(fwidth(fa),1e-4)+.5,0.,1.);
  if(diffuseColor.a<.02)discard;`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.22; // light through the leaves');};
 m.customProgramCacheKey=()=>'card-foliage-v1'+(toon?'-toon':'');
 return m;
}

/**
 * Realistic coconut palm (unit height): a gently curved, ringed grey trunk
 * swelling at the base, and ~18 arching fronds, each a rachis carrying
 * dozens of narrow drooping leaflets (green to yellow-green, older lower
 * fronds browner), plus a coconut cluster. Vertex-coloured; two geometries
 * so the trunk and fronds get their own materials.
 */
export function realPalm(seed=1){
 const r=rnd(seed),lean=.1+.14*r(),bend=(y:number)=>lean*y*y+.03*Math.sin(y*4);
 // Trunk: rings every ~3% of the height, wider at the base.
 const N=48,S=10,tp:number[]=[],tc:number[]=[],ti:number[]=[];
 for(let j=0;j<=N;j++){const y=.93*j/N,rad=.017+.012*Math.exp(-y*14),ring=.84+.16*(Math.sin(j*Math.PI*.5)>0?1:0)+.05*r();
  for(let i=0;i<=S;i++){const a=i/S*Math.PI*2;tp.push(bend(y)+Math.cos(a)*rad,y,Math.sin(a)*rad);const g=.47*ring;tc.push(g*1.05,g,g*.9);}}
 for(let j=0;j<N;j++)for(let i=0;i<S;i++){const a=j*(S+1)+i,b=a+S+1;ti.push(a,b,a+1,a+1,b,b+1);}
 const trunk=new THREE.BufferGeometry();trunk.setAttribute('position',new THREE.Float32BufferAttribute(tp,3));trunk.setAttribute('color',new THREE.Float32BufferAttribute(tc,3));trunk.setIndex(ti);trunk.computeVertexNormals();
 const top=new THREE.Vector3(bend(.93),.93,0),fp:number[]=[],fc:number[]=[];
 const leafCol=(t:number,old:number)=>{const c=new THREE.Color().setHSL(.27-.08*old+.02*r(),.5-.15*old,.17+.08*t+.05*r());return c;};
 const fronds=16+(r()*4|0);
 for(let f=0;f<fronds;f++){
  const tier=f%3,az=f/fronds*Math.PI*2+r()*.25,len=.32+.06*r()-.03*tier,rise=.28-.22*tier,old=tier===2?r()*.7:0;
  const d=new THREE.Vector3(Math.cos(az),0,Math.sin(az)),side=new THREE.Vector3(-d.z,0,d.x);
  const at=(s:number)=>top.clone().addScaledVector(d,len*s).add(new THREE.Vector3(0,len*(rise*s-(.9+.4*tier)*s*s),0));
  const M=34;
  for(let k=1;k<M;k++){const s=k/M,p=at(s),tan=at(Math.min(1,s+.02)).sub(p).normalize();
   const L=.11*Math.sin(Math.min(1,s*1.1+.05)*Math.PI)*(.85+.3*r());
   for(const sd of [-1,1]){
    // A leaflet: a thin quad angled forward and drooping from the rachis.
    const dir=side.clone().multiplyScalar(sd).addScaledVector(tan,.45).add(new THREE.Vector3(0,-.55-.3*s,0)).normalize();
    const w=new THREE.Vector3().crossVectors(dir,tan).normalize().multiplyScalar(.0085);
    const e=p.clone().addScaledVector(dir,L);
    const c=leafCol(.5+.5*(1-s),old);
    for(const v of [p.clone().add(w),p.clone().sub(w),e.clone().sub(w.clone().multiplyScalar(.3)),p.clone().add(w),e.clone().sub(w.clone().multiplyScalar(.3)),e.clone().add(w.clone().multiplyScalar(.3))]){fp.push(v.x,v.y,v.z);fc.push(c.r,c.g,c.b);}
   }
  }
  // The rachis itself, a thin strip.
  for(let k=0;k<M;k++){const a=at(k/M),b=at((k+1)/M),w=side.clone().multiplyScalar(.004);for(const v of [a.clone().add(w),a.clone().sub(w),b.clone().sub(w),a.clone().add(w),b.clone().sub(w),b.clone().add(w)]){fp.push(v.x,v.y,v.z);fc.push(.55,.52,.3);}}
 }
 for(let i=0;i<5;i++){const s=new THREE.IcosahedronGeometry(.016,1).translate(top.x+Math.cos(i*1.3)*.022,top.y-.03-.008*(i%2),top.z+Math.sin(i*1.3)*.022).toNonIndexed();const p=s.attributes.position;for(let k=0;k<p.count;k++){fp.push(p.getX(k),p.getY(k),p.getZ(k));fc.push(.42,.36,.14);}}
 const fronds_=new THREE.BufferGeometry();fronds_.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));fronds_.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));fronds_.computeVertexNormals();
 // Degenerate slivers give zero normals, which shade as NaN and poison the wave's refraction blur.
 {const n=fronds_.attributes.normal;for(let i=0;i<n.count;i++)if(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))<.5)n.setXYZ(i,0,1,0);}
 return {trunk,fronds:fronds_};
}
