import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BREAK_IDS,type BreakId} from './break-profile';
import {seabedKind} from './reef-topography';
import {seabedCoral} from './seabed-coral';
import {DRESSING,HABITATS,dressTile,habitatOf,type Bed,type Habitat} from './seabed-dressing';
import {createBreakEnvironment} from './break-environment';

const habitat=(id:BreakId)=>habitatOf(seabedKind(id),seabedCoral(id));
const has=(id:string):id is BreakId=>(BREAK_IDS as readonly string[]).includes(id);
const kinds=(h:Habitat)=>new Set(HABITATS[h].map(r=>r.kind));

test('each break dresses its own bottom: sand at Snapper and D-Bah, boulders at Angourie, coral on the reefs',()=>{
 for(const id of BREAK_IDS)assert.ok(HABITATS[habitat(id)],`${id} has a habitat`);
 for(const id of ['snapper','duranbah','skeleton-bay'])if(has(id))assert.equal(habitat(id),'sand',id);
 for(const id of ['angourie'])if(has(id))assert.equal(habitat(id),'rock','Angourie: a boulder field');
 if(has('lowers'))assert.equal(habitat('lowers'),'cobble');
 if(has('jbay'))assert.equal(habitat('jbay'),'mixed');
 for(const id of ['sunset','pipeline','waimea'])if(has(id))assert.equal(habitat(id),'lava',`${id}: Oʻahu basalt`);
 if(has('nias'))assert.equal(habitat('nias'),'dead');
 for(const id of ['teahupoo','cloudbreak','temae','macaronis'])if(has(id))assert.equal(habitat(id),'coral',id);
 // A sandy beach break has no coral or kelp on it, and nothing bigger than a pebble; a boulder field has big boulders.
 for(const kind of ['head','plate','branch','fan','kelp'] as const)assert.ok(!kinds('sand').has(kind),`no ${kind} on sand`);
 assert.ok(HABITATS.sand.every(r=>r.kind!=='stone'||r.size[1]<=.3),'only pebbles on the sand');
 assert.ok(HABITATS.rock.some(r=>r.kind==='stone'&&r.size[1]>=1.5)&&kinds('rock').has('kelp')&&kinds('rock').has('urchin'),'Angourie: boulders, kelp, urchins');
 for(const h of ['coral','lava','dead'] as const)assert.ok(kinds(h).has('head'),`${h}: coral heads`);
 assert.ok(!kinds('rock').has('head')&&!kinds('cobble').has('head'),'no coral on the temperate rock');
});

test('a tile dresses the same every time, under the surface, and keeps sand items to sand and growth to the stones',()=>{
 const flat:Bed=(x)=>({y:-3,pale:x<6?1:0}),stretch=new THREE.Matrix4();
 const at=(m:Float32Array,i:number)=>new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(m,i*16));
 for(const h of Object.keys(HABITATS) as Habitat[])HABITATS[h].forEach((recipe,i)=>{
  const a=dressTile(HABITATS[h],i,0,0,7,flat,stretch),b=dressTile(HABITATS[h],i,0,0,7,flat,stretch);
  assert.deepEqual([...a.matrices],[...b.matrices],`${h} ${recipe.kind}: deterministic`);
  for(let n=0;n<a.count;n++){
   assert.ok(a.tops[n*4+1]<=-DRESSING.clear+1e-6,`${h} ${recipe.kind}: under the surface`);
   const p=at(a.matrices,n);
   if(recipe.on==='sand')assert.ok(p.x<6,`${h} ${recipe.kind}: on the sand`);
   if(recipe.on==='reef')assert.ok(p.x>=6,`${h} ${recipe.kind}: on the reef`);
   if(recipe.on==='top')assert.ok(p.y>-3,`${h} ${recipe.kind}: up on a stone`);
  }
 });
 // A shallow bed (or none) is left bare; a bed nearly at the surface keeps only what fits under it.
 assert.equal(dressTile(HABITATS.rock,0,0,0,7,()=>({y:-.5,pale:0}),stretch).count,0);
 assert.equal(dressTile(HABITATS.rock,0,0,0,7,()=>undefined,stretch).count,0);
 const shallow=dressTile(HABITATS.rock,0,0,0,7,()=>({y:-1.2,pale:0}),stretch);
 for(let n=0;n<shallow.count;n++)assert.ok(shallow.tops[n*4+1]<=-DRESSING.clear+1e-6);
});

test('the bed is dressed round the lens only while it is under the water',()=>{
 const env=createBreakEnvironment(),lens=new THREE.PerspectiveCamera();
 const dressing=()=>env.root.getObjectByName('Seabed dressing')!;
 for(const id of ['snapper','teahupoo'] as const){
  env.configure(id);env.root.updateWorldMatrix(true,true);lens.position.set(200,-2,60);
  env.dressSeabed(lens,false,0);assert.equal(dressing().visible,false,`${id}: nothing from above`);
  env.dressSeabed(lens,true,0);assert.equal(dressing().visible,true,`${id}: dressed under the water`);
  const items=env.seabedItems;assert.equal(items.habitat,habitat(id));
  if(id==='snapper'){assert.ok((items.shell??0)>0,'shells on the sand');assert.equal(items.head,undefined,'no coral at Snapper');}
  else assert.ok((items.head??0)>0&&(items.fan??0)>0,'coral heads and fans on the reef');
 }
 env.dispose();
});
