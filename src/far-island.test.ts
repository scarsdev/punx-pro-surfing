import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cloudStandoff,farIslandBuildings,farIslandGeometry,farIslandPlants,farIslandSightline,FAR_ISLAND} from './far-island';
import * as THREE from 'three';
import {REAL_COASTS,realCoastReefPlacement} from './real-coast';
import {reefLine} from './reef-topography';

test('a distant island is drawn as land only, its summit where the data puts it',()=>{
 // A 5x5 grid: one hill in the middle, sea all round.
 const meta={x0:0,z0:0,step:100,nx:5,nz:5},heights=new Float32Array(25).fill(-1);
 heights[12]=1800;heights[7]=heights[11]=heights[13]=heights[17]=400;
 const g=farIslandGeometry(meta,heights),pos=g.getAttribute('position'),index=g.getIndex()!;
 assert.ok(index.count>0&&index.count<4*4*6,'only the cells touching land');
 // Each drawn cell (two triangles) has a corner on land.
 for(let t=0;t<index.count;t+=6){let land=false;for(let k=0;k<6;k++)land||=pos.getY(index.getX(t+k))>FAR_ISLAND.sea;assert.ok(land);}
 assert.equal(pos.getY(12),1800);assert.equal(pos.getX(12),200);assert.equal(pos.getZ(12),200);
 assert.equal(pos.getY(0),-1,'sea stays just below the waterline');
});

test('Temae shows Tahiti across the channel: a real height grid with its summit, out to sea and up the line from the takeoff',()=>{
 const look=REAL_COASTS.temae!;assert.equal(look.far?.name,'Tahiti');
 const dir=new URL('../public/assets/terrain/temae/',import.meta.url),far=JSON.parse(readFileSync(new URL('far.json',dir),'utf8')),coast=JSON.parse(readFileSync(new URL('meta.json',dir),'utf8'));
 assert.equal(far.max,2241,'Orohena');
 // Up the line (-x) and out to sea (-z) of the break, over 10 km away: only Tahiti (Moorea's far side,
 // which reached into this grid and moved with the island, is left to the coast's own grid).
 assert.ok(far.x1<-10000&&far.z0<-20000&&far.x0<-40000);
 const png=readFileSync(new URL('far.png',dir));assert.equal(png.readUInt32BE(16),far.nx);assert.equal(png.readUInt32BE(20),far.nz);
 assert.ok(coast.frame.zp>coast.shore[0]+coast.shore[1]*coast.frame.xp,'the beach just behind the game shoreline');
});

test('Temae\'s coast runs along the slanted reef the wave breaks on, its shoreline a set gap behind it all ride long',()=>{
 const meta={shore:[224.9,.476] as [number,number],xPeak:40};
 // A ride fit that stretches the break across 2.35x (as Temae's does) and lifts it 37 m.
 const fit=new THREE.Matrix4().makeTranslation(0,0,37.5).multiply(new THREE.Matrix4().makeScale(1,1,2.35));
 const place=realCoastReefPlacement(meta,'temae',fit,100);
 const reef=(x:number)=>new THREE.Vector3(x,0,reefLine('temae',x)).applyMatrix4(fit);
 const a=reef(40),b=reef(400),u=b.clone().sub(a).normalize(),n=new THREE.Vector3(-u.z,0,u.x);if(n.z<0)n.negate();
 for(const x of [40,150,300]){
  const p=new THREE.Vector3(x,0,meta.shore[0]+meta.shore[1]*x).applyMatrix4(place);
  const d=p.clone().sub(a).dot(n);assert.ok(Math.abs(d-100)<1e-6,`shoreline ${d.toFixed(2)} m behind the reef at x ${x}`);
 }
 // Rigid: the land keeps its true size.
 const p0=new THREE.Vector3(0,0,0).applyMatrix4(place),p1=new THREE.Vector3(100,0,0).applyMatrix4(place);assert.ok(Math.abs(p0.distanceTo(p1)-100)<1e-9);
 assert.deepEqual(REAL_COASTS.temae!.alongReef,{gap:60,at:-520,end:-60});
 // Converging (a refracting wave): the shoreline `gap` behind the reef beside the takeoff, `end.gap` beside it
 // `end.over` m down the line, so the crest meets the beach squarer than a shoreline parallel to the reef.
 const conv=realCoastReefPlacement(meta,'temae',fit,380,-520,{gap:15,over:520}),shoreAt=(x:number)=>new THREE.Vector3(x,0,meta.shore[0]+meta.shore[1]*x).applyMatrix4(conv);
 const d=shoreAt(1).sub(shoreAt(0)),c=reef(40+520);
 assert.ok(Math.abs(shoreAt(-520).sub(a).dot(n)-380)<1e-6,'380 m off at the takeoff');
 const off=(p:THREE.Vector3)=>{const t=new THREE.Vector3(-d.z,0,d.x).normalize();return Math.abs(p.clone().sub(shoreAt(-520)).dot(t));};
 assert.ok(Math.abs(off(c)-15*Math.cos(Math.atan2(d.z,d.x)-Math.atan2(u.z,u.x)))<1,`~15 m off at the end: ${off(c).toFixed(1)}`);
 assert.ok(Math.abs(Math.atan2(d.z,d.x))<Math.abs(Math.atan2(u.z,u.x)),'squarer to the crest (world x) than the reef is');
 // Anchored elsewhere along the coast: that coast point lands beside the takeoff, the same gap behind the reef.
 const tip=realCoastReefPlacement(meta,'temae',fit,100,-520),q=new THREE.Vector3(-520,0,meta.shore[0]+meta.shore[1]*-520).applyMatrix4(tip);
 assert.ok(Math.abs(q.clone().sub(a).dot(n)-100)<1e-6&&Math.abs(q.clone().sub(a).dot(u))<1e-6);
});

