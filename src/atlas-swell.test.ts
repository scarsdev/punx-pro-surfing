import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BREAK_CONFIG,BREAK_IDS} from './break-profile';
import {createAtlasSwell} from './atlas-swell';
import {sampleSwellRoute,sampleSwellSurface,sampleSwellCrest,sectionPower,SWELL_STUDIES,swellCycle,swellArrivalTime,SNAPPER_SWELL_SECTIONS} from './atlas-swell-profile';
import {sampleReef,teahupooPassBank,reefLine} from './reef-topography';
import {snapperMapToWorld,SNAPPER_FEATURES,SNAPPER_GROYNE,snapperWorldToMap,snapperMapDistances} from './snapper-map';

test('all six sets peel monotonically from a wet takeoff along a finite local route',()=>{
 for(const id of BREAK_IDS){const length=BREAK_CONFIG[id].length;let previous=-Infinity;
  for(let i=0;i<=100;i++){
   const r=sampleSwellRoute(id,length,i/100);
   assert.ok([r.x,r.z,r.time,r.nx,r.nz].every(Number.isFinite),id);
   assert.ok(r.time>previous,`${id}: the breaking tip must never backtrack`);previous=r.time;
   assert.ok(sampleReef(id,r.x,r.z,length).height<-.2,`${id}: takeoff and peel stay off land at ${i}%`);
  }
 }
});
test('one crest has a broken tail and an unbroken shoulder, rather than closing out the whole coast',()=>{
 for(const id of BREAK_IDS){const l=BREAK_CONFIG[id].length,t=18+sampleSwellRoute(id,l,.5).time;
  const tail=sampleSwellCrest(id,l,.42,t),lip=sampleSwellCrest(id,l,.5,t),shoulder=sampleSwellCrest(id,l,.58,t);
  assert.ok(tail.breaking&&tail.distance>0,id);assert.ok(Math.abs(lip.distance)<.0001,id);assert.ok(!shoulder.breaking&&shoulder.distance<0,id);
  const next=sampleSwellCrest(id,l,.58,t+sampleSwellRoute(id,l,.58).time-sampleSwellRoute(id,l,.5).time+.01);
  assert.ok(next.breaking,`${id}: the same tip progresses down the route`);
 }
});
test('rights and lefts retain their actual hand when viewed from the water',()=>{
 for(const id of BREAK_IDS){const l=BREAK_CONFIG[id].length,a=sampleSwellRoute(id,l,.2),b=sampleSwellRoute(id,l,.8);
  const screenTravel=(b.x-a.x)*BREAK_CONFIG[id].hand;
  assert.ok(['snapper','hts','jbay','nias','temae','sunset','waimea','duranbah','lowers','beran','angourie'].includes(id)?screenTravel<0:screenTravel>0,id);
 }
});
test('Snapper starts beside the rock and rounds Greenmount before the seaward Kirra groyne tip',()=>{
 const l=420,start=sampleSwellRoute('snapper',l,0),rock=snapperMapToWorld(...SNAPPER_FEATURES.takeoff,l);
 assert.ok(Math.hypot(start.x-rock.x,start.z-rock.z)<6);
 const green=sampleSwellRoute('snapper',l,SNAPPER_SWELL_SECTIONS.greenmount),gp=snapperWorldToMap(green.x,green.z,l);
 assert.ok(Math.abs(gp.x-1278)<30&&gp.y<461&&gp.y>380);
 const kirra=sampleSwellRoute('snapper',l,SNAPPER_SWELL_SECTIONS.kirra),kp=snapperWorldToMap(kirra.x,kirra.z,l);
 assert.ok(Math.abs(kp.x-SNAPPER_GROYNE.tip[0])<20&&kp.y<SNAPPER_GROYNE.tip[1]);
 assert.ok(sectionPower('snapper',.03)>sectionPower('snapper',.5));
 assert.ok(sectionPower('snapper',SNAPPER_SWELL_SECTIONS.kirra)>sectionPower('snapper',.45)*2);
});
test('Snapper keeps a heavy opening, linking turns and tubes, and an extended powerful Kirra run',()=>{
 for(let q=0;q<=.1;q+=.01)assert.ok(sectionPower('snapper',q)>2.5,'heavy outer-rock takeoff throughout opening');
 for(let q=.16;q<.59;q+=.01)assert.ok(sectionPower('snapper',q)>=.9,'Coolangatta retains a connected face');
 assert.ok(sectionPower('snapper',.4)>sectionPower('snapper',.45)*1.3,'a tube section relaxes into a turn wall');
 assert.ok(sectionPower('snapper',.51)>sectionPower('snapper',.45)*1.3,'the following tube stands up again');
 for(let q=.68;q<=1;q+=.01)assert.ok(sectionPower('snapper',q)>2.7,'Kirra stays heavy beyond the groyne');
 const end=sampleSwellRoute('snapper',420,1),map=snapperWorldToMap(end.x,end.z,420);
 assert.ok(map.x<0,'run extends beyond the western edge of the supplied photograph');
 assert.ok(SNAPPER_GROYNE.tip[0]-map.x>700,'substantial post-groyne bank in the same uniform map scale');
 assert.ok(end.time-sampleSwellRoute('snapper',420,SNAPPER_SWELL_SECTIONS.kirra).time>25,'Kirra has its own sustained final run');
});
test('Teahupoo is a short ledge-to-pass peel and does not span the lagoon or opposite reef',()=>{
 const l=120,end=sampleSwellRoute('teahupoo',l,1),v=end.z-reefLine('teahupoo',end.x),bank=teahupooPassBank(v,l);
 assert.ok(Math.abs(end.x-bank)<35,'exit lies beside Havae pass');
 assert.ok(v<100,'breaking corridor remains on outer barrier');
 assert.ok(SWELL_STUDIES.teahupoo.duration<SWELL_STUDIES.cloudbreak.duration/2);
});
test('Desert Point grows at the end, HTs doubles up and shuts down inside, JBay stays longer',()=>{
 assert.ok(sectionPower('desert-point',1)>sectionPower('desert-point',.5)*1.5);
 assert.ok(sectionPower('hts',.29)>sectionPower('hts',.6));
 assert.ok(sectionPower('hts',1)>sectionPower('hts',.6));
 assert.ok(SWELL_STUDIES.jbay.duration>SWELL_STUDIES.hts.duration*2);
 const inside=sampleSwellRoute('hts',240,1).time-sampleSwellRoute('hts',240,.85).time;
 assert.ok(inside<1,'the final reef section collapses quickly instead of remaining a long open shoulder');
});
test('successive crests preserve ordering and repeating sets have a continuous cycle',()=>{
 for(const id of BREAK_IDS){const l=BREAK_CONFIG[id].length,t=18+sampleSwellRoute(id,l,.2).time;
  const first=sampleSwellCrest(id,l,.2,t),next=sampleSwellCrest(id,l,.2,t,1);
  assert.ok(next.distance<first.distance,id);
  const repeat=sampleSwellCrest(id,l,.2,t+swellCycle(id));
  assert.ok(Math.abs(repeat.distance-first.distance)<.0001,id);
 }
});
test('renderer reuses the authored ribbon and disposes owned resources once',()=>{
 const swell=createAtlasSwell('snapper',420),mesh=swell.root.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>,g=mesh.geometry,m=mesh.material;
 assert.ok(g.getAttribute('position').count<40000);assert.ok(g.index!.count/3<70000);
 const position=g.getAttribute('position'),wet=g.getAttribute('wetness');
 let dryVertices=0;
 for(let i=0;i<position.count;i++){
  assert.ok(Number.isFinite(wet.getX(i)));
  const p=snapperWorldToMap(position.getX(i),position.getZ(i),420);
  if(snapperMapDistances(p.x,p.y,420).coast>.01){assert.equal(wet.getX(i),0,'the exposed rock/land cannot carry a foam sheet');dryVertices++;}
 }
 assert.ok(dryVertices>100,'mask covers the shoreward part of the wave ribbon');
 let gd=0,md=0;g.addEventListener('dispose',()=>gd++);m.addEventListener('dispose',()=>md++);
 for(const t of [0,20,35,35,80]){swell.update(t);assert.equal(m.uniforms.swellTime.value,t);assert.equal(mesh.geometry,g);}
 swell.dispose();swell.dispose();assert.deepEqual([gd,md],[1,1]);
});

