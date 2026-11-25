function legacyAssignments(value:unknown){localStorage.setItem('breakwater-audio-allocations-v1',JSON.stringify(value));}
import test from 'node:test';
import assert from 'node:assert/strict';
import {startAllocatedSource,audioEventOffset,AUDIO_EVENTS,connectAllocatedSource,setLiveAudioLevel,clearLiveAudioLevels,audioEventLevel,assignmentsWithLevels,validateAssignments,readAudioAssignments,refreshAudioAssignments,resolveAudio,allocatedBuffer,createAssignedCues,AUDIO_STORAGE_KEY} from './audio-allocations';
const source='/audio/actions/air-landing.mp3',replacement='/audio/actions/shove-it.mp3',id='sound:'+source;
function withStorage(run:()=>void|Promise<void>){const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');const values=new Map<string,string>();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)}});return Promise.resolve().then(run).finally(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else Reflect.deleteProperty(globalThis,'localStorage');refreshAudioAssignments();});}
test('registry has unique events and covers every special, grab, menu and spin family',()=>{assert.equal(new Set(AUDIO_EVENTS.map(e=>e.id)).size,AUDIO_EVENTS.length);assert.equal(AUDIO_EVENTS.filter(e=>e.category==='Air tricks').length,43);assert.equal(AUDIO_EVENTS.filter(e=>e.category==='Grabs').length,9);for(const key of ['ui:go-free','ui:surfer-cletus-rawlins','spin:540','spin:1260','spin:1440','move:roundhouse-cutback','trick:super-air','sfx:super-air'])assert.ok(AUDIO_EVENTS.some(e=>e.id===key));});
test('untrusted backups cannot assign remote/script URLs or invalid volume',()=>{for(const clip of ['https://remote.test/sound.mp3','javascript:alert(1)','data:text/html,hi'])assert.throws(()=>validateAssignments({[id]:{clip,volume:1}}));for(const volume of [NaN,Infinity,-1,2,'1'])assert.throws(()=>validateAssignments({[id]:{clip:source,volume}}));assert.deepEqual(validateAssignments({unknown:{clip:'bad',volume:0}}),{});});
test('save/reload keeps default, custom and explicit silence distinct',()=>withStorage(()=>{assert.deepEqual(resolveAudio(source),{url:source,volume:1});legacyAssignments({[id]:{clip:replacement,volume:.35}});refreshAudioAssignments();assert.deepEqual(resolveAudio(source),{url:replacement,volume:.35});assert.equal(readAudioAssignments()[id].volume,.35);legacyAssignments({[id]:{clip:null,volume:1}});refreshAudioAssignments();assert.equal(resolveAudio(source).volume,0);legacyAssignments({});refreshAudioAssignments();assert.deepEqual(resolveAudio(source),{url:source,volume:1});}));
test('invalid persisted JSON falls back safely without changing game defaults',()=>withStorage(()=>{localStorage.setItem(AUDIO_STORAGE_KEY,'{broken');assert.deepEqual(readAudioAssignments(),{});refreshAudioAssignments();assert.equal(resolveAudio(source).url,source);}));
test('allocated samples stay intact so live volume can recover from zero',()=>withStorage(async()=>{legacyAssignments({[id]:{clip:replacement,volume:.25}});refreshAudioAssignments();const old=globalThis.fetch,requests:string[]=[];const samples=new Float32Array([1,-.5]);globalThis.fetch=async url=>{requests.push(String(url));return new Response(new ArrayBuffer(1));};try{const ctx={decodeAudioData:async()=>({numberOfChannels:1,getChannelData:()=>samples})} as unknown as AudioContext;await allocatedBuffer(ctx,source);assert.deepEqual(requests,[replacement]);assert.deepEqual([...samples],[1,-.5]);}finally{globalThis.fetch=old;}}));
test('failed replacement falls back to original asset',()=>withStorage(async()=>{legacyAssignments({[id]:{clip:replacement,volume:1}});refreshAudioAssignments();const old=fetch,requests:string[]=[];globalThis.fetch=async url=>{requests.push(String(url));return new Response(new ArrayBuffer(1),{status:String(url)===replacement?404:200});};try{await allocatedBuffer({decodeAudioData:async()=>({numberOfChannels:0})} as unknown as AudioContext,source);assert.deepEqual(requests,[replacement,source]);}finally{globalThis.fetch=old;}}));
test('per-event cues replace their own voice and obey mute, visibility and silent overrides',()=>withStorage(()=>{legacyAssignments({'trick:backflip':{clip:source,volume:.4},'ui:default':{clip:replacement,volume:1},'ui:go-free':{clip:null,volume:1}});refreshAudioAssignments();const old=Object.getOwnPropertyDescriptor(globalThis,'Audio');const played:{url:string;paused:boolean;volume:number}[]=[];class Media{paused=true;volume=1;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});try{const cue=createAssignedCues();assert.equal(cue.play('trick:backflip'),true);assert.equal(played[0].volume,.4);cue.play('trick:backflip');assert.equal(played[0].paused,true);cue.setHidden(true);assert.equal(played[1].paused,true);cue.play('trick:backflip');assert.equal(played.length,2);cue.setHidden(false);cue.setMuted(true);cue.play('trick:backflip');assert.equal(played.length,2);cue.setMuted(false);assert.equal(cue.play('ui:go-free','ui:default'),true);assert.equal(played.length,2);assert.equal(cue.play('unassigned'),false);cue.stop();}finally{if(old)Object.defineProperty(globalThis,'Audio',old);else Reflect.deleteProperty(globalThis,'Audio');}}));


