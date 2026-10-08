import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile} from './break-profile';
import {peelPosition,ridingDefaults,sampleTravellingWave,waveLifecycle,type WaveSettings} from './wave';
import {crestFeatherEmission} from './crest-spray';

const crest=(x:number,t:number,s:WaveSettings)=>{let top=-Infinity;for(let u=0;u<=1;u+=.02)top=Math.max(top,sampleTravellingWave(x,u,t,s)[1]);return top;};
const ride=(id:'waimea'|'pipeline')=>{
 const s={...ridingDefaults,height:5,profile:createBreakProfile(id,1)} as WaveSettings;
 let t=0;while(waveLifecycle(t,s).breaking<.999)t+=.1;t+=2;
 return {s,t,p:peelPosition(waveLifecycle(t,s).peelTime,s)};
};

test('Waimea\'s wall stands near full height across the bay ahead of the curl; elsewhere the shoulder still eases off',()=>{
 const w=ride('waimea'),pipe=ride('pipeline');
 const held=crest(w.p+120,w.t,w.s)/crest(w.p-8,w.t,w.s),eased=crest(pipe.p+120,pipe.t,pipe.s)/crest(pipe.p-8,pipe.t,pipe.s);
 assert(held>.8,`Waimea 120 m ahead: ${held.toFixed(2)} of the curl's height`);
 assert(eased<.6,`Pipeline 120 m ahead: ${eased.toFixed(2)}`);
});

test('the standing wall feathers ahead of the curl at Waimea only',()=>{
 const w=ride('waimea'),pipe=ride('pipeline');
 let sum=0;for(let a=10;a<=200;a+=5)sum+=crestFeatherEmission(w.p+a,w.t,w.s);
 assert(sum>5,`Waimea feather: ${sum}`);
 assert.equal(crestFeatherEmission(w.p-10,w.t,w.s),0,'none behind the curl (the lip spray is there)');
 assert.equal(crestFeatherEmission(pipe.p+60,pipe.t,pipe.s),0);
});
