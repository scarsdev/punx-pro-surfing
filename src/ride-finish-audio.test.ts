import test from 'node:test';
import assert from 'node:assert/strict';
import {createRideFinishAudio,finishHeatOutcome,FINISH_CROWD_SOUNDS} from './ride-finish-audio';
class Param{value=1;ramps:{value:number;at:number}[]=[];setValueAtTime(v:number){this.value=v;}cancelScheduledValues(){}linearRampToValueAtTime(value:number,at:number){this.ramps.push({value,at});}}
class Gain{gain=new Param();output?:Gain;connect(output:Gain){this.output=output;}disconnect(){}}
class Source{buffer:unknown;loop=false;onended:(()=>void)|null=null;stops:number[]=[];output?:Gain;connect(output:Gain){this.output=output;}disconnect(){}start(){}stop(at=0){this.stops.push(at);}}
class Context{static latest:Context;state='suspended';currentTime=0;destination={};sources:Source[]=[];constructor(){Context.latest=this;}createGain(){return new Gain();}createBufferSource(){const s=new Source();this.sources.push(s);return s;}async decodeAudioData(){return {duration:2};}async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}}
async function withAudio(run:(audio:ReturnType<typeof createRideFinishAudio>)=>Promise<void>){
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 globalThis.AudioContext=Context as unknown as typeof AudioContext;globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createRideFinishAudio(()=>0);
 try{await audio.unlock();await run(audio);}finally{audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
}
test('one cue per visible judge score, one per panel stage, no per-frame repeats',async()=>withAudio(async audio=>{
 const session={};audio.setView({session,stage:'off',revealed:0},7.8);
 for(let i=1;i<=5;i++){
  const frame={session,stage:i===5?'results' as const:'judges' as const,revealed:i};
  audio.setView(frame,8+(i-1)*.6);for(let j=0;j<100;j++)audio.setView(frame,8+(i-1)*.6);
 }
 assert.deepEqual(audio.status.starts,{panel:2,judge:5,loop:1,crash:0,crowd:1,win:0,lose:0,island:1});
}));
test('opening a completed results report does not replay historical judge clicks',async()=>withAudio(async audio=>{
 audio.setView({session:{},stage:'results',revealed:5},0);audio.tick(1);
 assert.equal(audio.status.starts.panel,1);assert.equal(audio.status.starts.judge,0);assert.equal(audio.status.starts.loop,1);
}));
test('ambience loops once, crashes are spaced, leaving fades and reentry does not stack',async()=>withAudio(async audio=>{
 const session={};audio.setView({session,stage:'results',revealed:5},0);
 audio.tick(3.9);assert.equal(audio.status.starts.crash,0);audio.tick(4);assert.equal(audio.status.starts.crash,1);
 const ctx=Context.latest,crash=ctx.sources.at(-1)!;crash.onended?.();audio.tick(14.9);assert.equal(audio.status.starts.crash,1);audio.tick(15);assert.equal(audio.status.starts.crash,2);
 const loop=ctx.sources.find(s=>s.loop)!;ctx.currentTime=15;
 audio.setView({session:null,stage:'off',revealed:0},16);assert(loop.stops.some(t=>t>15),'ambience must fade before stopping');
 audio.tick(100);assert.equal(audio.status.starts.loop,1);
 audio.setView({session:{},stage:'judges',revealed:1},101);assert.equal(audio.status.starts.loop,2);assert(loop.stops.includes(0),'old fading loop is stopped before a new one starts');
}));
test('muting and hiding discard missed UI sounds; returning restores only ambience',async()=>withAudio(async audio=>{
 const session={};audio.setView({session,stage:'off',revealed:0},0);audio.setMuted(true);
 audio.setView({session,stage:'judges',revealed:1},1);audio.setMuted(false);audio.tick(2);assert.equal(audio.status.starts.judge,0);
 audio.setHidden(true);audio.setView({session,stage:'results',revealed:5},3);assert.deepEqual(audio.status.playing,[]);
 audio.setHidden(false);await Promise.resolve();audio.tick(4);
 assert.equal(audio.status.starts.judge,0);assert.equal(audio.status.starts.panel,0);assert.equal(audio.status.starts.loop,2);
 audio.dispose();assert.equal(Context.latest.state,'closed');assert.deepEqual(audio.status.playing,[]);
}));


test('one random crowd and island cue cover the entire judges-to-results visit',async()=>withAudio(async audio=>{
 const session={};audio.setView({session,stage:'judges',revealed:1},0);audio.tick(.55);
 const first=audio.status.crowdClip;assert(FINISH_CROWD_SOUNDS.includes(first as typeof FINISH_CROWD_SOUNDS[number]));
 for(let i=2;i<=5;i++)audio.setView({session,stage:i===5?'results':'judges',revealed:i},(i-1)*.6);
 for(let time=3;time<30;time+=.1)audio.tick(time);
 assert.equal(audio.status.starts.crowd,1);assert.equal(audio.status.starts.island,1);
 audio.setView({session:{},stage:'judges',revealed:1},31);audio.tick(31.55);
 assert.equal(audio.status.starts.crowd,2);assert.equal(audio.status.starts.island,2);
 assert.notEqual(audio.status.crowdClip,first,'do not repeat the previous recording back-to-back');
}));
test('winning and losing wait for all five final scores and play only once',async()=>withAudio(async audio=>{
 for(const [index,outcome] of (['win','lose'] as const).entries()){
  const session={},start=index*20;
  audio.setView({session,stage:'judges',revealed:1,outcome},start);
  audio.tick(start+.55);audio.setView({session,stage:'judges',revealed:4,outcome},start+1.8);
  assert.equal(audio.status.starts[outcome],0);
  audio.setView({session,stage:'results',revealed:4,outcome},start+2);audio.tick(start+2.1);
  assert.equal(audio.status.starts[outcome],0,'incomplete panel cannot settle a heat');
  const final={session,stage:'results' as const,revealed:5,outcome};audio.setView(final,start+2.4);
  audio.tick(start+3.14);assert.equal(audio.status.starts[outcome],0);
  audio.tick(start+3.16);assert.equal(audio.status.starts[outcome],1);
  for(let i=0;i<100;i++)audio.setView(final,start+3.2+i*.01);
  assert.equal(audio.status.starts[outcome],1);
 }
 assert.equal(audio.status.starts.win,1);assert.equal(audio.status.starts.lose,1);
}));
test('island bed keeps looping uninterrupted beneath the final result voice',async()=>withAudio(async audio=>{
 audio.setView({session:{},stage:'results',revealed:5,outcome:'lose'},0);
 const island=Context.latest.sources.find(s=>s.loop)!;
 audio.tick(.55);audio.tick(.74);assert.equal(audio.status.starts.lose,0);
 audio.tick(.76);assert.equal(audio.status.starts.lose,1);
 assert.equal(audio.status.starts.island,1);assert.equal(island.loop,true);assert.deepEqual(island.stops,[]);
 for(let time=1;time<30;time+=.1)audio.tick(time);
 assert.equal(audio.status.starts.island,1,'the bed must loop without restarting its source');
 assert.equal(audio.status.starts.lose,1);assert.deepEqual(island.stops,[],'result voice must never stop the island bed');
 Context.latest.currentTime=30;audio.setView({session:null,stage:'off',revealed:0},30);
 assert(island.stops.some(at=>at>30),'island bed fades only when leaving results');
}));
test('leaving, muting, or hiding cancels delayed result sounds without replay',async()=>withAudio(async audio=>{
 for(const [index,action] of (['leave','mute','hide'] as const).entries()){
  const session={},start=index*10,final={session,stage:'results' as const,revealed:5,outcome:'lose' as const};
  audio.setView(final,start);
  if(action==='leave')audio.setView({session:null,stage:'off',revealed:0},start+.1);
  if(action==='mute')audio.setMuted(true);
  if(action==='hide')audio.setHidden(true);
  audio.tick(start+3);
  if(action==='mute')audio.setMuted(false);
  if(action==='hide'){audio.setHidden(false);await Promise.resolve();}
  if(action!=='leave')audio.setView(final,start+4);
  audio.tick(start+5);assert.equal(audio.status.starts.lose,0);assert.equal(audio.status.starts.crowd,0);
 }
}));
test('only a final non-preview heat supplies a win or loss',()=>{
 const heat={complete:true,standings:[{computer:false,rank:1}]} as Parameters<typeof finishHeatOutcome>[0];
 assert.equal(finishHeatOutcome(heat),'win');assert.equal(finishHeatOutcome(heat,true),undefined);
 assert.equal(finishHeatOutcome(undefined),undefined);
 assert.equal(finishHeatOutcome({...heat!,complete:false}),undefined);
 assert.equal(finishHeatOutcome({complete:true,standings:[{computer:false,rank:2}] as NonNullable<typeof heat>['standings']}),'lose');
});


test('crowd and result cues never lower or re-ramp the island music level',async()=>withAudio(async audio=>{
 for(const [index,outcome] of (['win','lose'] as const).entries()){
  const ctx=Context.latest,start=index*10,firstSource=ctx.sources.length;
  audio.setView({session:{},stage:'results',revealed:5,outcome},start);
  const island=ctx.sources.slice(firstSource).find(s=>s.loop)!;
  assert.equal(island.output!.gain.value,1,'Default live event trim is unity');
  const gain=island.output!.output!.gain,initialRamps=[...gain.ramps];
  assert.equal(initialRamps.at(-1)!.value,.62,'keep the established SFX9 level');
  audio.tick(start+.55);assert.deepEqual(gain.ramps,initialRamps,'crowd must not change island volume');
  audio.tick(start+.76);assert.equal(audio.status.starts[outcome],1);
  assert.deepEqual(gain.ramps,initialRamps,'win or loss must not duck island music');
  audio.tick(start+3);assert.deepEqual(gain.ramps,initialRamps,'duck release must not re-ramp island music');
  assert.deepEqual(island.stops,[]);
 }
}));

import {AUDIO_STORAGE_KEY,refreshAudioAssignments} from './audio-allocations';
async function withScoreVoice(run:(audio:ReturnType<typeof createRideFinishAudio>)=>Promise<void>){
 const previousStorage=globalThis.localStorage;
 const assignments=Object.fromEntries(['0','1','2','3','4','5','6','7','8','9','10','point'].map(n=>['score-voice:'+n,{clip:'/audio/results/judge-score.mp3',volume:1}]));
 globalThis.localStorage={getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null} as Storage;refreshAudioAssignments();
 try{await withAudio(run);}finally{globalThis.localStorage=previousStorage;refreshAudioAssignments();}
}
const settleVoice=()=>new Promise<void>(resolve=>setImmediate(resolve));
test('confirmed wave speaks once, waits before outcome, and history stays quiet',async()=>withScoreVoice(async audio=>{
 const session={};audio.setView({session,stage:'judges',revealed:4,score:6.73,confirmed:false},0);
 const final={session,stage:'results' as const,revealed:5,score:6.73,confirmed:true,outcome:'win' as const};
 audio.setView(final,1);await settleVoice();assert.equal(audio.status.scoreVoice.playing,true);
 const count=Context.latest.sources.length;for(let i=0;i<50;i++)audio.setView(final,1.01+i*.01);assert.equal(Context.latest.sources.length,count,'rendering the same result cannot start more speech');
 audio.tick(2);assert.equal(audio.status.starts.win,0,'outcome stinger must wait for the sentence');
 const speech=Context.latest.sources.slice(-4);speech.forEach(s=>s.onended?.());assert.equal(audio.status.scoreVoice.playing,false);
 audio.tick(2.3);assert.equal(audio.status.starts.win,1);
 audio.setView({session:null,stage:'off',revealed:0},3);
 audio.setView({...final,session:{},outcome:undefined},4);await settleVoice();assert.equal(audio.status.scoreVoice.playing,false,'opening a completed report is not a new score');
}));
test('muting, hiding, exiting or zero volume cancels spoken scores without replay',async()=>{
 for(const action of ['mute','hide','exit','zero'] as const)await withScoreVoice(async audio=>{
  const session={};audio.setView({session,stage:'judges',revealed:4,score:6.73,confirmed:false},0);
  const final={session,stage:'results' as const,revealed:5,score:6.73,confirmed:true};audio.setView(final,1);await settleVoice();
  const speech=Context.latest.sources.slice(-4);assert.equal(audio.status.scoreVoice.playing,true);
  if(action==='mute')audio.setMuted(true);else if(action==='hide')audio.setHidden(true);else if(action==='zero')audio.setVolume(0);else audio.setView({session:null,stage:'off',revealed:0},2);
  assert.equal(audio.status.scoreVoice.playing,false);assert(speech.every(s=>s.stops.includes(0)));
  audio.setMuted(false);audio.setHidden(false);audio.setVolume(.75);audio.setView(final,3);await settleVoice();assert.equal(audio.status.scoreVoice.playing,false);
 });
});

test('wave-to-wave announcement prepares audio when no earlier pointer or keyboard event unlocked it',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch,oldStorage=globalThis.localStorage;
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 globalThis.localStorage={getItem:()=>JSON.stringify(Object.fromEntries(['6','point','7','3'].map(n=>['score-voice:'+n,{clip:'/audio/results/judge-score.mp3',volume:1}])))} as unknown as Storage;
 refreshAudioAssignments();const audio=createRideFinishAudio();
 try{
  assert.equal(await audio.playWaveScore(6.73),true,'confirmed wave must prepare its audio rather than silently lose its only announcement');
  assert.equal(audio.status.scoreVoice.playing,true);
  for(let frame=0;frame<20;frame++)audio.setView({session:null,stage:'off',revealed:0},frame/60);
  assert.equal(audio.status.scoreVoice.playing,true,'inactive heat report must not interrupt the in-game announcement');
 }finally{audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;globalThis.localStorage=oldStorage;refreshAudioAssignments();}
});
