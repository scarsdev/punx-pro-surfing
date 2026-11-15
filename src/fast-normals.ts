import {BufferAttribute,type BufferGeometry} from 'three';
/** Drop-in replacement for BufferGeometry.computeVertexNormals() on indexed,
 * non-interleaved, non-normalized Float32 geometry (the rebuilt wave meshes).
 * Same algorithm and floating-point order as three.js r186 (area-weighted face
 * normals accumulated through the Float32 attribute, then normalised), so the
 * result is bit-identical, but it works on typed arrays without Vector3 calls.
 * Falls back to three.js for any other layout. */
export function computeVertexNormalsFast(geometry:BufferGeometry){
 const index=geometry.index,position=geometry.getAttribute('position');
 if(!index||!(position instanceof BufferAttribute)||position.normalized||position.itemSize!==3||!(position.array instanceof Float32Array)){geometry.computeVertexNormals();return;}
 let normal=geometry.getAttribute('normal');
 if(!(normal instanceof BufferAttribute)||normal.count!==position.count||normal.normalized||!(normal.array instanceof Float32Array)){
  normal=new BufferAttribute(new Float32Array(position.count*3),3);geometry.setAttribute('normal',normal);
 }
 computeNormalsInto(position.array as Float32Array,index.array,index.count,normal.array as Float32Array);
 normal.needsUpdate=true;
}
/** computeVertexNormalsFast's arithmetic on plain arrays (the wave sheet's worker, wave-sheet-worker.ts): positions,
 * the first `count` indices, into normals (one per vertex). */
export function computeNormalsInto(p:Float32Array,ids:ArrayLike<number>,count:number,n:Float32Array){
 n.fill(0);
 for(let i=0;i<count;i+=3){
  const a=ids[i]*3,b=ids[i+1]*3,c=ids[i+2]*3;
  const bx=p[b],by=p[b+1],bz=p[b+2];
  const cbx=p[c]-bx,cby=p[c+1]-by,cbz=p[c+2]-bz,abx=p[a]-bx,aby=p[a+1]-by,abz=p[a+2]-bz;
  const x=cby*abz-cbz*aby,y=cbz*abx-cbx*abz,z=cbx*aby-cby*abx;
  // Read all three before writing, exactly as three.js does (matters for degenerate triangles).
  const ax0=n[a]+x,ay0=n[a+1]+y,az0=n[a+2]+z,bx0=n[b]+x,by0=n[b+1]+y,bz0=n[b+2]+z,cx0=n[c]+x,cy0=n[c+1]+y,cz0=n[c+2]+z;
  n[a]=ax0;n[a+1]=ay0;n[a+2]=az0;n[b]=bx0;n[b+1]=by0;n[b+2]=bz0;n[c]=cx0;n[c+1]=cy0;n[c+2]=cz0;
 }
 for(let k=0;k<n.length;k+=3){
  const x=n[k],y=n[k+1],z=n[k+2],s=1/(Math.sqrt(x*x+y*y+z*z)||1);
  n[k]=x*s;n[k+1]=y*s;n[k+2]=z*s;
 }
}
