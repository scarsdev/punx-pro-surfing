import {snapperMapToWorld,snapperWorldToMap,snapperMapDistances,SNAPPER_GROYNE} from './snapper-map';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BREAK_CONFIG,hasBreakFinale,hasBreakScenery} from './break-profile';
import {BREAK_GEOGRAPHY} from './break-geography';
import {createCoastalLandmarks} from './coastal-landmarks';
import {createBreakEnvironment} from './break-environment';
import {coastalShoreOffset,reefLine,sampleReef,reefBounds,reefEdgeOffset,teahupooPassCenter,teahupooCreekX,teahupooVillage,snapperLayout} from './reef-topography';
import {SNAPPER_SUPERBANK} from './break-pacing';

const ids=['snapper','hts','desert-point','teahupoo'] as const;
type NewBreakId=typeof ids[number];
const sample=(id:NewBreakId,x:number,v:number)=>sampleReef(id,x,reefLine(id,x)+v,BREAK_CONFIG[id].length);

test('new coastline fields remain finite and bounded across the reef, beach and inland domain',()=>{
 for(const id of ids){
  const length=BREAK_CONFIG[id].length;
  for(const x of [-420,-170,0,length*.25,length*.75,length,length+250,1040]){
   const shore=coastalShoreOffset(id,x,length);assert.ok(Number.isFinite(shore),`${id}: finite shore`);
   for(const v of [-280,-100,0,35,shore-12,shore,shore+35,650]){
    const s=sample(id,x,v),label=`${id}: x=${x}, v=${v}`;
    assert.ok(Number.isFinite(s.height),`${label} height`);
    for(const key of ['hard','r','g','b'] as const)assert.ok(Number.isFinite(s[key])&&s[key]>=0&&s[key]<=1,`${label} ${key}=${s[key]}`);
   }
  }
 }
});

test('each new break has a submerged surf platform, deeper outer water and dry land',()=>{
 for(const id of ids){
  const x=BREAK_CONFIG[id].length*.35,shore=coastalShoreOffset(id,x,BREAK_CONFIG[id].length);
  const outer=sample(id,x,-230),platform=sample(id,x,35),land=sample(id,x,shore+55);
  assert.ok(platform.height<0&&platform.height>-7,`${id}: surf platform remains submerged`);
  assert.ok(outer.height<platform.height-12,`${id}: offshore seabed drops below the platform`);
  assert.ok(land.height>2,`${id}: village and vegetation sit on dry land`);
 }
 // Tahiti's offshore reef must retain the wide lagoon that separates it from
 // the village; the three point/cove locations have much closer shorelines.
 assert.ok(coastalShoreOffset('teahupoo',60,120)>400);
 for(const id of ['snapper','hts','desert-point'] as const)assert.ok(coastalShoreOffset(id,60,BREAK_CONFIG[id].length)<230);
});

