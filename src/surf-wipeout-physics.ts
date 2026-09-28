import * as T from 'three';
/** Damped angular joints driven by the same water-impact clock. The existing
 * skeleton keeps its bone lengths and base pose; local joints add inertial flail. */
export function createWipeoutJoints(model:T.Object3D){
 const joints:Array<{bone:T.Bone;angle:number;speed:number;axis:T.Vector3;seed:number}>=[];
 model.traverse(o=>{if(o instanceof T.Bone&&/^(upperarm|lowerarm|thigh|calf|spine_02|neck_01)/.test(o.name)){const i=joints.length;joints.push({bone:o,angle:0,speed:0,axis:new T.Vector3(i%2?1:0,0,i%2?0:1),seed:i*.73});}});
 const q=new T.Quaternion();let last=0;
 return {reset(){last=0;for(const j of joints){j.angle=0;j.speed=0;}},update(elapsed:number,wet:number,severity:number,recovery:number){
  if(elapsed<last)this.reset();let remaining=Math.min(.1,Math.max(0,elapsed-last));last=elapsed;
  while(remaining>1e-7){const h=Math.min(1/120,remaining);for(const j of joints){const torque=(wet<0?10:22)*severity*Math.sin(elapsed*(wet<0?6:10)+j.seed);j.speed+=(torque-j.angle*32-j.speed*(wet<0?4:8))*h;j.angle=T.MathUtils.clamp(j.angle+j.speed*h,-.9,.9);}remaining-=h;}
  for(const j of joints)j.bone.quaternion.multiply(q.setFromAxisAngle(j.axis,j.angle*(1-recovery)));
 }};
}
export function createWipeoutEquipment(board:T.Group){
 const root=new T.Group();root.name='Wipeout leash and broken board';
 const positions=new Float32Array(33*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));const material=new T.LineBasicMaterial({color:0x303a38,transparent:true,opacity:.8});const line=new T.Line(g,material);line.frustumCulled=false;root.add(line);
 const halves=[new T.Group(),new T.Group()];root.add(...halves);let built=false;
 function build(){if(built)return;built=true;board.updateMatrixWorld(true);board.traverse(o=>{if(!(o instanceof T.Mesh))return;const source=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone(),p=source.getAttribute('position');const matrix=new T.Matrix4().copy(board.matrixWorld).invert().multiply(o.matrixWorld);const point=new T.Vector3();
  for(let side=0;side<2;side++){const out:number[]=[];for(let i=0;i<p.count;i+=3){let x=0;for(let j=0;j<3;j++)x+=point.fromBufferAttribute(p,i+j).applyMatrix4(matrix).x;if((x<0?0:1)!==side)continue;for(let j=0;j<3;j++){point.fromBufferAttribute(p,i+j).applyMatrix4(matrix);out.push(...point.toArray());}}if(!out.length)continue;const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(out,3));geom.computeVertexNormals();const mesh=new T.Mesh(geom,o.material);mesh.castShadow=true;halves[side].add(mesh);}source.dispose();});}
 return {root,update(active:boolean,snapped:boolean,boardPosition:T.Vector3,q:T.Quaternion,rider:T.Vector3,age:number){root.visible=active;board.visible=!active||!snapped;halves.forEach(h=>h.visible=active&&snapped);if(!active)return;
  const tail=new T.Vector3(-.82,.05,0).applyQuaternion(q).add(boardPosition),ankle=rider.clone().add(new T.Vector3(0,.12,0)),length=tail.distanceTo(ankle),sag=Math.max(0,3.2-length)*.12;
  for(let i=0;i<=32;i++){const t=i/32;positions[i*3]=T.MathUtils.lerp(tail.x,ankle.x,t);positions[i*3+1]=T.MathUtils.lerp(tail.y,ankle.y,t)-Math.sin(Math.PI*t)*sag;positions[i*3+2]=T.MathUtils.lerp(tail.z,ankle.z,t);}g.attributes.position.needsUpdate=true;
  if(snapped){build();for(let i=0;i<2;i++){const h=halves[i],sign=i?1:-1;h.position.copy(boardPosition).add(new T.Vector3(sign*Math.min(.8,age*.35),0,sign*Math.min(.6,age*.22)).applyQuaternion(q));h.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),sign*Math.min(.65,age*.32)));}}
 },dispose(){g.dispose();material.dispose();halves.forEach(h=>h.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();}));root.removeFromParent();}};
}
