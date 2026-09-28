import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const smooth=T.MathUtils.smoothstep;
export const beachEdge=(z:number)=>{const d=Math.max(-35,Math.min(100,-z));return z>0?-3-.15*z-.003*z*z:-3+.40*d-.008*d*d;};
const noise=(x:number,z:number)=>Math.sin(x*1.3+z*.73)*Math.cos(z*.91-x*.38);
const plots=[{x:-20.5,z:-18,y:6.8,w:9.3,d:6.5,h:4.1},{x:-31,z:-34,y:18,w:8.5,d:7,h:5.0},{x:-15.8,z:-6,y:1.7,w:6.4,d:5,h:2.6}];
export function beachBed(x:number,z:number){
 const inland=beachEdge(z)-x;
 if(inland<0)return .025-Math.min(38,-inland*.038+Math.max(0,-inland-32)*.15);
 let h=.025+Math.min(.6,inland*.025);
 // Three steep limestone escarpments, with ledges rather than a sand dune.
 const oldEdge=-8+.4*Math.max(-35,Math.min(100,-z))-.008*Math.max(-35,Math.min(100,-z))**2;
 const ridge=oldEdge-x+1.2*noise(z*.31,x*.12);
 h+=smooth(ridge,5.3,7.4)*smooth(-z,3,12)*5.2;
 h+=smooth(ridge,11.3,13.0)*smooth(-z,10,24)*7.4;
 h+=smooth(ridge,18.0,20.2)*smooth(-z,18,31)*9.0;
 h+=smooth(ridge,26,28)*smooth(-z,17,31)*10.;
 h+=smooth(h,4,18)*(.8*noise(x*.43,z*.31)+.35*noise(x*1.4,z*.8));
 for(const p of plots){const edge=Math.max(Math.abs(x-p.x)/(p.w*.54),Math.abs(z-p.z)/(p.d*.56));const f=1-smooth(edge,.93,1.55);h=T.MathUtils.lerp(h,p.y,f);}
 return h;
}
/** All structures, cliffs, palms and shore contacts are world-space geometry.
 * Only the sky uses a painted texture; the beach is never a background plate. */