test('new breaks expose separate geography identities without enabling legacy finales',()=>{
 const descriptions=new Set<string>();
 for(const id of ids){
  assert.equal(hasBreakScenery(id),true);assert.equal(hasBreakFinale(id),true);
  const geography=BREAK_GEOGRAPHY[id];descriptions.add(geography.description);
  assert.ok(geography.description.length>40);assert.ok(geography.clarity>=0&&geography.clarity<=1);
  assert.ok(Number.isFinite(geography.fog));assert.match(geography.source,/^https:\/\//);
 }
 assert.equal(descriptions.size,ids.length);
 assert.equal(hasBreakScenery(undefined),false);assert.equal(hasBreakFinale(undefined),false);
 assert.equal(hasBreakFinale('cloudbreak'),true);assert.equal(hasBreakFinale('jbay'),true);
});

function observeDisposal(root:THREE.Object3D,map:THREE.Texture){
 const geometries=new Map<THREE.BufferGeometry,number>(),materials=new Map<THREE.Material,number>();let mapCount=0;
 root.traverse(o=>{if(o instanceof THREE.Mesh){geometries.set(o.geometry,0);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.set(m,0);}});
 geometries.forEach((_,g)=>g.addEventListener('dispose',()=>geometries.set(g,geometries.get(g)!+1)));
 materials.forEach((_,m)=>m.addEventListener('dispose',()=>materials.set(m,materials.get(m)!+1)));
 map.addEventListener('dispose',()=>mapCount++);
 return {assertCount(expected:number,label:string){assert.equal(mapCount,expected,`${label}: reef map disposal`);assert.ok(geometries.size>0&&materials.size>0,`${label}: allocated resources observed`);
  for(const count of geometries.values())assert.equal(count,expected,`${label}: geometry disposal`);
  for(const count of materials.values())assert.equal(count,expected,`${label}: material disposal`);
 }};
}

test('switching locations replaces maps and scenery once; repeated profile and lab reset preserve lifecycle contracts',()=>{
 const env=createBreakEnvironment(),fallback=env.uniforms.reefMap.value;
 const observed:ReturnType<typeof observeDisposal>[]=[];
 const landmarks:Record<NewBreakId,RegExp>={snapper:/Point Danger Captain Cook memorial/,hts:/Low forested Sipora cove hinterland/,'desert-point':/Bangko-Bangko rolling dry tropical headland/,teahupoo:/Tahiti Iti serrated volcanic interior/};
 let fallbackDisposals=0;fallback.addEventListener('dispose',()=>fallbackDisposals++);
 try{
  for(const id of ids){
   const profile=BREAK_CONFIG[id];env.configure(id,profile.length,profile.hand);
   observed.forEach(o=>o.assertCount(1,`${id}: prior location`));
   assert.equal(env.id,id);assert.equal(env.root.visible,true);assert.notEqual(env.uniforms.reefMap.value,fallback);
   const names:string[]=[];env.root.traverse(o=>names.push(o.name));assert.ok(names.some(name=>landmarks[id].test(name)),`${id}: expected geographical landmark rendered`);
   const map=env.uniforms.reefMap.value,children=env.root.children.slice(),stats=env.stats;
   const resources=observeDisposal(env.root,map);observed.push(resources);
   env.configure(id,profile.length,profile.hand);
   assert.equal(env.uniforms.reefMap.value,map,`${id}: map reused for unchanged profile`);
   assert.equal(env.root.children.length,children.length);
   children.forEach((child,i)=>assert.equal(env.root.children[i],child,`${id}: scenery reused`));
   assert.deepEqual(env.stats,stats);assert.ok(stats.triangles>0&&stats.drawCalls>0);
   resources.assertCount(0,`${id}: unchanged profile`);env.update(37,1,false,{x:20,z:0});
  }
  env.configure(undefined);assert.equal(env.id,undefined);assert.equal(env.root.visible,false);assert.equal(env.root.children.length,0);
  assert.equal(env.uniforms.reefMap.value,fallback);assert.equal(env.uniforms.reefShape.value.x,0);
  assert.deepEqual(env.stats,{triangles:0,instances:0,drawCalls:0});observed.forEach(o=>o.assertCount(1,'lab reset'));
  env.configure(undefined);assert.equal(fallbackDisposals,0,'lab fallback remains usable');
 }finally{env.dispose();}
 assert.equal(fallbackDisposals,1,'environment owns its fallback map');observed.forEach(o=>o.assertCount(1,'environment disposal'));
});


test('Teahupoo keeps an open pass between two platforms and a wet creek beside dry parking',()=>{
 const id='teahupoo',length=BREAK_CONFIG[id].length;
 for(const v of [0,80,180,300]){
  const center=teahupooPassCenter(v,length),channel=sample(id,center,v);
  assert.ok(channel.height<-20,`pass remains deep at v=${v}`);
  // Since the 21 Sep 30% ride extension (240->312 m) the platform edges near the outer
  // tip are no longer symmetric about the pass centre, so look for each bounding reef
  // anywhere 60-150 m out rather than at exactly +/-150 m.
  if(v>=80)for(const bank of [-1,1]){
   const reef=Math.max(...[60,75,90,105,120,135,150].map(o=>sample(id,center+bank*o,v).height));
   assert.ok(reef>channel.height+10,'both reefs bound the pass');
  }
 }
 const village=teahupooVillage(length);
 for(const v of [500,530,570,610,650,700]){
  assert.ok(sample(id,teahupooCreekX(v,length),v).height<-.8,`creek remains submerged at ${v}`);
  assert.ok(sample(id,teahupooCreekX(v,length)+35,v).height>0,'river bank stays above water');
 }
 assert.ok(sample(id,village.carparkX,village.carparkV).height>1,'parking stays dry');
 assert.ok(Math.abs(village.carparkX-teahupooCreekX(village.carparkV,length))>40,'parking does not obstruct the creek');
 assert.ok(reefBounds(id).v1>740,'refraction field includes inland creek');
 // (The rim runs straight under the ride and turns into its corner at the pass past the ride's end, as the real reef does: Oct 2026.)
 assert.ok(Math.abs(reefEdgeOffset(id,length,length)-reefEdgeOffset(id,20,length))<16,'the rim runs straight under the whole ride');
 assert.ok(reefEdgeOffset(id,length+120,length)>reefEdgeOffset(id,20,length)+40,'outer edge turns into a corner past the ride');
});

test('Desert Point has a varying-width connected shallow shelf instead of a barrier lagoon',()=>{
 const id='desert-point',length=BREAK_CONFIG[id].length,widths:number[]=[];
 // Stations were authored for the 540 m point; the 21 Sep 30% extension stretches the
 // layout with ride length, so scale them to keep sampling the same grower sections.
 for(const x of [40,120,220,330,440,500].map(x=>x*length/540)){
  const edge=reefEdgeOffset(id,x,length),shore=coastalShoreOffset(id,x,length);widths.push(shore-edge);
  for(const t of [.25,.5,.75]){
   const s=sample(id,x,edge+(shore-edge)*t);
   assert.ok(s.height<0&&s.height>-7,`connected shallow shelf x=${x} t=${t}`);
  }
  assert.ok(sample(id,x,edge-80).height<-20,'outer reef still drops to deep ocean');
 }
 assert.ok(Math.max(...widths)-Math.min(...widths)>60,'shelf width changes along the point');
 assert.ok(widths.at(-1)!<widths[1],'grower shelf pinches toward shore');
});

test('Snapper landmarks follow the coast and exposed rock clefts are not buried by terrain',()=>{
 const length=BREAK_CONFIG.snapper.length,layout=snapperLayout(length);
 assert.ok(layout.takeoff<layout.greenmount&&layout.greenmount<layout.kirra&&layout.kirra<=length+20.01);
 const rainbow=snapperMapToWorld(1500,490,length),coolangatta=snapperMapToWorld(850,750,length);
 assert.ok(sampleReef('snapper',rainbow.x,rainbow.z,length).height>0,'Rainbow back beach is dry');
 assert.ok(sampleReef('snapper',coolangatta.x,coolangatta.z,length).height>0,'broad Coolangatta sand beach is dry');
 for(const px of [1715,1740,1760]){const p=snapperMapToWorld(px,265,length);assert.ok(sampleReef('snapper',p.x,p.z,length).height<0,'submerged apron exposes the traced slab fingers');}
 const scenery=createCoastalLandmarks('snapper',length);
 try{const names:string[]=[];scenery.root.traverse(o=>names.push(o.name));assert.equal(names.filter(n=>n.includes('takeoff cleft')).length,3);assert.ok(names.some(n=>n.includes('Kirra Point Big Groyne')));assert.ok(names.some(n=>n.includes('Greenmount rounded')));}finally{scenery.dispose();}
});

test('HTs new lineup boats remain offshore of the ride corridor while bobbing',()=>{
 const scenery=createCoastalLandmarks('hts',BREAK_CONFIG.hts.length),boats:THREE.Object3D[]=[];
 try{
  scenery.root.traverse(o=>{if(/^HTs lineup boat [1-4]$/.test(o.name))boats.push(o);});assert.equal(boats.length,4);
  const positions=boats.map(o=>o.position.clone());
  for(const time of [0,18,100]){scenery.update(time);boats.forEach((boat,i)=>{
   const v=boat.position.z-reefLine('hts',boat.position.x);
   assert.ok(v<-60,'boat stays outside surf corridor');assert.ok(sample('hts',boat.position.x,v).height<-10,'boat sits in deep water');
   assert.equal(boat.position.x,positions[i].x);assert.equal(boat.position.z,positions[i].z);assert.ok(boat.position.y>.1&&boat.position.y<.4,'bounded vertical bob');
  });}
 }finally{scenery.dispose();}
});


test('Snapper map retains the supplied aerial proportions and the up-coast groyne angle',()=>{
 for(const length of [300,420,700]){
  const layout=snapperLayout(length),ratio=(layout.greenmount-layout.takeoff)/(layout.kirra-layout.takeoff);
  assert.ok(ratio>.28&&ratio<.36,'Greenmount is about one-third of the way from Snapper to Kirra');
  const root=snapperMapToWorld(...SNAPPER_GROYNE.root,length),tip=snapperMapToWorld(...SNAPPER_GROYNE.tip,length);
  assert.ok(tip.x<root.x&&tip.z<root.z,'groyne points offshore and back toward Snapper');
  const a=snapperMapToWorld(1000,500,length),b=snapperMapToWorld(1100,500,length),c=snapperMapToWorld(1000,600,length);
  assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-Math.hypot(c.x-a.x,c.z-a.z))<1e-8,'map scale is uniform in both directions');
  const source=snapperWorldToMap(a.x,a.z,length);assert.ok(Math.abs(source.x-1000)<1e-8&&Math.abs(source.y-500)<1e-8);
 }
});

