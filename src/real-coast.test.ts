import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {REAL_COASTS,decodeHeights,faceSculpt,sampleHeight,terrainAxis,realCoastPlacement,realCoastGeometry,plantRealCoast,buildRealTown,type RealCoastHeights,type RealCoastMeta} from './real-coast';

const meta:RealCoastMeta={x0:0,x1:30,z0:0,z1:20,step:10,nx:4,nz:3,min:-10,max:90,shore:[5,.5],xPeak:10};
function grid(f:(x:number,z:number)=>number){
 const rgba=new Uint8ClampedArray(meta.nx*meta.nz*4);
 for(let j=0;j<meta.nz;j++)for(let i=0;i<meta.nx;i++){const v=Math.round((f(i*10,j*10)-meta.min)/(meta.max-meta.min)*65535),k=(j*meta.nx+i)*4;rgba[k]=v>>8;rgba[k+1]=v&255;rgba[k+3]=255;}
 return decodeHeights(meta,rgba);
}
test('real coast heights decode from the two-byte image and interpolate between cells',()=>{
 const d=grid((x,z)=>x*2+z);
 assert.ok(Math.abs(sampleHeight(d,10,10)-30)<.01);
 assert.ok(Math.abs(sampleHeight(d,15,5)-35)<.01);
 assert.ok(Math.abs(sampleHeight(d,-50,0)-0)<.01,'the edge continues outside the grid');
});
test('a steep face falls from the hilltop toward its bearings only, lowering land and never the sea',()=>{
 // (Angourie's car park headland, the user, Oct 24: "make the land from the carpark to the water much more steep".)
 const meta={frame:{xp:0,zp:0,lat0:-29.4813,lon0:153.3638,c:[1,0],s:[0,1],wc:0,th:0}} as RealCoastMeta; // (x east, z north)
 const face=faceSculpt({meta,heights:new Float32Array(1)} as RealCoastHeights,[{lat:-29.4813,lon:153.3638,from:45,to:135,ease:22,top:34,shoulder:5,run:74,base:2.5,power:1}]);
 assert.ok(Math.abs(face(40,0,33)-(2.5+31.5*(1-35/74)))<.05,'east, 40 m out: down the steep fall');
 assert.ok(face(60,0,33)<face(30,0,33),'falling all the way');
 assert.equal(face(0,40,33),33,'north, outside its bearings: untouched');
 assert.equal(face(3,0,33),33,'the top itself stays');
 assert.equal(face(40,0,10),10,'land already lower stays');
 assert.equal(face(40,0,-2),-2,'the sea stays the sea');
 const side=face(40*Math.sin(145*Math.PI/180),40*Math.cos(145*Math.PI/180),33);
 assert.ok(side>face(40,0,33)&&side<33,'eased out at the side of its span');
});
test('terrain grid is fine near the ride and coarse in the hills',()=>{
 const a=terrainAxis(-1000,1000,-100,100,10);
 assert.equal(a[0],-1000);assert.equal(a.at(-1),1000);
 assert.ok(a.filter(v=>v>=-100&&v<100).length>=19);assert.ok(a.filter(v=>v<-100).length<35);
});
test('rigid placement puts the real coast on the stretched game shoreline without stretching the land',()=>{
 const fit={shear:.1,across:2.5,offset:30},root=new THREE.Matrix4().set(1,0,0,0, 0,1,0,0, fit.shear,0,fit.across,fit.offset-20*fit.shear, 0,0,0,1);
 const M=realCoastPlacement(meta,fit,root),p=new THREE.Vector3(10,0,10).applyMatrix4(M),onShore=new THREE.Vector3(10,0,10).applyMatrix4(root);
 assert.ok(p.distanceTo(onShore)<1e-6,'the coast point lands where the game draws its shore');
 const a=new THREE.Vector3(0,0,0).applyMatrix4(M),b=new THREE.Vector3(0,0,1000).applyMatrix4(M);
 assert.ok(Math.abs(a.distanceTo(b)-1000)<1e-6,'a kilometre inland stays a kilometre');
 const along=new THREE.Vector3(110,0,60).applyMatrix4(M).sub(p),shore=new THREE.Vector3(110,0,60).applyMatrix4(root).sub(onShore);
 assert.ok(along.normalize().dot(shore.normalize())>.9999,'the coast follows the stretched shoreline heading');
});
test('the real coasts ship with their terrain and open licences, and plant on land only',()=>{
 assert.deepEqual(Object.keys(REAL_COASTS).sort(),['angourie','beran','cloudbreak','desert-point','duranbah','g-land','hts','jbay','lowers','macaronis','nias','pipeline','skeleton-bay','snapper','sunset','teahupoo','temae','waimea']);
 assert.match(readFileSync(new URL('../public/assets/terrain/textures/LICENSE.txt',import.meta.url),'utf8'),/CC0/);
 for(const id of Object.keys(REAL_COASTS) as (keyof typeof REAL_COASTS)[]){
  const m=JSON.parse(readFileSync(new URL(`../public/assets/terrain/${id}/meta.json`,import.meta.url),'utf8'));
  // (Open elevation data: the AWS terrain tiles, or Copernicus GLO-30 where they filled steep valleys into domes, Teahupoʻo.)
  assert.match(m.source,/Terrain Tiles|Copernicus DEM GLO-30/);assert.equal(m.shore.length,2);
  for(const t of [REAL_COASTS[id]!.sand,REAL_COASTS[id]!.rock,REAL_COASTS[id]!.veg,REAL_COASTS[id]!.ground])assert.ok(readFileSync(new URL(`../public/assets/terrain/textures/${t}.webp`,import.meta.url)).length>10000);
 }
 const land=grid((x,z)=>z*4-20),look={...REAL_COASTS.jbay!,trees:{...REAL_COASTS.jbay!.trees,count:50},town:undefined};
 for(const p of plantRealCoast(land,look))assert.ok(sampleHeight(land,p.x,p.z)>look.sandTop);
 assert.deepEqual(buildRealTown(land,look),[]);
 const g=realCoastGeometry(land);assert.ok(g.index!.count>0);assert.ok(g.attributes.flatness.count===g.attributes.position.count);
});
test('Teahupoo palm forest covers the low coastal flat densely and stays off the beach and steep slopes',async()=>{
 const {plantPalmForest,lightPalmGeometry}=await import('./real-coast');
 const m2:RealCoastMeta={x0:-500,x1:500,z0:0,z1:800,step:10,nx:101,nz:81,min:-10,max:190,shore:[100,0],xPeak:0};
 const rgba=new Uint8ClampedArray(m2.nx*m2.nz*4);
 for(let j=0;j<m2.nz;j++)for(let i=0;i<m2.nx;i++){const z=j*10,h=z<100?-2:z<500?(z-100)*.05:20+(z-500)*1.2;const v=Math.round((h-m2.min)/(m2.max-m2.min)*65535),k=(j*m2.nx+i)*4;rgba[k]=v>>8;rgba[k+1]=v&255;}
 const d=decodeHeights(m2,rgba),look={...REAL_COASTS.teahupoo!,palmForest:{band:[-80,620] as [number,number],x:[-400,400] as [number,number],spacing:[10,16] as [number,number],height:[13,22] as [number,number],maxHeight:60}};
 const palms=plantPalmForest(d,look);
 assert.ok(palms.length>1500,`dense: ${palms.length}`);
 for(const p of palms){assert.ok(p.z>100,'not on the beach or in the sea');assert.ok(p.z<560,'not up the steep slope');}
 assert.ok(lightPalmGeometry().index!.count/3<80,'light enough to plant thousands');
});
test('OSM-built coasts ship their projected features and the ODbL credit',async()=>{
 const {footprintBox,coastalTrack}=await import('./coast-features');
 for(const id of ['pipeline','lowers']){const o=JSON.parse(readFileSync(new URL(`../public/assets/terrain/${id}/osm.json`,import.meta.url),'utf8'));assert.ok(o.buildings.length>100);assert.match(o.source,/OpenStreetMap/);}
 assert.match(readFileSync(new URL('../public/assets/terrain/OSM-LICENSE.txt',import.meta.url),'utf8'),/OpenStreetMap/);
 const b=footprintBox([0,0,10,0,10,4,0,4]);assert.ok(Math.abs(b.w*b.d-40)<1e-6);assert.ok(Math.abs(b.x-5)<1e-9&&Math.abs(b.z-2)<1e-9);
 const t=coastalTrack([[0,50,100,60,200,70]],[0,0],500,5,10);assert.ok(t.length>30);for(let i=1;i<t.length;i++)assert.ok(t[i][0]>t[i-1][0]);
});
