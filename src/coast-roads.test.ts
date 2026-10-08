import test from 'node:test';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import assert from 'node:assert/strict';
import {ROADS,buildRoadGeometry,roadProfile,resample,stitchRoads,waterTest} from './coast-roads';

const slope={height:(x:number,_z:number)=>x*.05};
test('a road is laid on the ground at its width, a little above it',()=>{
 const {geometries}=buildRoadGeometry([[[0,0,100,0],12,'primary']],slope),geometry=mergeGeometries(geometries)!;
 const p=geometry.attributes.position,r=geometry.attributes.road;
 for(let i=0;i<p.count;i++){
  assert.ok([0,6].some(d=>Math.abs(Math.abs(p.getZ(i))-d)<1e-6),'the centreline and 6 m either side');
  assert.ok(Math.abs(p.getY(i)-(p.getX(i)*.05+ROADS.lift))<.05,'on the ground, lifted');
  assert.equal(r.getW(i),1,'a primary road is marked');
  assert.ok(geometry.attributes.normal.getY(i)>.9,'facing up (seen from above, not culled)');
 }
 assert.ok(geometry.index!.count/3>=4*(100/ROADS.step)-4,'cross-sections about every step');
});

test('trails stay painted only; small roads are unmarked',()=>{
 assert.equal(buildRoadGeometry([[[0,0,50,0],1.6,'footway']],slope).geometries.length,0);
 const {geometries}=buildRoadGeometry([[[0,0,50,0],6.5,'residential']],slope);
 assert.equal(geometries[0].attributes.road.getW(0),0);
 assert.ok(geometries[0].attributes.road.count%2===0&&[...Array(geometries[0].attributes.road.count).keys()].every(i=>geometries[0].attributes.road.getX(i)!==0),'edge to edge, no centreline');
});

test('over mapped water the road rides a deck from bank to bank, clear of the bed, with railings and piers',()=>{
 const river=waterTest([[[40,-20,60,-20,60,20,40,20],'water'],[[0,0,1,0,1,1],'sand']]);
 const ground={height:(x:number)=>x>42&&x<58?-3:4,water:river}; // (the bed inside the mapped water, as a river's is)
 const c=resample([0,0,100,0],ROADS.step),{y,deck}=roadProfile(c,ground);
 for(let i=0;i<c.length/2;i++){const x=c[i*2];
  if(x>40&&x<60){assert.ok(deck[i],'a deck');assert.ok(y[i]>=-3+ROADS.deckClearance,'clear of the bed');assert.ok(y[i]>3,'level with the banks');}
  if(x<30||x>70)assert.ok(!deck[i]&&Math.abs(y[i]-4)<1e-9,'on the ground');}
 const {rails,piers}=buildRoadGeometry([[[0,0,100,0],12,'primary']],ground);
 assert.ok(rails.length>=8&&piers.length>=1);
});

test('ways of a class that meet end to end become one road (OSM splits roads at bridges and junctions)',()=>{
 const joined=stitchRoads([[[0,0,10,0],12,'primary'],[[20,0,10,0],12,'primary'],[[20,0,30,5],12,'primary'],[[30,5,40,5],6.5,'residential']]);
 const primary=joined.filter(r=>r[2]==='primary');
 assert.equal(primary.length,1);const line=primary[0][0].join(',');
 assert.ok(line==='0,0,10,0,20,0,30,5'||line==='30,5,20,0,10,0,0,0',`one polyline, in order: ${line}`);
 assert.equal(joined.filter(r=>r[2]==='residential').length,1,'other classes stay apart');
});

test('roads are cut into strips along the shore, seamlessly (each strip starts from the last section before it)',()=>{
 const {geometries}=buildRoadGeometry([[[0,0,1000,0],12,'primary']],slope);
 assert.equal(geometries.length,Math.ceil(1000/ROADS.tile));
 for(const g of geometries){const b=g.boundingSphere!;assert.ok(b.radius<ROADS.tile*.75,'each strip its own bounds');}
 const tris=geometries.reduce((n,g)=>n+g.index!.count/3,0);
 assert.equal(tris,4*(1000/ROADS.step),'no gaps and no doubled quads');
});
