import {BREAK_CONFIG} from './break-profile';
import {fillSignLine} from './stab-logo';
import * as T from 'three';
import {createDesertWarung} from './desert-warung';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Guest} from './finish-crowd';
import {sampleReef} from './reef-topography';
import {FINISH_VENUES,type NewFinishId} from './finish-venue-profile';

/** Human-scale ceremony kit. The primary deck is a stable contact surface;
 * secondary boats, pennants, phones and wildlife provide motion around it. */
export function createLocationFinishVenue(id:NewFinishId,target:T.Vector3,length=480){
 if(id==='desert-point')return createDesertWarung(target,length);
 const root=new T.Group();root.name=FINISH_VENUES[id].title+' venue';
 const sea=-target.y,beach=FINISH_VENUES[id].kind==='beach',guests:Guest[]=[];
 const materials=new Map<number,T.MeshStandardMaterial>(),geometry=new Set<T.BufferGeometry>(),extraMaterials:T.Material[]=[],textures:T.Texture[]=[];
 const parts=new Map<T.Material,T.BufferGeometry[]>(),flags:T.Mesh[]=[];
 const groundAt=(x:number,z:number)=>beach?sampleReef(id,target.x+x,target.z+z,length).height-target.y:0;
 const grainCanvas=document.createElement('canvas');grainCanvas.width=256;grainCanvas.height=256;const grain=grainCanvas.getContext('2d')!;grain.fillStyle='#e5d6bd';grain.fillRect(0,0,256,256);
 for(let i=0;i<160;i++){grain.strokeStyle=`rgba(86,58,31,${.025+(i%7)*.007})`;grain.lineWidth=.4+i%3*.3;grain.beginPath();for(let x=0;x<=256;x+=8){const y=(i*17)%256+Math.sin(x*.045+i)*1.6;if(x===0)grain.moveTo(x,y);else grain.lineTo(x,y);}grain.stroke();}
 const woodMap=new T.CanvasTexture(grainCanvas);woodMap.colorSpace=T.SRGBColorSpace;woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;woodMap.repeat.set(2,3);textures.push(woodMap);
 function mat(color:number){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.64,metalness:0}));const m=materials.get(color)!;if([0xc29c68,0x9f8057,0xb18b57,0xb29359,0xc3a66c,0x927d45,0xac8f54,0xa68155].includes(color))m.map=woodMap;return m;}
 function add(g:T.BufferGeometry,color:number,pos:number[]=[0,0,0],rotation?:T.Euler){if(rotation)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(rotation));g.translate(...pos as [number,number,number]);const m=mat(color);if(!parts.has(m))parts.set(m,[]);parts.get(m)!.push(g);}
 function box(size:number[],p:number[],c:number){add(new T.BoxGeometry(...size as [number,number,number]),c,p);}
 function rod(a:number[],b:number[],r:number,c:number){const from=new T.Vector3(...a),to=new T.Vector3(...b),d=to.clone().sub(from);const g=new T.CylinderGeometry(r*.88,r,d.length(),8);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));add(g,c,from.add(to).multiplyScalar(.5).toArray());}
 function rope(points:number[][],r=.025,c=0xc5b68d){add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),24,r,5,false),c);}
 function sign(text:string,w:number,h:number,p:number[],c='#086b78',yaw=0){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*h/w);const ctx=canvas.getContext('2d')!;ctx.fillStyle=c;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#f5f0d5';ctx.textAlign='center';ctx.textBaseline='middle';
  // A tall flag runs its line up the flag; a banner across it.
  if(h>w*1.5){const px=canvas.width*.5;ctx.font=`900 italic ${px}px Arial`;ctx.translate(512,canvas.height/2);ctx.rotate(-Math.PI/2);fillSignLine(ctx,text,0,px*.04,px,canvas.height*.9);}
  else{ctx.font=`900 italic ${canvas.height*.48}px Arial`;fillSignLine(ctx,text,512,canvas.height*.52,canvas.height*.48,950);}
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;textures.push(map);const m=new T.MeshStandardMaterial({map,roughness:.7,side:T.DoubleSide});extraMaterials.push(m);const g=new T.PlaneGeometry(w,h);geometry.add(g);
  // Sign UVs follow the break's mirrored world, preserving readable lettering.
  if(BREAK_CONFIG[id].hand===-1){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));}
  const mesh=new T.Mesh(g,m);mesh.position.fromArray(p);mesh.rotation.y=yaw;root.add(mesh);return mesh;
 }
 function guest(x:number,z:number,role:Guest['role'],seed:number,y=groundAt(x,z),activity?:Guest['activity'],appearance?:Guest['appearance']){
  const g:Guest={x,y,z,role,seed,skin:[0xc89470,0x895a3e,0xe4b596,0x79513c,0xb67c56][seed%5],shirt:[0xf3ca67,0x207b91,0xd66a55,0xd7dbc3,0x457b6e][seed%5],activity,appearance};guests.push(g);return g;
 }
 function camera(x:number,z:number,y=groundAt(x,z)){
  for(const dx of [-.42,.42])rod([x+dx,y,z+.24],[x,y+1.5,z],.028,0x283945);rod([x,y,z-.42],[x,y+1.5,z],.028,0x283945);
  box([.32,.30,.6],[x,y+1.65,z],0x142733);add(new T.CylinderGeometry(.095,.095,.22,14),0x060e17,[x,y+1.65,z+.38],new T.Euler(Math.PI/2,0,0));box([.06,.035,.05],[x+.12,y+1.82,z],0xe84938);
  guest(x,z-.6,'camera',79+guests.length,y,'filming');
 }
 function hull(x:number,z:number,w:number,l:number,deck:number,c:number){
  const vertices:number[]=[],indices:number[]=[],n=32;
  // Lofted canoe / yacht hull: pointed bow, broad transom, chine and gunwale.
  for(let ring=0;ring<4;ring++)for(let i=0;i<=n;i++){
   const t=i/n,angle=t*Math.PI*2,sn=Math.sin(angle),cs=Math.cos(angle);
   const breadth=w*.5*(ring===0?.57:ring===1?.80:1),height=deck+[-1.15,-.65,-.12,.20][ring];
   const taper=.72+.28*(1-cs)*.5;
   vertices.push(x+sn*breadth*taper,height+(ring>1?Math.max(0,cs)*.27:0),z+cs*l*.5);
   if(ring<3&&i<n){const a=ring*(n+1)+i,b=a+n+1;indices.push(a,a+1,b,a+1,b+1,b);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();add(g,c);
  const shape=new T.Shape();for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,cs=Math.cos(a),px=Math.sin(a)*w*.5*(.72+.28*(1-cs)*.5),pz=cs*l*.5;if(i===0)shape.moveTo(px,-pz);else shape.lineTo(px,-pz);}
  const deckGeo=new T.ShapeGeometry(shape,16);deckGeo.rotateX(-Math.PI/2);add(deckGeo,0xc29c68,[x,deck,z]);
  for(const side of [-1,1])rope([[x+side*w*.4,deck+.24,z-l*.4],[x+side*w*.45,deck+.24,z],[x+side*w*.15,deck+.4,z+l*.47]],.065,0xf0e4c4);
  // Slatted deck and benches, engine, cleats and mooring rope.
  // Raised slats must not share the deck plane: coplanar tops cause z-fighting.
  // Follow the hull taper so end slats cannot protrude through the sides.
  for(let k=-4;k<=4;k++){
   const cs=k*.17,slatWidth=w*Math.sqrt(1-cs*cs)*(.72+.28*(1-cs)*.5)*.90;
   box([slatWidth,.06,.34],[x,deck+.025,z+k*l*.085],0x9f8057);
  }
  box([.52,.8,.50],[x,deck-.05,z-l*.5-.20],0x283d49);rod([x,deck-.15,z-l*.5-.34],[x,deck-1.2,z-l*.5-.48],.08,0x344653);
  rope([[x+w*.23,deck+.20,z+l*.40],[x+w*.55,sea+.15,z+l*.6],[x+w*.55,sea-4,z+l*.6]],.025);
 }
 function pennants(a:number[],b:number[],count=10){rope([a,[0,(a[1]+b[1])*.5-.55,(a[2]+b[2])*.5],b],.012,0x435457);
  for(let i=0;i<count;i++){const t=(i+.5)/count,p=new T.Vector3(...a).lerp(new T.Vector3(...b),t);p.y-=Math.sin(t*Math.PI)*.5;
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.18,0,0,.18,0,0,0,-.42,0],3));g.computeVertexNormals();geometry.add(g);const m=mat([0xf2bd55,0xdb6459,0x23a5a1,0xf4ecd2][i%4]);m.side=T.DoubleSide;const f=new T.Mesh(g,m);f.position.copy(p);root.add(f);flags.push(f);
  }
 }
 function rail(w:number,l:number,y:number){for(const side of [-1,1]){
  let previous:number[]|undefined;
  for(let i=0;i<13;i++){
   const z=-l*.44+i*l*.88/12,cs=2*z/l;
   const x=side*w*.5*Math.sqrt(1-cs*cs)*(.72+.28*(1-cs)*.5),top=[x,y+.85,z];
   rod([x,y,z],top,.03,0xbcc8c7);
   if(previous)rod(previous,top,.035,0xbcc8c7);
   previous=top;
  }
 }}
 let judgeZ=-3.6,judgeWidth=4.6;
 if(id==='teahupoo'){
  hull(0,0,5.8,24,0,0x168d9e);root.name='Tahitian longboat and surrounding spectator flotilla';
  for(const x of [-2.25,2.25])for(const z of [-7,7])rod([x,0,z],[x,3.5,z],.045,0xf3e8c9);
  box([5.2,.10,6],[0,3.5,-4],0xefe0b6);sign('TAHITI / CHANNEL JUDGES',5,.48,[0,3.27,-.96]);
  for(let i=0;i<10;i++)guest(i%2?-2:2,-8+Math.floor(i/2)*3.6,i%3===0?'crew':i%3===1?'bikini':'fan',i+4);
  for(let i=0;i<8;i++){
   const a=i/8*Math.PI*2,x=Math.cos(a)*[15,21,18][i%3],z=Math.sin(a)*[22,27,23][i%3],deck=sea+.70;
   hull(x,z,3.2,9.5,deck,[0xf4e9ce,0x34a0aa,0xe19755,0x4a89a9][i%4]);
   for(let p=0;p<3;p++)guest(x+(p-1)*.73,z+(i%2?1.1:-1.1),p===1?'bikini':'fan',20+i*3+p,deck,p===0?'filming':undefined);
   if(i%2===0){rod([x-1.2,deck,z-2.5],[x-1.2,deck+2.2,z-2.5],.035,0xc3d1cb);rod([x+1.2,deck,z-2.5],[x+1.2,deck+2.2,z-2.5],.035,0xc3d1cb);box([3.0,.07,3.8],[x,deck+2.2,z-1],0xe5dcb9);}
  }
  camera(1.9,5);pennants([-2.25,3.65,7],[2.25,3.65,7],8);
 }else if(id==='hts'){
  hull(0,0,12.4,31,0,0xe8eeeb);rail(10.8,29,0);root.name='Anchored Mentawai surf charter cruiser';
  // Raised teak aft deck, glazed salon, bridge, flybridge rail and shade roof.
  box([9,.17,11],[0,.10,-7],0xb18b57);box([7.8,2.8,7.8],[0,1.5,-9],0xedeadf);
  box([7.9,1.17,.07],[0,1.95,-4.98],0x193f4d);
  for(const side of [-1,1])for(let i=0;i<4;i++)box([.08,1.05,1.30],[side*3.94,1.95,-11.6+i*1.6],0x284f58);
  box([9.1,.20,9.1],[0,3.03,-8.8],0xf0e9d9);box([5.0,1.4,3.4],[0,3.83,-10],0xdadfd8);box([5.05,.7,.08],[0,4,-8.25],0x294e5b);
  for(const x of [-3.5,3.5])rod([x,3.1,-5.1],[x,5.5,-5.1],.045,0xcbd2c8);
  box([8,.09,6.8],[0,5.48,-7.5],0xece1bb);rod([0,4.5,-10],[0,7,-10],.055,0xc2cac6);add(new T.SphereGeometry(.25,16,12),0xf0eee1,[0,6.6,-10]);
  sign('MENTAWAI / SURF CHARTER',8.2,.5,[0,2.94,-4.1]);judgeZ=-2.8;judgeWidth=6.3;
  for(let i=0;i<18;i++){const x=(i%2?1:-1)*(3.3+(i%3)*.40),z=-3+Math.floor(i/2)*1.45;guest(x,z,i%4===0?'crew':i%3===0?'bikini':'fan',i+8,0,i%5===0?'selfie':undefined);}
  for(const side of [-1,1]){box([1.0,.28,4.2],[side*4.5,.34,7.3],0xe7dfc6);box([.35,.25,4.2],[side*4.87,.62,7.3],0xefe9d5);}
  for(let i=0;i<4;i++)box([4.4,.20,1.2],[0,-.25-i*.2,14.8+i*.6],0xc2a577);
  for(let i=0;i<3;i++)hull(-18+i*18,-26,3.2,8,sea+.62,[0xded9c9,0x358c9a,0xc97b51][i]);
  camera(-4.5,4);camera(4.5,9);pennants([-4,4.1,10],[4,4.1,10],12);
 }else{
  root.name=FINISH_VENUES[id].title+' beach crowd';judgeZ=-3.7;judgeWidth=7.2;
  for(const x of [-5.4,5.4])for(const z of [-5.4,-1.7])rod([x,groundAt(x,z),z],[x,3.8,z],.045,0xd1d7d2);
  box([11.4,.1,4.6],[0,3.8,-3.5],0xe7dfbf);sign(id==='snapper'?'SNAPPER ROCKS / GOLD COAST':FINISH_VENUES[id].title,10.8,.55,[0,3.48,-1.12]);
  for(let i=0;i<28;i++){const x=(i%2?1:-1)*(4.1+i%4*.9),z=-3.2+Math.floor(i/4)*1.15;guest(x,z,i%4===0?'bikini':i%4===1?'pro':'fan',i+5,groundAt(x,z),i%5===0?'selfie':i%5===1?'filming':undefined,i%4===1?'mullet-tattoos':undefined);}
  for(const side of [-1,1]){const x=side*9,z=2,y=groundAt(x,z);rod([x,y,z],[x,y+5,z],.04,0xd3d8d1);const f=sign(id==='snapper'?'GOLD COAST':'PUNX',1.3,3.7,[x+.62,y+3,z],side<0?'#db6545':'#138ea0');flags.push(f);}
  camera(-8,1);camera(8,3);pennants([-8,4.1,6],[8,4.1,6],16);
 }
 const judgeSpots=Array.from({length:5},(_,i)=>[(i-2)*judgeWidth/5,judgeZ] as [number,number]);
 const tableZ=judgeZ+.65,tableY=groundAt(0,tableZ);
 box([judgeWidth+1,.12,.8],[0,tableY+.86,tableZ],0x126772);
 for(const x of [-judgeWidth*.43,judgeWidth*.43])rod([x,groundAt(x,tableZ),tableZ],[x,tableY+.83,tableZ],.045,0xb4c7c5);
 sign(FINISH_VENUES[id].title,judgeWidth+.8,.43,[0,tableY+.52,tableZ+.42]);
 for(const [m,gs] of parts){const g=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());if(g){geometry.add(g);const mesh=new T.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}}parts.clear();
 return {root,guests,judgeSpots,groundAt,update(t:number){flags.forEach((f,i)=>f.rotation.y=Math.sin(t*1.7+i)*.12);
 },dispose(){geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());extraMaterials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());root.removeFromParent();}};
}
