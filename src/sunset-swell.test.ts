import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {REAL_COASTS,geoToFrame,realCoastAlignedPlacement,realCoastPlacement,type RealCoastMeta} from './real-coast';
import {BREAK_COMPASS,compassSwellTurn,compassToScene} from './sun-position';
import {INITIAL_BREAKS} from './initial-breaks';
import {reefLine,sampleReef} from './reef-topography';

// Sunset broke on the wrong angle (user, Nov 2026: "runs like a NE swell", it should come from the NNW, then "more
// west"): its coast was laid along the ride fit's stretched shoreline, turned with the pocket's diagonal.
const meta=JSON.parse(readFileSync('public/assets/terrain/sunset/meta.json','utf8')) as RealCoastMeta,f=meta.frame!;
/** The compass bearing (deg) of a direction in the coast's own frame (x, z), through the build's projection. */
function bearing(dx:number,dz:number){
 const ct=Math.cos(f.th!),st=Math.sin(f.th!),u=dx*ct+dz*st,w=-dx*st+dz*ct,e=u*f.c![0]+w*f.s![0],n=u*f.c![1]+w*f.s![1];
 return (Math.atan2(e,n)*180/Math.PI+360)%360;
}
/** Where the swell comes from (deg) with the coast placed by M: the wave travels along the scene's +z. */
const swellFrom=(M:THREE.Matrix4)=>{const d=new THREE.Vector3(0,0,1).transformDirection(M.clone().invert());return (bearing(d.x,d.z)+180)%360;};
// (The ride fit a 5 m Sunset wave makes: the reef stretched ~2.3x across.)
const fit={shear:0,across:2.29,offset:129.6},root=new THREE.Matrix4().set(1,0,0,0, 0,1,0,0, fit.shear,0,fit.across,fit.offset-20*fit.shear, 0,0,0,1);
const look=REAL_COASTS.sunset!,placed=()=>realCoastAlignedPlacement(meta,root,meta.xPeak,look.takeoffOut,look.swellTurn!*Math.PI/180)!;

test('Sunset: its swell comes from the northwest, its classic groundswell, not down the coast from the north',()=>{
 assert.ok(look.alignPeak,'placed by its peak');
 const now=swellFrom(placed());assert.ok(Math.abs(now-315)<.5,`from ${now.toFixed(1)} deg`);
 // (Laid along the ride fit's shoreline, as it was, the swell came from ~3 deg: the lines swept in from up the coast.)
 const was=swellFrom(realCoastPlacement(meta,fit,root));assert.ok(was<15||was>350,`(it was from ${was.toFixed(0)} deg)`);
 assert.equal(INITIAL_BREAKS.sunset.swell,'NW groundswell');
});

test('Sunset: the wave breaks on the outer reef, 200 m outside the real peak along the swell, so the ride ends off the sand',()=>{
 const peak=new THREE.Vector3(meta.xPeak,0,0).applyMatrix4(root),[px,pz]=geoToFrame(meta,f.lat0!,f.lon0!)!,real=new THREE.Vector3(px,0,pz).applyMatrix4(placed());
 assert.ok(Math.abs(real.x-peak.x)<1e-6&&Math.abs(real.z-(10+200))<1e-6,`the real peak at ${real.x.toFixed(1)}, ${real.z.toFixed(1)}`);
});

test('Sunset: the sun turns with the coast, so it stands where it really is over the land',()=>{
 const c=BREAK_COMPASS.sunset;
 assert.ok(Math.abs(compassSwellTurn(c)-look.swellTurn!)<1e-9,'the coast and the sky turned alike');
 // A compass direction toward the swell's travel (135 deg) is the scene's shoreward.
 const v=compassToScene(c,-1,[Math.sin(135*Math.PI/180),Math.cos(135*Math.PI/180),0]);
 assert.ok(Math.abs(v[0])<1e-6&&Math.abs(v[2]-1)<1e-6,`${v.map(x=>x.toFixed(3))}`);
 assert.equal(compassSwellTurn(BREAK_COMPASS.pipeline),0,'without a swell bearing nothing turns');
});

test('Sunset: its reef ends just up the line of the outside peak, deep ocean beyond; the ride\'s reef as it was',()=>{
 const flat=(x:number,v:number)=>{const s=sampleReef('sunset',x,reefLine('sunset',x)+v,520);return s.floor??s.height;};
 for(const x of [20,200,400])for(const v of [0,60,150])assert.ok(flat(x,v)<-2.5&&flat(x,v)>-3.8,`the flat at ${x}, ${v}: ${flat(x,v).toFixed(1)} m`);
 for(const v of [0,60,150])assert.ok(flat(-250,v)<-20,`deep up the line (${flat(-250,v).toFixed(1)} m)`);
});
