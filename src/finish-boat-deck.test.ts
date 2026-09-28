import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createLocationFinishVenue} from './location-finish-venue';

test('boat slats have physical clearance above the deck and cannot fight for the same depth',t=>{
 // This geometry test does not load optional wildlife assets.
 t.mock.method(GLTFLoader.prototype,'loadAsync',()=>new Promise(()=>{}));
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 const context={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillText(){}};
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({width:0,height:0,getContext:()=>context})}});
 try{
  for(const id of ['teahupoo','hts'] as const){
   const venue=createLocationFinishVenue(id,new T.Vector3(535,id==='hts'?1.8:1.05,300));
   try{
    venue.root.updateMatrixWorld(true);
    const x=0,z=0;
    const hits=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(venue.root,true);
    const distance=(color:number)=>hits.find(h=>((h.object as T.Mesh).material as T.MeshStandardMaterial).color?.getHex()===color)?.distance;
    const deck=distance(0xc29c68),slat=distance(0x9f8057);
    assert.notEqual(deck,undefined);assert.notEqual(slat,undefined);
    assert.ok(deck!-slat!>.025,`${id}: slat and deck separation is ${deck!-slat!}m`);
   }finally{venue.dispose();}
  }
 }finally{if(previous)Object.defineProperty(globalThis,'document',previous);else Reflect.deleteProperty(globalThis,'document');}
});