test('the distant island\'s towns stand on its built-up ground facing the break, set into the slope',()=>{
 // A 9x9 grid sloping up away from the break (at -z): a town on the low ground, bush on the high ground,
 // a ridge whose far side faces away.
 const nx=9,nz=9,meta={x0:0,z0:0,step:100,nx,nz},heights=new Float32Array(nx*nz),built=new Float32Array(nx*nz);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;heights[k]=j===0?-1:j<6?j*20:200-(j-6)*80;built[k]=j>0&&j<4?1:j===7?1:0;}
 const presence={lift:1.5,shift:[0,0] as [number,number]},group=farIslandBuildings(meta,heights,built,presence,[400,-5000]);
 const meshes=group.children as THREE.InstancedMesh[],count=meshes.reduce((n,m)=>n+m.count,0);
 assert.ok(count>20&&count<=FAR_ISLAND.buildings.max);
 assert.ok(meshes.some(m=>/houses/.test(m.name)&&m.count>0)&&meshes.some(m=>/hotels/.test(m.name)),'houses, and hotels and flats');
 const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3();
 for(const towns of meshes)for(let n=0;n<towns.count;n++){
  towns.getMatrixAt(n,m);m.decompose(p,q,sc);
  const info=towns.geometry.getAttribute('townInfo') as THREE.InstancedBufferAttribute,sink=info.getW(n);
  const j=Math.round(p.z/100);
  assert.ok(j>=1&&j<=3,`on the town's cells (row ${j}), not the bush or the ridge's far side`);
  // On the drawn (lifted) slope, its foot reaching below it, its walls standing a storey or more above it.
  const r=p.z/100,j0=Math.floor(r),ground=(heights[j0*nx]+(heights[(j0+1)*nx]-heights[j0*nx])*(r-j0))*presence.lift;
  assert.ok(Math.abs(p.y-ground)<1e-3&&sink>.5&&sc.y>=FAR_ISLAND.buildings.house.height[0],`base ${p.y.toFixed(1)}, ground ${ground.toFixed(1)}, sink ${sink}`);
 }
});

test('the far towns are held just in front of their hillside, so 20 km off they do not stripe with it',async()=>{
 // The player (Oct 14): Papeete's houses at Temae striped with the hill behind them.
 const {farIslandBuildings:build}=await import('./far-island');
 const nx=8,nz=8,heights=new Float32Array(nx*nz).fill(20),built=new Float32Array(nx*nz).fill(1);
 const group=build({x0:0,z0:0,step:100,nx,nz},heights,built,{lift:1,shift:[0,0]},[400,-5000]);
 let mesh:any;group.traverse((o:any)=>{if(o.isInstancedMesh)mesh=o;});
 assert.ok(mesh,'buildings drawn');
 assert.ok(mesh.material.polygonOffset&&mesh.material.polygonOffsetUnits<0&&mesh.material.polygonOffsetFactor<=0,'pulled toward the camera in the depth test');
});

