import test from 'node:test';
import assert from 'node:assert/strict';
import {EXTRA_AUDIO,EXTRA_AUDIO_MANIFEST,MAIN_MENU_MUSIC,VERSUS_FINAL_SOUND,VERSUS_STANDARD_SOUNDS} from './extra-audio';
import {VERSUS_FINAL_SOUNDS} from './heat-versus-state';
import {createBarrelVariantAudio} from './barrel-audio';
import {createRideFinishAudio,FINISH_SOUNDS} from './ride-finish-audio';
import {highSpinRotation,isHighSpinAir,shouldPlayHighSpinCue,type TrickScore} from './surf-scoring';

const score=(value:Partial<Pick<TrickScore,'kind'|'status'|'rotation'|'moves'>>):Pick<TrickScore,'kind'|'status'|'rotation'|'moves'>=>({kind:'air',status:'banked',rotation:0,...value});

test('extra audio manifest preserves the 13 supplied slots and runtime pools',()=>{
 assert.equal(EXTRA_AUDIO_MANIFEST.length,13);
 assert.equal(EXTRA_AUDIO_MANIFEST[0].url,EXTRA_AUDIO.characterSelect);
 assert.equal(EXTRA_AUDIO_MANIFEST[12].url,EXTRA_AUDIO.mainMenuKanzukiRound2);
 assert.deepEqual(VERSUS_STANDARD_SOUNDS,['/audio/results/versus-screen.mp3',EXTRA_AUDIO.versusII,EXTRA_AUDIO.versusIV]);
 assert.equal(VERSUS_FINAL_SOUND,EXTRA_AUDIO.versusFinal);
 assert.deepEqual(VERSUS_FINAL_SOUNDS,[...VERSUS_STANDARD_SOUNDS,VERSUS_FINAL_SOUND]);
 assert.equal(VERSUS_STANDARD_SOUNDS.includes(VERSUS_FINAL_SOUND),false,'the boss intro is finals-only');
 assert.deepEqual(MAIN_MENU_MUSIC.map(track=>track.url),[EXTRA_AUDIO.mainMenuRyu,EXTRA_AUDIO.mainMenuKanzukiRound1,EXTRA_AUDIO.mainMenuKanzukiRound2]);
});

test('high-spin routing requires a banked air and counts signed and multi-turn rotations',()=>{
 const oneTurn=score({rotation:-180,moves:[{kind:'special',id:'backflip',turns:1,timing:'clean'}]});
 assert.equal(highSpinRotation(oneTurn),540);assert.equal(isHighSpinAir(oneTurn),true);
 const double=score({rotation:0,moves:[{kind:'special',id:'rodeo',turns:2,timing:'perfect'}]});
 assert.equal(highSpinRotation(double),720);assert.equal(isHighSpinAir(double),true);
 const christ=score({rotation:180,moves:[{kind:'special',id:'christ',turns:3,timing:'clean'}]});
 assert.equal(highSpinRotation(christ),180);assert.equal(isHighSpinAir(christ),false);
 assert.equal(isHighSpinAir({...oneTurn,status:'building'}),false);assert.equal(isHighSpinAir({...oneTurn,kind:'turn'}),false);
 assert.equal(shouldPlayHighSpinCue({...oneTurn,id:17},-1),true);
 assert.equal(shouldPlayHighSpinCue({...oneTurn,id:17},17),false,'the same banked card cannot retrigger after HUD redisplay');
 assert.equal(shouldPlayHighSpinCue({...oneTurn,id:17,status:'building'},-1),false);
 assert.equal(shouldPlayHighSpinCue({...oneTurn,id:17,status:'bailed'},-1),false);
 const signedTwoTurn=score({rotation:-180,moves:[{kind:'special',id:'rodeo',turns:2,timing:'perfect'}]});
 assert.equal(highSpinRotation(signedTwoTurn),900);
 assert.equal(shouldPlayHighSpinCue({...signedTwoTurn,id:18},-1),true);
});

test('variant cue pool never overlaps clips and avoids an immediate repeat',async()=>{
 const originalContext=globalThis.AudioContext,originalFetch=globalThis.fetch;
 const starts:{url?:string}[]=[];
 class Source {buffer:{duration:number}|undefined;loop=false;onended:(()=>void)|null=null;connect(){}disconnect(){}start(){starts.push({});}stop(){}}
 class Context {state='suspended';destination={};createGain(){return {gain:{value:1},connect(){},disconnect(){}};}createBufferSource(){return new Source();}async decodeAudioData(){return {duration:2};}async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}}
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createBarrelVariantAudio(['one','two'],{random:()=>0});
 try{
  audio.update(true,false);await audio.unlock();assert.equal(audio.status.selectedUrl,'one');assert.equal(audio.status.starts,1);
  audio.update(false,false);audio.update(true,false);await Promise.resolve();assert.equal(audio.status.selectedUrl,'two');assert.equal(audio.status.starts,2);
 }finally{audio.dispose();globalThis.AudioContext=originalContext;globalThis.fetch=originalFetch;}
});

test('world-tour results choose the supplied island bed as an alternate without layering it',async()=>{
 const originalContext=globalThis.AudioContext,originalFetch=globalThis.fetch;
 class Param{value=1;setValueAtTime(value:number){this.value=value;}cancelScheduledValues(){}linearRampToValueAtTime(value:number){this.value=value;}}
 class Source{buffer:{url:string}|undefined;loop=false;onended:(()=>void)|null=null;stopped=false;connect(){}disconnect(){}start(){}stop(){this.stopped=true;}}
 class Context{static latest:Context;state='suspended';currentTime=0;destination={};sources:Source[]=[];constructor(){Context.latest=this;}createGain(){return {gain:new Param(),connect(){},disconnect(){}};}createBufferSource(){const source=new Source();this.sources.push(source);return source;}async decodeAudioData(data:ArrayBuffer){return {duration:2,url:new TextDecoder().decode(data)};}async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}}
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async(input:RequestInfo|URL)=>({ok:true,arrayBuffer:async()=>new TextEncoder().encode(String(input)).buffer})) as unknown as typeof fetch;
 const audio=createRideFinishAudio(()=>.999,{resultsIslandUrls:[FINISH_SOUNDS.island.url,EXTRA_AUDIO.resultsWorldTour]});
 try{
  await audio.unlock();const session={};audio.setView({session,stage:'judges',revealed:1,worldTour:true},0);
  const initial=Context.latest.sources.find(source=>source.loop&&source.buffer?.url===FINISH_SOUNDS.island.url)!;
  const beachLoop=Context.latest.sources.find(source=>source.loop&&source.buffer?.url===FINISH_SOUNDS.loop.url)!;
  assert.equal(beachLoop.stopped,false,'the established beach ambience remains active');
  audio.setView({session,stage:'results',revealed:5,worldTour:true},1);
  const loops=Context.latest.sources.filter(source=>source.loop);
  const islandLoops=loops.filter(source=>source.buffer?.url===FINISH_SOUNDS.island.url||source.buffer?.url===EXTRA_AUDIO.resultsWorldTour);
  assert.equal(audio.status.starts.island,2);assert.equal(initial.stopped,true);assert.equal(islandLoops.at(-1)?.buffer?.url,EXTRA_AUDIO.resultsWorldTour);assert.equal(islandLoops.filter(source=>!source.stopped).length,1);
  assert.equal(loops.filter(source=>source.buffer?.url===FINISH_SOUNDS.loop.url&&!source.stopped).length,1,'world-tour results keep one beach bed');
 }finally{audio.dispose();globalThis.AudioContext=originalContext;globalThis.fetch=originalFetch;}
});
