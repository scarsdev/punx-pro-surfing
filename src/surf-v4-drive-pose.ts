import * as T from 'three';

/** Small upper-body anticipation on top of the authored stance. Feet, pelvis,
 * elbows and wrists are untouched. Turn intent leads the shoulders, while the
 * neck looks further through the line. Never applied to a grab, entry or air. */
export function createV4DrivePose(model:T.Object3D){
 const spine=['spine_01','spine_02','spine_03'].map(n=>model.getObjectByName(n)).filter((b):b is T.Object3D=>!!b);
 const neck=model.getObjectByName('neck_01');
 const saved=new Map<T.Object3D,T.Quaternion>();
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const q=new T.Quaternion(),parent=new T.Quaternion(),delta=new T.Quaternion(),up=new T.Vector3(0,1,0),reclineAxis=new T.Vector3(0,0,1);
 let lead=0,recline=0;
 const orientation=(b:T.Object3D,out:T.Quaternion)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);return out.setFromRotationMatrix(rotation).normalize();};
 function restore(){for(const [bone,value]of saved)bone.quaternion.copy(value);saved.clear();}
 function turn(bone:T.Object3D,angle:number,axis=up){
  if(!saved.has(bone))saved.set(bone,bone.quaternion.clone());orientation(bone,q);orientation(bone.parent!,parent);
  delta.setFromAxisAngle(axis,angle);bone.quaternion.copy(parent.invert().multiply(q.premultiply(delta)));bone.updateWorldMatrix(false,true);
 }
 const squareRecline=(clip:string,time:number)=>{
 if(clip==='PowerCarveExit')return .14*(1-T.MathUtils.smoothstep(time,0,.58));
  if(clip!=='PowerCarve')return 0;
  const opening=T.MathUtils.smoothstep(time,.08,.36)*(1-T.MathUtils.smoothstep(time,.78,1.18));
  const loaded=T.MathUtils.smoothstep(time,.70,1.18);
  const settling=1-T.MathUtils.smoothstep(time,1.10,1.55);
  // Open the chest into the high face, then let the loaded drive fold the
  // torso down and around before the short exit layer eases the pressure.
  return .56*opening+.14*loaded*(.75+.25*settling);
 };
 return {restore,clear(){restore();lead=recline=0;},update(dt:number,lean:number,yaw:number,stanceSign:number,enabled:boolean,clip='Trim',clipTime=0){
  if(!enabled){lead=recline=0;return;}
  const target=T.MathUtils.clamp(-(yaw*.08+lean*.10)*stanceSign,-.24,.24);
  const targetRecline=squareRecline(clip,Math.max(0,Number.isFinite(clipTime)?clipTime:0));
  if(dt>0)lead+=(target-lead)*(1-Math.exp(-dt/.09));
  if(dt>0)recline+=(targetRecline-recline)*(1-Math.exp(-dt/.07));
  model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
  for(const bone of spine){turn(bone,lead/3);turn(bone,recline/3,reclineAxis);}
  if(neck){turn(neck,lead*.6);turn(neck,recline*.28,reclineAxis);}
 }};
}