test("the island's cloud cap stands in front of the land it covers, so no ridge cuts through a puff",()=>{
 // (The user, Oct 2026: Tahiti's polygons "missing and glitching constantly": billboards kilometres wide stood in its
 // mountains, cut into jagged white patches by the ridges poking through them.)
 // A 2 km cone 25 km off, seen from the break at the origin.
 const meta={x0:20000,z0:-5000,step:200,nx:51,nz:51},heights=new Float32Array(51*51);
 for(let j=0;j<51;j++)for(let i=0;i<51;i++){const r=Math.hypot(i-25,j-25)*200;heights[j*51+i]=Math.max(-1,2000-r*.4);}
 const presence={lift:1,shift:[0,0] as [number,number]},from:[number,number]=[0,0];
 const peak=new THREE.Vector3(25000,2000+600,0),w=4000,h=1800,at=cloudStandoff(meta,heights,presence,from,peak,w,h);
 const d0=Math.hypot(peak.x,peak.z),d=Math.hypot(at.x,at.z);
 assert.ok(d<d0-FAR_ISLAND.clouds.clear,`brought in front (${(d0-d).toFixed(0)} m)`);
 assert.ok(Math.abs(Math.atan2(at.z,at.x)-Math.atan2(peak.z,peak.x))<1e-9,'on the same bearing');
 assert.ok(at.y/d>=peak.y/d0-1e-9,'never lower on the screen than placed');
 // On the summit: its foot overlapping it by `overlap` of its height (seen from the break).
 const foot=(y:number)=>y*d0/d-h/2,summit=2000;
 assert.ok(foot(at.y)<=summit,`its foot on the summit (${foot(at.y).toFixed(0)} against ${summit})`);
 // Placed low (its lower part buried in the slopes, where the land hid it), it is raised onto the summit.
 const low=cloudStandoff(meta,heights,presence,from,new THREE.Vector3(25000,1400,0),w,h),dl=Math.hypot(low.x,low.z);
 assert.ok(Math.abs(low.y*d0/dl-h/2-(summit-FAR_ISLAND.clouds.overlap*h))<5,`raised: foot ${(low.y*d0/dl-h/2).toFixed(0)}`);
 // Every land cell inside its outline, seen from the break, is behind it.
 for(let k=0;k<heights.length;k++){
  if(heights[k]<=FAR_ISLAND.sea)continue;
  const x=meta.x0+(k%51)*200,z=meta.z0+Math.floor(k/51)*200,along=x,scale=d/along;
  if(Math.abs(z*scale-at.z)<=w*(d/d0)/2&&heights[k]*scale>=at.y-h*(d/d0)/2)assert.ok(along>=d+FAR_ISLAND.clouds.clear-1,`ground ${along.toFixed(0)} m off, the puff at ${d.toFixed(0)}`);
 }
 // Out over open sky, nothing to stand clear of: left where it was.
 const high=new THREE.Vector3(25000,9000,0),left=cloudStandoff(meta,heights,presence,from,high,w,h);
 assert.ok(left.distanceTo(high)<1e-6);
});

test("the island's trees stand only where the break can see them: on its plain and lower slopes, none behind a ridge",()=>{
 // (The user, Oct 2026: "add low cost tropical vegetation" to Tahiti. Held a hair in front of their slope, a tree
 // behind a ridge would show through it: none are planted there.)
 // Land 20-26 km off: a coastal plain (20 m), a ridge (600 m) at 22 km, a valley (100 m) behind it, then hills.
 const nx=61,nz=11,meta={x0:20000,z0:-500,step:100,nx,nz},heights=new Float32Array(nx*nz);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=i*100;heights[j*nx+i]=x<1000?20:x<2000?20+580*(x-1000)/1000:x<2400?600:x<3000?100:100+(x-3000)*.15;}
 const presence={lift:1,shift:[0,0] as [number,number]},from:[number,number]=[0,0];
 const seen=farIslandSightline(meta,heights,presence,from),col=(x:number)=>seen[5*nx+Math.round(x/100)];
 assert.equal(col(500),1,'the plain in front');assert.equal(col(2200),1,'the ridge');assert.equal(col(2700),0,'the valley behind it');
 const {palms,trees}=farIslandPlants(meta,heights,presence,from),all=[...palms,...trees];
 assert.ok(all.length>0);
 for(const p of all){const i=Math.round((p.x-meta.x0)/100),j=Math.round((p.z-meta.z0)/100);assert.equal(seen[Math.min(nz-1,Math.max(0,j))*nx+Math.min(nx-1,Math.max(0,i))],1,`a tree at ${(p.x-meta.x0).toFixed(0)} m where the break can't see`);}
 const plain=all.filter(p=>p.x-meta.x0<1000).length/10,slope=all.filter(p=>p.x-meta.x0>=1000&&p.x-meta.x0<2000).length/10;
 assert.ok(plain>slope,'thickest on the plain, among the town');
 assert.ok(all.every(p=>p.y<=FAR_ISLAND.plants.slopeTop*presence.lift),'none above the slopes (the canopy shader up there)');
 assert.ok(palms.length>0&&trees.length>0,'palms and trees');
});
