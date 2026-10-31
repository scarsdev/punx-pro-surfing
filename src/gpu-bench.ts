// An honest GPU timing for the dev tools, after Ultra-Water's benchmark (MIT, github.com/Humpalumps/Ultra-Water):
// draw frames back to back, then wait on a fence. In Chrome on this Mac (ANGLE/Metal) timer queries count whole
// command buffers and finish()/readPixels return without waiting; a fence is signalled only once the GPU has done
// everything submitted before it.

/** Resolves once the GPU has finished everything submitted so far. */
export async function gpuFence(gl:WebGL2RenderingContext,wait:(ms:number)=>Promise<void>=ms=>new Promise(r=>setTimeout(r,ms))){
 const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
 if(!sync)return;
 gl.flush();
 // (WebGL allows no blocking wait: poll.)
 try{while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)await wait(1);}finally{gl.deleteSync(sync);}
}

export type BenchResult={frames:number;cpuMs:number;frameMs:number;fps:number};
/** Time `frames` calls of `draw` after `warm` untimed ones. cpuMs: submitting a frame; frameMs: until the GPU had
 * drawn it, the frame's real cost (well above cpuMs, the GPU is the limit). */
export async function benchFrames(gl:WebGL2RenderingContext,draw:()=>void,frames=300,warm=20,
 now:()=>number=()=>performance.now(),wait?:(ms:number)=>Promise<void>):Promise<BenchResult>{
 for(let i=0;i<warm;i++)draw();
 await gpuFence(gl,wait);
 const t0=now();
 for(let i=0;i<frames;i++)draw();
 const t1=now();
 await gpuFence(gl,wait);
 const frameMs=(now()-t0)/frames;
 return {frames,cpuMs:+((t1-t0)/frames).toFixed(3),frameMs:+frameMs.toFixed(3),fps:+(1000/frameMs).toFixed(1)};
}
