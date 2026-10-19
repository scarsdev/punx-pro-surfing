import * as THREE from 'three';

/**
 * Whether a camera spot and its sightline are clear of the coast's scenery: houses, palms and trees (the
 * dry-land instanced meshes, and the plants drawn as impostor cards), each taken as its box; a plant as two,
 * its crown (from 60% of its height up) and its trunk (a narrow column: through a long lens even a trunk fills
 * the frame). The beach cameras use it to never stand inside a house or film through the palms (user, Oct 2026:
 * the filmer had ended up inside a beachfront house, in a palm's crown and in a wood). Built lazily from `root`,
 * in the frame of `frame` (the cameras' coordinates), rebuilt when the scenery changes.
 */
const CROWN_FROM=.6,TRUNK=.05;
/** An impostor card's crown half-width, in plant heights (the grown palm is about 0.8 wide, the trees 1.2). */
const CARD_HALF={palm:.4,other:.6};
/** The boxes are filed in a grid of cells this size (m) on the level, and a sightline tests only the cells it crosses. */
const CELL=32;
type Source={object:THREE.Object3D;count:number;plant:boolean};
export function createSceneryClearance(root:THREE.Object3D,frame:THREE.Object3D){
 // Boxes: min x, y, z, max x, y, z, six numbers each; which source each came from, for the dev readout.
 let box=new Float32Array(0),owner=new Uint16Array(0),names:string[]=[],count=0,key='';
 let cells=new Map<number,number[]>(),seen=new Uint32Array(0),stamp=0;
 const cell=(i:number,j:number)=>(i+32768)*65536+(j+32768);
 const m=new THREE.Matrix4(),inv=new THREE.Matrix4(),local=new THREE.Matrix4(),b=new THREE.Box3(),own=new THREE.Box3(),trunk=new THREE.Box3();
 const at=new THREE.Vector3(),size=new THREE.Vector3(),q=new THREE.Quaternion();
 // Where the root stood in the frame when the boxes were built, and now: a coast that moves as a whole (Duranbah's
 // false travel slides it every frame of a ride; an A-frame's other shoulder mirrors it) is met by moving the
 // sightline back to where the boxes were taken, rather than building them again.
 const built=new THREE.Matrix4(),now=new THREE.Matrix4(),back=new THREE.Matrix4(),pa=new THREE.Vector3(),pb=new THREE.Vector3();
 function rootAt(out:THREE.Matrix4){
  if(root.parent===frame)return out.copy(root.matrix);
  root.updateWorldMatrix(true,false);frame.updateWorldMatrix(true,false);return out.copy(frame.matrixWorld).invert().multiply(root.matrixWorld);
 }
 /** The segment from `from` to `to` (frame coordinates now) where it lies among the boxes: pa and pb. */
 function taken(from:readonly number[],to:readonly number[]){
  pa.set(from[0],from[1],from[2]);pb.set(to[0],to[1],to[2]);
  if(!rootAt(now).equals(built)){back.copy(built).multiply(now.invert());pa.applyMatrix4(back);pb.applyMatrix4(back);}
 }
 const isPlant=(o:THREE.Object3D)=>/plant|palm|tree|forest/i.test(o.name);
 function dryLand(o:THREE.Object3D){for(let n:THREE.Object3D|null=o;n;n=n.parent)if(n.userData.dryLand)return true;return false;}
 /** The impostor cards' plants (x, y, z, height; yaw, tint, width), when `o` is a fixed set of them. */
 const cards=(o:THREE.Object3D)=>{
  const g=(o as THREE.Mesh).geometry;if(!(g instanceof THREE.InstancedBufferGeometry))return undefined;
  const a=g.getAttribute('iPosScale'),w=g.getAttribute('iYawTint');
  return a instanceof THREE.InstancedBufferAttribute&&w instanceof THREE.InstancedBufferAttribute&&a.usage!==THREE.DynamicDrawUsage?{a,w,n:g.instanceCount}:undefined;
 };
 // (Not the plants' level-of-detail sets, refilled around the view as it moves: the full set is there as well.)
 const sources=()=>{const list:Source[]=[];root.traverse(o=>{
  if(!dryLand(o))return;
  if(o instanceof THREE.InstancedMesh){if(o.instanceMatrix.usage!==THREE.DynamicDrawUsage)list.push({object:o,count:o.count,plant:isPlant(o)});}
  else{const c=cards(o);if(c)list.push({object:o,count:c.n,plant:true});}
 });return list;};
 const push=(part:THREE.Box3,k:number)=>{b.copy(part).applyMatrix4(m);box.set([b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z],count*6);owner[count]=k;count++;};
 /** A plant's two boxes in its own unit space: the crown above CROWN_FROM (left in `o`), the trunk up to it. */
 const split=(o:THREE.Box3)=>{const crown=o.min.y+(o.max.y-o.min.y)*CROWN_FROM,w=Math.max(o.max.x-o.min.x,o.max.z-o.min.z)*TRUNK;trunk.min.set(-w,o.min.y,-w);trunk.max.set(w,crown,w);o.min.y=crown;};
 function build(list:Source[]){
  const total=list.reduce((n,s)=>n+s.count*(s.plant?2:1),0);
  box=new Float32Array(total*6);owner=new Uint16Array(total);names=list.map(s=>s.object.name);count=0;
  root.updateMatrixWorld(true);frame.updateMatrixWorld(true);inv.copy(frame.matrixWorld).invert();
  rootAt(built);
  for(const [k,{object:o,plant}] of list.entries()){
   local.multiplyMatrices(inv,o.matrixWorld);
   if(o instanceof THREE.InstancedMesh){
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    const unit=o.geometry.boundingBox!;if(unit.isEmpty())continue;
    for(let i=0;i<o.count;i++){
     own.copy(unit);if(plant)split(own);
     o.getMatrixAt(i,m);m.premultiply(local);push(own,k);if(plant)push(trunk,k);
    }
   }else{
    const c=cards(o)!,half=/palm/i.test(o.name)?CARD_HALF.palm:CARD_HALF.other;
    for(let i=0;i<c.n;i++){
     const h=c.a.getW(i),w=c.w.getZ(i)||1;
     own.min.set(-half*w,0,-half*w);own.max.set(half*w,1,half*w);split(own);
     m.compose(at.set(c.a.getX(i),c.a.getY(i),c.a.getZ(i)),q,size.setScalar(h)).premultiply(local);
     push(own,k);push(trunk,k);
    }
   }
  }
  cells=new Map();seen=new Uint32Array(count);stamp=0;
  for(let n=0;n<count;n++){
   const o=n*6,i0=Math.floor(box[o]/CELL),i1=Math.floor(box[o+3]/CELL),j0=Math.floor(box[o+2]/CELL),j1=Math.floor(box[o+5]/CELL);
   for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const c=cell(i,j);let list=cells.get(c);if(!list)cells.set(c,list=[]);list.push(n);}
  }
 }
 /** Each box filed in a cell the segment from a by d crosses (a walk through the grid), once, until `visit` says stop. */
 function along(ax:number,az:number,dx:number,dz:number,visit:(n:number)=>boolean){
  if(++stamp>0xfffffff0){seen.fill(0);stamp=1;}
  let i=Math.floor(ax/CELL),j=Math.floor(az/CELL);const iEnd=Math.floor((ax+dx)/CELL),jEnd=Math.floor((az+dz)/CELL);
  const si=Math.sign(dx),sj=Math.sign(dz),di=dx?CELL/Math.abs(dx):Infinity,dj=dz?CELL/Math.abs(dz):Infinity;
  let ti=dx>0?((i+1)*CELL-ax)/dx:dx<0?(i*CELL-ax)/dx:Infinity,tj=dz>0?((j+1)*CELL-az)/dz:dz<0?(j*CELL-az)/dz:Infinity;
  for(let guard=0;guard<4096;guard++){
   const list=cells.get(cell(i,j));
   if(list)for(const n of list){if(seen[n]===stamp)continue;seen[n]=stamp;if(visit(n))return;}
   if(i===iEnd&&j===jEnd)return;
   if(ti<tj){ti+=di;i+=si;}else{tj+=dj;j+=sj;}
  }
 }
 function refresh(){const list=sources(),next=list.map(s=>s.object.uuid+s.count).join();if(next!==key){key=next;build(list);}}
 /** Whether the segment from a by d (share 0..1) passes through box i (slab test). */
 function hits(i:number,ax:number,ay:number,az:number,dx:number,dy:number,dz:number){
  let t0=0,t1=1;const o=i*6;
  for(let axis=0;axis<3;axis++){
   const a=axis===0?ax:axis===1?ay:az,d=axis===0?dx:axis===1?dy:dz,lo=box[o+axis],hi=box[o+3+axis];
   if(Math.abs(d)<1e-9){if(a<lo||a>hi)return false;continue;}
   let u=(lo-a)/d,v=(hi-a)/d;if(u>v){const w=u;u=v;v=w;}
   t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return false;
  }
  return true;
 }
 return {
  /** Whether the segment from `from` to `to` (frame coordinates) misses every piece of scenery (so `from` stands clear). */
  clear(from:readonly number[],to:readonly number[]){
   refresh();taken(from,to);
   const ax=pa.x,ay=pa.y,az=pa.z,dx=pb.x-ax,dy=pb.y-ay,dz=pb.z-az;let blocked=false;
   along(ax,az,dx,dz,n=>blocked=hits(n,ax,ay,az,dx,dy,dz));
   return !blocked;
  },
  /** (dev) what is in the way: the first few pieces of scenery the segment passes through. */
  blockers(from:readonly number[],to:readonly number[],max=5){
   refresh();taken(from,to);const out:{name:string;min:number[];max:number[]}[]=[];
   const ax=pa.x,ay=pa.y,az=pa.z,dx=pb.x-ax,dy=pb.y-ay,dz=pb.z-az;
   along(ax,az,dx,dz,i=>{if(hits(i,ax,ay,az,dx,dy,dz))out.push({name:names[owner[i]],min:Array.from(box.subarray(i*6,i*6+3),Math.round),max:Array.from(box.subarray(i*6+3,i*6+6),Math.round)});return out.length>=max;});
   return out;
  },
  /** (dev) how many pieces of scenery it knows. */
  get size(){refresh();return count;},
 };
}
