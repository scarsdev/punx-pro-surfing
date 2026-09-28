import * as T from 'three';
import type {createHumanoidPopup} from './humanoid-popup';
import {solveHinge} from './humanoid-popup';

/** The calibrated game character is an invisible motion driver. The original
 * Tripo geometry, bind matrices, textures and weights are never modified. */
export function attachNativeSurfer(driver:ReturnType<typeof createHumanoidPopup>,native:T.Group){
 const actor=driver.root,source=driver.model,sourceWasVisible=source.visible;
 const height=new T.Box3().setFromObject(native);native.scale.setScalar(1.78/(height.max.y-height.min.y));native.rotation.y=-Math.PI/2;actor.add(native);
 const inv=new T.Matrix4();
 const update=()=>{actor.updateWorldMatrix(true,false);actor.updateMatrixWorld(true);inv.copy(actor.matrixWorld).invert();};
 const pose=(o:T.Object3D)=>{o.updateWorldMatrix(true,false);return new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);};
 const point=(o:T.Object3D)=>new T.Vector3().setFromMatrixPosition(pose(o));
 const orientation=(o:T.Object3D)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(pose(o)));
 const from=(n:string)=>{const b=source.getObjectByName(n);if(!b)throw Error('Missing driver joint '+n);return b;};
 const to=(n:string)=>{const b=native.getObjectByName(n);if(!b)throw Error('Missing native joint '+n);return b;};
 const nativeBones:T.Bone[]=[];native.traverse(o=>{if(o instanceof T.Bone)nativeBones.push(o);if(o instanceof T.SkinnedMesh)o.frustumCulled=false;});
 const nativeRest=nativeBones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
 const saved=[...driver.rests.values()].map(r=>({b:r.bone,p:r.bone.position.clone(),q:r.bone.quaternion.clone()}));
 for(const r of driver.rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}update();
 const mappings:[string,string,string?,string?][]=[['Hip','pelvis'],['Pelvis','pelvis'],['Waist','spine_01'],['Spine01','spine_02'],['Spine02','spine_03'],['NeckTwist01','neck_01'],['NeckTwist02','neck_01'],['Head','Head']];
 for(const [s,d] of [['L','l'],['R','r']])mappings.push([s+'_Clavicle','clavicle_'+d], [s+'_Upperarm','upperarm_'+d,s+'_Forearm','lowerarm_'+d],[s+'_Forearm','lowerarm_'+d,s+'_Hand','hand_'+d],[s+'_Hand','hand_'+d,undefined,'middle_01_'+d],[s+'_Thigh','thigh_'+d,s+'_Calf','calf_'+d],[s+'_Calf','calf_'+d,s+'_Foot','foot_'+d],[s+'_Foot','foot_'+d,s+'_ToeBase','ball_'+d],[s+'_ToeBase','ball_'+d]);
 // This export has terminal hand bones: no finger joints to establish palm
 // roll. Palm-plane normals measured from the weighted hand surface in bind
 // space (dorsal side); a one-axis alignment leaves an arbitrary wrist roll.
 const palmNormals={L:new T.Vector3(.570759,-.132513,-.810354).normalize(),R:new T.Vector3(-.632625,-.098457,-.768174).normalize()};
 const handFrame=(direction:T.Vector3,normal:T.Vector3)=>{const x=direction.clone().normalize(),z=new T.Vector3().crossVectors(x,normal).normalize(),y=new T.Vector3().crossVectors(z,x);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));};
 const palmBindings:{target:T.Object3D;donor:T.Object3D;nativeNormal:T.Vector3;sourceNormal:T.Vector3}[]=[];
 const bindings=mappings.map(([n,d,nc,dc])=>{
  const target=to(n),donor=from(d),qt=orientation(target),qs=orientation(donor),alignment=new T.Quaternion();
  if(n==='L_Hand'||n==='R_Hand'){
   const side=n[0] as 'L'|'R',suffix=side==='L'?'l':'r',direction=point(from('middle_01_'+suffix)).sub(point(donor));
   const width=point(from('index_01_'+suffix)).sub(point(from('pinky_01_'+suffix)));
   const normal=new T.Vector3().crossVectors(direction,width).normalize();if(normal.y<0)normal.negate();
   const localNormal=palmNormals[side],nativeFrame=handFrame(new T.Vector3(0,1,0),localNormal),sourceFrame=handFrame(direction,normal);
   // Project the measured normal onto the plane perpendicular to the hand axis.
   const dorsal=localNormal.clone().setY(0).normalize(),sourceDorsal=new T.Vector3(0,1,0).applyQuaternion(sourceFrame);
   palmBindings.push({target,donor,nativeNormal:dorsal,sourceNormal:sourceDorsal.applyQuaternion(qs.clone().invert())});
   return {target,donor,correction:qs.invert().multiply(sourceFrame).multiply(nativeFrame.invert())};
  }
  if(n==='L_Forearm'||n==='R_Forearm'){
   const side=n[0] as 'L'|'R',suffix=side==='L'?'l':'r',hand=from('hand_'+suffix);
   const fingers=point(from('middle_01_'+suffix)).sub(point(hand)),width=point(from('index_01_'+suffix)).sub(point(from('pinky_01_'+suffix)));
   const normal=new T.Vector3().crossVectors(fingers,width).normalize();if(normal.y<0)normal.negate();
   const nativeNormal=palmNormals[side].clone().applyQuaternion(orientation(to(side+'_Hand')));
   const restFrame=handFrame(point(to(side+'_Hand')).sub(point(target)),nativeNormal);
   const desiredFrame=handFrame(point(hand).sub(point(donor)),normal);
   // Transfer forearm roll too, so correcting the palm does not wind the wrist
   // skin around an otherwise uncorrected lower arm.
   alignment.copy(desiredFrame).multiply(restFrame.invert());
   return {target,donor,correction:qs.invert().multiply(alignment).multiply(qt)};
  }
  if(dc){const a=nc?point(to(nc)).sub(point(target)):new T.Vector3(0,1,0).applyQuaternion(qt);const b=point(from(dc)).sub(point(donor));alignment.setFromUnitVectors(a.normalize(),b.normalize());}
  return {target,donor,correction:qs.invert().multiply(alignment).multiply(qt)};
 });
 const setQ=(bone:T.Object3D,q:T.Quaternion)=>{bone.quaternion.copy(orientation(bone.parent!).invert().multiply(q));bone.updateWorldMatrix(false,true);};
 const move=(bone:T.Object3D,p:T.Vector3)=>{bone.position.copy(bone.parent!.worldToLocal(actor.localToWorld(p.clone())));bone.updateWorldMatrix(false,true);};
 const aim=(bone:T.Object3D,child:T.Object3D,target:T.Vector3)=>{const start=point(bone);const q=new T.Quaternion().setFromUnitVectors(point(child).sub(start).normalize(),target.clone().sub(start).normalize()).multiply(orientation(bone));setQ(bone,q);};
 const legs=['L','R'].map(s=>({up:to(s+'_Thigh'),low:to(s+'_Calf'),end:to(s+'_Foot'),a:point(to(s+'_Thigh')).distanceTo(point(to(s+'_Calf'))),b:point(to(s+'_Calf')).distanceTo(point(to(s+'_Foot')))}));
 const arms=['L','R'].map(s=>({up:to(s+'_Upperarm'),low:to(s+'_Forearm'),end:to(s+'_Hand'),a:point(to(s+'_Upperarm')).distanceTo(point(to(s+'_Forearm'))),b:point(to(s+'_Forearm')).distanceTo(point(to(s+'_Hand')))}));
 function sole(model:T.Object3D,bone:T.Object3D,names:string[]){const points:T.Vector3[]=[];const inverse=bone.matrixWorld.clone().invert();model.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;o.skeleton.update();const indices=o.geometry.getAttribute('skinIndex'),weights=o.geometry.getAttribute('skinWeight');for(let i=0;i<indices.count;i++){let w=0;for(let k=0;k<4;k++)if(names.includes(o.skeleton.bones[indices.getComponent(i,k)].name))w+=weights.getComponent(i,k);if(w>.8)points.push(o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld).applyMatrix4(inverse));}});return points;}
 const soles=['L','R'].map((s,i)=>({native:sole(native,to(s+'_Foot'),[s+'_Foot',s+'_ToeBase']),source:sole(source,from('foot_'+(i?'r':'l')),['foot_'+(i?'r':'l'),'ball_'+(i?'r':'l')])}));
 for(const r of saved){r.b.position.copy(r.p);r.b.quaternion.copy(r.q);}source.visible=false;update();
 let maxFootError=0,maxPalmError=0;let diagnostics:{side:string;target:number[];source:number[];native:number[];counts:number[];palmError?:number}[]=[];
 function footprint(points:T.Vector3[],matrix:T.Matrix4){const bounds=new T.Box3();for(const p of points)bounds.expandByPoint(p.clone().applyMatrix4(matrix));return new T.Vector3((bounds.min.x+bounds.max.x)/2,bounds.min.y,(bounds.min.z+bounds.max.z)/2);}
 function solve(chain:typeof legs[number],target:T.Vector3,pole:T.Vector3){const q=orientation(chain.end),result=solveHinge(point(chain.up),target,pole,chain.a,chain.b);aim(chain.up,chain.low,result.joint);aim(chain.low,chain.end,result.end);setQ(chain.end,q);return point(chain.end).distanceTo(target);}
 return {native,update(){
  for(const r of nativeRest){r.b.position.copy(r.p);r.b.quaternion.copy(r.q);r.b.scale.copy(r.s);}update();
  for(const {target,donor,correction} of bindings)setQ(target,orientation(donor).multiply(correction));
  // Preserve the driver joint layout as well as rotations. The candidate has
  // a shorter torso and longer arms; endpoint-only IK otherwise folds reaches.
  for(const {target,donor} of bindings)move(target,point(donor));
  update();
  for(const chain of [...legs,...arms]){chain.a=point(chain.up).distanceTo(point(chain.low));chain.b=point(chain.low).distanceTo(point(chain.end));}
  maxFootError=maxPalmError=0;diagnostics=[];
  for(let i=0;i<2;i++){
   const suffix=i?'r':'l',leg=legs[i],foot=from('foot_'+suffix);
   // Match the actual sole footprint, allowing the native ankle height/foot shape.
   const target=point(foot),nativeMatrix=pose(leg.end);nativeMatrix.setPosition(target);
   if(soles[i].source.length&&soles[i].native.length)target.add(footprint(soles[i].source,pose(foot)).sub(footprint(soles[i].native,nativeMatrix)));
   const knee=point(from('calf_'+suffix));const pole=knee.clone().sub(point(from('thigh_'+suffix))).lerp(knee.clone().sub(point(foot)),.5);
   maxFootError=Math.max(maxFootError,solve(leg,target,pole));diagnostics.push({side:suffix,target:target.toArray(),source:footprint(soles[i].source,pose(foot)).toArray(),native:footprint(soles[i].native,pose(leg.end)).toArray(),counts:[soles[i].source.length,soles[i].native.length]});
   const arm=arms[i],palm=point(from('hand_'+suffix)).lerp(point(from('middle_01_'+suffix)),.55);
   const palmOffset=new T.Vector3(0,.037*native.scale.x,0).applyQuaternion(orientation(arm.end));
   const wrist=palm.clone().sub(palmOffset),elbow=point(from('lowerarm_'+suffix));const elbowPole=elbow.clone().sub(point(from('upperarm_'+suffix))).lerp(elbow.clone().sub(point(from('hand_'+suffix))),.5);
   const palmError=solve(arm,wrist,elbowPole);maxPalmError=Math.max(maxPalmError,palmError);diagnostics[i].palmError=palmError;
  }
  native.updateMatrixWorld(true);native.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.update();});
 },get metrics(){return {maxFootError,maxPalmError,maxPalmAngle:Math.max(...palmBindings.map(b=>b.nativeNormal.clone().applyQuaternion(orientation(b.target)).angleTo(b.sourceNormal.clone().applyQuaternion(orientation(b.donor))))),diagnostics,preservesSourceSurface:true,fingerArticulation:false};},dispose(){native.removeFromParent();source.visible=sourceWasVisible;disposeNativeSurfer(native);}};
}

/** The loaded native scene owns these resources; never dispose the motion driver. */
export function disposeNativeSurfer(native:T.Object3D){
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>(),skeletons=new Set<T.Skeleton>();
 native.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const material of Array.isArray(o.material)?o.material:[o.material])materials.add(material);}if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);});
 materials.forEach(material=>{for(const value of Object.values(material))if(value instanceof T.Texture)textures.add(value);material.dispose();});
 textures.forEach(texture=>texture.dispose());geometries.forEach(geometry=>geometry.dispose());skeletons.forEach(skeleton=>skeleton.dispose());
}
