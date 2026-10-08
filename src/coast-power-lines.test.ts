import test from 'node:test';
import assert from 'node:assert/strict';
import {POWER_LINES,POLE_ATTACH,buildLineGeometry,placePoles,poleGeometry} from './coast-power-lines';
import {waterTest} from './coast-roads';

// A highway along x with the sea at small z (inland: z grows).
const flat={height:()=>2};
test('poles stand on the inland side of a highway, about every spacing, and only along highways',()=>{
 const {poles,spans}=placePoles([[[0,0,1000,0],12,'primary'],[[0,50,1000,50],6.5,'residential']],flat,(_x,z)=>z);
 assert.ok(poles.length>=1000/(POWER_LINES.spacing+POWER_LINES.jitter)-1&&poles.length<=1000/(POWER_LINES.spacing-POWER_LINES.jitter)+1,`${poles.length} poles`);
 for(const p of poles){assert.ok(Math.abs(p.z-(6+POWER_LINES.offset))<1e-6,'inland, beyond the edge');assert.equal(p.y,2);}
 assert.equal(spans.length,poles.length-1,'one line of spans');
});

test('no pole in mapped water: the line breaks there',()=>{
 const water=waterTest([[[400,-30,480,-30,480,30,400,30],'water']]);
 const {poles,spans}=placePoles([[[0,0,1000,0],12,'primary']],{...flat,water},(_x,z)=>z);
 assert.ok(poles.every(p=>p.x<400||p.x>480));
 assert.ok(spans.every(([a,b])=>!(poles[a].x<400&&poles[b].x>480)),'no span across the river');
});

test('lines sag between the poles and meet them at the crossarm and the cable bracket',()=>{
 const {poles,spans}=placePoles([[[0,0,200,0],12,'primary']],flat,(_x,z)=>z);
 const geometries=buildLineGeometry(poles,spans),p=geometries[0].attributes.position;
 let lowest=Infinity;for(let i=0;i<p.count;i++)lowest=Math.min(lowest,p.getY(i));
 const cable=2+Math.min(...POLE_ATTACH.map(a=>a[1]));
 assert.ok(lowest<cable-.5&&lowest>cable-POWER_LINES.sag*POWER_LINES.spacing*1.6,'the low cable sags about sag x span');
 assert.ok(poleGeometry(false).attributes.position.count<poleGeometry(true).attributes.position.count,'a transformer on some');
});
