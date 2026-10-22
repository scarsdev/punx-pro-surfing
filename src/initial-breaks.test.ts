import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,BREAK_CONFIG,BREAK_NAMES,TOUR_BREAK_IDS,createBreakProfile,sampleBreak,breakPosition,breakPeelTime,breakPeelPosition} from './break-profile';
import {INITIAL_BREAK_IDS,INITIAL_BREAKS} from './initial-breaks';
import {breakOpportunities} from './break-cues';
import {entryZones} from './surf-entry-zones';
import {breakArchetype} from './surf-session-conditions';
import {createInitialBreakScenery} from './initial-break-scenery';
import {atlasAerialWaterMask,ATLAS_AERIAL_PLATE_URLS,ATLAS_AERIAL_WAVE_ROUTES} from './atlas-aerial';
import {COAST_PHOTOS} from './photographic-coast-profile';
import {finishDestination} from './ride-finish';
import {FINISH_VENUES} from './finish-venue-profile';
import {SEABED_BOULDER} from './seabed-glsl';
import {seabedKind,sampleReef,reefLine,coastalShoreOffset} from './reef-topography';
import {Vector3,Mesh} from 'three';

test('ten first-pass waves are registered without changing the existing tour calendar',()=>{
 assert.equal(new Set(BREAK_IDS).size,18);assert.equal(INITIAL_BREAK_IDS.length,12); // (Beran Island added Oct 2026, Angourie Point Oct 22)
 assert.equal(TOUR_BREAK_IDS.length,6);
 const lefts=['skeleton-bay','g-land','pipeline','macaronis'];
 for(const id of INITIAL_BREAK_IDS){const d=INITIAL_BREAKS[id];assert.ok(BREAK_IDS.includes(id));assert.equal(BREAK_CONFIG[id].hand,lefts.includes(id)?1:-1);assert.ok(BREAK_NAMES[id].includes(d.name));assert.equal(breakArchetype(id),d.archetype);}
 // Lowers is now cobbled boulders (was rock); Hawaii's reefs are drawn as tropical reef.
 assert.equal(seabedKind('skeleton-bay'),0);assert.equal(seabedKind('duranbah'),0);assert.equal(seabedKind('lowers'),SEABED_BOULDER);assert.equal(seabedKind('pipeline'),2);assert.equal(seabedKind('temae'),2);
});
for(const id of INITIAL_BREAK_IDS)test(`${id}: continuous finite profile, shared cues and monotonic peeling`,()=>{
 const config=BREAK_CONFIG[id];
 for(const seed of [1,7,498393889])for(const length of [config.minLength,config.length,config.maxLength]){
  const p=createBreakProfile(id,seed,length),copy=createBreakProfile(id,seed,length);let previous=-Infinity;
  for(let i=0;i<=220;i++){
   const q=-.1+i/200,s=sampleBreak(p,q),x=breakPosition(p,q),time=breakPeelTime(p,x,12);
   assert.deepEqual(s,sampleBreak(copy,q));assert.ok(Object.values(s).every(v=>typeof v==='string'||Number.isFinite(v)));
   assert.ok(s.pace>.5&&s.height>0&&s.hollow>=0&&s.hollow<=1);assert.ok(time>previous);previous=time;
   assert.ok(Math.abs(breakPeelPosition(p,time,12)-x)<.1);
   const near=sampleBreak(p,q+.00001);for(const k of ['height','hollow','pace','projection'] as const)assert.ok(Math.abs(s[k]-near[k])<.002,`${id} ${q} ${k} jumps`);
  }
  for(const cue of breakOpportunities(p)){const shape=sampleBreak(p,cue.progress);assert.ok(cue.kind==='barrel'?shape.hollow>.7:shape.pitch>.4,`${id} ${cue.kind} cue mismatches face`);}
  for(const zone of entryZones(p)){assert.ok(zone.progress>=0&&zone.progress<1);assert.equal(zone.section,sampleBreak(p,zone.progress).label);}
 }
});
test('wave identity changes skill rhythm, not just the name',()=>{
 const get=(id:typeof INITIAL_BREAK_IDS[number],q:number)=>sampleBreak(createBreakProfile(id),q);
 assert.ok(get('skeleton-bay',.7).pace>get('lowers',.7).pace*1.4);
 // G-Land (user, Oct 2026): freight-train barrels and super-slow stalls in turn (break-pacing.ts), not an outside wall then Speedies.
 const gStall=Math.min(...Array.from({length:30},(_,i)=>get('g-land',.11+i*.002).pace));assert.ok(get('g-land',.05).hollow>.95&&get('g-land',.05).pace>gStall*2.2);
 // Pipeline's deep barrel; Waimea's whitewater stretch after its giant barrel, then its draining shorebreak barrel (break-pacing.ts).
 assert.ok(get('pipeline',.4).hollow>.95&&get('waimea',.2).hollow>.95&&get('waimea',.43).hollow<.3&&get('waimea',.6).hollow>.95);
 assert.ok(get('sunset',.75).hollow>get('sunset',.25).hollow*2);
 assert.ok(get('macaronis',.16).hollow>.9&&get('macaronis',.4).hollow<.4);
 assert.ok(breakOpportunities(createBreakProfile('duranbah')).filter(c=>c.kind==='air').length===2);
});
test('initial scenic meshes and finish points are finite and retain their own place identity',()=>{
 for(const id of INITIAL_BREAK_IDS){const p=createBreakProfile(id),scene=createInitialBreakScenery(id,p.length);
  try{assert.ok(scene.root.name.includes(INITIAL_BREAKS[id].name));let vertices=0;scene.root.traverse(o=>{if(o instanceof Mesh){const a=o.geometry.attributes.position;vertices+=a.count;for(let i=0;i<a.count;i++)assert.ok(Number.isFinite(a.getX(i)+a.getY(i)+a.getZ(i)));}});assert.ok(vertices>0||id==='skeleton-bay');
   if(id==='skeleton-bay')assert.equal(scene.root.children.length,0,'desert relies on dune terrain without fabricated palms or villages');
  }finally{scene.dispose();}
  const end=finishDestination(id,new Vector3(20,0,0),p.length);assert.ok(end.toArray().every(Number.isFinite));assert.ok(end.y>0);assert.equal(end.y,sampleReef(id,end.x,end.z,p.length).height);assert.ok(FINISH_VENUES[id].title.includes(INITIAL_BREAKS[id].name.toUpperCase()));
  assert.equal(COAST_PHOTOS[id],undefined,'no borrowed photography');
  const shore=coastalShoreOffset(id,100,p.length);assert.ok(sampleReef(id,100,reefLine(id,100)+shore-50,p.length).height<0);
 }
});
test('initial breaks show real aerial plates with animated routes on their water, peeling the way the break does',()=>{
 // North-up plates (atlas-initial-aerial.ts): each main route runs the way its wave peels on the map.
 const heading:Record<string,[number,number]>={pipeline:[1,-1],sunset:[-1,1],waimea:[1,1],lowers:[1,1],duranbah:[-1,-1],'skeleton-bay':[1,-1],'g-land':[1,-1],nias:[-1,-1],macaronis:[1,-1],temae:[1,-1],beran:[-1,-1],angourie:[-1,-1]};
 for(const id of INITIAL_BREAK_IDS){
  assert.match(ATLAS_AERIAL_PLATE_URLS[id],/^\/assets\/atlas\/.+\.jpg$/,id);
  for(const route of ATLAS_AERIAL_WAVE_ROUTES[id])for(const [x,y] of route.points)assert.ok(atlasAerialWaterMask(id,x,y)>.95,`${id} ${x},${y}`);
  const main=ATLAS_AERIAL_WAVE_ROUTES[id][0].points,[first,last]=[main[0],main.at(-1)!];
  assert.deepEqual([Math.sign(last[0]-first[0]),Math.sign(last[1]-first[1])],heading[id],id);
 }
});
