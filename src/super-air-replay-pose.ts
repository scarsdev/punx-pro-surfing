import {SurfCameraRig,type SurfCameraInput} from './surf-camera';
import {Object3D,Quaternion,Box3,Vector3,PerspectiveCamera,MathUtils} from 'three';
/** Bone + carrier transforms only: animation mixers remain untouched. */
export function createReplayPose(subjects:readonly Object3D[]){
 const visible=(node:Object3D):boolean=>node.visible&&(!node.parent||visible(node.parent));
 const nodes:Object3D[]=[];for(const root of subjects)root.traverse(node=>nodes.push(node));
 const q=new Quaternion(),bounds=new Box3(),point=new Vector3();
 const chase=new SurfCameraRig();
 const chaseInput:SurfCameraInput={rider:new Vector3(),crest:new Vector3(),ahead:new Vector3(),height:0,speed:0,course:0,airHeight:0,airborne:true,superAir:true,airOrientation:new Quaternion(),airBounds:bounds,handedness:1,aspect:1,fov:45};
 const morphCounts=nodes.map(node=>(node as Object3D&{morphTargetInfluences?:number[]}).morphTargetInfluences?.length??0);
 const size=nodes.reduce((n,_,i)=>n+11+morphCounts[i],0);
 // Each part by name (and how many of that name came before it), so a pose recorded on one rig can be read on another:
 // the surfer's parts change as looks, boards and the model itself do, and a saved clip must outlive that.
 const seen=new Map<string,number>();
 const keys:readonly string[]=nodes.map((node,i)=>{const base=`${node.name||node.type}~${morphCounts[i]}`,n=seen.get(base)??0;seen.set(base,n+1);return `${base}#${n}`;});
 const offsets:number[]=[];{let o=0;nodes.forEach((_,i)=>{offsets.push(o);o+=11+morphCounts[i];});}
 return {
  keys,size,
  /** Reads poses recorded on another rig (`theirs`: its keys, in its order) as this rig's: each part by its name; a part
   * the other rig never had keeps `base`'s. Undefined where the two rigs are the same, part for part. */
  adapter(theirs:readonly string[]){
   if(theirs.length===keys.length&&theirs.every((k,i)=>k===keys[i]))return undefined;
   const at=new Map<string,number>();let o=0;for(const key of theirs){at.set(key,o);o+=11+(Number(key.slice(key.indexOf('~')+1,key.lastIndexOf('#')))||0);}
   const total=o,from=keys.map(key=>at.get(key)??-1),done=new WeakMap<Float32Array,Float32Array>();
   return (pose:Float32Array,base:Float32Array)=>{
    if(pose.length!==total)return base;
    let out=done.get(pose);if(out)return out;
    out=base.slice();for(let i=0;i<from.length;i++)if(from[i]>=0)out.set(pose.subarray(from[i],from[i]+11+morphCounts[i]),offsets[i]);
    done.set(pose,out);return out;
   };
  },
  capture(){const data=new Float32Array(size);let offset=0;nodes.forEach((node,i)=>{
   node.position.toArray(data,offset);node.quaternion.toArray(data,offset+3);node.scale.toArray(data,offset+7);data[offset+10]=Number(node.visible);offset+=11;
   const morphs=(node as Object3D&{morphTargetInfluences?:number[]}).morphTargetInfluences;
   for(let j=0;j<morphCounts[i];j++)data[offset++]=morphs![j];
  });return data;},
  apply(a:Float32Array,b=a,mix=0){let offset=0;nodes.forEach((node,i)=>{
   node.position.fromArray(a,offset);point.fromArray(b,offset);node.position.lerp(point,mix);
   node.quaternion.fromArray(a,offset+3);q.fromArray(b,offset+3);node.quaternion.slerp(q,mix);
   node.scale.fromArray(a,offset+7);point.fromArray(b,offset+7);node.scale.lerp(point,mix);node.visible=!!(mix<.5?a:b)[offset+10];offset+=11;
   const morphs=(node as Object3D&{morphTargetInfluences?:number[]}).morphTargetInfluences;
   for(let j=0;j<morphCounts[i];j++,offset++)morphs![j]=MathUtils.lerp(a[offset],b[offset],mix);
   node.updateMatrix();
  });for(const root of subjects)root.updateWorldMatrix(true,true);},
  camera(camera:PerspectiveCamera,handedness:number){
   bounds.makeEmpty();for(const node of nodes)if(node.type==='Bone'&&visible(node)){point.setFromMatrixPosition(node.matrixWorld);bounds.expandByPoint(point);}
   subjects[0].getWorldPosition(point);bounds.expandByPoint(point.clone().addScalar(-1));bounds.expandByPoint(point.clone().addScalar(1));
   bounds.expandByScalar(.2);
   chaseInput.rider.copy(point);chaseInput.rider.x*=handedness;
   if(handedness<0){const minX=bounds.min.x;bounds.min.x=-bounds.max.x;bounds.max.x=-minX;}
   chaseInput.airOrientation!.copy(subjects[0].quaternion);
   chaseInput.handedness=handedness;chaseInput.aspect=camera.aspect;
   // Replay the same low chase shot as gameplay, rising with the surfer.
   camera.clearViewOffset();camera.fov=45;
   chase.update(chaseInput,0,true);
   camera.position.copy(chase.position);camera.up.set(0,1,0);camera.lookAt(chase.target);
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  },
 };
}
