import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBreakProfile} from './break-profile';
import {breakDistance,ridingDefaults,waveLifecycle,type WaveSettings} from './wave';
import {createWaveCrowd} from './wave-crowd';
import {breakTravel} from './break-pacing';

const counts=(root:THREE.Object3D)=>{const c:Record<string,number>={};root.traverse(o=>{if((o as THREE.InstancedMesh).isInstancedMesh)c[o.name]=(o as THREE.InstancedMesh).count;});return c;};

test('Waimea\'s pack: some catch the wall well ahead of the curl and ride it, the rest scratch over',()=>{
 const crowd=createWaveCrowd(),s={...ridingDefaults,height:5,profile:createBreakProfile('waimea',1),waveSpeed:breakTravel('waimea')!} as WaveSettings;
 let most=0,ahead=Infinity;
 for(let t=0;t<40;t+=1/30){
  crowd.update(s,t,undefined,true);
  const riders=crowd.surfers.filter(f=>f.mode==='ride');most=Math.max(most,riders.length);
  const peel=waveLifecycle(t,s).peelTime;
  for(const f of riders)ahead=Math.min(ahead,-breakDistance(f.px,peel,s));
 }
 assert(crowd.root.visible);
 assert(most>=2,`riders on the wall at once: ${most}`);
 assert(ahead>2,`a rider came within ${ahead.toFixed(1)} m of the curl`);
 assert(counts(crowd.root)['Wall crowd paddlers']>0,'paddlers left in the lineup');
});

test('the pack keeps clear of the player and stays home at breaks without one',()=>{
 const crowd=createWaveCrowd(),s={...ridingDefaults,height:5,profile:createBreakProfile('waimea',1),waveSpeed:breakTravel('waimea')!} as WaveSettings;
 for(let t=0;t<30;t+=1/30){
  const player={x:40+t*3,u:.22};crowd.update(s,t,player,true);
  for(const f of crowd.surfers)if(f.mode==='ride')assert(Math.abs(f.px-player.x)>4||Math.abs(f.u-player.u)>.06,`rider on the player at ${t.toFixed(2)} s`);
 }
 const pipe=createWaveCrowd();pipe.update({...ridingDefaults,profile:createBreakProfile('pipeline',1)} as WaveSettings,10,undefined,true);
 assert(!pipe.root.visible);
});