// A coherent incoming crest must not fold back into chevrons when a route bends.
test('offshore wave strips do not fold or reverse around local reef bumps',()=>{
 for(const id of BREAK_IDS){const l=BREAK_CONFIG[id].length;
  for(let i=0;i<100;i++)for(let d=-180;d<40;d+=20){
   const u=-.1+i*.012,a=sampleSwellSurface(id,l,u,d),b=sampleSwellSurface(id,l,u+.01,d),c=sampleSwellSurface(id,l,u,d+10);
   const area=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
   assert.ok(area>0,`${id}: coherent strip at ${u}, ${d}`);
  }
 }
});

test('inside closeouts do not imprint kinks or backwards travel onto deep-water approach fronts',()=>{
 for(const id of BREAK_IDS){const l=BREAK_CONFIG[id].length;
  const a=swellArrivalTime(id,l,.8,-150),b=swellArrivalTime(id,l,.9,-150),c=swellArrivalTime(id,l,1,-150);
  assert.ok(Math.abs((b-a)-(c-b))<.00001,`${id}: deep water retains a coherent incident front`);
  for(let u=0;u<=1;u+=.05){let before=-Infinity;for(let d=-180;d<=40;d+=2){const now=swellArrivalTime(id,l,u,d);assert.ok(now>before,`${id}: front must travel toward its ledge`);before=now;}}
 }
});
