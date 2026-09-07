import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FrameProfiler} from './frame-profiler';
import {linearDepth,contactFade} from './soft-particles';
test('profiler bounds its history and rejects invalid samples',()=>{
 const p=new FrameProfiler();for(let i=0;i<150;i++)p.record('frame',i);p.record('frame',NaN);
 assert.equal(p.summary('frame').count,120);assert.equal(p.summary('frame').mean,89.5);assert.equal(p.summary('frame').p95,143);
});
test('perspective depth and contact fade respect near, far and occlusion',()=>{
 assert.equal(linearDepth(0,.1,2000),.1);assert.ok(Math.abs(linearDepth(1,.1,2000)-2000)<1e-7);
 assert.equal(contactFade(-1,.3),0);assert.equal(contactFade(0,.3),0);assert.equal(contactFade(.15,.3),.5);assert.equal(contactFade(1,.3),1);
});
