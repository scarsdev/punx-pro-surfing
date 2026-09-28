import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_CONFIG} from './break-profile';
import {getSnapperRefractionField,snapperEasterlyTravel,snapperSoutheastSample,snapperSoutheastCoast,SNAPPER_AERIAL_BANK} from './atlas-snapper-refraction';
import {sectionPower,SWELL_STUDIES} from './atlas-swell-profile';
import {SNAPPER_AERIAL_WAVE_PATTERN,snapperAerialWaveStrength,SNAPPER_AERIAL_WAVE_ROUTES,snapperAerialCameraDistance,snapperAerialCycle,snapperAerialRoutePower,snapperAerialShoreline,snapperAerialWaterMask} from './atlas-snapper-aerial';

test('Snapper aerial candidate preserves the square frame at every viewport aspect',()=>{
 for(const aspect of [.45,.75,1,1.5,2.4]){
  const distance=snapperAerialCameraDistance(aspect);
  assert.ok(Number.isFinite(distance)&&distance>0);
  assert.ok(distance>=snapperAerialCameraDistance(1));
 }
});

test('candidate shoreline and water mask stay bounded and reject the river band',()=>{
 for(let i=0;i<=100;i++){
  const x=i/100,y=snapperAerialShoreline(x);
  assert.ok(y>=.24&&y<=.47);
  assert.ok(snapperAerialWaterMask(x,0)>=.99);
  if(x<.93)assert.equal(snapperAerialWaterMask(x,1),0,'bottom land stays dry');
 }
 assert.equal(snapperAerialWaterMask(.70,.55),0,'river and inland jetties remain image-only');
 assert.ok(snapperAerialWaterMask(.20,.30)>.4,'open ocean can receive the water pass');
});

test('wave routes are open-ocean traces and use the existing Snapper swell timing',()=>{
 assert.equal(SNAPPER_AERIAL_WAVE_ROUTES.length,2);
 assert.equal(snapperAerialCycle(),SNAPPER_AERIAL_WAVE_PATTERN.length*SWELL_STUDIES.snapper.interval);
 assert.equal(snapperAerialRoutePower(0),sectionPower('snapper',0));
 assert.equal(snapperAerialRoutePower(1),sectionPower('snapper',1));
 for(const route of SNAPPER_AERIAL_WAVE_ROUTES)for(const [x,y] of route.points){
  assert.ok(x>=0&&x<=1&&y>=0&&y<=1);
  assert.ok(snapperAerialWaterMask(x,y)>.05,'route point remains above the traced shore');
 }
 assert.ok(BREAK_CONFIG.snapper.length>0);
});

test('Snapper aerial fronts approach predominantly from east and turn shoreward at the point',()=>{
 const gradient=(x:number,y:number)=>{
  const h=.002,gx=(snapperEasterlyTravel(x+h,y)-snapperEasterlyTravel(x-h,y))/(2*h),gy=(snapperEasterlyTravel(x,y+h)-snapperEasterlyTravel(x,y-h))/(2*h),m=Math.hypot(gx,gy);
  return {x:gx/m,y:gy/m,m};
 };
 const offshore=gradient(.85,.10),point=gradient(.64,.26),bay=gradient(.50,.355);
 assert.ok(offshore.x<-.95&&Math.abs(offshore.y)<.25,'incident fronts move west from the eastern ocean');
 assert.ok(point.y>.8&&bay.y>.9,'fronts turn around the point and into the bay');
 assert.ok(bay.m>offshore.m*2,'nearshore waves slow over the sandbank');
});

test('Snapper registered sets peel west while dry rocks, groyne and river stay clear',()=>{
 let previous=-Infinity;
 for(const [x,y] of SNAPPER_AERIAL_BANK){
  const time=snapperEasterlyTravel(x,y);
  assert.ok(time>=previous-.006,'each western bank section breaks after the previous section');
  previous=time;
 }
 for(const [x,y] of [[.670,.285],[.384,.353],[.70,.55],[.52,.46],[.80,.55]])
  assert.ok(snapperAerialWaterMask(x,y)<.01,`dry land or structure excluded at ${x},${y}`);
 const field=getSnapperRefractionField();
 assert.ok(field.scale>0&&Number.isFinite(field.scale));
 assert.ok(field.arrival.every(Number.isFinite),'texture has no infinite arrival values');
});


test('Snapper repeats 3, 4, 3 wave sets with continuous smaller waves between them',()=>{
 const runs:number[]=[];let count=0;
 for(const strength of SNAPPER_AERIAL_WAVE_PATTERN){
  assert.ok(strength>0,'the interval between big sets still has waves');
  if(strength>.5)count++;
  else if(count){runs.push(count);count=0;}
 }
 if(count)runs.push(count);
 assert.deepEqual(runs,[3,4,3]);
 for(let i=-20;i<40;i++)assert.equal(snapperAerialWaveStrength(i),snapperAerialWaveStrength(i+SNAPPER_AERIAL_WAVE_PATTERN.length));
 assert.ok(snapperAerialWaveStrength(-1)<.5,'smaller waves separate the last and first sets at the loop boundary');
});


test('southeastern beaches receive easterly swell and breaking waves while the river stays clear',()=>{
 for(const y of [.39,.425,.62,.70,.86,.97]){
  const x=snapperSoutheastCoast(y)+.012,sample=snapperSoutheastSample(x,y);
  assert.ok(snapperAerialWaterMask(x,y)>.95,`beach water visible at ${x},${y}`);
  assert.ok(sample.distance>0&&sample.u>.2,`breaking starts on the beach bank at ${x},${y}`);
  assert.equal(snapperAerialWaterMask(x-.025,y),0,'sand and land remain excluded');
  const h=.001,gx=(snapperSoutheastSample(x+h,y).travel-snapperSoutheastSample(x-h,y).travel)/(2*h);
  assert.ok(gx<-.9,'waves approach the beach from its eastern side');
 }
 assert.equal(snapperSoutheastSample(.92,.491).u,0,'open water outside the river mouth cannot generate a beach breaker');
 for(const [x,y] of [[.80,.49],[.82,.49],[.83,.50],[.84,.459],[.85,.510],[.863,.578]])
  assert.ok(snapperAerialWaterMask(x,y)<.05,`river or structure excluded at ${x},${y}`);
 assert.ok(snapperAerialWaterMask(.98,.80)>.95,'open ocean southeast of the river carries the incoming swell');
});