test('live SFX trim updates an already playing buffer without touching its controller gain or samples',()=>withStorage(async()=>{
 legacyAssignments({[id]:{clip:replacement,volume:.25}});refreshAudioAssignments();
 const originalFetch=fetch,params:{value:number;setTargetAtTime(v:number):void}[]=[];
 globalThis.fetch=async()=>new Response(new ArrayBuffer(1));
 const samples=new Float32Array([1,-.5]);let ended:(()=>void)|undefined,connections=0,disconnects=0;
 const ctx={state:'running',currentTime:9,decodeAudioData:async()=>({numberOfChannels:1,getChannelData:()=>samples}),createGain(){const gain={value:1,setTargetAtTime(v:number){this.value=v;}};params.push(gain);return {gain,connect(){connections++;},disconnect(){disconnects++;}};}} as unknown as AudioContext;
 try{
  const buffer=await allocatedBuffer(ctx,source),controller={gain:{value:.65}};
  const voice={buffer,connect(){connections++;},addEventListener(_event:string,fn:()=>void){ended=fn;},removeEventListener(){}} as unknown as AudioBufferSourceNode;
  connectAllocatedSource(ctx,voice,controller as unknown as AudioNode);
  assert.equal(params[0].value,.25);assert.equal(connections,2);
  setLiveAudioLevel(id,0);assert.equal(params[0].value,0);
  setLiveAudioLevel(id,.8);assert.equal(params[0].value,.8);
  assert.equal(controller.gain.value,.65);assert.deepEqual([...samples],[1,-.5]);
  ended!();assert.equal(disconnects,1);setLiveAudioLevel(id,.3);assert.equal(params[0].value,.8,'Ended voices unsubscribe');
 }finally{clearLiveAudioLevels([id]);globalThis.fetch=originalFetch;}
}));

test('volume-only saves retain custom clips, silence, other events and playlist order',()=>{
 const base={
  [id]:{clip:replacement,volume:.25},
  'trick:backflip':{clip:'upload:my-clip',volume:.7},
  'ui:go-free':{clip:null,volume:1},
  'screen:gameplay':{clip:source,clips:[source,replacement],shuffle:true,volume:.3},
 };
 const next=assignmentsWithLevels(base,new Map([[id,.6],['trick:backflip',.2],['sound:/audio/aerial-wind.mp3',.4]]));
 assert.equal(next[id].clip,replacement);assert.equal(next[id].volume,.6);assert.equal(base[id].volume,.25);
 assert.equal(next['trick:backflip'].clip,'upload:my-clip');assert.equal(next['trick:backflip'].volume,.2);
 assert.deepEqual(next['screen:gameplay'],base['screen:gameplay']);assert.deepEqual(next['ui:go-free'],base['ui:go-free']);
 assert.deepEqual(next['sound:/audio/aerial-wind.mp3'],{clip:'/audio/aerial-wind.mp3',volume:.4});
 assert.throws(()=>assignmentsWithLevels({},new Map([['trick:backflip',.4]])));
});

test('live levels remain isolated by event and keep explicit silence',()=>withStorage(()=>{
 legacyAssignments({[id]:{clip:source,volume:0},'ui:go-free':{clip:null,volume:1}});refreshAudioAssignments();
 try{setLiveAudioLevel(id,.6);setLiveAudioLevel('ui:go-free',1);assert.equal(audioEventLevel(id),.6);assert.equal(audioEventLevel('sound:/audio/aerial-wind.mp3'),1);assert.equal(audioEventLevel('ui:go-free'),0);clearLiveAudioLevels([id]);assert.equal(audioEventLevel(id),0);}
 finally{clearLiveAudioLevels([id,'ui:go-free']);}
}));

