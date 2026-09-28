import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Guest} from './finish-crowd';
import {sampleReef} from './reef-topography';
import {finishVenueWorldPoint} from './finish-venue-profile';

/** An original, street-stage-style warung: a clear foreground, stocked shop,
 * and small looping actions. All dimensions are metres; terrain stays on-map. */
export function createDesertWarung(target:T.Vector3,length:number){
 const root=new T.Group();root.name='Desert Point beach warung · bamboo, thatch and timber';
 const fill=new T.PointLight(0xffdd9a,35,28,2);fill.position.set(-2,4,1);root.add(fill);
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
 const palette=new Map<number,T.MeshStandardMaterial>(),parts=new Map<T.Material,T.BufferGeometry[]>();
 const swinging:{mesh:T.Object3D;phase:number;amplitude:number}[]=[];
 const guests:Guest[]=[];
 const groundAt=(x:number,z:number)=>{const p=finishVenueWorldPoint('desert-point',target,x,z);return sampleReef('desert-point',p.x,p.z,length).height-target.y;};
 const floor=Math.max(...[-10,-3,4].flatMap(x=>[-6,-10,-13].map(z=>groundAt(x,z))))+.12;
 function canvasMap(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d')!);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;textures.add(map);return map;}
 const wood=canvasMap(256,256,c=>{c.fillStyle='#bca175';c.fillRect(0,0,256,256);for(let i=0;i<120;i++){c.strokeStyle=i%3?'#8e714744':'#f2d69a55';c.lineWidth=.5+i%3;c.beginPath();for(let y=0;y<=256;y+=8){const x=(i*31)%256+Math.sin(y*.028+i)*2;if(y===0)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();}});wood.wrapS=wood.wrapT=T.RepeatWrapping;
 const weave=canvasMap(256,256,c=>{c.fillStyle='#8c7047';c.fillRect(0,0,256,256);for(let y=0;y<32;y++)for(let x=0;x<32;x++){c.fillStyle=(x+y)%2?'#bca06d':'#977e53';c.fillRect(x*8,y*8,7,7);c.fillStyle='#d4bb84';c.fillRect(x*8,y*8,(x+y)%2?2:7,(x+y)%2?7:2);}});weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(7,2);
 const wallMat=new T.MeshStandardMaterial({map:weave,roughness:1,color:0xe4ce9d});materials.add(wallMat);
 function mat(color:number){if(!palette.has(color)){const m=new T.MeshStandardMaterial({color,roughness:.85});if([0xb8955e,0x89613c,0xd1ae73,0x806447].includes(color))m.map=wood;palette.set(color,m);materials.add(m);}return palette.get(color)!;}
 function part(g:T.BufferGeometry,color:number|T.Material,p:number[]=[0,0,0],rotation?:T.Euler){if(rotation)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(rotation));g.translate(p[0],p[1],p[2]);const m=typeof color==='number'?mat(color):color;if(!parts.has(m))parts.set(m,[]);parts.get(m)!.push(g);}
 const box=(s:number[],p:number[],c:number|T.Material)=>part(new T.BoxGeometry(s[0],s[1],s[2]),c,p);
 function rod(a:number[],b:number[],r:number,c:number){const from=new T.Vector3(...a),to=new T.Vector3(...b),d=to.clone().sub(from),g=new T.CylinderGeometry(r*.88,r,d.length(),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));part(g,c,from.add(to).multiplyScalar(.5).toArray());}
 function bamboo(x:number,z:number,top:number){const y=groundAt(x,z);rod([x,y,z],[x,top,z],.105,0xb8955e);for(let h=y+.3;h<top;h+=.42)part(new T.TorusGeometry(.105,.014,5,8),0x806447,[x,h,z],new T.Euler(Math.PI/2,0,0));}
 function mesh(g:T.BufferGeometry,m:T.Material,p:number[],name:string){geometries.add(g);materials.add(m);const o=new T.Mesh(g,m);o.position.fromArray(p);o.name=name;root.add(o);return o;}
 function sign(lines:string[],w:number,h:number,p:number[],bg='#264d42',fg='#ffedb4'){
  const map=canvasMap(1024,Math.max(128,Math.round(1024*h/w)),c=>{const ch=c.canvas.height;c.fillStyle=bg;c.fillRect(0,0,1024,ch);c.strokeStyle=fg;c.lineWidth=6;c.strokeRect(13,13,998,ch-26);c.textAlign='center';c.textBaseline='middle';lines.forEach((line,i)=>{c.font=`900 ${Math.floor(ch/(lines.length+1)*.72)}px Georgia`;c.fillStyle=fg;c.fillText(line,512,ch*(i+1)/(lines.length+1),960);});for(let i=0;i<32;i++){c.fillStyle='#281c1716';c.fillRect((i*173)%1024,(i*29)%ch,8+i%16,2);}});
  return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}),p,lines.join(' · '));
 }
 function guest(x:number,z:number,seed:number,role:Guest['role']='fan',y=groundAt(x,z)){guests.push({x,z,y,role,seed,skin:[0x996443,0xbc8258,0x754d33,0xd49b6e][seed%4],shirt:[0xd86543,0x34796b,0xf0c35c,0xe5d4ac][seed%4]});}
 // The shop sits on short timber footings on the beach, with an open sand forecourt.
 for(let i=0;i<44;i++)box([.31,.12,7.7],[-10+i*.32,floor,-9.7],i%3?0xb8955e:0x89613c);
 for(const x of [-10,-6.5,-3,.5,4])for(const z of [-5.7,-9.5,-13.5])bamboo(x,z,floor+3.7);
 box([14.2,3,.12],[-3,floor+1.55,-13.4],wallMat);
 for(const x of [-10,4])box([.13,2.8,7.7],[x,floor+1.5,-9.7],wallMat);
 for(let i=0;i<16;i++)box([.75,1.04,.16],[-8.7+i*.78,floor+.54,-5.8],i%3===0?0x39776a:0x806447);
 // Gabled straw roof: overlapping courses and ragged fibre ends, not a flat canopy.
 for(const side of [-1,1]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-10.9,floor+3.55,-9.5+side*4.9,4.9,floor+3.55,-9.5+side*4.9,-10.9,floor+5.85,-9.5,4.9,floor+5.85,-9.5],3));g.setIndex(side>0?[0,1,2,1,3,2]:[0,2,1,1,2,3]);g.computeVertexNormals();part(g,0x94703c);
  for(let row=0;row<12;row++)for(let i=0;i<108;i++){
   const u=row/12,v=Math.min(1.04,u+.135),x=-10.9+i*.147+Math.sin(i*9+row)*.026;
   rod([x,floor+5.88-u*2.3,-9.5+side*u*4.9],[x+.035*Math.sin(i),floor+5.88-v*2.3,-9.5+side*v*4.9],.030,[0xb38c50,0xcba360,0x9d7840,0xd5b378][(i+row)%4]);
  }
 }
 rod([-11,floor+5.89,-9.5],[5,floor+5.89,-9.5],.16,0xb8955e);
 for(const x of [-10.3,4.3])for(const z of [-5.2,-13.8])rod([x,floor+3.4,z],[x,floor+5.72,-9.5],.085,0x89613c);
 sign(['WARUNG OMBAK','DESERT POINT • LOMBOK'],9.2,1.1,[-3,floor+3.08,-4.5],'#42715b');
 // Shelving and a serving counter: bright packets, glass sweet jars and produce.
 box([11.7,.18,1.0],[-2.5,floor+1.15,-5.8],0x89613c);
 for(const y of [floor+.7,floor+1.5,floor+2.25])box([10.5,.11,.6],[-2.6,y,-12.8],0xb8955e);
 for(let i=0;i<30;i++)box([.24,.38,.17],[-7.5+(i%15)*.65,floor+.95+Math.floor(i/15)*.8,-12.43],[0xc64130,0xe9bd45,0x378f83,0xeba267][i%4]);
 for(let i=0;i<7;i++){
  const x=-7.6+i*.66,y=floor+1.45,z=-5.55;
  part(new T.CylinderGeometry(.22,.2,.45,14),0x86b9b2,[x,y,z]);part(new T.CylinderGeometry(.24,.24,.06,14),i%2?0xd55539:0xe2b956,[x,y+.26,z]);
  for(let k=0;k<11;k++)part(new T.SphereGeometry(.048,6,5),[0xf8db60,0xea6652,0xf2e3b9,0x83bd66][k%4],[x+Math.sin(k*2.4)*.14,y-.12+Math.floor(k/4)*.1,z+.19]);
 }
 sign(['PERMEN • SNACK'],3.5,.40,[-5.6,floor+.82,-5.69],'#9f4531');
 for(let col=0;col<10;col++){
  const pivot=new T.Group();pivot.position.set(-8.5+col*1.16,floor+2.6,-5.0);root.add(pivot);swinging.push({mesh:pivot,phase:col*.9,amplitude:.045});
  for(let row=0;row<3;row++){
   const g=new T.BoxGeometry(.34,.39,.075);geometries.add(g);const m=mat([0xc94934,0xf0c24a,0x478e65,0xef9856][(col+row)%4]);const packet=new T.Mesh(g,m);packet.position.set(0,-row*.44,0);pivot.add(packet);
   const label=sign([row%2?'KRIPIK':'SNACK'],.29,.16,[0,0,0],row%2?'#fff0bb':'#e7e2bb','#943d28');root.remove(label);label.position.set(0,-row*.44,.044);pivot.add(label);
  }
 }
 // Large refill bottles plus 1.5L drinking water; opaque tinted PET reads at stage distance.
 function bottle(x:number,y:number,z:number,big:boolean){const r=big?.29:.11,h=big?.82:.4;
  part(new T.CylinderGeometry(r*.83,r,h,16),0x609cb3,[x,y+h*.5,z]);part(new T.SphereGeometry(r,14,8),0x75afbd,[x,y+h*.88,z]);part(new T.CylinderGeometry(r*.3,r*.3,h*.18,12),0x256099,[x,y+h*1.2,z]);
  for(let j=0;j<3;j++)part(new T.TorusGeometry(r*.99,.018,5,14),0x82b6c5,[x,y+h*(.23+j*.21),z],new T.Euler(Math.PI/2,0,0));
  sign(['AQUA'],r*1.7,big?.18:.1,[x,y+h*.54,z+r+.01],'#f2eee0','#2460a2');
 }
 for(let i=0;i<8;i++)bottle(5.2+(i%4)*.69,groundAt(5.4,-7)+.05+Math.floor(i/4)*1.25,-7.1,true);
 for(let i=0;i<6;i++)bottle(-1.8+i*.3,floor+1.25,-5.6,false);
 // Food corner, hand-painted menu, enamel bowls and a simmering wok.
 sign(['NASI GORENG','NASI CAMPUR','KELAPA MUDA'],3.1,1.65,[6.3,floor+2.7,-4.8],'#f0d294','#793f27');
 for(const x of [5.1,7.5])rod([x,groundAt(x,-5),-5],[x,floor+3.6,-5],.055,0x89613c);
 box([3.1,.14,1.6],[6.2,floor+1.04,-8.9],0x89613c);
 for(const x of [5.1,7.3])for(const z of [-8.3,-9.5])rod([x,groundAt(x,z),z],[x,floor+1.04,z],.065,0xb8955e);
 part(new T.SphereGeometry(.5,20,12,0,Math.PI*2,Math.PI/2,Math.PI/2),0x293739,[6.1,floor+1.48,-8.6]);rod([6.4,floor+1.38,-8.6],[7.1,floor+1.65,-8.6],.043,0x293739);
 for(let i=0;i<3;i++)part(new T.CylinderGeometry(.23,.14,.13,14),0xf4edd4,[5.2+i*.6,floor+1.18,-9.3]);
 const steamMap=canvasMap(64,64,c=>{const gradient=c.createRadialGradient(32,32,1,32,32,30);gradient.addColorStop(0,'rgba(255,244,216,.4)');gradient.addColorStop(1,'rgba(255,244,216,0)');c.fillStyle=gradient;c.fillRect(0,0,64,64);});
 const steam:T.Sprite[]=[];for(let i=0;i<7;i++){const m=new T.SpriteMaterial({map:steamMap,transparent:true,depthWrite:false,opacity:.25});materials.add(m);const s=new T.Sprite(m);s.name='Wok steam';root.add(s);steam.push(s);}
 for(let i=0;i<18;i++){const x=1.2+(i%5)*.43,y=floor+1.34+Math.floor(i/5)*.14,z=-5.75-Math.floor(i/5)*.25;part(new T.SphereGeometry(.26,12,9),[0x98a14e,0x7e9244,0xb4ac62][i%3],[x,y,z]);}
 sign(['ES KELAPA'],2.8,.4,[1.8,floor+.82,-5.69],'#397969');
 // Chopped coconut shells in a basket and stools around small roadside tables.
 for(let i=0;i<7;i++)part(new T.SphereGeometry(.20,12,8,0,Math.PI*2,0,Math.PI/2),0x8a6239,[-8.8+(i%3)*.37,groundAt(-8.4,-3.8)+.12,-3.8-Math.floor(i/3)*.38],new T.Euler(Math.PI,0,0));
 for(const x of [-8.2,7.6]){
  const z=.9,y=groundAt(x,z);part(new T.CylinderGeometry(.7,.7,.1,20),0x806447,[x,y+.78,z]);rod([x,y,z],[x,y+.76,z],.09,0xb8955e);
  for(const dz of [-.9,.9]){const sy=groundAt(x,z+dz);box([.55,.12,.55],[x,sy+.43,z+dz],0xb8955e);for(const dx of [-.2,.2])rod([x+dx,sy,z+dz],[x+dx,sy+.39,z+dz],.04,0x89613c);}
  part(new T.SphereGeometry(.23,12,10),0x93a450,[x,y+1.00,z]);rod([x,y+1.1,z],[x+.08,y+1.38,z],.012,0xf3e6b9);
 }
 // A striped hanging cloth and rotating wall fan add independent, restrained loops.
 const cloth=sign(['SELAMAT DATANG'],1.3,2.0,[-9,floor+1.5,-5.1],'#c85e42');swinging.push({mesh:cloth,phase:2,amplitude:.035});
 const fan=new T.Group();fan.position.set(2.5,floor+2.6,-12.9);root.add(fan);
 for(let i=0;i<3;i++){const g=new T.BoxGeometry(.14,.63,.06);geometries.add(g);const blade=new T.Mesh(g,mat(0xa6b6a1));blade.position.set(Math.sin(i*2*Math.PI/3)*.24,Math.cos(i*2*Math.PI/3)*.24,0);blade.rotation.z=-i*2*Math.PI/3;fan.add(blade);}
 guest(-3,-7,91,'crew',floor+.06);guest(6.2,-10,93,'crew',floor+.06);
 for(let i=0;i<12;i++){const x=(i%2?-1:1)*(5.1+Math.floor(i/4)*1.4),z=-2.5+Math.floor(i/2)*.87;guest(x,z,12+i,i%4===0?'bikini':'fan');}
 // Small timber judges' desk in front of the shop; no floating platform or boats.
 const judgeSpots=Array.from({length:5},(_,i)=>[(i-2)*1.3,-2.8] as [number,number]);
 const deskY=Math.max(...judgeSpots.map(([x,z])=>groundAt(x,z)));
 box([7.1,.14,.8],[0,deskY+.85,-2.15],0x89613c);
 for(const x of [-3,3])rod([x,groundAt(x,-2.15),-2.15],[x,deskY+.8,-2.15],.06,0xb8955e);
 sign(['DESERT POINT • HEAT SCORES'],6.8,.44,[0,deskY+.53,-1.73],'#327167');
 for(const [m,gs] of parts){const g=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());if(g){const o=mesh(g,m,[0,0,0],'Warung structure and stock');o.castShadow=true;o.receiveShadow=true;}}parts.clear();
 return {root,guests,judgeSpots,groundAt,update(t:number){swinging.forEach(({mesh,phase,amplitude})=>mesh.rotation.z=Math.sin(t*1.6+phase)*amplitude);fan.rotation.z=-t*4;steam.forEach((s,i)=>{const u=(t*.28+i/7)%1;s.position.set(6.1+Math.sin(t*.7+i)*u*.35,floor+1.48+u*1.7,-8.6);s.scale.setScalar(.3+u*.9);s.material.opacity=Math.sin(u*Math.PI)*.27;});},dispose(){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());root.removeFromParent();}};
}