test('traced Snapper coast separates the two bays, broad beach and Point Danger east coast',()=>{
 // (A ride whose point, the map's span, is 420 m: the ride runs on past it to Kirra, snapper-map.ts snapperMapLength.)
 const length=420*SNAPPER_SUPERBANK.length/SNAPPER_SUPERBANK.point;
 const height=(px:number,py:number)=>{const p=snapperMapToWorld(px,py,length);return sampleReef('snapper',p.x,p.z,length).height;};
 for(const [px,py] of [[900,500],[1500,350],[1990,520],[1760,120]])assert.ok(height(px,py)<0,`aerial water at ${px},${py}`);
 for(const [px,py] of [[900,710],[1480,470],[1280,575],[1830,530],[335,687]])assert.ok(height(px,py)>0,`aerial land at ${px},${py}`);
 const sand=snapperMapDistances(900,710,length),park=snapperMapDistances(1280,575,length);
 assert.ok(sand.coast>20&&sand.green<0,'wide Coolangatta sand extends between water and back-beach park');
 assert.ok(park.coast>0&&park.green>0,'Greenmount stays vegetated');
});


test('map-traced Snapper shoreline leaves the existing surf corridor underwater',()=>{
 for(const length of [300,420,700])for(let i=0;i<=40;i++){
  const x=20+length*i/40;
  assert.ok(sampleReef('snapper',x,reefLine('snapper',x),length).height<0,`water corridor length=${length}, progress=${i/40}`);
 }
});
