import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HOLD_DOWN,createHoldDownCamera,riseDepth,type HoldDownInput} from './holddown-camera';

const flat=(bed?:number):Omit<HoldDownInput,'active'|'impactAge'|'onSand'|'rider'>=>({surface:()=>0,seabed:()=>bed});

test('cuts under once he is in and under, holds, comes up through the surface with him, then cuts back',()=>{
 const cam=createHoldDownCamera(()=>.9),rider=new T.Vector3(10,-1.6,5),i={...flat(-6),active:true,finished:false,impactAge:.1,onSand:false,rider};
 assert.equal(cam.update(i,.1),false,'not before the splash has read');
 i.impactAge=.4;assert.equal(cam.update(i,.1),true);
 assert.ok(cam.position.y<-HOLD_DOWN.skin,'under the surface');assert.ok(cam.position.z<rider.z,'out to sea of him');
 assert.ok(cam.target.y<0,'aimed below the surface, up at him');
 rider.y=-.1;assert.equal(cam.update(i,.5),true,'holds its least even as he rises');
 assert.equal(cam.phase,'under');assert.ok(cam.position.y<-HOLD_DOWN.skin+1e-9,'still under through its least');
 // On his way up: the lens rises with him, through the waterline, to float just over the water looking at him.
 const R=HOLD_DOWN.rise,ys:number[]=[];
 for(let t=0;t<HOLD_DOWN.least+R.seconds+.3;t+=1/30){assert.equal(cam.update(i,1/30),true);ys.push(cam.position.y);}
 assert.ok(ys.every((y,k)=>k===0||y>=ys[k-1]-1e-9),'rising all the way, never bobbing back under');
 assert.ok(Math.abs(cam.position.y-R.above)<.01,`floating over the water (${cam.position.y.toFixed(3)})`);
 assert.equal(cam.phase,'up');assert.ok(cam.surfacing,'holding there: the wave waits for it');
 assert.ok(Math.abs(cam.target.y-(Math.max(0,rider.y)+R.look))<.01,'aimed level at him, the wave behind');
 // (Through the waterline slowly: the band either side of it takes its share of the rise.)
 const band=ys.filter(y=>Math.abs(y)<R.cross).length/30;
 assert.ok(band>R.seconds*R.crossShare*.8,`breaks the surface slowly (${band.toFixed(2)} s)`);
 for(let t=0;t<R.hold;t+=1/30)cam.update(i,1/30);
 assert.equal(cam.surfacing,true,'still waiting for him to be back on his board');
 i.finished=true;for(let t=0;t<R.upset-.1;t+=1/30)cam.update(i,1/30);
 assert.equal(cam.surfacing,true,'holding while he shakes his head');
 for(let t=0;t<.2;t+=1/30)cam.update(i,1/30);
 assert.equal(cam.surfacing,false,'held its moment');assert.equal(cam.update(i,.1),true,'still there till the wave ends');
 i.active=false;assert.equal(cam.update(i,.1),false,'then cuts back');
});

test('comes up straight away if he is back on his board while it is still under, and only once in',()=>{
 const cam=createHoldDownCamera(()=>.1),rider=new T.Vector3(0,-1.6,0),i={...flat(-6),active:true,finished:false,impactAge:.5,onSand:false,rider};
 assert.equal(cam.update(i,.1),true);i.finished=true;cam.update(i,.1);assert.equal(cam.phase,'rising');
 const fresh=createHoldDownCamera();assert.equal(fresh.update(i,.1),false,'never cuts under once he is back on');
});

test('floating over the water, it rides up over the next wave of the set rather than going back under',()=>{
 const cam=createHoldDownCamera(),rider=new T.Vector3(0,-1.6,0);let sea=0;
 const i={surface:()=>sea,seabed:()=>-8,active:true,finished:false,impactAge:.5,onSand:false,rider};
 cam.update(i,.1);i.finished=true;rider.y=0;
 for(let t=0;t<HOLD_DOWN.rise.seconds+.2;t+=1/30)cam.update(i,1/30);assert.equal(cam.phase,'up');
 for(let t=0;t<1;t+=1/30){sea=Math.min(3,sea+.15);rider.y=sea;cam.update(i,1/30);
  assert.ok(cam.position.y>=sea+HOLD_DOWN.rise.clear-1e-9,`over the water (${cam.position.y.toFixed(2)} at ${sea.toFixed(2)})`);
  if(sea>HOLD_DOWN.rise.swell+.01)assert.equal(cam.surfacing,false,'the wave ends now, before it breaks on the lens');}
});

test('the rise: from its depth, through the waterline band, up to float over it',()=>{
 const R=HOLD_DOWN.rise;
 assert.equal(riseDepth(1.2,0),1.2);assert.ok(Math.abs(riseDepth(1.2,1)+R.above)<1e-9);
 let last=Infinity;for(let k=0;k<=1;k+=.01){const d=riseDepth(1.2,k);assert.ok(d<=last+1e-9);last=d;}
});

test('never on the sand, and off a shallow reef',()=>{
 const cam=createHoldDownCamera(),rider=new T.Vector3(0,-1.4,0);
 assert.equal(cam.update({...flat(),active:true,impactAge:1,onSand:true,rider},.1),false);
 assert.equal(cam.update({...flat(-1.5),active:true,impactAge:1,onSand:false,rider},.1),true);
 assert.ok(cam.position.y>=-1.5*HOLD_DOWN.depthShare-1e-9,`over the reef (${cam.position.y})`);
 assert.ok(cam.position.y<=-HOLD_DOWN.skin+1e-9);
});
