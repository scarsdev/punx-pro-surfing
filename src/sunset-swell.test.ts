import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {REAL_COASTS,geoToFrame,realCoastAlignedPlacement,realCoastPlacement,type RealCoastMeta} from './real-coast';
import {BREAK_COMPASS,compassSwellTurn,compassToScene} from './sun-position';
import {INITIAL_BREAKS} from './initial-breaks';
import {reefLine,sampleReef} from './reef-topography';
import {createBreakProfile,breakPosition,setBreakVariant} from './break-profile';
import {BREAK_PACING,breakTravel} from './break-pacing';
import {ridingDefaults} from './wave';
import {pocketArrivalTime} from './ride-geography';
import {breakShoals} from './line-sections';

// Sunset broke on the wrong angle (user, Nov 2026: "runs like a NE swell", it should come from the NNW, then "more
// west"): its coast was laid along the ride fit's stretched shoreline, turned with the pocket's diagonal. Then "the
// takeoff zone is far too far out to sea ... have a go at making Sunset match reality".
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
const look=REAL_COASTS.sunset!,placed=()=>realCoastAlignedPlacement(meta,root,meta.xPeak,look.takeoffOut,look.swellTurn!*Math.PI/180,look.peakAt)!;

test('Sunset: its swell comes from the northwest, its classic groundswell, not down the coast from the north',()=>{
 assert.ok(look.alignPeak,'placed by its peak');
 const now=swellFrom(placed());assert.ok(Math.abs(now-315)<.5,`from ${now.toFixed(1)} deg`);
 // (Laid along the ride fit's shoreline, as it was, the swell came from ~3 deg: the lines swept in from up the coast.)
 const was=swellFrom(realCoastPlacement(meta,fit,root));assert.ok(was<15||was>350,`(it was from ${was.toFixed(0)} deg)`);
 assert.equal(INITIAL_BREAKS.sunset.swell,'NW groundswell');
});

test('Sunset: the takeoff is the real main peak on the reef off Sunset Beach Park, not the build\'s peak out in deep water',()=>{
 const peak=new THREE.Vector3(meta.xPeak,0,0).applyMatrix4(root),[px,pz]=geoToFrame(meta,...look.peakAt!)!,real=new THREE.Vector3(px,0,pz).applyMatrix4(placed());
 assert.ok(Math.abs(real.x-peak.x)<1e-6&&Math.abs(real.z-10)<1e-6,`the real peak at ${real.x.toFixed(1)}, ${real.z.toFixed(1)}`);
 // (~600 m south of the build's peak, which sat out in deep water off the point to the north-east.)
 const [lat,lon]=look.peakAt!,south=(f.lat0!-lat)*111320,west=(f.lon0!-lon)*111320*Math.cos(lat*Math.PI/180);
 assert.ok(south>300&&south<400&&west>50&&west<100,`${south.toFixed(0)} m south, ${west.toFixed(0)} m west of the build's peak`);
});

test('Sunset rides as long as the real one: ~240 m from the peak to the channel in ~25-30 s, the 5 m wave coming in at ~10 m/s',()=>{
 assert.equal(INITIAL_BREAKS.sunset.length,240);assert.equal(BREAK_PACING.sunset!.travel,36);
 for(const variant of [0,1,2,3,4,5]){
  const p=createBreakProfile('sunset',1);setBreakVariant(p,variant);
  const s={...ridingDefaults,height:5,profile:p,waveSpeed:breakTravel('sunset')!},x0=breakPosition(p,p.start),x1=breakPosition(p,1);
  const ride=pocketArrivalTime(p,x1,s)-pocketArrivalTime(p,x0,s),peel=(x1-x0)/ride,inshore=s.waveSpeed/3.6*ride;
  assert.ok(ride>22&&ride<32,`wave ${variant}: ${ride.toFixed(1)} s (it was ~100 s)`);
  assert.ok(peel>7.5&&peel<11,`wave ${variant}: peels ${peel.toFixed(1)} m/s`);
  assert.ok(inshore>220&&inshore<320,`wave ${variant}: comes in ${inshore.toFixed(0)} m as it peels`);
  setBreakVariant(p,0);
 }
});

test('Sunset keeps its sections on the real-sized ride: a fast section on the outside wall, a backdoor in the Inside Bowl',()=>{
 const p=createBreakProfile('sunset',1),shoals=breakShoals(p,ridingDefaults.speed,36/3.6).map(o=>[o.kind,(o.x-20)/p.length] as const);
 assert.deepEqual(shoals.map(o=>o[0]),['section','backdoor'],JSON.stringify(shoals));
 assert.ok(shoals[0][1]>.1&&shoals[0][1]<.5&&shoals[1][1]>.5,`outside wall then the bowl: ${JSON.stringify(shoals)}`);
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
 const flat=(x:number,v:number)=>{const s=sampleReef('sunset',x,reefLine('sunset',x)+v,240);return s.floor??s.height;};
 for(const x of [20,140,250])for(const v of [0,60,150])assert.ok(flat(x,v)<-2.5&&flat(x,v)>-3.8,`the flat at ${x}, ${v}: ${flat(x,v).toFixed(1)} m`);
 for(const v of [0,60,150])assert.ok(flat(-250,v)<-20,`deep up the line (${flat(-250,v).toFixed(1)} m)`);
});