export function createBeachStageEnvironment(){
 const root=new T.Group();root.name='Ill v2 · sculpted beach environment';
 const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),maps=new Set<T.Texture>();const batches=new Map<T.Material,T.BufferGeometry[]>();const palette=new Map<number,T.MeshStandardMaterial>();
 const crowns:T.Group[]=[];let seed=2717;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
 function texture(paint:(c:CanvasRenderingContext2D)=>void){const c=document.createElement('canvas');c.width=c.height=512;paint(c.getContext('2d')!);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;maps.add(t);return t;}
 const wood=texture(c=>{c.fillStyle='#806052';c.fillRect(0,0,512,512);for(let i=0;i<320;i++){c.strokeStyle=i%2?'#38282766':'#c4a58c66';c.lineWidth=1+random()*2;c.beginPath();const x=random()*512;for(let y=0;y<=512;y+=16){const px=x+Math.sin(y*.019+i)*3;y?c.lineTo(px,y):c.moveTo(px,y);}c.stroke();}for(let i=0;i<8;i++){c.fillStyle='#483524';c.fillRect(i*64,0,2,512);}});
 // Aligned rounded shingles: dark side joints, raised faces and a shadow beneath each overlap.
 const tileCanvas=document.createElement('canvas');tileCanvas.width=tileCanvas.height=1024;
 const heightCanvas=document.createElement('canvas');heightCanvas.width=heightCanvas.height=1024;
 const tilePaint=tileCanvas.getContext('2d')!,heightPaint=heightCanvas.getContext('2d')!;
 tilePaint.fillStyle='#47373e';tilePaint.fillRect(0,0,1024,1024);heightPaint.fillStyle='#292929';heightPaint.fillRect(0,0,1024,1024);
 const tileColors=['#d4a4a0','#deb4aa','#cd9998','#e3b9ad','#d8aaa6'];
 const tilePath=(c:CanvasRenderingContext2D,x:number,y:number)=>{c.beginPath();c.moveTo(x+8,y+5);c.lineTo(x+119,y+5);c.lineTo(x+119,y+105);c.quadraticCurveTo(x+117,y+120,x+99,y+121);c.lineTo(x+26,y+121);c.quadraticCurveTo(x+8,y+119,x+8,y+104);c.closePath();};
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const x=col*128,y=row*128,color=tileColors[(col*7+row*3)%tileColors.length];
  tilePaint.fillStyle='#3e303b';tilePaint.fillRect(x+3,y+7,122,121);
  tilePath(tilePaint,x,y);const face=tilePaint.createLinearGradient(x+8,0,x+120,0);face.addColorStop(0,'#977c83');face.addColorStop(.12,color);face.addColorStop(.68,color);face.addColorStop(.94,'#b7868b');face.addColorStop(1,'#6e555e');tilePaint.fillStyle=face;tilePaint.fill();
  tilePaint.save();tilePaint.clip();
  const overlap=tilePaint.createLinearGradient(0,y+5,0,y+34);overlap.addColorStop(0,'#665061aa');overlap.addColorStop(1,'#66506100');tilePaint.fillStyle=overlap;tilePaint.fillRect(x,y,128,35);
  tilePaint.strokeStyle='#f5d1b9b0';tilePaint.lineWidth=3;tilePaint.beginPath();tilePaint.moveTo(x+20,y+112);tilePaint.quadraticCurveTo(x+65,y+120,x+108,y+113);tilePaint.stroke();
  // Soft mineral mottling, confined within the tile rather than noisy pixel speckles.
  for(let k=0;k<7;k++){tilePaint.fillStyle=k%2?'#fce0c317':'#64465714';tilePaint.beginPath();tilePaint.ellipse(x+20+(k*37+row*19+col*13)%83,y+25+(k*29+col*11)%75,9+k%4,3+k%3,.2*k,0,Math.PI*2);tilePaint.fill();}
  tilePaint.restore();tilePath(heightPaint,x,y);const relief=heightPaint.createLinearGradient(x+8,0,x+119,0);relief.addColorStop(0,'#666666');relief.addColorStop(.18,'#dedede');relief.addColorStop(.70,'#eeeeee');relief.addColorStop(1,'#777777');heightPaint.fillStyle=relief;heightPaint.fill();heightPaint.fillStyle='#777777';heightPaint.fillRect(x+8,y+5,111,7);
 }
 const tiles=new T.CanvasTexture(tileCanvas),tileHeight=new T.CanvasTexture(heightCanvas);tiles.colorSpace=T.SRGBColorSpace;
 for(const map of [tiles,tileHeight]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;maps.add(map);}
 // Preserve the established scenery scatter when replacing the old 64 random tile colours.
 for(let i=0;i<64;i++)random();
 const sand=texture(c=>{c.fillStyle='#eed6a1';c.fillRect(0,0,512,512);for(let i=0;i<15000;i++){c.fillStyle=i%3?'#a8865829':'#fff3ca88';c.fillRect(random()*512,random()*512,1+random()*2,1+random()*2);}});sand.repeat.set(32,32);
 const woodMat=new T.MeshStandardMaterial({map:wood,color:0xf0e7e0,roughness:.83});mats.add(woodMat);
 const roofMat=new T.MeshStandardMaterial({map:tiles,color:0xffffff,emissiveMap:tiles,emissive:0xffffff,emissiveIntensity:.12,roughness:.79,bumpMap:tileHeight,bumpScale:.085,side:T.DoubleSide});mats.add(roofMat);
 const limestone=new T.TextureLoader().load('/assets/beach-stage/limestone.png');limestone.colorSpace=T.SRGBColorSpace;limestone.wrapS=limestone.wrapT=T.RepeatWrapping;limestone.anisotropy=8;maps.add(limestone);
 // World-space limestone strata and pitting; vertical faces retain their detail.
 const groundMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1});mats.add(groundMat);
 groundMat.onBeforeCompile=shader=>{
  shader.uniforms.limestone={value:limestone};
  shader.vertexShader='varying vec3 rockNormal;varying vec3 rockPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrockPosition=position;rockNormal=normal;');
  shader.fragmentShader='uniform sampler2D limestone;varying vec3 rockNormal;varying vec3 rockPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 q=rockPosition;
   float coarse=sin(q.x*1.9+sin(q.z*1.3))*sin(q.y*2.6+q.z*.9);
   float grit=sin(q.x*39.+q.y*21.)*sin(q.z*43.-q.y*33.);
   float strata=pow(.5+.5*sin(q.y*6.8+sin(q.x*.8+q.z*.5)*.7),10.);
   float crack=pow(.5+.5*sin(q.x*3.7+q.z*4.3+sin(q.y*.65)),26.);
   float rock=smoothstep(2.,4.5,q.y);
   vec3 weights=pow(abs(normalize(rockNormal)),vec3(4.));weights/=max(.001,weights.x+weights.y+weights.z);
   vec3 stone=texture2D(limestone,q.zy*.13).rgb*weights.x+texture2D(limestone,q.xz*.13).rgb*weights.y+texture2D(limestone,q.xy*.13).rgb*weights.z;
   stone*=.93+coarse*.075-strata*.055;
   diffuseColor.rgb*=mix(vec3(1.15,1.015,.73)*(1.+grit*.035+.025*sin(q.x*2.1+q.z*3.+sin(q.z*.9))),stone*(1.+grit*.08),rock);
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float relief=sin(rockPosition.y*6.8+sin(rockPosition.x*.8+rockPosition.z*.5)*.7)*.035+sin(rockPosition.x*17.+rockPosition.z*19.)*.014;
   normal=normalize(normal+vec3(dFdx(relief),dFdy(relief),0.)*smoothstep(2.,4.,rockPosition.y));
  `);
 };

 function mat(c:number){if(!palette.has(c)){const m=new T.MeshStandardMaterial({color:c,roughness:.83});mats.add(m);palette.set(c,m);}return palette.get(c)!;}
 function add(g:T.BufferGeometry,m:T.Material|number,p:number[]=[0,0,0],r?:T.Euler){
  // Canonical attributes keep hand-built gables and indexed sculpted meshes batch-compatible.
  if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
  if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  if(!g.attributes.color)g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));
if(r)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(r));g.translate(p[0],p[1],p[2]);const material=typeof m==='number'?mat(m):m;if(!batches.has(material))batches.set(material,[]);batches.get(material)!.push(g);}
 const box=(s:number[],p:number[],m:number|T.Material=woodMat)=>add(new T.BoxGeometry(s[0],s[1],s[2]),m,p);
 function rod(a:number[],b:number[],r:number,m:T.Material|number=woodMat){const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av),g=new T.CylinderGeometry(r*.85,r,d.length(),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));add(g,m,av.add(bv).multiplyScalar(.5).toArray());}
 function object(g:T.BufferGeometry,m:T.Material,parent=root){geos.add(g);mats.add(m);const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 // Continuous sculpted limestone and sand. Fine irregularity catches the light.
 const terrain=new T.PlaneGeometry(230,270,460,540);terrain.rotateX(-Math.PI/2);terrain.translate(-45,0,-60);const a=terrain.attributes.position,colors:number[]=[];
 for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),h=beachBed(x,z);a.setY(i,h+(h>2?noise(x*2,z*2)*.14+noise(x*5,z*5)*.045:Math.min(1,Math.max(0,(beachEdge(z)-x-1)/3))*.012*noise(x*1.7,z*2.1)));const inland=beachEdge(z)-x,high=smooth(h,2,9),c=new T.Color(0xffffff).lerp(new T.Color(0xc2b99a),high*.7);c.multiplyScalar(.95+.05*noise(x,z));if(inland<.4)c.multiplyScalar(.74);colors.push(c.r,c.g,c.b);}
 terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();object(terrain,groundMat).name='Sculpted cliff and curved sand beach';
 // Angular eroded buttresses embedded into the escarpments.
 for(let i=0;i<110;i++){
  const z=-8-random()*52,x=beachEdge(z)-6-random()*21,h=beachBed(x,z);
  if(h<3||plots.some(p=>Math.abs(x-p.x)<p.w*.65&&Math.abs(z-p.z)<p.d*.75))continue;
  const g=new T.IcosahedronGeometry(1,2),v=g.attributes.position;
  for(let j=0;j<v.count;j++){const px=v.getX(j),py=v.getY(j),pz=v.getZ(j),r=1+.16*noise(px*4+pz,py*5);v.setXYZ(j,px*r,py*r,pz*r);}
  g.scale(.7+random()*1.2,1.6+random()*2.5,.7+random()*1.2);g.translate(x,h-1.45,z);g.setAttribute('color',new T.Float32BufferAttribute(Array(g.attributes.position.count*3).fill(1),3));g.computeVertexNormals();add(g,groundMat);
 }

 function roof(x:number,y:number,z:number,w:number,d:number,height:number){
  for(const side of [-1,1]){const vertices:number[]=[],uv:number[]=[],indices:number[]=[];const nx=36,ny=15;
   for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){const f=j/ny,u=i/nx,edge=Math.pow(Math.abs(u-.5)*2,8);vertices.push(x+(u-.5)*(w+1.5),y+height*(1-f)+.38*f*f+.40*edge*f,z+side*f*(d*.5+.9));uv.push(u*w*.23,f*d*.19);if(i<nx&&j<ny){const q=i*(ny+1)+j;indices.push(q,q+ny+1,q+1,q+1,q+ny+1,q+ny+2);}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();add(g,roofMat);
   for(const ex of [-1,1])rod([x+ex*(w*.5+.8),y+.42,z+side*(d*.5+.9)],[x+ex*(w*.5+.8),y+height,z],.11,0x594337);
   rod([x-w*.5-.85,y+.42,z+side*(d*.5+.9)],[x+w*.5+.85,y+.42,z+side*(d*.5+.9)],.095,0x735344);
  }
  rod([x-w*.5-.7,y+height+.05,z],[x+w*.5+.7,y+height+.05,z],.13,0x694940);
 }
 function lodge(p:typeof plots[number]){
  const{x,y,z,w,d,h}=p,front=z+d*.5,deck=front+1.65;
  // Separate walls and recessed interior: the verandah is a real shaded volume.
  box([w+.6,.28,d+2.8],[x,y+.12,z+.95],0x674337);
  box([w,.16,d+2.3],[x,y+.30,z+.85],woodMat);
  box([w,h,.16],[x,y+h*.5+.3,z-d*.38],0x71503e);
  for(const side of [-1,1])box([.18,h,d*.92],[x+side*w*.5,y+h*.5+.3,z],woodMat);
  box([w-.4,.14,d+2.4],[x,y+h+.18,z+.8],0x4e3833);
  // Deep window reveals and open central doorway on the set-back wall.
  const wallZ=front-.65;
  for(let i=0;i<5;i++){
   const px=x-w*.39+i*w*.195,bay=w*.15,hh=h*.49;
   box([bay,hh,.09],[px,y+h*.56,wallZ-.14],0x24353c);
   for(const side of [-1,1]){
    box([.085,hh+.2,.25],[px+side*bay*.51,y+h*.56,wallZ],0x9c7967);
    const sx=px+side*(bay*.65);box([bay*.22,hh,.08],[sx,y+h*.56,wallZ+.14],0x825236);
    for(let slat=0;slat<9;slat++)box([bay*.21,.045,.13],[sx,y+h*.34+slat*hh/9,wallZ+.18],0x95715e);
   }
   box([bay+.16,.11,.29],[px,y+h*.30,wallZ],0xb99a7e);
   box([bay+.23,.12,.30],[px,y+h*.82,wallZ],0xa9856e);
   box([.07,hh,.2],[px,y+h*.56,wallZ+.015],0x9d7c67);
   box([bay,.07,.19],[px,y+h*.61,wallZ+.015],0x9d7c67);
  }
  // Board courses flank the recesses; fine seams never carry the main silhouette.
  for(let row=0;row<Math.ceil(h/.23);row++){
   const yy=y+.40+row*.23;
   if(yy<y+h*.30||yy>y+h*.82)box([w,.205,.16],[x,yy,wallZ-.05],woodMat);
  }
  for(let i=0;i<5;i++){
   const px=x-w*.47+i*w*.94/4;
   box([.23,h+.25,.23],[px,y+h*.5+.25,deck],0x654a3f);
   box([.35,.12,.35],[px,y+.39,deck],0xae8c72);
   box([.38,.14,.35],[px,y+h-.12,deck],0x99745e);
   for(const side of [-1,1])rod([px,y+h-.9,deck],[px+side*.55,y+h-.15,deck],.065,0xb19176);
  }
  box([w+.8,.22,.27],[x,y+h+.08,deck],0x906a58);
  for(const side of [-1,1])box([.16,1.08,2.4],[x+side*w*.49,y+.90,front+.4],0x79543e);
  // Sculpted rails and alternating diagonal lattice on the balcony.
  for(const yy of [y+.54,y+1.23])box([w+.35,.11,.14],[x,yy,deck+.02],0xa7836e);
  for(let i=0;i<24;i++){
   const px=x-w*.48+i*w*.96/23;box([.065,.65,.065],[px,y+.87,deck],0x735549);
   if(i%2===0&&i<23)rod([px,y+.59,deck],[px+w*.96/23,y+1.18,deck],.023,0xad8b74);
  }
  for(let i=0;i<14;i++)box([.1,.14,d+2.7],[x-w*.47+i*w*.94/13,y+h+.2,z+.9],0x80604e);
  // Tall primary roof and a lower projecting veranda roof: strong overlapping shapes.
  roof(x,y+h+.30,z,w+.45,d+.6,h*.86);
  roof(x,y+h-.27,front+.72,w+1.0,2.75,1.20);
  // Triangular end gables with a fan of timber braces under the upturned eaves.
  for(const side of [-1,1]){
   const xx=x+side*(w*.5+.26),v=[xx,y+h+.35,z-d*.52,xx,y+h*1.86+.3,z,xx,y+h+.35,z+d*.52];
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();const gm=mat(0x96725d);gm.side=T.DoubleSide;add(g,gm);
   for(let j=-3;j<=3;j++)rod([xx+side*.035,y+h+.39,z+j*d*.14],[xx+side*.035,y+h*1.76,z],.045,0x5f4236);
   const points=[new T.Vector3(xx,y+h+.55,z+d*.57),new T.Vector3(xx,y+h+1.2,z+d*.38),new T.Vector3(xx,y+h*1.86+.33,z),new T.Vector3(xx,y+h*1.91+.40,z-.25)];
   add(new T.TubeGeometry(new T.CatmullRomCurve3(points),20,.09,7,false),0xb99c82);
  }
 }
 plots.forEach(lodge);
 // Zig-zag timber stairs linking the lodges along the exposed rock.
 function stairLink(from:number[],to:number[],count:number,w:number){
  const a=new T.Vector3(...from),b=new T.Vector3(...to),d=b.clone().sub(a),horizontal=Math.hypot(d.x,d.z),forward=new T.Vector3(d.x,0,d.z).normalize(),side=new T.Vector3(-forward.z,0,forward.x),angle=Math.atan2(forward.x,forward.z),run=horizontal/count;
  for(let i=0;i<=count;i++){
   const p=a.clone().lerp(b,i/count);add(new T.BoxGeometry(w,.12,run+.08),woodMat,p.toArray(),new T.Euler(0,angle,0));
   if(i%3===0||i===count)for(const s of [-1,1]){const v=p.clone().addScaledVector(side,s*w*.47);rod(v.toArray(),v.clone().add(new T.Vector3(0,.95,0)).toArray(),.045,0xb28a59);}
  }
  for(const s of [-1,1]){
   const aa=a.clone().addScaledVector(side,s*w*.47),bb=b.clone().addScaledVector(side,s*w*.47);
   rod(aa.clone().add(new T.Vector3(0,.95,0)).toArray(),bb.clone().add(new T.Vector3(0,.95,0)).toArray(),.055,0x91663e);
   rod(aa.clone().add(new T.Vector3(0,-.15,0)).toArray(),bb.clone().add(new T.Vector3(0,-.15,0)).toArray(),.09,0x68482e);
  }
 }
 stairLink([-12.5,1.9,-3],[-15.6,6.95,-12.9],24,1.4);
 stairLink([-16.0,6.95,-16.5],[-26.5,18.2,-29.0],36,1.4);
 // Timber landings carry each stair run onto the adjoining verandah.
 box([2.0,.18,2.3],[-15.9,6.87,-13.5]);box([2.0,.18,2.1],[-26.8,18.1,-29.1]);
 // Foreground beach shelter: deep thatch, open timber frame and a shaded counter.
 const hx=-14.3,hz=0,hy=beachBed(hx,hz),hw=7.8,hd=5.1;
 box([hw,.22,hd],[hx,hy+.12,hz]);
 for(const dx of [-hw*.44,hw*.44])for(const dz of [-hd*.43,hd*.43]){
  rod([hx+dx,hy,hz+dz],[hx+dx,hy+3.25,hz+dz],.13,0x634b3e);
  rod([hx+dx,hy+2.1,hz+dz],[hx+dx*.67,hy+3.0,hz+dz],.085,0x715744);
 }
 box([hw,.16,hd],[hx,hy+3.0,hz]);box([hw*.82,.18,1.1],[hx,hy+1.1,hz+.8]);
 for(let i=0;i<30;i++)box([.18,.93,.09],[hx-hw*.4+i*hw*.8/29,hy+.6,hz+1.3],0x7b5b48);
 // Hipped roof with actual straw ribbons and a ragged drooping eave.
 const thatchV:number[]=[],thatchC:number[]=[];
 const roofPoint=(side:number,u:number,v:number)=>{
  const x=(u-.5)*hw*(1-v*.66),z=(side===0?1:-1)*(hd*.64)*(1-v);
  return new T.Vector3(hx+x,hy+2.85+v*1.9+.18*Math.sin(v*Math.PI),hz+z);
 };
 const underV:number[]=[];
 for(const side of [0,1]){const a=roofPoint(side,0,0),b=roofPoint(side,1,0),c=roofPoint(side,0,1),d=roofPoint(side,1,1);for(const v of [a,b,c,b,d,c])underV.push(v.x,v.y-.035,v.z);}
 for(const s of [-1,1]){const a=new T.Vector3(hx+s*hw*.5,hy+2.815,hz+hd*.64),b=new T.Vector3(hx+s*hw*.5,hy+2.815,hz-hd*.64),c=new T.Vector3(hx+s*hw*.17,hy+4.715,hz);for(const v of [a,b,c])underV.push(...v);}
 const underG=new T.BufferGeometry();underG.setAttribute('position',new T.Float32BufferAttribute(underV,3));underG.computeVertexNormals();const underM=mat(0x997c4a);underM.side=T.DoubleSide;object(underG,underM);
 const tri=(a:T.Vector3,b:T.Vector3,c:T.Vector3,col:T.Color)=>{thatchV.push(...a,...b,...c);for(let k=0;k<3;k++)thatchC.push(col.r,col.g,col.b);};
 for(const side of [0,1])for(let row=0;row<17;row++)for(let i=0;i<190;i++){
  const u=i/189,v=row/18+random()*.025,len=.065+random()*.05,w=.004+random()*.004;
  const a=roofPoint(side,u,v),b=roofPoint(side,u+w,v),c=roofPoint(side,u,Math.max(-.08,v-len));
  c.y-=random()*.12;const col=new T.Color([0xba9d62,0xd9bd7a,0xc5a56a,0xa28a55,0xe3c787][i%5]);tri(a,b,c,col);
 }
 for(const sign of [-1,1])for(let row=0;row<17;row++)for(let i=0;i<95;i++){
  const u=i/94,v=row/18,w=.008,len=.07+random()*.05;
  const at=(u:number,v:number)=>new T.Vector3(hx+sign*hw*.5*(1-v*.66),hy+2.85+v*1.9,hz+(u-.5)*hd*1.28*(1-v));
  tri(at(u,v),at(u+w,v),at(u,Math.max(-.05,v-len)),new T.Color([0xd4b477,0xb79660,0xe0c68a][i%3]));
 }
 const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(thatchV,3));tg.setAttribute('color',new T.Float32BufferAttribute(thatchC,3));tg.computeVertexNormals();object(tg,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
 rod([hx-hw*.18,hy+4.77,hz],[hx+hw*.18,hy+4.77,hz],.12,0xae915b);
 // Steps, stools and small wooden furniture beneath the shelter.
 for(let j=0;j<3;j++)box([2.8,.12,.35],[hx+1,hy+.12-j*.11,hz+hd*.5+.15+j*.34]);
 for(const x of [hx-2.2,hx-.5,hx+1.2]){add(new T.CylinderGeometry(.30,.32,.12,16),0x8e6d54,[x,hy+.67,hz+2.0]);for(const s of [-1,1])rod([x+s*.2,hy,hz+2],[x+s*.17,hy+.64,hz+2],.055);}
 const towelMap=texture(c=>{c.fillStyle='#f6eacb';c.fillRect(0,0,512,512);for(let i=0;i<8;i++){c.fillStyle=i%2?'#ed827d':'#32a4ac';c.fillRect(0,i*64,512,22);}});
 const towelMat=new T.MeshStandardMaterial({map:towelMap,roughness:1});mats.add(towelMat);
 function lounger(x:number,z:number,angle:number){
  const y=beachBed(x,z);const group=new T.Group();group.position.set(x,y,z);group.rotation.y=angle;root.add(group);
  function plank(w:number,h:number,d:number,px:number,py:number,pz:number,tilt=0){const o=object(new T.BoxGeometry(w,h,d),woodMat,group);o.position.set(px,py,pz);o.rotation.x=tilt;}
  for(let i=0;i<12;i++)plank(.78,.055,.13,0,.38,-.8+i*.14);
  for(let i=0;i<7;i++)plank(.78,.055,.12,0,.42+i*.09,-.9-i*.1,-.67);
  const towel=object(new T.BoxGeometry(.64,.018,1.2),towelMat,group);towel.position.set(0,.421,.04);
  for(const s of [-1,1]){plank(.065,.09,1.85,s*.4,.30,-.1);plank(.09,.38,.09,s*.34,.19,.58);plank(.09,.38,.09,s*.34,.19,-.65);}
 }
 function parasol(x:number,z:number,r:number){const y=beachBed(x,z);rod([x,y,z],[x,y+2.65,z],.045,0xe2d4ac);
  for(let i=0;i<12;i++){const v:number[]=[];for(let j=0;j<7;j++){const a=(i+j/7)/12*Math.PI*2,b=(i+(j+1)/7)/12*Math.PI*2;v.push(x,y+2.73,z,x+Math.cos(a)*r,y+2.1,z+Math.sin(a)*r,x+Math.cos(b)*r,y+2.1,z+Math.sin(b)*r);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();const m=mat(i%2?0xf2dfb2:0xd78378);m.side=T.DoubleSide;add(g,m);
   const a=i/12*Math.PI*2;rod([x,y+2.70,z],[x+Math.cos(a)*r,y+2.08,z+Math.sin(a)*r],.018,0xa49873);
  }
 }
 parasol(-11.6,-1.5,1.7);parasol(-8.8,-10,1.35);
 lounger(-12.7,.5,.16);lounger(-10.7,-.3,.16);lounger(-8.8,-8.4,.23);
 box([.65,.10,.65],[-11.65,beachBed(-11.65,.4)+.44,.4]);for(const dx of [-.24,.24])for(const dz of [-.24,.24])rod([-11.65+dx,beachBed(-11.65,.4),.4+dz],[-11.65+dx,beachBed(-11.65,.4)+.4,.4+dz],.035);
 // Dense individual leaflets, curved frond spines and tapered ringed trunks.
 function palm(x:number,z:number,h:number,lean:number,phase:number){
  const y=beachBed(x,z),trunkV:number[]=[],trunkC:number[]=[],trunkI:number[]=[],trunkUV:number[]=[],rings=120,sides=12;
  const center=(t:number)=>new T.Vector3(x+lean*t*t+.10*Math.sin(t*3.8+phase)*t,y+h*t,z+.24*Math.sin(t*Math.PI)+.12*Math.sin(t*2.6+phase)*t);
  for(let j=0;j<=rings;j++){
   const t=j/rings,p=center(t),radius=(.17*(1-t)+.10*t)*h/10*(1+.18*Math.exp(-t*18));
   for(let k=0;k<=sides;k++){
    const a=k/sides*Math.PI*2,rr=radius*(1+.035*Math.sin(k*3.2+j*.7)),c=new T.Color(j%3===0?0x8e7659:0xba9a6b).multiplyScalar(.93+.07*Math.sin(k+j*.3));
    trunkUV.push(k/sides,t);trunkV.push(p.x+Math.cos(a)*rr,p.y,p.z+Math.sin(a)*rr);trunkC.push(c.r,c.g,c.b);
    if(j<rings&&k<sides){const i=j*(sides+1)+k;trunkI.push(i,i+sides+1,i+1,i+1,i+sides+1,i+sides+2);}
   }
  }
  const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(trunkV,3));tg.setAttribute('color',new T.Float32BufferAttribute(trunkC,3));tg.setAttribute('uv',new T.Float32BufferAttribute(trunkUV,2));tg.setIndex(trunkI);tg.computeVertexNormals();
  const bark=texture(c=>{c.fillStyle='#dcc29a';c.fillRect(0,0,512,512);for(let j=0;j<36;j++){const yy=j*512/36;c.strokeStyle='#715e4488';c.lineWidth=2.5;c.beginPath();for(let xx=0;xx<=512;xx+=16){const y=yy+Math.sin(xx*.035+j)*1.8;xx?c.lineTo(xx,y):c.moveTo(xx,y);}c.stroke();c.strokeStyle='#fff1ce88';c.lineWidth=1;c.beginPath();c.moveTo(0,yy+3);c.lineTo(512,yy+3);c.stroke();}});bark.repeat.set(1,h/6);
  add(tg,new T.MeshStandardMaterial({vertexColors:true,map:bark,bumpMap:bark,bumpScale:.025,roughness:.94}));
  const crown=new T.Group();crown.position.copy(center(1));root.add(crown);crowns.push(crown);crown.userData.phase=phase;
  const verts:number[]=[],cols:number[]=[];
  function triangle(a:T.Vector3,b:T.Vector3,c:T.Vector3,color:T.Color){verts.push(...a,...b,...c);for(let k=0;k<3;k++)cols.push(color.r,color.g,color.b);}
  for(let f=0;f<26;f++){
   const angle=f*2.399+phase+.15*Math.sin(f*3.1),dir=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),side=new T.Vector3(-dir.z,0,dir.x);
   const young=f>20,span=(young?1.4+(f-21)*.23:2.9+.7*Math.sin(f*1.7)**2)*h/11;
   const lift=young?1.8:1.15+.55*Math.sin(f*2.3),drop=young?.18:.62+(f%4)*.22;
   const at=(t:number)=>dir.clone().multiplyScalar(span*t).addScaledVector(side,Math.sin(t*2.2)*.13*Math.sin(f)).add(new T.Vector3(0,lift*Math.sin(t*2.1)-drop*t*t,0));
   const spine=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:17},(_,j)=>at(j/16))),24,.019*h/11,5,false);object(spine,mat(0x859c43),crown);
   for(let k=2;k<30;k++)for(const sign of [-1,1]){
    const t=k/30+(sign>0?.009:0),a=at(t),b=at(Math.min(.995,t+.032));
    const length=Math.sin(t*Math.PI)**.65*(young?.44:.78)*(1+.17*Math.sin(k*2.3+f))*h/11;
    const tip=at(Math.min(1,t+.11)).addScaledVector(side,sign*length).add(new T.Vector3(0,-length*(.20+.13*t),0));
    const mid=a.clone().lerp(tip,.55).add(new T.Vector3(0,.035,0));
    const tangent=b.clone().sub(a).normalize().multiplyScalar(.064*h/11);
    const col=new T.Color([0x2d6842,0x548940,0x81a94d,0x426f3c][(f+k)%4]);
    triangle(a,mid.clone().add(tangent),b,col);triangle(b,mid.clone().add(tangent),tip,col);
    triangle(a,tip,mid.clone().sub(tangent),col.clone().multiplyScalar(.82));
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals();object(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88}),crown);
  for(let i=0;i<7;i++){const o=object(new T.SphereGeometry(.13,10,8),mat(i%2?0x8c9a45:0x657737),crown);o.position.set(Math.sin(i*2.4)*.21,-.12-(i%2)*.14,Math.cos(i*2.4)*.21);}
 }
 palm(-12.8,-5.8,9.7,1.6,4);
 palm(-6.8,-.7,11.8,1.0,0);palm(-2.9,-5,10.0,1.1,1);palm(.4,-17,8.8,1.0,2);
 for(let i=0;i<22;i++){const z=-22-random()*95,x=beachEdge(z)-2-random()*9;palm(x,z,4+random()*5,random(),i*.5);}
 // Broad tropical leaves and vine masses built from folded leaf geometry.
 const leafMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95});mats.add(leafMat);const leaves:number[]=[],leafColors:number[]=[];
 for(let i=0;i<350;i++){const z=-5-random()*100,x=beachEdge(z)-3-random()*28,y=beachBed(x,z);if(plots.some(p=>Math.abs(x-p.x)<p.w*.6&&Math.abs(z-p.z)<p.d*.8))continue;const size=.25+random()*.7,a=random()*Math.PI*2,origin=new T.Vector3(x,y+.15+random()*.7,z),tip=origin.clone().add(new T.Vector3(Math.cos(a)*size,.2+size*.5,Math.sin(a)*size)),side=new T.Vector3(-Math.sin(a),0,Math.cos(a)).multiplyScalar(size*.30),mid=origin.clone().lerp(tip,.52).add(new T.Vector3(0,.08,0)),c=new T.Color([0x527b36,0x7e9c42,0x3d692e,0x9da94d][i%4]);leaves.push(...origin,...mid.clone().add(side),...tip,...origin,...tip,...mid.clone().sub(side));for(let k=0;k<6;k++)leafColors.push(c.r,c.g,c.b);}

 for(let cluster=0;cluster<1100;cluster++){
  const z=-8-random()*120,x=beachEdge(z)-5-random()*42,y=beachBed(x,z),radius=.8+random()*1.45;
  if(plots.some(p=>Math.abs(x-p.x)<p.w*.70&&Math.abs(z-p.z)<p.d*.85))continue;
  // A shaded canopy volume under each leaf shell prevents sparse floating confetti.
  const core=new T.IcosahedronGeometry(1,3);const cv=core.attributes.position;
  for(let k=0;k<cv.count;k++){const a=cv.getX(k),b=cv.getY(k),c=cv.getZ(k),r=.66+.14*noise(a*6+c*2,b*4);cv.setXYZ(k,a*r*radius,b*r*radius*.65,c*r*radius);}
  core.computeVertexNormals();add(core,[0x2b5941,0x3e7546,0x628d4c][cluster%3],[x,y+.32,z]);
  for(let j=0;j<200;j++){
   const a=random()*Math.PI*2,rr=Math.sqrt(random())*radius,h=Math.sqrt(Math.max(0,radius*radius-rr*rr))*.8;
   const origin=new T.Vector3(x+Math.cos(a)*rr,y+.20+h-.3*random(),z+Math.sin(a)*rr),size=.30+random()*.36,dir=random()*Math.PI*2;
   const tip=origin.clone().add(new T.Vector3(Math.cos(dir)*size,.1,Math.sin(dir)*size)),side=new T.Vector3(-Math.sin(dir)*size*.42,0,Math.cos(dir)*size*.42),mid=origin.clone().lerp(tip,.45).add(new T.Vector3(0,.09,0)),c=new T.Color([0x428148,0x77a747,0x325f44,0xa6bc5e][j%4]);
   leaves.push(...origin,...mid.clone().add(side),...tip,...origin,...tip,...mid.clone().sub(side));for(let k=0;k<6;k++)leafColors.push(c.r,c.g,c.b);
  }
 }
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(leaves,3));lg.setAttribute('color',new T.Float32BufferAttribute(leafColors,3));lg.computeVertexNormals();object(lg,leafMat);
 // Beach rocks: broken, water-worn limestone, embedded into the actual sand.
 const beachRockMat=groundMat.clone();beachRockMat.onBeforeCompile=(shader,renderer)=>{groundMat.onBeforeCompile(shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('float rock=smoothstep(2.,4.5,q.y);','float rock=1.;');};
 for(const [x,z,s] of [[-6.6,.9,1.2],[-8.1,1.2,.8],[-3.7,-8,1.1],[-1.2,-17,1.8],[-2.6,-16.4,.6],[-10.3,3,.42],[-7.4,-4,.5],[-4.3,-12,.4]]){
  const g=new T.SphereGeometry(1,32,24),v=g.attributes.position;
  for(let i=0;i<v.count;i++){const a=v.getX(i),b=v.getY(i),c=v.getZ(i),r=1+.13*noise(a*7+c,b*4);v.setXYZ(i,a*r*s,b*r*s*.65,c*r*s*.72);}
  g.translate(x,beachBed(x,z)+s*.2,z);g.setAttribute('color',new T.Float32BufferAttribute(Array(v.count*3).fill(1),3));g.computeVertexNormals();add(g,beachRockMat);
 }
 // Camera-facing limestone buttresses: broad planar shoulders, fissures and worn ledges.
 const heroRockMat=groundMat.clone();heroRockMat.onBeforeCompile=(shader,renderer)=>{groundMat.onBeforeCompile(shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('stone*=.93+coarse*.075-strata*.055;','stone=mix(stone,vec3(.73,.74,.66),.25);stone*=.99+coarse*.035-strata*.04;');};
 function sculptedButtress(x:number,y:number,z:number,sx:number,sy:number,sz:number,phase:number){
  const g=new T.BoxGeometry(2,2,2,16,24,16),v=g.attributes.position,cc:number[]=[];
  for(let i=0;i<v.count;i++){
   let a=v.getX(i),b=v.getY(i),c=v.getZ(i);
   const shoulder=.81-.13*b+.035*Math.sin(b*5.1+phase)+.018*Math.sin(b*11.3+phase*.7);
   const flute=.045*Math.sin(a*16+c*11+phase)*(1-b*b);
   // Eroded corners and slanted strata interrupt the rectangular source topology.
   const core=new T.Vector3(T.MathUtils.clamp(a,-.65,.65),T.MathUtils.clamp(b,-.65,.65),T.MathUtils.clamp(c,-.65,.65));
   const delta=new T.Vector3(a,b,c).sub(core);if(delta.lengthSq()>0)delta.normalize().multiplyScalar(.35);core.add(delta);
   a=core.x+.12*core.y+.05*Math.sin(core.y*4+phase);b=core.y+.11*core.x+.06*Math.sin(core.x*3+phase);c=core.z+.09*core.x;

   v.setXYZ(i,x+(a*shoulder+flute)*sx,y+b*sy,z+(c*shoulder+flute-b*.21)*sz);
   const col=new T.Color(0xfff5de).multiplyScalar(.91+.06*Math.sin(b*5+phase));cc.push(col.r,col.g,col.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(cc,3));g.computeVertexNormals();add(g,heroRockMat);
 }
 sculptedButtress(-12.9,2.9,-11.4,2.35,3.5,2.6,2);
 sculptedButtress(-15.4,6.1,-16.4,1.8,5.0,2.7,4);
 sculptedButtress(-19.6,12.1,-24.4,3.4,7.6,3.0,5);
 sculptedButtress(-23.2,14.5,-30.5,2.8,5.5,3.1,7);
 // Vines hug rock faces rather than floating in front of them.
 for(const [x,y,z,len] of [[-12.5,6.3,-7.8,1.8],[-14.2,9.7,-14.0,2.1],[-18.5,17.,-21.7,2.7]]){
  for(let j=0;j<5;j++){
   const xx=x+j*.14,points=Array.from({length:12},(_,k)=>new T.Vector3(xx+.14*Math.sin(k*.6+j),y-k/11*len*(.58+.1*j),z+.08*Math.sin(k*.8)));
   add(new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.018,5,false),0x55754b);
   for(let k=1;k<10;k++){if((k+j)%3===0)continue;const p=points[k].clone().add(new T.Vector3((k%2?.08:-.08),0,0));add(new T.SphereGeometry(.11,7,5).scale(1.05,.40,1),k%2?0x6f934a:0x3d7848,p.toArray(),new T.Euler(.3,k*2.4,.6));}
  }
 }

 // Distant cape: pale eroded rock shelf, a sand spit and dense forest, not a green dome.
 const capeHeight=(x:number,z:number)=>{const r=Math.sqrt(((x+22)/46)**2+((z+109)/25)**2),inside=1-r;return -.6+smooth(inside,0,.09)*(3.2+.45*noise(x*.7,z*.6))+smooth(inside,.09,.24)*(2.3+.6*noise(x*.32,z*.31));};
 const cape=new T.PlaneGeometry(94,57,140,90);cape.rotateX(-Math.PI/2);cape.translate(-22,0,-109);const cp=cape.attributes.position,cc:number[]=[];
 for(let i=0;i<cp.count;i++){const x=cp.getX(i),z=cp.getZ(i);cp.setY(i,capeHeight(x,z));cc.push(1,1,1);}
 cape.setAttribute('color',new T.Float32BufferAttribute(cc,3));cape.computeVertexNormals();const capeMat=groundMat.clone();capeMat.onBeforeCompile=(shader,renderer)=>{groundMat.onBeforeCompile(shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('float rock=smoothstep(2.,4.5,q.y);','float rock=smoothstep(.05,1.3,q.y);');};object(cape,capeMat);
 const forestV:number[]=[],forestC:number[]=[];
 for(let i=0;i<800;i++){
  const x=-65+random()*86,z=-131+random()*44,y=capeHeight(x,z);if(y<3.9)continue;
  const r=1.0+random()*2.1;const g=new T.IcosahedronGeometry(1,2);g.scale(r*.55,r*.55,r*.55);add(g,[0x3b633c,0x547547,0x607c49][i%3],[x,y+r*.85,z]);
  for(let j=0;j<320;j++){
   const a=random()*Math.PI*2,b=random()*Math.PI,origin=new T.Vector3(x+Math.cos(a)*Math.sin(b)*r,y+r*.85+Math.cos(b)*r*1.05,z+Math.sin(a)*Math.sin(b)*r),side=new T.Vector3(.18,0,.12),tip=origin.clone().add(new T.Vector3(.08,.25,.17)),c=new T.Color([0x4c7647,0x719451,0x446a42,0x8a9e60][j%4]);forestV.push(...origin.clone().sub(side),...origin.clone().add(side),...tip);for(let k=0;k<3;k++)forestC.push(c.r,c.g,c.b);
  }
 }
 const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(forestV,3));fg.setAttribute('color',new T.Float32BufferAttribute(forestC,3));fg.computeVertexNormals();object(fg,leafMat);
  // Composed beach dressing: a few readable accents, with the surfer's apron clear.
 function banana(x:number,z:number,h:number){
  const y=beachBed(x,z),v:number[]=[],c:number[]=[];
  for(let f=0;f<9;f++){
   const a=f*2.399,dir=new T.Vector3(Math.cos(a),0,Math.sin(a)),side=new T.Vector3(-dir.z,0,dir.x),length=h*(.65+(f%3)*.13);
   const center=(t:number)=>new T.Vector3(x,y+h*.55,z).addScaledVector(dir,length*t).add(new T.Vector3(0,h*(.70*Math.sin(t*2.0)-.25*t*t),0));
   rod([x,y,z],center(.10).toArray(),.045,0x71984c);
   for(let k=0;k<9;k++)rod(center(k/9).toArray(),center((k+1)/9).toArray(),.012,0xb3c86d);
   for(let i=0;i<12;i++){
    const t=i/12,u=(i+1)/12,aa=center(t),bb=center(u),w=Math.sin(t*Math.PI)*length*.19,ww=Math.sin(u*Math.PI)*length*.19;
    for(const sign of [-1,1]){const edgeA=aa.clone().addScaledVector(side,sign*w),edgeB=bb.clone().addScaledVector(side,sign*ww);edgeA.y-=w*.22;edgeB.y-=ww*.22;const col=new T.Color([0x429755,0x76b45a,0xa0c76c][f%3]);for(const p of [aa,edgeA,bb,bb,edgeA,edgeB]){v.push(...p);c.push(col.r,col.g,col.b);}}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();add(g,leafMat);
 }
 banana(-12.3,-4.4,2.8);banana(-17.6,-1.7,2.6);banana(-9.9,-6.5,2.0);banana(-18.0,-11.4,2.4);
 // Coral hibiscus around the seating and lower terrace.
 for(const [x,z] of [[-10.1,-2.4],[-13.2,2.5],[-17.8,-2.4]]){
  const y=beachBed(x,z);add(new T.CylinderGeometry(.23,.16,.40,12),0xc17c55,[x,y+.2,z]);
  for(let j=0;j<8;j++){const a=j*2.399,px=x+Math.cos(a)*.30,pz=z+Math.sin(a)*.3,py=y+.6+(j%3)*.1;rod([x,y+.3,z],[px,py,pz],.015,0x4f8042);add(new T.SphereGeometry(.12,7,5).scale(1,.32,1.8),0x66a854,[px,py-.10,pz]);for(let k=0;k<5;k++)add(new T.SphereGeometry(.07,7,5).scale(1,.4,1),j%2?0xf29d83:0xd94e70,[px+Math.cos(k*1.257)*.07,py,pz+Math.sin(k*1.257)*.07]);}
 }
 // Coconut drinks with straws on the existing table and shaded counter.
 for(const [x,y,z] of [[-11.65,beachBed(-11.65,.4)+.62,.4],[-13.8,hy+1.36,.8],[-15.7,hy+1.36,.8]]){
  add(new T.SphereGeometry(.14,12,8).scale(1,.85,1),0x91a84c,[x,y,z]);add(new T.CircleGeometry(.073,12),0xf1e3b4,[x,y+.116,z],new T.Euler(-Math.PI/2,0,0));rod([x,y+.1,z],[x+.07,y+.34,z],.009,0xe46881);
 }
 // Scallop shells, coconut halves and small driftwood fragments on the dry strand.
 for(let i=0;i<65;i++){
  const z=-5+random()*19,x=beachEdge(z)-.7-random()*4.5;
  if(Math.hypot(x+2.8,z-10)<2.5||Math.hypot(x+5.3,z)<1.2)continue;
  const y=beachBed(x,z)+.022,r=.055+random()*.075;
  const sv:number[]=[],si:number[]=[],segments=24,rings=5;
  for(let ring=0;ring<=rings;ring++)for(let k=0;k<=segments;k++){const t=ring/rings,a=-1.05+k/segments*2.1,rr=r*t*(1+.05*Math.cos(k*Math.PI));sv.push(Math.sin(a)*rr,Math.sin(t*Math.PI)*r*.24+(k%2?r*.035:0)*t,Math.cos(a)*rr);if(ring<rings&&k<segments){const n=ring*(segments+1)+k;si.push(n,n+1,n+segments+1,n+1,n+segments+2,n+segments+1);}}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sv,3));sg.setIndex(si);sg.computeVertexNormals();const sm=mat([0xf0c3a0,0xe4cbb8,0xffedcc][i%3]);sm.side=T.DoubleSide;add(sg,sm,[x,y,z],new T.Euler(0,random()*6.28,0));
  if(i%9===0)rod([x+.1,y,z],[x+.37,y+.022,z+.1],.016,0xad9065);
 }
 for(const [x,z] of [[-10.5,4.7],[-6.7,3.2],[-8.0,-2]]){
  const y=beachBed(x,z);add(new T.SphereGeometry(.15,12,8,0,Math.PI*2,0,Math.PI*.5),0x8c5c3e,[x,y+.02,z],new T.Euler(Math.PI,0,.15));add(new T.CircleGeometry(.13,14),0xf9e3b5,[x,y+.028,z],new T.Euler(-Math.PI/2,0,0));add(new T.CircleGeometry(.089,14),0x654d36,[x,y+.030,z],new T.Euler(-Math.PI/2,0,0));
 }
 // Soft-edged heel/toe impressions; alpha keeps them from reading as dark pebbles.
 const footprintMap=texture(c=>{c.clearRect(0,0,512,512);for(const [x,y,rx,ry] of [[256,326,73,91],[244,178,93,104]]){const g=c.createRadialGradient(x,y,12,x,y,Math.max(rx,ry));g.addColorStop(0,'rgba(106,79,51,.30)');g.addColorStop(.72,'rgba(132,100,61,.14)');g.addColorStop(1,'rgba(132,100,61,0)');c.fillStyle=g;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();}});
 const footprintMat=new T.MeshBasicMaterial({map:footprintMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});mats.add(footprintMat);
 for(let i=0;i<22;i++){const z=2.5+i*.42,x=-12.1+i*.17+(i%2?.13:-.13),g=new T.PlaneGeometry(.32,.52);g.rotateX(-Math.PI/2);g.rotateY(-.32+(i%2?.08:-.08));const p=g.attributes.position;for(let k=0;k<p.count;k++){const xx=p.getX(k)+x,zz=p.getZ(k)+z;p.setXYZ(k,xx,beachBed(xx,zz)+.009,zz);}g.computeVertexNormals();add(g,footprintMat);}

 for(const [m,gs] of batches){const merged=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());if(merged)object(merged,m);}batches.clear();
 // A sky texture on a world-space dome; all foreground depth remains geometric.
 const skyMap=new T.TextureLoader().load('/assets/beach-stage/sky.png');skyMap.colorSpace=T.SRGBColorSpace;skyMap.wrapS=T.MirroredRepeatWrapping;maps.add(skyMap);
 const skyUniforms={sky:{value:skyMap},time:{value:0}};
 const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyUniforms,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 dir;uniform sampler2D sky;uniform float time;void main(){vec3 d=normalize(dir);vec2 uv=vec2(.5+atan(d.x,-d.z)/1.75+sin(time*.004)*.006,clamp(d.y*1.9+.04,0.,1.));vec3 c=texture2D(sky,uv).rgb;c=mix(vec3(.31,.63,.85),c,smoothstep(-.05,.035,d.y));c=mix(c,vec3(.48,.66,.81),.07);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`});const sky=object(new T.SphereGeometry(650,32,20),skyMat);sky.castShadow=false;sky.receiveShadow=false;sky.renderOrder=-10;
 return {root,update(t:number,camera:T.Camera){crowns.forEach((c,i)=>{c.rotation.z=Math.sin(t*.7+i)*.017;c.rotation.x=Math.sin(t*.9+i*2)*.012;});skyUniforms.time.value=t;},dispose(){geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());maps.forEach(t=>t.dispose());root.removeFromParent();}};
}