test('assigned HTML cues follow sliders both down and up during playback',()=>withStorage(()=>{
 legacyAssignments({'trick:backflip':{clip:source,volume:.4}});refreshAudioAssignments();
 const old=Object.getOwnPropertyDescriptor(globalThis,'Audio');let media:{volume:number;paused:boolean}|undefined;
 class Media {volume=1;paused=true;constructor(){media=this;}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});const cue=createAssignedCues();
 try{cue.play('trick:backflip');assert.equal(media!.volume,.4);setLiveAudioLevel('trick:backflip',0);assert.equal(media!.volume,0);setLiveAudioLevel('trick:backflip',.8);assert.equal(media!.volume,.8);cue.setVolume(.5);assert.equal(media!.volume,.4);assert.equal(media!.paused,false);}
 finally{cue.stop();clearLiveAudioLevels(['trick:backflip']);if(old)Object.defineProperty(globalThis,'Audio',old);else Reflect.deleteProperty(globalThis,'Audio');}
}));

test('score announcer exposes every spoken token and preserves precursor variations',()=>{
 for(const token of ['precursor','point','out-of-ten',...Array.from({length:11},(_,i)=>String(i))])assert(AUDIO_EVENTS.some(e=>e.id==='score-voice:'+token));
 const choices={'score-voice:precursor':{clip:'upload:first',clips:['upload:first','upload:second'],shuffle:true,volume:.8}};
 assert.deepEqual(validateAssignments(choices),choices);
 assert.throws(()=>validateAssignments({'score-voice:6':{clip:'upload:six',clips:['upload:six'],shuffle:true,volume:1}}));
});

test('offsets survive validation, reload and independent mixer level changes',()=>withStorage(()=>{
 const base={[id]:{clip:replacement,volume:.6,offsetSeconds:-1}};assert.deepEqual(validateAssignments(base),base);legacyAssignments(base);refreshAudioAssignments();assert.equal(audioEventOffset(id),-1);
 assert.equal(assignmentsWithLevels(base,new Map([[id,.3]]))[id].offsetSeconds,-1);
 for(const offsetSeconds of [NaN,Infinity,-4,4,'1'])assert.throws(()=>validateAssignments({[id]:{clip:source,volume:1,offsetSeconds}}),/offset/);
}));
test('buffer SFX apply timing without changing decoded audio; existing source offset is preserved',()=>withStorage(async()=>{
 const old=fetch;globalThis.fetch=async()=>new Response(new ArrayBuffer(1));
 try{
  const ctx={currentTime:10,decodeAudioData:async()=>({duration:8})} as unknown as AudioContext;
  const buffer=await allocatedBuffer(ctx,source),calls:number[][]=[],voice={buffer,playbackRate:{value:2},start:(...args:number[])=>calls.push(args)} as unknown as AudioBufferSourceNode;
  legacyAssignments({[id]:{clip:source,volume:1,offsetSeconds:-1}});refreshAudioAssignments();startAllocatedSource(ctx,voice,0,.4);assert.deepEqual(calls[0],[10,2.4]);
  legacyAssignments({[id]:{clip:source,volume:1,offsetSeconds:.5}});refreshAudioAssignments();startAllocatedSource(ctx,voice,11,.4);assert.deepEqual(calls[1],[11.5,.4]);
 }finally{globalThis.fetch=old;}
}));
test('assigned delayed cues cancel on hide, mute, stop and replacement',t=>withStorage(()=>{
 t.mock.timers.enable({apis:['setTimeout']});legacyAssignments({'sfx:orb-filling':{clip:source,volume:.5,offsetSeconds:1}});refreshAudioAssignments();
 const previous=Object.getOwnPropertyDescriptor(globalThis,'Audio');let plays=0;class Media {volume=1;play(){plays++;return Promise.resolve();}pause(){}}
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});const cues=createAssignedCues();
 try{
  cues.play('sfx:orb-filling');cues.setHidden(true);t.mock.timers.tick(2000);assert.equal(plays,0);
  cues.setHidden(false);cues.play('sfx:orb-filling');cues.setMuted(true);t.mock.timers.tick(2000);assert.equal(plays,0);
  cues.setMuted(false);cues.play('sfx:orb-filling');cues.stop();t.mock.timers.tick(2000);assert.equal(plays,0);
  cues.play('sfx:orb-filling');cues.play('sfx:orb-filling');t.mock.timers.tick(1000);assert.equal(plays,1);
  cues.play('sfx:orb-filling',undefined,{timingHandled:true});assert.equal(plays,2,'orb HUD timing must not be applied twice');
 }finally{cues.stop();if(previous)Object.defineProperty(globalThis,'Audio',previous);else Reflect.deleteProperty(globalThis,'Audio');}
}));

