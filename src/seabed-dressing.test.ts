import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BREAK_IDS,type BreakId} from './break-profile';
import {seabedKind} from './reef-topography';
import {seabedCoral} from './seabed-coral';
import {DRESSING,FINGERS,HABITATS,REEF_FINGERS,dressTile,fingerAt,habitatOf,reefTile,type Bed,type Habitat} from './seabed-dressing';
import {createBreakEnvironment} from './break-environment';

const habitat=(id:BreakId)=>habitatOf(seabedKind(id),seabedCoral(id));
const has=(id:string):id is BreakId=>(BREAK_IDS as readonly string[]).includes(id);
const kinds=(h:Habitat)=>new Set(HABITATS[h].map(r=>r.kind));

test('each break dresses its own bottom: sand at Snapper and D-Bah, boulders at Angourie, coral fingers at every reef break',()=>{
 for(const id of BREAK_IDS)assert.ok(HABITATS[habitat(id)],`${id} has a habitat`);
 for(const id of ['snapper','duranbah','skeleton-bay'])if(has(id))assert.equal(habitat(id),'sand',id);
 for(const id of ['angourie'])if(has(id))assert.equal(habitat(id),'rock','Angourie: a boulder field');
 if(has('lowers'))assert.equal(habitat('lowers'),'cobble');
 if(has('jbay'))assert.equal(habitat('jbay'),'mixed');
 for(const id of ['sunset','pipeline','waimea'])if(has(id))assert.equal(habitat(id),'coral',`${id}: a coral reef`);
 if(has('nias'))assert.equal(habitat('nias'),'dead');
 for(const id of ['teahupoo','cloudbreak','temae','macaronis'])if(has(id))assert.equal(habitat(id),'coral',id);
 // Every reef break's reef is in fingers; nowhere else's.
 for(const id of BREAK_IDS)assert.equal(!!REEF_FINGERS[habitat(id)],seabedKind(id)>=1.65,`${id}: fingers only on a reef`);
 // A sandy beach break has no coral or kelp on it, and nothing bigger than a pebble; a boulder field has big boulders.
 for(const kind of ['head','plate','branch','fan','kelp'] as const)assert.ok(!kinds('sand').has(kind),`no ${kind} on sand`);
 assert.ok(HABITATS.sand.every(r=>r.kind!=='stone'||r.size[1]<=.3),'only pebbles on the sand');
 assert.ok(HABITATS.rock.some(r=>r.kind==='stone'&&r.size[1]>=1.5)&&kinds('rock').has('kelp')&&kinds('rock').has('urchin'),'Angourie: boulders, kelp, urchins');
 for(const h of ['coral','dead'] as const)assert.ok(kinds(h).has('head'),`${h}: coral heads`);
 assert.ok(!kinds('rock').has('head')&&!kinds('cobble').has('head'),'no coral on the temperate rock');
});

test('a tile dresses the same every time, under the surface, and keeps sand items to sand and growth to the stones',()=>{
 const flat:Bed=(x)=>({y:-3,pale:x<6?1:0}),stretch=new THREE.Matrix4();
 const at=(m:Float32Array,i:number)=>new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(m,i*16));
 for(const h of Object.keys(HABITATS) as Habitat[])HABITATS[h].forEach((recipe,i)=>{
  const a=dressTile(h,i,0,0,7,flat,stretch),b=dressTile(h,i,0,0,7,flat,stretch);
  assert.deepEqual([...a.matrices],[...b.matrices],`${h} ${recipe.kind}: deterministic`);
  for(let n=0;n<a.count;n++){
   assert.ok(a.tops[n*4+1]<=-DRESSING.clear+1e-6,`${h} ${recipe.kind}: under the surface`);
   const p=at(a.matrices,n);
   // (A fingered reef's items: its reef the fingers, its sand the grooves.)
   const fingers=REEF_FINGERS[h],ridge=fingers?fingerAt(p.x,p.z,7,fingers.height,-3):undefined;
   if(recipe.on==='sand')assert.ok(ridge===undefined?p.x<6:ridge<.3,`${h} ${recipe.kind}: on the sand`);
   if(recipe.on==='reef')assert.ok(ridge===undefined?p.x>=6:ridge>.1,`${h} ${recipe.kind}: on the reef`);
   if(recipe.on==='top')assert.ok(p.y>-3,`${h} ${recipe.kind}: up on a stone`);
  }
 });
 // A shallow bed (or none) is left bare; a bed nearly at the surface keeps only what fits under it.
 assert.equal(dressTile('rock',0,0,0,7,()=>({y:-.5,pale:0}),stretch).count,0);
 assert.equal(dressTile('rock',0,0,0,7,()=>undefined,stretch).count,0);
 const shallow=dressTile('rock',0,0,0,7,()=>({y:-1.2,pale:0}),stretch);
 for(let n=0;n<shallow.count;n++)assert.ok(shallow.tops[n*4+1]<=-DRESSING.clear+1e-6);
});

