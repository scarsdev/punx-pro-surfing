import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {Guest} from './finish-crowd';
import {solveCrowdArm,orientCrowdBone} from './finish-arm-pose';
import {createGroundedFinishActor} from './finish-actor-placement';

let sources:Promise<[GLTF,GLTF]>|undefined;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1,0);
/** Quaternius CC0 skinned adult characters, with authored ceremony gestures. */
export function createLicensedFinishCrowd(guests:Guest[],options:{movement?:'ceremony'|'beach'}={}){
 const root=new T.Group();root.name='CC0 skinned event crowd';
 const people:{actor:T.Group;guest:Guest;size:number;bones:Map<string,{bone:T.Bone;q:T.Quaternion;world:T.Quaternion;point:T.Vector3}>;yaw:T.Quaternion}[]=[];
 const extraGeos:T.BufferGeometry[]=[],extraMaps:T.Texture[]=[];const details=new Map<Guest,{phone?:T.Mesh;hair?:T.Mesh;tattoos:T.Mesh[]}>();
 const owned:T.Material[]=[],skeletons:T.Skeleton[]=[];let disposed=false,ready=false;
 sources??=Promise.all([new GLTFLoader().setPriority('low').loadAsync('/assets/tavarua-cc/crowd-male.glb'),new GLTFLoader().setPriority('low').loadAsync('/assets/tavarua-cc/crowd-female.glb')]);
 const loaded=sources.then(models=>{
  if(disposed)return false;
  for(const guest of guests){
   const model=clone(models[guest.role==='bikini'?1:0].scene);
   const {actor,scale:size}=createGroundedFinishActor(model,1.73+(guest.seed%5)*.025);
   const bones=new Map<string,{bone:T.Bone;q:T.Quaternion;world:T.Quaternion;point:T.Vector3}>();
   model.traverse(o=>{
    if(o instanceof T.Bone)bones.set(o.name,{bone:o,q:o.quaternion.clone(),world:o.getWorldQuaternion(new T.Quaternion()),point:o.getWorldPosition(V())});
    if(o instanceof T.Mesh){
     o.castShadow=true;o.receiveShadow=true;
     if(o instanceof T.SkinnedMesh)skeletons.push(o.skeleton);
     const mats=Array.isArray(o.material)?o.material:[o.material];
     const copies=mats.map(source=>{const m=source.clone() as T.MeshStandardMaterial;owned.push(m);
      if(m.name.startsWith('BeachSkin')){m.color.setHex(guest.skin).lerp(new T.Color(0xffffff),.45);m.roughness=.68;}
      if(m.name==='EventShirt'){m.color.setHex(guest.shirt);m.roughness=.9;}
      if(m.name==='Boardshorts')m.color.setHex(guest.role==='judge'?0xc6b38e:guest.seed%3===0?0x194f60:0x172f3c);
      if(m.name.includes('Hair')){m.color.setHex(guest.seed%4===0?0xae8451:guest.seed%4===1?0x694835:0x252622);m.roughness=.8;}
      return m;});o.material=Array.isArray(o.material)?copies:copies[0];
     if(o.name==='EventShirt'&&guest.role==='pro')o.visible=false;
    }
   });
   const yaw=new T.Quaternion().setFromAxisAngle(Y,Math.atan2(-guest.x,-guest.z));actor.quaternion.copy(yaw);actor.position.set(guest.x,guest.y,guest.z);
   root.add(actor);people.push({actor,guest,size,bones,yaw});
  }
  for(const {guest:g} of people){
   const detail:{phone?:T.Mesh;hair?:T.Mesh;tattoos:T.Mesh[]}={tattoos:[]};
   const prop=(geometry:T.BufferGeometry,material:T.Material)=>{extraGeos.push(geometry);owned.push(material);const mesh=new T.Mesh(geometry,material);root.add(mesh);return mesh;};
   if(g.activity==='selfie'||g.activity==='filming')detail.phone=prop(new T.BoxGeometry(.076,.155,.012),new T.MeshStandardMaterial({color:0x162330,roughness:.28,metalness:.4}));
   if(g.appearance==='mullet-tattoos'){
    const geo=new T.SphereGeometry(1,16,12);geo.scale(.115,.19,.075);detail.hair=prop(geo,new T.MeshStandardMaterial({color:g.seed%2?0x8d6a3d:0x322b22,roughness:.95}));
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.strokeStyle='#21322b';ctx.lineWidth=3;
    for(let line=0;line<12;line++){ctx.beginPath();for(let step=0;step<24;step++){const x=step*6,y=line*12+Math.sin(step*.45+line)*7;if(step===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
    const map=new T.CanvasTexture(canvas);extraMaps.push(map);
    for(let side=0;side<2;side++)detail.tattoos.push(prop(new T.CylinderGeometry(.067,.061,.22,16,1,true),new T.MeshBasicMaterial({map,transparent:true,opacity:.66,depthWrite:false,side:T.DoubleSide})));
   }
   details.set(g,detail);
  }
  ready=true;return true;
 }).catch(error=>{console.warn('Tavarua character pack could not load; using articulated fallback.',error);return false;});
 function update(t:number,reveal:number){
  if(!ready)return;
  for(const {actor,guest:g,bones,yaw} of people){
   for(const b of bones.values())b.bone.quaternion.copy(b.q);
   actor.updateMatrixWorld(true);
   const point=(name:string)=>bones.get(name)!.bone.getWorldPosition(V());
   const actorWorld=actor.getWorldQuaternion(new T.Quaternion());
   function aim(name:string,child:string,target:T.Vector3,normal:T.Vector3){
    const rest=bones.get(name)!,childRest=bones.get(child)!;
    orientCrowdBone(rest.bone,childRest.point.clone().sub(rest.point),rest.world,actorWorld,target,normal);
   }
   for(const [s,side] of [['l',1],['r',-1]] as const){
    const upper=`upperarm_${s}`,lower=`lowerarm_${s}`,hand=`hand_${s}`;
    const shoulder=point(upper),fore=point(lower),wrist=point(hand),a=shoulder.distanceTo(fore),b=fore.distanceTo(wrist);
    const cheer=reveal*(.75+.25*Math.sin(t*2.0+g.seed));
    let offset=V(side*.09,-.49,.06);
    if(options.movement==='beach'){
     const gesture=T.MathUtils.smoothstep(Math.sin(t*.55+g.seed*1.7),.2,.95)*(side===(g.seed%2?1:-1)?1:.18);
     offset.set(side*(.065+.035*gesture),-.49+.13*gesture,.07+.15*gesture);
    }
    else if(g.activity==='selfie')offset.set(side>0?.40:-.10,side>0?.13:-.48,.31);
    else if(g.activity==='filming')offset.set(-side*.035,.04,.43);
    else if(g.activity==='fishing')offset.set(-side*.03,-.28,.39);
    else if(g.role==='judge')offset.set(side*.02,-.22+reveal*.70,.30);
    else if(g.role==='camera')offset.set(-side*.035,-.06,.42);
    else if(g.role==='crew')offset.set(side*.10,-.22+Math.max(0,side)*cheer*.46,.22);
    else if(g.seed%2===0)offset.set(side*(.10+.14*cheer),-.14+.60*cheer,.14);
    else offset.set(-side*(.13+.07*Math.sin(t*5.8+g.seed)),-.16,.34);
    const target=shoulder.clone().add(offset.applyQuaternion(actorWorld));
    // Elbows settle down and slightly back; they never swivel forward arbitrarily.
    const pole=V(side*.20,-.65,-.60).applyQuaternion(actorWorld);
    const pose=solveCrowdArm(shoulder,target,a,b,pole);
    aim(upper,lower,pose.elbow,pose.normal);aim(lower,hand,pose.wrist,pose.normal);
   }
   const detail=details.get(g);
   if(detail?.phone){detail.phone.position.copy(root.worldToLocal(point('hand_l')));detail.phone.position.y+=.05;detail.phone.quaternion.copy(yaw);detail.phone.rotation.x=-.18;}
   if(detail?.hair){detail.hair.position.copy(root.worldToLocal(point('Head'))).add(V(0,.04,-.10).applyQuaternion(yaw));detail.hair.quaternion.copy(yaw);}
   detail?.tattoos.forEach((tattoo,i)=>{const side=i?'r':'l',a=root.worldToLocal(point(`upperarm_${side}`)),b=root.worldToLocal(point(`lowerarm_${side}`));tattoo.position.copy(a).lerp(b,.55);tattoo.quaternion.setFromUnitVectors(Y,b.sub(a).normalize());});
   const head=bones.get('Head');if(head)head.bone.quaternion.copy(head.q).multiply(new T.Quaternion().setFromAxisAngle(Y,Math.sin(t*.7+g.seed)*.055));
  }
 }
 return {root,loaded,get ready(){return ready;},update,dispose(){disposed=true;extraGeos.forEach(g=>g.dispose());extraMaps.forEach(t=>t.dispose());owned.forEach(m=>m.dispose());new Set(skeletons).forEach(s=>s.dispose());root.removeFromParent();}};
}