test('all six in-flight rotation voices are independently assignable and retain ordinary-air landing slots',()=>{
 for(const n of [540,720,900,1080,1260,1440]){
  const id='air-rotation:'+n;assert.equal(AUDIO_EVENTS.find(e=>e.id===id)?.category,'Super Air rotations');
  assert.deepEqual(validateAssignments({[id]:{clip:null,volume:.7,offsetSeconds:0}}),{[id]:{clip:null,volume:.7,offsetSeconds:0}});
 }
 for(const n of [180,360,540,720,900,1080])assert.ok(AUDIO_EVENTS.some(e=>e.id==='spin:'+n));
});
test('a locked surfer slot has its own sound, falling back to the shared one like a surfer\'s name',async()=>{
 const {LOCKED_SURFER_EVENT}=await import('./audio-allocations'),e=AUDIO_EVENTS.find(e=>e.id===LOCKED_SURFER_EVENT);
 assert.ok(e);assert.equal(e!.category,'Menus & buttons');assert.match(e!.note??'',/still locked/);assert.equal(e!.defaultClip,undefined);
 assert.ok(!AUDIO_EVENTS.some(e=>e.id.startsWith('ui:locked-')));
});
test('one song through every menu: with the All menus playlist, or when no menu screen has its own',async()=>{
 const {menusShareMusic,MENUS_MUSIC_EVENT}=await import('./audio-allocations');
 const e=AUDIO_EVENTS.find(e=>e.id===MENUS_MUSIC_EVENT);assert.ok(e?.playlist);assert.match(e!.note??'',/carries on from screen to screen/);
 const has=(...ids:string[])=>(id:string)=>ids.includes(id);
 assert.equal(menusShareMusic(has()),true,'nothing assigned: the sold game');
 assert.equal(menusShareMusic(has('screen:main-menu','screen:free-surf')),false,'a playlist per screen');
 assert.equal(menusShareMusic(has('screen:menus','screen:main-menu','screen:free-surf')),true,'the All menus playlist wins');
 assert.equal(menusShareMusic(has('screen:gameplay')),true,'only the surf has music of its own');
});
test('each main-menu and map option has its own highlight click and its own press sound',async()=>{
 const {MENU_HIGHLIGHTS,menuHighlightEvent}=await import('./audio-allocations');
 assert.deepEqual(Object.keys(MENU_HIGHLIGHTS),['go-tour','go-wotd','go-free','go-settings','surf-here','run-here','nominator-here']);
 for(const id of Object.keys(MENU_HIGHLIGHTS)){
  const h=AUDIO_EVENTS.find(e=>e.id===menuHighlightEvent(id));assert.ok(h,id);assert.match(h!.name,/^Highlight · /);assert.equal(h!.defaultClip,undefined);
  assert.ok(AUDIO_EVENTS.some(e=>e.id==='ui:'+id),'press: '+id);
 }
});
test('confirming a board or a wave height calls its name: a slot for each, apart from the landing call',async()=>{
 const {boardConfirmEvent,boardSelectEvent,freeSurfHeightConfirmEvent,freeSurfHeightEvent}=await import('./audio-allocations');
 const {BOARD_IDS}=await import('./surf-quiver'),{FREE_SURF_HEIGHTS}=await import('./free-surf-height');
 for(const id of BOARD_IDS){const e=AUDIO_EVENTS.find(e=>e.id===boardConfirmEvent(id));assert.ok(e,id);assert.match(e!.name,/^Board confirmed · /);assert.notEqual(e!.id,boardSelectEvent(id));}
 for(const h of FREE_SURF_HEIGHTS){const e=AUDIO_EVENTS.find(e=>e.id===freeSurfHeightConfirmEvent(h));assert.ok(e,String(h));assert.match(e!.name,/^Wave height confirmed · /);assert.notEqual(e!.id,freeSurfHeightEvent(h));}
 assert.ok(AUDIO_EVENTS.some(e=>e.id==='ui:wave-height-confirm'),'the shared confirm sound stays');
});
