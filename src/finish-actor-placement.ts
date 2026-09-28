import {Box3,Group,type Object3D} from 'three';

/** Normalize before attaching to the venue, so island elevation cannot enter the bounds. */
export function createGroundedFinishActor(model:Object3D,height:number){
 const actor=new Group();actor.add(model);actor.updateMatrixWorld(true);
 const bounds=new Box3().setFromObject(model),sourceHeight=bounds.max.y-bounds.min.y;
 if(!Number.isFinite(sourceHeight)||sourceHeight<=0||!Number.isFinite(height)||height<=0)throw new Error('Finish actor must have a finite positive height');
 model.position.y-=bounds.min.y;
 const scale=height/sourceHeight;actor.scale.setScalar(scale);actor.updateMatrixWorld(true);
 return {actor,scale};
}