test('a reef runs in fingers out across its line, sand grooves between them, under the surface even where it is shallow',()=>{
 const run=[-.42,.91] as const,height=REEF_FINGERS.coral!.height,deep=-6;
 // Across the fingers: ridge and groove by turns, about a finger every FINGERS.spacing.
 const across=Array.from({length:400},(_,i)=>{const s=i*.5;return fingerAt(s*run[1],-s*run[0],3,height,deep,run);});
 const rises=across.filter((h,i)=>i&&h>.3&&across[i-1]<=.3).length,groove=across.filter(h=>h<.05).length/across.length;
 assert.ok(rises>=200/FINGERS.spacing*.7&&rises<=200/FINGERS.spacing*1.4,`${rises} fingers in 200 m`);
 assert.ok(groove>.08&&groove<.45,`grooves ${groove.toFixed(2)} of the bed`);
 // Along one: a ridge for metres on end (not a row of bumps).
 let best=0;for(let s=0;s<40;s+=.25){const h=fingerAt(s*run[1],-s*run[0],3,height,deep,run);if(h>best)best=h;}
 const top=Array.from({length:40},(_,i)=>i*.25).find(s=>fingerAt(s*run[1],-s*run[0],3,height,deep,run)>=best*.95)!;
 const ridge=Array.from({length:24},(_,i)=>{const v=i*.25;return fingerAt(top*run[1]+v*run[0],-top*run[0]+v*run[1],3,height,deep,run);});
 assert.ok(ridge.filter(h=>h>.3).length>=18,'a finger runs on');
 // Never up to the surface: a shallow reef's fingers are flattened under it, and they leave the water over them open
 // (the hold-down's lens, under 60% of the depth at most).
 for(const bed of [-1.2,-2,-3.7,-6])for(let s=0;s<50;s+=.5){const top=bed+fingerAt(s,0,3,height,bed,run);
  assert.ok(top<=-DRESSING.clear&&top<=bed*(1-FINGERS.room)+1e-9,`${bed}: under the surface, the water over it open`);}
 // Its ground in a tile: the fingers over the bed, under it in the grooves (the bed's sand shows), drawn only where
 // a finger stands; a groove's own points never above the bed.
 const sloped:Bed=(x,z)=>({y:-6-.08*z,pale:1}),tile=reefTile('coral',0,0,3,sloped,run);
 assert.ok(tile.index.length>0&&tile.index.length<24*24*6,'fingers and grooves');
 let up=0,down=0;
 for(let i=0;i<tile.positions.length;i+=3){const x=tile.positions[i],y=tile.positions[i+1],z=tile.positions[i+2],h=fingerAt(x,z,3,height,sloped(x,z)!.y,run);
  assert.ok(Math.abs(y-(sloped(x,z)!.y+h-(h<.15?.08*(1-THREE.MathUtils.smoothstep(h,0,.15)):0)))<1e-4,'on the bed');
  if(h>.3)up++;else if(h===0){down++;assert.ok(y<sloped(x,z)!.y,'a groove under the bed');}}
 assert.ok(up>50&&down>20,`${up} up on fingers, ${down} down in grooves`);
 assert.deepEqual([...reefTile('coral',0,0,3,sloped,run).positions],[...tile.positions],'the same every time');
 assert.equal(reefTile('coral',0,0,3,()=>undefined,run).index.length,0,'none off the bed');
});

test('the bed is dressed round the lens only while it is under the water',()=>{
 const env=createBreakEnvironment(),lens=new THREE.PerspectiveCamera();
 const dressing=()=>env.root.getObjectByName('Seabed dressing')!;
 for(const id of ['snapper','teahupoo'] as const){
  env.configure(id);env.root.updateWorldMatrix(true,true);lens.position.set(200,-2,60);
  env.dressSeabed(lens,false,0);assert.equal(dressing().visible,false,`${id}: nothing from above`);
  env.dressSeabed(lens,true,0);assert.equal(dressing().visible,true,`${id}: dressed under the water`);
  // (Laid a few tiles a frame, nearest first, till it is all laid.)
  let frames=1;for(;env.seabedItems.laying&&frames<2000;frames++)env.dressSeabed(lens,true,frames/60);
  assert.ok(!env.seabedItems.laying,`${id}: laid over ${frames} frames`);
  const items=env.seabedItems;assert.equal(items.habitat,habitat(id));
  if(id==='snapper'){assert.ok((items.shell??0)>0,'shells on the sand');assert.equal(items.head,undefined,'no coral at Snapper');}
  else assert.ok((items.fingers??0)>0&&(items.head??0)>0&&(items.fan??0)>0,'reef fingers, coral heads and fans');
 }
 env.dispose();
});
