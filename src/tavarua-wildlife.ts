import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
let monkeySource:Promise<GLTF>|undefined;
import {tavaruaBeachHeight} from './tavarua-island';
import {createGroundedFinishActor} from './finish-actor-placement';

/** Small authored island characters; independent of gameplay and scoring. */
export function createTavaruaWildlife(options:{monkeysOnly?:boolean;monkeyPositions?:[number,number,number][]}={}){
 const root=new T.Group();root.name='Tropical birds, pelicans and playful island monkeys';
 let disposed=false,licensedMonkeys=false,lastTime=0;const mixers:T.AnimationMixer[]=[],skeletons:T.Skeleton[]=[];
 const geos:T.BufferGeometry[]=[],materials=new Map<number,T.MeshStandardMaterial>();
 function material(c:number){if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.67}));return materials.get(c)!;}
 function mesh(g:T.BufferGeometry,c:number,parent:T.Object3D,at:number[]=[0,0,0]){geos.push(g);const m=new T.Mesh(g,material(c));m.position.fromArray(at);m.castShadow=true;parent.add(m);return m;}
 function ellipsoid(parent:T.Object3D,at:number[],size:number[],c:number){const g=new T.SphereGeometry(1,18,12);g.scale(...size as [number,number,number]);return mesh(g,c,parent,at);}
 function tube(parent:T.Object3D,points:number[][],r:number,c:number){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),18,r,7,false),c,parent);}
 const base=tavaruaBeachHeight(0,0),birds:{root:T.Group;wings:T.Group[];kind:string;index:number}[]=[];
 // Three quiet offshore seabirds replace the busy mixed flock. Streamlined
 // bodies, swept continuous wings and forked tails read at broadcast distance.
 for(let i=0;i<(options.monkeysOnly?0:3);i++){
  const b=new T.Group();root.add(b);b.name='Offshore seabird';
  ellipsoid(b,[0,0,0],[.105,.11,.31],0xe8e6d8);
  ellipsoid(b,[0,.09,.26],[.087,.082,.13],0xf4eed8);
  ellipsoid(b,[0,.14,.26],[.080,.035,.115],0x303b3e);
  const beak=mesh(new T.ConeGeometry(.028,.20,12),0x303b3e,b,[0,.07,.43]);beak.rotation.x=Math.PI/2;
  for(const side of [-1,1])ellipsoid(b,[side*.080,.102,.31],[.011,.012,.014],0x131c20);
  const wings:T.Group[]=[];
  for(const side of [-1,1]){
   const wing=new T.Group();wing.position.set(side*.075,.035,.015);b.add(wing);wings.push(wing);
   const vertices:number[]=[],sections=18;
   const at=(j:number,edge:number)=>{const u=j/sections;return new T.Vector3(side*u*.94,Math.sin(u*Math.PI)*.065,.13-u*u*.52-edge*(.30*Math.sin((u*.88+.09)*Math.PI)));};
   for(let j=0;j<sections;j++){const a=at(j,0),c=at(j,1),d=at(j+1,1),e=at(j+1,0);vertices.push(...a,...c,...e,...e,...c,...d);}
   const wingGeo=new T.BufferGeometry();wingGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));wingGeo.computeVertexNormals();const wm=mesh(wingGeo,0xd1d7cf,wing);(wm.material as T.MeshStandardMaterial).side=T.DoubleSide;
   const tips:T.BufferGeometry[]=[];
   for(let f=0;f<6;f++){const g=new T.SphereGeometry(1,10,6);g.scale(.19-f*.017,.012,.027);g.rotateY(side*(.30+f*.10));g.translate(side*(.65+f*.041),.018,-.33-f*.053);tips.push(g);}
   mesh(mergeGeometries(tips)!,0x4c5759,wing);tips.forEach(g=>g.dispose());
   const tail=new T.BufferGeometry();tail.setAttribute('position',new T.Float32BufferAttribute([0,0,-.21,side*.13,0,-.66,side*.08,.02,-.29],3));tail.computeVertexNormals();const tm=mesh(tail,0xe8e6d8,b);(tm.material as T.MeshStandardMaterial).side=T.DoubleSide;
  }
  // Merge rigid anatomy by material; only two wing pivots animate.
  for(const parent of [b,...wings]){
   const groups=new Map<T.Material,T.BufferGeometry[]>();
   for(const child of [...parent.children])if(child instanceof T.Mesh){child.updateMatrix();const g=child.geometry.clone().applyMatrix4(child.matrix);g.deleteAttribute('uv');const flat=g.index?g.toNonIndexed():g;if(flat!==g)g.dispose();const mat=child.material as T.Material;if(!groups.has(mat))groups.set(mat,[]);groups.get(mat)!.push(flat);parent.remove(child);}
   for(const [mat,parts] of groups){const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());geos.push(g);parent.add(new T.Mesh(g,mat));}
  }
  birds.push({root:b,wings,kind:'seabird',index:i});
 }
 const monkeys:{root:T.Group;head:T.Group;arm:T.Group;tail:T.Mesh}[]=[];
 for(let i=0;i<2;i++){
  const monkey=new T.Group();monkey.name='Playful coconut monkey';monkey.position.set(-9-i*3,tavaruaBeachHeight(-9-i*3,2+i*3)-base,2+i*3);if(options.monkeyPositions?.[i])monkey.position.fromArray(options.monkeyPositions[i]);monkey.rotation.y=.6-i*.8;root.add(monkey);
  const fur=i?0x785541:0x9e7754,face=0xc3a485;
  ellipsoid(monkey,[0,.40,0],[.22,.31,.16],fur);ellipsoid(monkey,[0,.41,.115],[.16,.24,.055],face);
  const head=new T.Group();head.position.set(0,.78,.03);monkey.add(head);
  ellipsoid(head,[0,0,0],[.21,.20,.18],fur);ellipsoid(head,[0,-.015,.12],[.155,.14,.087],face);
  for(const side of [-1,1]){ellipsoid(head,[side*.20,0,0],[.07,.09,.037],face);ellipsoid(head,[side*.066,.028,.19],[.025,.026,.012],0x221d18);ellipsoid(head,[side*.064,.037,.203],[.007,.008,.005],0xf3f0dc);}
  ellipsoid(head,[0,-.035,.22],[.035,.027,.019],0x6f5747);
  for(const side of [-1,1]){ellipsoid(monkey,[side*.19,.21,.1],[.13,.16,.19],fur);ellipsoid(monkey,[side*.22,.065,.22],[.095,.052,.14],face);}
  const arm=new T.Group();arm.position.set(-.19,.60,0);monkey.add(arm);tube(arm,[[0,0,0],[-.09,-.18,.07],[.02,-.29,.24]],.063,fur);ellipsoid(arm,[.02,-.29,.24],[.067,.075,.04],face);
  tube(monkey,[[.19,.61,0],[.29,.41,.11],[.11,.29,.25]],.063,fur);ellipsoid(monkey,[.11,.29,.25],[.065,.07,.04],face);
  ellipsoid(monkey,[.02,.25,.29],[.15,.15,.14],0x957840);
  const tail=tube(monkey,[[0,.25,-.1],[.22,.15,-.39],[.44,.10,-.45],[.52,.3,-.40],[.41,.43,-.32]],.039,fur);monkeys.push({root:monkey,head,arm,tail});
 }
 monkeySource??=new GLTFLoader().setPriority('low').loadAsync('/assets/tavarua-cc/monkey.glb');
 monkeySource.then(source=>{
  if(disposed)return;
  monkeys.forEach(({root:m},i)=>{
   m.clear();const model=clone(source.scene),{actor:holder}=createGroundedFinishActor(model,.96);m.add(holder);
   model.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}if(o instanceof T.SkinnedMesh)skeletons.push(o.skeleton);});
   const mixer=new T.AnimationMixer(model);if(source.animations[0]){const action=mixer.clipAction(source.animations[0]);action.play();action.time=i*1.2;action.timeScale=.65;}mixers.push(mixer);
  });licensedMonkeys=true;
 }).catch(error=>console.warn('CC0 monkey could not load; retaining authored fallback.',error));
 return {root,update(t:number){
  const dt=Math.max(0,Math.min(.05,t-lastTime));lastTime=t;mixers.forEach(m=>m.update(dt));
  birds.forEach(({root:b,wings,index:i})=>{
   const a=t*.025+i*2.1,r=15+i*4;
   b.position.set(Math.cos(a)*r,6.5+i*.8+Math.sin(a*2)*.35,Math.sin(a)*8-38-i*7);
   b.rotation.y=Math.atan2(-Math.sin(a)*r,Math.cos(a)*8);b.rotation.z=Math.sin(a)*.10;
   const stroke=Math.max(0,Math.sin(t*.42+i*2))**8;
   wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.13+Math.sin(t*4.8+i)*.36*stroke));
  });
  if(!licensedMonkeys)monkeys.forEach((m,i)=>{m.head.rotation.y=Math.sin(t*.7+i)*.26;m.head.rotation.z=Math.sin(t*1.1+i)*.07;m.arm.rotation.z=Math.sin(t*1.3+i)*.13;m.tail.rotation.y=Math.sin(t*.9+i)*.10;});
 },dispose(){disposed=true;mixers.forEach(m=>m.stopAllAction());new Set(skeletons).forEach(s=>s.dispose());geos.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.removeFromParent();}};
}
