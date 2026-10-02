import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {BREAK_CONFIG,type BreakId} from './break-profile';
import {COAST_PHOTOS,COAST_FRINGES,COAST_SCENERY_STORAGE,readCoastScenery,saveCoastScenery,samplePhotoTrace} from './photographic-coast-profile';
import {createPhotographicCoast,photoCoastGeometry} from './photographic-coast';
import {createNewBreakScenery} from './new-break-scenery';

test('all six locations use recorded source images with verified integrity',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../public/assets/coast-photos/sources.json',import.meta.url),'utf8'));
 assert.equal(Object.keys(COAST_PHOTOS).length,6);
 for(const p of [...Object.values(COAST_PHOTOS),...Object.values(COAST_FRINGES)]){
  const bytes=readFileSync(new URL(`../public/assets/coast-photos/${p.asset}`,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest[p.asset].sha256);
  assert.ok(bytes.length>10000);
  for(let i=0;i<=100;i++){const u=p.crop[0]+(p.crop[1]-p.crop[0])*i/100;assert.ok(samplePhotoTrace(p.skyline,u)<samplePhotoTrace(p.shoreline,u));}
 }
});
test('real-terrain, photo and original-3D preference survives reload with URL override and unavailable storage',()=>{
 const values=new Map<string,string>(),store={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
 assert.equal(readCoastScenery(new URLSearchParams(),store),'real');
 assert.equal(readCoastScenery(new URLSearchParams('scenery=real'),store),'real');
 saveCoastScenery('3d',store);assert.equal(values.get(COAST_SCENERY_STORAGE),'3d');
 assert.equal(readCoastScenery(new URLSearchParams(),store),'3d');
 assert.equal(readCoastScenery(new URLSearchParams('scenery=photo'),store),'photo');
 assert.equal(readCoastScenery(new URLSearchParams('scenery=bad'),store),'3d');
 assert.equal(readCoastScenery(new URLSearchParams(),{getItem(){throw new Error('storage unavailable');}}),'real');
 assert.doesNotThrow(()=>saveCoastScenery('photo',{setItem(){throw new Error('quota');}}));
});
test('photo projections stay finite, local and within source pixels at short and long rides',()=>{
 for(const id of Object.keys(COAST_PHOTOS) as BreakId[])for(const length of [BREAK_CONFIG[id].minLength,BREAK_CONFIG[id].maxLength]){
  const g=photoCoastGeometry(id,length);assert.ok(g.boundingSphere!.radius>0);
  for(const value of g.attributes.position.array)assert.ok(Number.isFinite(value));
  for(const value of g.attributes.uv.array)assert.ok(value>=0&&value<=1);
  assert.ok(g.index!.count/3<=3072);g.dispose();
 }
});
test('failed or late photo loads keep the fallback contract and release resources',()=>{
 let ready!:(t:THREE.Texture)=>void,fail!:()=>void,changes=0;
 const texture=new THREE.Texture();let textureDisposals=0;texture.addEventListener('dispose',()=>textureDisposals++);
 const coast=createPhotographicCoast('jbay',624,()=>changes++,(_path,onReady,onFail)=>{ready=onReady;fail=onFail;return texture;});
 assert.equal(coast.status,'loading');assert.equal(coast.root.visible,false);
 fail();assert.equal(coast.status,'failed');assert.equal(changes,1);
 coast.dispose();ready(texture);assert.equal(coast.root.children.length,0);assert.equal(changes,1);assert.equal(textureDisposals,1);
 const loaded=createPhotographicCoast('cloudbreak',312,()=>changes++,(_path,onReady)=>{ready=onReady;return new THREE.Texture();});
 const photo=new THREE.Texture();ready(photo);assert.equal(loaded.status,'ready');
 loaded.setLighting(.85);const mesh=loaded.root.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
 assert.ok(mesh.material.color.r<.5);loaded.dispose();
});
test('J-Bay panels meet continuously and recede without squashing the outer vegetation',()=>{
 for(const length of [BREAK_CONFIG.jbay.minLength,624,BREAK_CONFIG.jbay.maxLength]){
  const coast=createPhotographicCoast('jbay',length,()=>{},()=>new THREE.Texture());
  const meshes=coast.root.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[];
  assert.equal(meshes.length%2,0,'both outside edges must use the low dune end');
  for(let i=0;i<meshes.length;i++){
   const g=meshes[i].geometry,uv=g.getAttribute('uv'),edge=g.getAttribute('coastEdge'),p=g.getAttribute('position');
   assert.equal(meshes[i].material.transparent,false,'coast must be included in wave transmission capture');
   if(i>0){const prev=meshes[i-1].geometry,prevP=prev.getAttribute('position'),n=prevP.count-7;
    for(let j=0;j<7;j++){
     for(const axis of ['getX','getY','getZ'] as const)assert.ok(Math.abs(prevP[axis](n+j)-p[axis](j))<.001);
     assert.equal(prev.getAttribute('uv').getX(n+j),uv.getX(j));
    }
   }
   if(i===0||i===meshes.length-1){const n=i===0?0:p.count-7;
    assert.equal(uv.getX(n),0);assert.equal(edge.getX(n),i===0?0:1);
    assert.ok(p.getY(n+6)-p.getY(n)>100,'source proportions survive at the outer edge');
    assert.equal(p.getY(n),Math.fround(-.35),'shoreline is submerged slightly, never floating above water');
    assert.ok(Math.abs(p.getX(n)-length*.5)>3000,'image ends remain well beyond the ride');
    for(let j=1;j<7;j++)assert.equal(p.getZ(n+j),p.getZ(n),'the photo stays upright at its end');
   }
  }
  coast.dispose();
 }
});


test('photographic mode hides all polygon land and restores it on request',()=>{
 for(const id of ['hts','teahupoo','snapper','desert-point'] as const){
  const scenery=createNewBreakScenery(id,312);
  scenery.setPhotographic(true);
  for(const child of scenery.root.children)assert.equal(child.visible,child.userData.waterProps===true,`${id}: ${child.name}`);
  scenery.setPhotographic(false);
  assert.ok(scenery.root.children.every(child=>child.visible));scenery.dispose();
 }
});

// Each tip is a distinct supplied-reference landform, never a mirrored repeat.
test('Desert Point keeps its complete northern and southern tips in a single grounded projection',()=>{
 const coast=createPhotographicCoast('desert-point',702,()=>{},()=>new THREE.Texture());
 assert.equal(coast.root.children.length,1);
 const geometry=(coast.root.children[0] as THREE.Mesh<THREE.BufferGeometry>).geometry;
 const p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
 assert.equal(uv.getX(0),0);assert.equal(uv.getX(p.count-1),1);
 for(let i=0;i<p.count;i+=7)assert.equal(p.getY(i),Math.fround(-.35));
 coast.dispose();
});
