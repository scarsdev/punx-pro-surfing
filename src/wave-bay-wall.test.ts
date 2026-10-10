import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile} from './break-profile';
import {peelPosition,ridingDefaults,sampleTravellingWave,waveLifecycle,type WaveSettings} from './wave';
import {wallFeatherEmission} from './crest-spray';

const crest=(x:number,t:number,s:WaveSettings)=>{let top=-Infinity;for(let u=0;u<=1;u+=.02)top=Math.max(top,sampleTravellingWave(x,u,t,s)[1]);return top;};
const ride=(id:'waimea'|'pipeline')=>{
 const s={...ridingDefaults,height:5,profile:createBreakProfile(id,1)} as WaveSettings;
 let t=0;while(waveLifecycle(t,s).breaking<.999)t+=.1;t+=2;
 return {s,t,p:peelPosition(waveLifecycle(t,s).peelTime,s)};
};

/** The face's mid-height angle (degrees from level) at x: from 20% to 80% of the way up from its foot. */
const faceAngle=(x:number,t:number,s:WaveSettings)=>{
 const foot=sampleTravellingWave(x,0,t,s)[1],H=crest(x,t,s)-foot;let a:number[]|undefined,b:number[]|undefined;
 for(let u=0;u<=.45&&!b;u+=.003){const p=sampleTravellingWave(x,u,t,s);if(!a&&p[1]-foot>.2*H)a=p;if(p[1]-foot>.8*H)b=p;}
 return Math.atan2(b![1]-a![1],Math.abs(b![2]-a![2]))*180/Math.PI;
};

test('Waimea\'s set walls up ahead of the curl, then tapers off and lies back; elsewhere the shoulder eases off sooner',()=>{
 const w=ride('waimea'),pipe=ride('pipeline'),curl=crest(w.p-8,w.t,w.s),pipeCurl=crest(pipe.p-8,pipe.t,pipe.s);
 const near=crest(w.p+60,w.t,w.s)/curl,far=crest(w.p+120,w.t,w.s)/curl,pipeNear=crest(pipe.p+60,pipe.t,pipe.s)/pipeCurl;
 assert(near>.7&&near>pipeNear,`Waimea 60 m ahead: ${near.toFixed(2)} of the curl's height (Pipeline ${pipeNear.toFixed(2)})`);
 // (Not a cliff, and not too tall: user, Oct 2026, the shoulder held at 88% for 420 m and standing steep 110 m out
 // was "a vertical wall ... crazyville"; 55% held 300 m out still looked "too tall, taper it off more".)
 assert(far<.55,`Waimea 120 m ahead: ${far.toFixed(2)}`);
 assert(crest(w.p+200,w.t,w.s)<curl*.3,'a low swell on down the bay');
 const steep=faceAngle(w.p+10,w.t,w.s),shoulder=faceAngle(w.p+140,w.t,w.s);
 assert(steep>60&&shoulder<55,`steep near the curl (${steep.toFixed(0)}°), lying back on the shoulder (${shoulder.toFixed(0)}°)`);
});

test('the standing wall feathers ahead of the curl at Waimea only',()=>{
 const w=ride('waimea'),pipe=ride('pipeline');
 let sum=0;for(let a=10;a<=200;a+=5)sum+=wallFeatherEmission(w.p+a,w.t,w.s);
 assert(sum>5,`Waimea feather: ${sum}`);
 assert.equal(wallFeatherEmission(w.p-10,w.t,w.s),0,'none behind the curl (the lip spray is there)');
 assert.equal(wallFeatherEmission(pipe.p+60,pipe.t,pipe.s),0);
});
