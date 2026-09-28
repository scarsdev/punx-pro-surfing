import * as T from 'three';
import type {surferPose} from './surf-pose';
type Pose=ReturnType<typeof surferPose>;
type Ring=readonly [number,number,number];

/** Contoured local anatomy, independent of board dimensions and ride physics. */
export function anatomyGeometry(rings:readonly Ring[]){
 const p:number[]=[],indices:number[]=[],n=20;
 rings.forEach(([y,w,d])=>{for(let j=0;j<=n;j++){const a=j/n*Math.PI*2;p.push(w*Math.cos(a),y,d*Math.sin(a));}});
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
  const a=i*(n+1)+j,b=a+n+1;indices.push(a,b,a+1,a+1,b,b+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

export function createSurfRider(){
 const root=new T.Group(),geometries:T.BufferGeometry[]=[],materials:T.Material[]=[];
 const material=(color:number,roughness=.65)=>{const m=new T.MeshStandardMaterial({color,roughness});materials.push(m);return m;};
 const skin=material(0xc8916c),shorts=material(0x203d4b),dark=material(0x342820),white=material(0xd9d0bd);
 function mesh(g:T.BufferGeometry,m:T.Material,parent:T.Group=root){geometries.push(g);const o=new T.Mesh(g,m);parent.add(o);return o;}
 const torso=mesh(anatomyGeometry([[0,.13,.10],[.08,.15,.105],[.18,.14,.09],[.30,.19,.12],[.40,.215,.12],[.46,.205,.10],[.51,.065,.055],[.53,0,0]]),skin);
 const pelvis=mesh(anatomyGeometry([[-.09,0,0],[-.07,.14,.105],[0,.16,.115],[.065,.145,.10],[.08,0,0]]),shorts);
 const head=new T.Group();root.add(head);
 const skull=mesh(new T.SphereGeometry(1,20,16),skin,head);skull.scale.set(.09,.125,.10);
 const jaw=mesh(new T.SphereGeometry(1,16,12),skin,head);jaw.scale.set(.071,.069,.082);jaw.position.set(0,-.055,-.013);
 const nose=mesh(new T.SphereGeometry(1,10,8),skin,head);nose.scale.set(.018,.025,.028);nose.position.set(0,-.009,-.098);
 for(const x of [-1,1]){
  const ear=mesh(new T.SphereGeometry(1,10,8),skin,head);ear.scale.set(.017,.031,.019);ear.position.set(x*.088,-.01,0);
  const eye=mesh(new T.SphereGeometry(.008,8,6),dark,head);eye.position.set(x*.034,.019,-.092);
  const brow=mesh(new T.BoxGeometry(.037,.008,.009),dark,head);brow.position.set(x*.034,.032,-.092);
 }
 const neck=mesh(new T.CylinderGeometry(.051,.062,1,14),skin);
 const limb=(r:number)=>mesh(anatomyGeometry([[-.55,0,0],[-.5,r*.70,r*.68],[-.30,r*.87,r*.82],[0,r,r*.88],[.30,r*.86,r*.80],[.5,r*.76,r*.72],[.55,0,0]]),skin);
 const shins=[limb(.066),limb(.066)],thighs=[limb(.094),limb(.094)];
 const upperArms=[limb(.059),limb(.059)],forearms=[limb(.048),limb(.048)];
 const shortsLegs=[0,1].map(()=>mesh(new T.CylinderGeometry(.112,.098,1,16),shorts));
 const knees=[0,1].map(()=>mesh(new T.SphereGeometry(.065,12,10),skin));
 const shoulders=[0,1].map(()=>mesh(new T.SphereGeometry(.073,12,10),skin));
 const elbows=[0,1].map(()=>mesh(new T.SphereGeometry(.043,12,10),skin));
 const hands=[0,1].map(()=>{const m=mesh(new T.SphereGeometry(1,12,10),skin);m.scale.set(.038,.075,.023);return m;});
 const feet=[0,1].map(()=>{const m=mesh(new T.SphereGeometry(1,16,10),skin);m.scale.set(.053,.029,.125);return m;});
 const waistband=mesh(anatomyGeometry([[.06,.147,.103],[.075,.147,.103]]),white);
 const yAxis=new T.Vector3(0,1,0),basis=new T.Matrix4(),v=new T.Vector3();
 function segment(m:T.Mesh,a:T.Vector3,b:T.Vector3){v.copy(b).sub(a);m.position.copy(a).addScaledVector(v,.5);m.scale.y=v.length();m.quaternion.setFromUnitVectors(yAxis,v.normalize());}
 return {root,update(p:Pose,boardQuaternion:T.Quaternion){
  basis.makeBasis(p.shoulderAxis,p.torsoUp,p.chestFacing);
  torso.position.copy(p.hip);torso.quaternion.setFromRotationMatrix(basis);
  pelvis.position.copy(p.hip);pelvis.quaternion.copy(boardQuaternion);
  waistband.position.copy(p.hip);waistband.quaternion.copy(boardQuaternion);
  segment(neck,p.neck,p.head);head.position.copy(p.head);head.quaternion.copy(torso.quaternion);
  head.rotateY(-.65);
  for(let i=0;i<2;i++){
   segment(shins[i],p.feet[i],p.knees[i]);segment(thighs[i],p.knees[i],p.sockets[i]);
   segment(shortsLegs[i],p.sockets[i].clone().lerp(p.knees[i],.60),p.sockets[i]);
   segment(upperArms[i],p.shoulders[i],p.elbows[i]);segment(forearms[i],p.elbows[i],p.hands[i]);
   knees[i].position.copy(p.knees[i]);shoulders[i].position.copy(p.shoulders[i]);elbows[i].position.copy(p.elbows[i]);
   hands[i].position.copy(p.hands[i]);hands[i].quaternion.copy(forearms[i].quaternion);
   feet[i].position.copy(p.feet[i]);feet[i].quaternion.copy(boardQuaternion);
  }
 },dispose(){root.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
