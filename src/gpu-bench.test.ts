import {test} from 'node:test';
import assert from 'node:assert/strict';
import {benchFrames,gpuFence} from './gpu-bench';

/** A GL whose fence signals after `gpuMs` of (fake) time past its creation. */
function fakeGl(clock:{t:number},gpuMs:number){
 const fences=new Map<object,number>();let deleted=0;
 const gl={SYNC_GPU_COMMANDS_COMPLETE:0x9117,TIMEOUT_EXPIRED:0x911b,CONDITION_SATISFIED:0x911c,
  fenceSync(){const s={};fences.set(s,clock.t+gpuMs);return s;},flush(){},
  clientWaitSync(s:object){return clock.t>=fences.get(s)!?0x911c:0x911b;},deleteSync(){deleted++;}};
 return {gl:gl as unknown as WebGL2RenderingContext,deleted:()=>deleted};
}

test('the fence waits for the GPU, polling, and is let go',async()=>{
 const clock={t:0},{gl,deleted}=fakeGl(clock,7);
 await gpuFence(gl,async ms=>{clock.t+=ms;});
 assert.ok(clock.t>=7,'resolved only once the GPU had finished');assert.equal(deleted(),1);
});

test('a frame costs until the GPU drew it, not just its submission',async()=>{
 // Submitting takes .5 ms a frame; the GPU lags 900 ms behind the last of 300 frames: 3.5 ms a frame in all.
 const clock={t:0},{gl}=fakeGl(clock,900);
 const r=await benchFrames(gl,()=>{clock.t+=.5;},300,20,()=>clock.t,async ms=>{clock.t+=ms;});
 assert.equal(r.cpuMs,.5);assert.ok(Math.abs(r.frameMs-3.5)<.01,`${r.frameMs} ms`);assert.equal(r.frames,300);
});
