import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {HOLD_DOWN,createHoldDownCamera,type HoldDownInput} from './holddown-camera';

const flat=(bed?:number):Omit<HoldDownInput,'active'|'impactAge'|'onSand'|'rider'>=>({surface:()=>0,seabed:()=>bed});

test('cuts under once he is in and under, holds, and cuts back as he comes up',()=>{
 const cam=createHoldDownCamera(()=>.9),rider=new T.Vector3(10,-1.6,5),i={...flat(-6),active:true,impactAge:.1,onSand:false,rider};
 assert.equal(cam.update(i,.1),false,'not before the splash has read');
 i.impactAge=.4;assert.equal(cam.update(i,.1),true);
 assert.ok(cam.position.y<-HOLD_DOWN.skin,'under the surface');assert.ok(cam.position.z<rider.z,'out to sea of him');
 assert.ok(cam.target.y<0,'aimed below the surface, up at him');
 rider.y=-.1;assert.equal(cam.update(i,.5),true,'holds its least even as he rises');
 assert.equal(cam.update(i,.7),false,'then cuts back once he is up');
 rider.y=-1.6;i.active=false;assert.equal(cam.update(i,.1),false);
});

test('never on the sand, and off a shallow reef',()=>{
 const cam=createHoldDownCamera(),rider=new T.Vector3(0,-1.4,0);
 assert.equal(cam.update({...flat(),active:true,impactAge:1,onSand:true,rider},.1),false);
 assert.equal(cam.update({...flat(-1.5),active:true,impactAge:1,onSand:false,rider},.1),true);
 assert.ok(cam.position.y>=-1.5*HOLD_DOWN.depthShare-1e-9,`over the reef (${cam.position.y})`);
 assert.ok(cam.position.y<=-HOLD_DOWN.skin+1e-9);
});
