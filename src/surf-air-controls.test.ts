import test from 'node:test';
import assert from 'node:assert/strict';
import {readAirCarryAssist,saveAirCarryAssist,readAirCatchMode,saveAirCatchMode} from './surf-air-controls';
test('carry defaults on, persists the challenge choice and leaves air catch independent',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),values=new Map<string,string>();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value)}});
 try{
  assert.equal(readAirCarryAssist(),true);saveAirCatchMode('manual');saveAirCarryAssist(false);
  assert.equal(readAirCarryAssist(),false);assert.equal(readAirCatchMode(),'manual');
  saveAirCarryAssist(true);assert.equal(readAirCarryAssist(),true);assert.equal(readAirCatchMode(),'manual');
 }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else Reflect.deleteProperty(globalThis,'localStorage');}
});
test('unavailable storage retains a playable default and save never throws',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('storage unavailable');}});
 try{assert.equal(readAirCarryAssist(),true);assert.doesNotThrow(()=>saveAirCarryAssist(false));}
 finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else Reflect.deleteProperty(globalThis,'localStorage');}
});
