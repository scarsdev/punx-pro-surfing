import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import * as THREE from 'three';
import {BREAK_CONFIG,createBreakProfile} from './break-profile';
import {ridingDefaults} from './wave';
import {fitRideGeography} from './ride-geography';
import {reefLine} from './reef-topography';
import {REAL_COASTS,decodeReef,geoToFrame,realCoastRimPlacement,sampleReefBed,type RealCoastMeta,type RealReefMeta} from './real-coast';
import {FEATURE_PROFILES} from './coast-profiles';

/** An 8-bit RGB or RGBA PNG (as the terrain builders write them) decoded to RGBA. */
function readPng(path:string){
 const b=readFileSync(path);let o=8,w=0,h=0,type=2;const idat:Buffer[]=[];
 while(o<b.length){const n=b.readUInt32BE(o),t=b.toString('latin1',o+4,o+8),d=b.subarray(o+8,o+8+n);
  if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);type=d[9];}else if(t==='IDAT')idat.push(d);o+=12+n;}
 const bpp=type===6?4:3,raw=inflateSync(Buffer.concat(idat)),row=w*bpp,px=new Uint8Array(row*h),rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++){const f=raw[y*(row+1)],src=y*(row+1)+1;
  for(let i=0;i<row;i++){const a=i>=bpp?px[y*row+i-bpp]:0,up=y?px[(y-1)*row+i]:0,c=y&&i>=bpp?px[(y-1)*row+i-bpp]:0,p=a+up-c;
   const pred=f===1?a:f===2?up:f===3?(a+up)>>1:f===4?(Math.abs(p-a)<=Math.abs(p-up)&&Math.abs(p-a)<=Math.abs(p-c)?a:Math.abs(p-up)<=Math.abs(p-c)?up:c):0;
   px[y*row+i]=(raw[src+i]+pred)&255;}}
 for(let i=0;i<w*h;i++){for(let k=0;k<3;k++)rgba[i*4+k]=px[i*bpp+k];rgba[i*4+3]=bpp===4?px[i*bpp+3]:255;}
 return rgba;
}
const meta=JSON.parse(readFileSync('public/assets/terrain/teahupoo/meta.json','utf8')) as RealCoastMeta;
const rim=REAL_COASTS.teahupoo!.reefRim!;
/** Places the real reef, from imagery (Sentinel-2, Esri), in latitude and longitude. */
const PLACES:Record<'corner'|'pass'|'acrossPass'|'lagoonBasin'|'openOcean'|'reefFlat',[number,number]>={corner:[-17.866463,-149.252915],pass:[-17.8640,-149.2548],
 acrossPass:[-17.8610,-149.2620],lagoonBasin:[-17.8640,-149.2400],openOcean:[-17.8760,-149.2600],reefFlat:[-17.8650,-149.2490]};

test('Teahupoʻo is laid by its real reef rim: the corner past the ride\'s end, the rim along the ride, at true size',()=>{
 for(const length of [BREAK_CONFIG.teahupoo.minLength,BREAK_CONFIG.teahupoo.length,BREAK_CONFIG.teahupoo.maxLength]){
  const fit=fitRideGeography({...ridingDefaults,profile:createBreakProfile('teahupoo',1,length,0)});
  const root=new THREE.Matrix4().set(1,0,0,0, 0,1,0,0, fit.shear,0,fit.across,fit.offset-20*fit.shear, 0,0,0,1);
  const M=realCoastRimPlacement(meta,'teahupoo',root,length,rim)!,W=(q:[number,number])=>new THREE.Vector3(q[0],0,q[1]).applyMatrix4(M);
  const a=new THREE.Vector3(20,0,reefLine('teahupoo',20)).applyMatrix4(root),b=new THREE.Vector3(20+length,0,reefLine('teahupoo',20+length)).applyMatrix4(root);
  const u=b.clone().sub(a).normalize(),n=new THREE.Vector3(-u.z,0,u.x);if(n.z<0)n.negate();
  const corner=W(geoToFrame(meta,...rim.corner)!),up=W(geoToFrame(meta,...rim.rim)!);
  assert.ok(corner.distanceTo(b.clone().addScaledVector(u,rim.past).addScaledVector(n,-rim.out))<.01,`${length}: the corner just past the ride's end`);
  const off=up.clone().sub(corner);assert.ok(Math.abs(off.dot(n))<.01&&off.dot(u)< -500,`${length}: the rim runs up the line of the ride`);
  // Rigid: the bridge stands as far from the corner as it does on the map.
  const fc=geoToFrame(meta,...rim.corner)!,fb=geoToFrame(meta,-17.857344,-149.250772)!;
  assert.ok(Math.abs(W(fb).distanceTo(corner)-Math.hypot(fb[0]-fc[0],fb[1]-fc[1]))<.01,`${length}: true distances`);
  // The village at the road's end stands behind the lagoon, ~0.9-1.3 km in from the wave (the lagoon 1.3 km wide in the ride fit's old stretch).
  assert.ok(W(fb).sub(corner).dot(n)>700&&W(fb).sub(corner).dot(n)<1300,`${length}: the bridge behind the lagoon`);
 }
});

