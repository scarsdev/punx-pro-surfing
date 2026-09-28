import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessionReplay,sampleSessionReplay,type SessionReplayFrame,type ReplayCapture} from './session-replay';
import {makeStoredClip,createEditProject,normalizeShot,resolveProjectTime,projectDuration,DEFAULT_REPLAY_CAMERA,addStoredClip,clipReferenced,prepareLibrary,LIBRARY_BYTE_LIMIT,type EditShot} from './clip-store';
import {applyStudioCamera} from './replay-studio-camera';
import {PerspectiveCamera} from 'three';
const frame=(time:number):SessionReplayFrame=>({time,worldTime:time+10,pose:new Float32Array([time,2,3]),target:[time,time*2,3],heading:0,waterLevel:0,world:{height:3,break:'jbay'}});
const clip=(start=0,end=10)=>makeStoredClip(Array.from({length:(end-start)*10+1},(_,i)=>frame(start+i/10)),'Test wave','manual');
const shot=(clipId:string,start=0,end=10,speed=1):EditShot=>({id:String(Math.random()),clipId,in:start,out:end,speed,camera:structuredClone(DEFAULT_REPLAY_CAMERA)});
test('rolling tape bounds both duration and bytes and samples once per capture interval',()=>{
 const tape=createSessionReplay({seconds:8,fps:30,maxBytes:20_000});
 for(let i=0;i<3600;i++)tape.record(frame(i/120));
 assert.ok(tape.count<100);assert.ok(tape.duration<=8);assert.ok(tape.bytes<=20_000);
 assert.equal(tape.record({...frame(31),pose:new Float32Array(10_000)}),false);
});
test('recording owns pose and world snapshots; manual capture cannot mutate the rolling buffer',()=>{
 const tape=createSessionReplay();const input=frame(0);tape.record(input);input.pose[0]=200;(input.world as {height:number}).height=100;
 tape.record(frame(.5));const first=tape.captureRecent()!;assert.equal(first.frames[0].pose[0],0);assert.equal((first.frames[0].world as {height:number}).height,3);
 first.frames[0].pose[0]=500;assert.equal(tape.captureRecent()!.frames[0].pose[0],0);
});
test('PB, air, combo and wipeout highlights wait for follow-through and dedupe events',()=>{
 const results:ReplayCapture[]=[],tape=createSessionReplay({onCapture:c=>results.push(c)});for(let i=0;i<=60;i++)tape.record(frame(i/10));
 assert.equal(tape.highlight({id:'first',kind:'tube-pb',label:'Tube PB',eligible:false}),false);
 assert.equal(tape.highlight({id:'first',kind:'tube-pb',label:'Tube PB',eligible:true}),true);
 assert.equal(tape.highlight({id:'first',kind:'tube-pb',label:'Tube PB',eligible:true}),false);
 for(let i=61;i<80;i++)tape.record(frame(i/10));assert.equal(results.length,0);tape.record(frame(8));assert.equal(results.length,1);assert.equal(results[0].frames[0].time,0);assert.equal(results[0].frames.at(-1)?.time,8);
 for(const kind of ['big-air','combo','wipeout'] as const)tape.highlight({id:'event',kind,label:kind,eligible:true});tape.record(frame(8.5));tape.flush();assert.deepEqual(results.slice(1).map(r=>r.kind),['big-air','combo','wipeout']);
});
test('wave resets flush pending highlights and never interpolate across changed rigs or clocks',()=>{
 const results:ReplayCapture[]=[],tape=createSessionReplay({onCapture:c=>results.push(c)});tape.record(frame(10));tape.record(frame(11));tape.highlight({id:'wipe',kind:'wipeout',label:'Wipeout',eligible:true});tape.record(frame(0));
 assert.equal(results.length,1);assert.equal(results[0].frames.at(-1)?.time,11);assert.equal(tape.count,1);
 tape.record({...frame(1),pose:new Float32Array(10)});assert.equal(tape.count,1);tape.reset();assert.equal(tape.count,0);
});
test('sample interpolation clamps ends and takes the short arc across heading wrap',()=>{
 const a={...frame(2),heading:Math.PI-.1},b={...frame(4),heading:-Math.PI+.1};
 const s=sampleSessionReplay([a,b],3)!;assert.equal(s.mix,.5);assert.equal(s.worldTime,13);assert.deepEqual(s.target,[3,6,3]);assert.ok(Math.abs(s.heading-Math.PI)<1e-9);
 assert.equal(sampleSessionReplay([a,b],-3)!.mix,0);assert.equal(sampleSessionReplay([a,b],10)!.mix,1);assert.equal(sampleSessionReplay([],0),undefined);
});
test('per-shot trim and slow motion resolve ordered multi-clip time without reordering source frames',()=>{
 const first=clip(),second=clip(20,30),p=createEditProject();p.shots=[shot(first.id,2,6,.5),shot(second.id,21,25,2)];
 assert.equal(projectDuration(p),10);assert.equal(resolveProjectTime(p,[first,second],4)?.time,4);
 assert.equal(resolveProjectTime(p,[first,second],9)?.clip.id,second.id);assert.equal(resolveProjectTime(p,[first,second],9)?.time,23);
 assert.equal(resolveProjectTime(p,[first,second],500)?.time,25);
 p.shots.reverse();assert.equal(resolveProjectTime(p,[first,second],1)?.clip.id,second.id);assert.equal(first.frames[0].time,0);
});
test('invalid trims and speed are clamped; project reload removes dangling references',()=>{
 const c=clip(),s=normalizeShot(shot(c.id,-4,100,0),c);assert.equal(s.in,0);assert.equal(s.out,10);assert.equal(s.speed,.25);
 const reverse=normalizeShot(shot(c.id,7,2),c);assert.ok(reverse.out>reverse.in);assert.ok(reverse.out<=10);
 const p=createEditProject();p.shots=[s,shot('missing')];const saved=prepareLibrary(structuredClone({clips:[c],projects:[p]}));assert.equal(saved.projects[0].shots.length,1);assert.equal(clipReferenced(saved,c.id),true);assert.ok(saved.clips[0].frames[0].pose instanceof Float32Array);
});
test('storage does not silently delete referenced clips to make room',()=>{
 const c=clip(),p=createEditProject();p.shots=[shot(c.id)];const library={clips:[c],projects:[p]};const huge={...clip(),bytes:LIBRARY_BYTE_LIMIT};
 assert.throws(()=>addStoredClip(library,huge),/180 MB/);assert.equal(library.clips.length,1);assert.equal(p.shots[0].clipId,c.id);
 assert.throws(()=>addStoredClip({clips:Array.from({length:30},()=>clip()),projects:[]},clip()),/full/);
});
test('all camera modes are deterministic when scrubbed backwards; water camera uses recorded sea level',()=>{
 const sample=sampleSessionReplay([frame(0),frame(2)],1)!,camera=new PerspectiveCamera(50,1.5,.1,1000);
 for(const mode of ['water','drone','jetski','free'] as const){const config={...structuredClone(DEFAULT_REPLAY_CAMERA),mode,shake:.4};applyStudioCamera(camera,sample,config);const pose=camera.matrixWorld.clone();applyStudioCamera(camera,sampleSessionReplay([frame(0),frame(20)],20)!,config);applyStudioCamera(camera,sample,config);assert.deepEqual(camera.matrixWorld.elements,pose.elements);assert.ok(camera.position.toArray().every(Number.isFinite));}
 applyStudioCamera(camera,{...sample,waterLevel:10},{...structuredClone(DEFAULT_REPLAY_CAMERA),mode:'water'});assert.equal(camera.position.y,10.45);
});
