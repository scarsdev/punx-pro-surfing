import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createNatureSoundscape,natureCrashGap,natureRoarLevel,natureWindLevel,smoothNoise} from './nature-soundscape';

const seq=(values:number[])=>{let i=0;return ()=>values[i++%values.length];};

test('distant crashes come in bunches and lulls, never machine-gun or silent for long',()=>{
 const gaps=Array.from({length:400},(_,i)=>natureCrashGap(seq([(i*.6180339)%1,(i*.4142135)%1])));
 assert.ok(Math.min(...gaps)>=3,'no rapid fire');assert.ok(Math.max(...gaps)<=25,'no long silence');
 assert.ok(gaps.some(g=>g<6)&&gaps.some(g=>g>15),'both bunched sets and lulls');
});

test('gust noise is smooth and bounded',()=>{
 let previous=smoothNoise(0,1);
 for(let t=0;t<40;t+=.01){const v=smoothNoise(t,1);assert.ok(v>=0&&v<=1);assert.ok(Math.abs(v-previous)<.05);previous=v;}
});

test('wind rises with the weather and with speed, is loudest at the ears in POV, and the barrel shelters it',()=>{
 const base={wind:3,speed:6,airborne:false,tube:0,pov:false};
 const w=(o:Partial<typeof base>)=>natureWindLevel({...base,...o},.5);
 assert.ok(w({wind:10})>w({}));assert.ok(w({speed:14})>w({}));assert.ok(w({airborne:true})>w({}));
 assert.ok(w({pov:true})>w({}));assert.ok(w({tube:1})<w({}));
 assert.ok(w({wind:0,speed:0})>0,'there is always a breath of air');
});

test('the wave roars louder as the curl comes close and all around you in the tube',()=>{
 assert.ok(natureRoarLevel(1,0)>natureRoarLevel(.2,0));
 assert.ok(natureRoarLevel(.5,1)>natureRoarLevel(.5,0));
 assert.ok(natureRoarLevel(0,0)>0,'a far wave still murmurs');
});

test('before a gesture unlocks audio, nothing plays and nothing throws',()=>{
 const sound=createNatureSoundscape();
 sound.update({active:true,suspended:false,speed:8,airborne:false,tube:0,curl:.5,curlPan:0,wind:4,pov:true},1/60);
 assert.equal(sound.crash(1,0,0),false);assert.equal(sound.gull(0,.2),false);
 assert.equal(sound.status.ready,false);sound.dispose();
});
