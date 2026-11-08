import test from 'node:test';
import assert from 'node:assert/strict';
import {jitterAt,TAA_UPSCALE} from './taa-upscale';

test('the jitter visits every part of a pixel evenly and repeats each cycle',()=>{
 const n=TAA_UPSCALE.samples,pts=Array.from({length:n},(_,i)=>jitterAt(i));
 for(const [x,y] of pts)assert.ok(Math.abs(x)<=.5&&Math.abs(y)<=.5,'within half a pixel');
 const mean=pts.reduce((m,[x,y])=>[m[0]+x/n,m[1]+y/n],[0,0]);
 assert.ok(Math.abs(mean[0])<.05&&Math.abs(mean[1])<.05,`centred: ${mean.map(v=>v.toFixed(3))}`);
 assert.equal(new Set(pts.map(p=>p.join())).size,n,'no sample repeats within a cycle');
 assert.deepEqual(jitterAt(n),jitterAt(0));
 // (Across: each quarter of the pixel gets a quarter of the samples. Down: they span nearly the whole pixel.)
 for(let q=0;q<4;q++)assert.equal(pts.filter(([x])=>x>=-.5+q/4&&x<-.25+q/4).length,n/4);
 const ys=pts.map(p=>p[1]);assert.ok(Math.max(...ys)-Math.min(...ys)>.8);
});
