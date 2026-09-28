import {test} from 'node:test';
import assert from 'node:assert/strict';
import {airLensTarget,advanceAirLens,lensRadius} from './air-lens-optics';
test('only elevated, live airs drive the lens',()=>{
 for(const phase of ['grounded','landing','wipeout'])assert.equal(airLensTarget(8,phase),0);
 assert.equal(airLensTarget(.5,'flight'),0);assert.equal(airLensTarget(NaN,'flight'),0);
 assert.ok(airLensTarget(2,'flight')>0);assert.equal(airLensTarget(4,'flight'),1);
});
test('focus plane stays sharp while near and distant scenery defocus; radius is bounded',()=>{
 assert.equal(lensRadius(10,10,1920),0);
 assert.ok(lensRadius(20,10,1920)>0);assert.ok(lensRadius(5,10,1920)>0);
 assert.ok(lensRadius(2000,10,1920)<=22);assert.equal(lensRadius(0,10,1920),0);
 assert.equal(lensRadius(20,10,1920,0),0);
 assert.equal(lensRadius(20,10,960),lensRadius(20,10,1920)*.5);
});
test('fade is time based, freezes when paused and clears promptly on landing',()=>{
 let a=0,b=0;for(let i=0;i<60;i++)a=advanceAirLens(a,1,1/60);for(let i=0;i<120;i++)b=advanceAirLens(b,1,1/120);
 assert.ok(Math.abs(a-b)<1e-10);assert.equal(advanceAirLens(a,0,0),a);
 for(let i=0;i<30;i++)a=advanceAirLens(a,0,1/60);assert.equal(a,0);
});

test('near-surfer water retains detail and background blur increases across multiple depths',()=>{
 const focus=20;
 for(const z of [17,19,20,21,23])assert.equal(lensRadius(z,focus,1920),0);
 const depths=[24,30,40,60,100,180];
 const radii=depths.map(z=>lensRadius(z,focus,1920));
 for(let i=1;i<radii.length;i++)assert.ok(radii[i]>radii[i-1],`blur should increase at ${depths[i]} m`);
 assert.ok(radii[1]<2);assert.ok(radii[3]>6&&radii[3]<12);
 assert.ok(radii[4]>14&&radii[4]<20);assert.ok(radii[5]>20);
 assert.ok(lensRadius(5,focus,1920)<lensRadius(35,focus,1920),'foreground softens less than equal-distance background');
});
test('focus band tracks camera distance and has no abrupt blur boundary',()=>{
 for(const focus of [8,20,40]){
  const edge=focus+Math.max(2.5,focus*.18);
  assert.equal(lensRadius(edge,focus,1920),0);
  assert.ok(lensRadius(edge+.01,focus,1920)<.01);
 }
});
