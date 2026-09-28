import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferAttribute,BufferGeometry,PlaneGeometry} from 'three';
import {computeVertexNormalsFast} from './fast-normals';
function grid(nx:number,nu:number,stride:number,seed:number){
 const g=new BufferGeometry(),p=new Float32Array((nx+1)*(nu+1)*3);let r=seed;
 const rand=()=>{r=(r*1664525+1013904223)>>>0;return r/2**32;};
 for(let i=0;i<p.length;i++)p[i]=(rand()-.5)*20;
 g.setAttribute('position',new BufferAttribute(p,3));
 const idx:number[]=[];
 for(let i=0;i<nx;i+=stride)for(let j=0;j<nu;j+=stride){const a=i*(nu+1)+j,b=a+stride*(nu+1);idx.push(a,b,a+stride,b,b+stride,a+stride);}
 g.setIndex(idx);return g;
}
test('fast normals are bit-identical to three.js computeVertexNormals on wave grids',()=>{
 for(const stride of [1,2])for(const seed of [1,7]){
  const a=grid(40,28,stride,seed),b=grid(40,28,stride,seed);
  a.computeVertexNormals();computeVertexNormalsFast(b);
  assert.deepEqual(Array.from(b.getAttribute('normal').array),Array.from(a.getAttribute('normal').array));
  // Second pass reuses and resets the existing attribute.
  (b.getAttribute('position').array as Float32Array)[5]+=1;(a.getAttribute('position').array as Float32Array)[5]+=1;
  a.computeVertexNormals();computeVertexNormalsFast(b);
  assert.deepEqual(Array.from(b.getAttribute('normal').array),Array.from(a.getAttribute('normal').array));
 }
});
test('degenerate triangles and non-indexed geometry match three.js',()=>{
 const make=()=>{const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array([0,0,0,1,0,0,0,1,0,1,1,1]),3));g.setIndex([0,1,2,1,1,3,2,3,3]);return g;};
 const a=make(),b=make();a.computeVertexNormals();computeVertexNormalsFast(b);
 assert.deepEqual(Array.from(b.getAttribute('normal').array),Array.from(a.getAttribute('normal').array));
 const plane=new PlaneGeometry(2,2,3,3).toNonIndexed(),copy=plane.clone();plane.computeVertexNormals();computeVertexNormalsFast(copy);
 assert.deepEqual(Array.from(copy.getAttribute('normal').array),Array.from(plane.getAttribute('normal').array));
});
