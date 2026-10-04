import * as THREE from 'three';

/**
 * Tiling for frustum culling. three.js culls an instanced mesh as one, by the sphere around all
 * of its instances, and each of the coast's plant, house and impostor meshes spans the whole
 * beach, so they were all drawn every frame (culling off). Split into strips along the shore
 * (x in the coast's own frame), each with its own bounds, the strips the camera isn't facing are
 * left out: with the camera on the wave looking out to sea, the whole beach.
 */
export const TILE={size:220,max:10,pad:4};

/** Instance indices grouped by strip along x: about TILE.size wide, at most TILE.max strips. */
export function strips(xs:ArrayLike<number>,size=TILE.size,max=TILE.max):number[][]{
 let lo=Infinity,hi=-Infinity;for(let i=0;i<xs.length;i++){lo=Math.min(lo,xs[i]);hi=Math.max(hi,xs[i]);}
 if(!xs.length)return [];
 const n=Math.max(1,Math.min(max,Math.ceil((hi-lo)/size))),w=(hi-lo)/n||1,out:number[][]=Array.from({length:n},()=>[]);
 for(let i=0;i<xs.length;i++)out[Math.min(n-1,Math.floor((xs[i]-lo)/w))].push(i);
 return out.filter(s=>s.length);
}

/** Replace each instanced mesh under root by its strips, culled by their own bounds. For static
 * meshes only (instances not moved after this); userData.untiled leaves a mesh as it is. */
export function tileInstances(root:THREE.Object3D){
 const list:THREE.InstancedMesh[]=[];
 root.traverse(o=>{if((o as THREE.InstancedMesh).isInstancedMesh&&!o.userData.untiled&&!o.userData.tiled)list.push(o as THREE.InstancedMesh);});
 const m=new THREE.Matrix4(),c=new THREE.Color();
 for(const mesh of list){
  const xs=new Float32Array(mesh.count);for(let i=0;i<mesh.count;i++)xs[i]=mesh.instanceMatrix.array[i*16+12];
  const parts=strips(xs);
  const tiles=parts.length<2?[mesh]:parts.map(ids=>{
   const t=new THREE.InstancedMesh(mesh.geometry,mesh.material,ids.length);
   t.name=mesh.name;t.userData=mesh.userData;t.visible=mesh.visible;t.renderOrder=mesh.renderOrder;t.layers.mask=mesh.layers.mask;
   t.castShadow=mesh.castShadow;t.receiveShadow=mesh.receiveShadow;t.customDepthMaterial=mesh.customDepthMaterial;t.customDistanceMaterial=mesh.customDistanceMaterial;
   t.onBeforeRender=mesh.onBeforeRender;t.onAfterRender=mesh.onAfterRender;
   t.position.copy(mesh.position);t.quaternion.copy(mesh.quaternion);t.scale.copy(mesh.scale);t.matrixAutoUpdate=mesh.matrixAutoUpdate;t.matrix.copy(mesh.matrix);
   ids.forEach((i,j)=>{mesh.getMatrixAt(i,m);t.setMatrixAt(j,m);if(mesh.instanceColor){mesh.getColorAt(i,c);t.setColorAt(j,c);}});
   return t;});
  // (Padded: wind sways the crowns past the model's bounds.)
  for(const t of tiles){t.frustumCulled=true;t.computeBoundingSphere();t.boundingSphere!.radius+=TILE.pad;}
  mesh.userData.tiled=true;
  if(tiles[0]!==mesh){const parent=mesh.parent!;parent.remove(mesh);parent.add(...tiles);mesh.dispose();}
 }
}

/** The sphere around plants standing at (x, y, z), h tall (cards and crowns reach about h from the foot). */
export function plantsSphere(plants:readonly {x:number;y:number;z:number;h:number}[]){
 const s=new THREE.Sphere();if(!plants.length)return s;
 let x=0,y=0,z=0,hMax=0;for(const p of plants){x+=p.x;y+=p.y+p.h*.5;z+=p.z;hMax=Math.max(hMax,p.h);}
 s.center.set(x/plants.length,y/plants.length,z/plants.length);
 let r=0;for(const p of plants)r=Math.max(r,Math.hypot(p.x-s.center.x,p.y+p.h*.5-s.center.y,p.z-s.center.z));
 s.radius=r+hMax+TILE.pad;return s;
}