test('the real sea bed: Teahupoʻo\'s rim and flat shallow, Havae pass deep beside them, the reef across the pass, the lagoon\'s basin and the ocean deep',()=>{
 const rm=JSON.parse(readFileSync('public/assets/terrain/teahupoo/reef.json','utf8')) as RealReefMeta&{source:string};
 assert.match(rm.source,/Sentinel-2/);
 const reef=decodeReef(rm,readPng('public/assets/terrain/teahupoo/reef.png'));
 const at=(k:keyof typeof PLACES)=>{const f=geoToFrame(meta,...PLACES[k])!;return sampleReefBed(reef,f[0],f[1])![0];};
 assert.ok(at('corner')>-3,`the rim at the corner (${at('corner').toFixed(1)} m)`);
 assert.ok(at('reefFlat')>-2.5,`the reef flat (${at('reefFlat').toFixed(1)} m)`);
 assert.ok(at('acrossPass')>-3,`the reef across the pass (${at('acrossPass').toFixed(1)} m)`);
 assert.ok(at('pass')<-15,`the pass (${at('pass').toFixed(1)} m)`);
 assert.ok(at('lagoonBasin')<-8,`the lagoon's basin (${at('lagoonBasin').toFixed(1)} m)`);
 assert.ok(at('openOcean')<-25,`the open ocean (${at('openOcean').toFixed(1)} m)`);
 assert.equal(sampleReefBed(reef,rm.x0-10,0),undefined,'off its grid');
});

test('off Teahupoʻo\'s rim the fore-reef falls away into deep water, as the photographs show it dark blue right off the white line',()=>{
 const rm=JSON.parse(readFileSync('public/assets/terrain/teahupoo/reef.json','utf8')) as RealReefMeta;
 const reef=decodeReef(rm,readPng('public/assets/terrain/teahupoo/reef.png'));
 const r=geoToFrame(meta,...rim.rim)!,c=geoToFrame(meta,...rim.corner)!,L=Math.hypot(c[0]-r[0],c[1]-r[1]),u=[(c[0]-r[0])/L,(c[1]-r[1])/L];
 // (Seaward: the side away from the lagoon.)
 const n=[u[1],-u[0]],bed=(a:number,out:number)=>sampleReefBed(reef,r[0]+u[0]*a+n[0]*out,r[1]+u[1]*a+n[1]*out)![0];
 for(const a of [L-20,L-110,L-220,L-400]){
  assert.ok(bed(a,-20)>-3,`${a.toFixed(0)}: the reef flat behind the rim (${bed(a,-20).toFixed(1)} m)`);
  assert.ok(bed(a,30)< -15,`${a.toFixed(0)}: 30 m out, the fore-reef (${bed(a,30).toFixed(1)} m)`);
  assert.ok(bed(a,80)< -40,`${a.toFixed(0)}: 80 m out, the deep (${bed(a,80).toFixed(1)} m)`);
 }
});

test('the real sea bed samples bilinearly in the coast\'s frame',()=>{
 const m:RealReefMeta={x0:0,x1:4,z0:0,z1:4,step:4,nx:2,nz:2,min:-10,max:0};
 // Heights -10, 0 along x; coral 0 then 1 along z.
 const rgba=new Uint8ClampedArray([0,0,0,255, 255,255,0,255, 0,0,255,255, 255,255,255,255]);
 const r=decodeReef(m,rgba),[h,k]=sampleReefBed(r,1,3)!;
 assert.ok(Math.abs(h+7.5)<1e-3&&Math.abs(k-.75)<1e-3);
});

test('the footbridge stands where the map has it: 45 m over the river mouth by the road-end car park',()=>{
 const mark=FEATURE_PROFILES.teahupoo.landmarks?.find(l=>l.kind==='teahupoo-footbridge');assert.ok(mark?.to,'listed');
 // (OpenStreetMap way 1282955126: bridge=yes, highway=footway, its two nodes.)
 assert.deepEqual([mark.lat,mark.lon,...mark.to],[-17.857344,-149.250772,-17.857655,-149.250499]);
 const a=geoToFrame(meta,mark.lat,mark.lon)!,b=geoToFrame(meta,...mark.to)!,parking=geoToFrame(meta,-17.8572089,-149.2512337)!;
 const span=Math.hypot(b[0]-a[0],b[1]-a[1]);assert.ok(span>40&&span<50,`span ${span.toFixed(1)} m`);
 assert.ok(Math.hypot(parking[0]-a[0],parking[1]-a[1])<60,'beside the car park at the road\'s end');
});
