import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {UNDERWATER_LIFE,bubbleKind,bubbleStrength,createBodyHistory} from './underwater-life';
import {UNDERWATER_CAUSTICS} from './underwater-caustics';
import {GRAPHICS_TIERS} from './graphics-quality';

const B=UNDERWATER_LIFE.bubbles;

test('bubbles: none before the impact, all at it, thinning to the floor while held, half of that coming up',()=>{
 assert.equal(bubbleStrength(-1,false),0);assert.equal(bubbleStrength(NaN,false),0);
 assert.equal(bubbleStrength(0,false),1);
 assert.ok(bubbleStrength(1,false)<1&&bubbleStrength(1,false)>bubbleStrength(3,false),'falls off');
 assert.ok(Math.abs(bubbleStrength(60,false)-B.floor)<1e-6,'never below its floor while held');
 assert.equal(bubbleStrength(2,true),bubbleStrength(2,false)*B.rising);
});

test('bubble kinds come in their shares, and the shares add up',()=>{
 const k=B.kinds;assert.ok(Math.abs(k.burst+k.trail+k.cloud+k.lens-1)<1e-9);
 const n=[0,0,0,0];for(let i=0;i<10000;i++)n[bubbleKind((i+.5)/10000)]++;
 [k.burst,k.trail,k.cloud,k.lens].forEach((s,i)=>assert.ok(Math.abs(n[i]/10000-s)<.002,`kind ${i}`));
});

test('his path: where bubbles born at a time were, the live point following him, none before it was kept',()=>{
 const h=createBodyHistory(6,.2),out=new T.Vector4(),at=new T.Vector3(0,-1,0);
 assert.equal(h.at(0,out).w,0,'nothing before it starts');
 h.reset(at,10,.8,.5);
 // (Born back to the impact .5 s ago: the last three points; none before. Its times are float32, as the shader's.)
 const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-4,`${a} ≈ ${b}`);
 near(h.at(10,out).w,.8);near(h.at(9.61,out).w,.8);near(h.at(9.2,out).w,0);
 h.push(at.set(1,-1,0),10.1,.7);
 near(h.at(10.1,out).x,1); // (the live point moves with him)
 near(h.at(10.05,out).x,(10.05-9.8)/(10.1-9.8)); // (between the last kept point and it)
 h.push(at.set(2,-1,0),10.25,.6);
 near(h.times[5],10.25);near(h.times[4],10.1);assert.equal(h.points[4].x,1,'a point kept every step');
 h.clear();assert.equal(h.count,0);assert.equal(h.at(10.2,out).w,0);
});

test('the caustic tiles: whole cells across, so the texture repeats without a seam',()=>{
 for(const k of ['fine','finer','broad'] as const)assert.ok(Number.isInteger(UNDERWATER_CAUSTICS[k]),k);
});

test('every graphics tier draws some of it, HIGH all of it, fewer as the tier drops',()=>{
 const {high,medium,low}=GRAPHICS_TIERS;
 assert.equal(high.underwaterLife,1);assert.ok(medium.underwaterLife<1&&low.underwaterLife<medium.underwaterLife&&low.underwaterLife>0);
});
