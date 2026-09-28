import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviousWaveScore,SCORE_ARRIVAL_DELAY,SCORE_COUNT_SECONDS} from './previous-wave-score';
import {createWaveCloseout,handoffWaveCloseout,FADE_OUT_SECONDS,FADE_IN_SECONDS} from './wave-closeout';
import {createScoreAnnouncer,scoreNumberEvents,SCORE_VOICE_PREFIX as P,SCORE_PRECURSOR,SCORE_ENDING} from './score-announcer';
class Gain{gain={value:1};connect(){}disconnect(){}}
class Source{buffer:any;onended:(()=>void)|null=null;at=-1;offset=0;duration=0;stopped=false;connect(){}disconnect(){}start(at:number,offset=0,duration=this.buffer.duration){this.at=at;this.offset=offset;this.duration=duration;}stop(){this.stopped=true;}}
class Context{state='running';currentTime=10;destination={};sources:Source[]=[];createGain(){return new Gain();}createBufferSource(){const source=new Source();this.sources.push(source);return source;}}
function setup(overrides:Record<string,unknown>={}){
 const context=new Context(),assignments=Object.fromEntries(['0','1','2','3','4','5','6','7','8','9','10','point'].map(n=>[P+n,{clip:n,volume:1}])) as Record<string,{clip:string|null;volume:number;clips?:string[];shuffle?:boolean}>;
 const announcer=createScoreAnnouncer({assignments:()=>assignments,resolve:clip=>clip,audio:()=>({context:context as unknown as AudioContext,destination:context.destination as AudioNode}),load:async(_ctx,url)=>({duration:.5,url} as unknown as AudioBuffer),random:()=>.2,...overrides});
 return {context,assignments,announcer};
}
test('reads exact displayed decimals, including zero and perfect ten',()=>{
 assert.deepEqual(scoreNumberEvents(6.73),['6','point','7','3'].map(n=>P+n));
 assert.deepEqual(scoreNumberEvents(8.03),['8','point','0','3'].map(n=>P+n));
 assert.deepEqual(scoreNumberEvents(8),['8','point','0','0'].map(n=>P+n));
 assert.deepEqual(scoreNumberEvents(9.999),[P+'10']);
 for(const value of [NaN,Infinity,-1,10.1])assert.throws(()=>scoreNumberEvents(value));
});
test('one complete sentence, correctly ordered with no overlapping clips',async()=>{
 const {announcer,assignments,context}=setup();assignments[SCORE_PRECURSOR]={clip:'intro',volume:.6};assignments[SCORE_ENDING]={clip:'ending',volume:.8};
 assert(await announcer.play(6.73));assert(announcer.busy);
 assert.deepEqual(context.sources.map(s=>s.buffer.url),['intro','6','point','7','3','ending']);
 for(let i=1;i<context.sources.length;i++)assert(context.sources[i].at>=context.sources[i-1].at+.5);
 context.sources.forEach(s=>s.onended?.());assert(!announcer.busy);announcer.dispose();
});
test('optional phrases can be omitted; missing or muted digits never read a partial score',async()=>{
 const {announcer,assignments,context}=setup();assert(await announcer.play(6.73));assert.equal(context.sources.length,4);
 const before=context.sources.length;delete assignments[P+'7'];assert.equal(await announcer.play(6.73),false);assert.equal(context.sources.length,before);assert.match(announcer.error,/Number 7/);
 assignments[P+'7']={clip:'7',volume:0};assert.equal(await announcer.play(6.73),false);assert.equal(context.sources.length,before);announcer.dispose();
});
test('random intros use all variants and avoid adjacent repeats across bags',async()=>{
 const {announcer,assignments,context}=setup();assignments[SCORE_PRECURSOR]={clip:'a',clips:['a','b','c'],shuffle:true,volume:1};
 const intros:string[]=[];for(let i=0;i<12;i++){await announcer.play(6.73);intros.push(context.sources.at(-5)!.buffer.url);}
 for(let i=1;i<intros.length;i++)assert.notEqual(intros[i],intros[i-1]);
 for(let i=0;i<intros.length;i+=3)assert.equal(new Set(intros.slice(i,i+3)).size,3);announcer.dispose();
});
test('ordered intros advance one phrase per wave',async()=>{
 const {announcer,assignments,context}=setup();assignments[SCORE_PRECURSOR]={clip:'a',clips:['a','b'],shuffle:false,volume:1};
 const intros:string[]=[];for(let i=0;i<3;i++){await announcer.play(6.73);intros.push(context.sources.at(-5)!.buffer.url);}assert.deepEqual(intros,['a','b','a']);announcer.dispose();
});
test('stop cancels already scheduled speech and slow loads cannot resurrect it',async()=>{
 const {announcer,context}=setup();await announcer.play(6.73);announcer.stop();assert(context.sources.every(s=>s.stopped));assert(!announcer.busy);announcer.dispose();
 let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve),slow=setup({load:async()=>{await gate;return {duration:.5};}});
 const result=slow.announcer.play(6.73);await Promise.resolve();slow.announcer.stop();release();assert.equal(await result,false);assert.equal(slow.context.sources.length,0);slow.announcer.dispose();
});
test('decode failures start no partial sentence and a later attempt can retry',async()=>{
 let fail=true;const {announcer,context}=setup({load:async(_ctx:AudioContext,url:string)=>{if(url==='7'&&fail)throw Error('decode failed');return {duration:.5,url};}});
 assert.equal(await announcer.play(6.73),false);assert.equal(context.sources.length,0);fail=false;assert(await announcer.play(6.73));announcer.dispose();
});

test('a wiped-out wave is read once during the next paddle-in, as the displayed score starts counting in',async()=>{
 const {announcer,context}=setup(),cut=createWaveCloseout(),result=createPreviousWaveScore();
 result.start(6.73);cut.start('wipeout');
 cut.step(FADE_OUT_SECONDS+.01);result.step(5,cut.departing,cut.opacity>0,false);
 assert.equal(result.takeAnnouncement(),null);assert.equal(context.sources.length,0);
 assert(handoffWaveCloseout(cut,()=>{}));result.step(1,cut.departing,cut.opacity>0,false);
 assert.equal(result.takeAnnouncement(),null);
 cut.step(FADE_IN_SECONDS);result.step(SCORE_ARRIVAL_DELAY,false,false,false);
 const score=result.takeAnnouncement();assert.equal(result.sample().phase,'revealing');assert.equal(result.sample().value,0);assert.equal(score,6.73);
 assert(await announcer.play(score!));assert.deepEqual(context.sources.map(s=>s.buffer.url),['6','point','7','3']);
 for(let i=0;i<120;i++){result.step(1/60,false,false,false);assert.equal(result.takeAnnouncement(),null);}
 assert.equal(context.sources.length,4);announcer.dispose();
});

function paddedVoice(){
 const samples=new Float32Array(1000);
 samples.fill(.1,200,700);samples.fill(.002,180,200);samples.fill(.002,700,720);
 return {duration:1,length:1000,sampleRate:1000,numberOfChannels:2,getChannelData:(channel:number)=>channel===1?samples:new Float32Array(1000)} as AudioBuffer;
}
test('number delivery removes file-edge silence, retains quiet consonants and uses short non-overlapping gaps',async()=>{
 const buffer=paddedVoice(),before=buffer.getChannelData(1).slice();
 const {announcer,context}=setup({load:async()=>buffer});assert(await announcer.play(6.73));
 for(const source of context.sources){
  assert(source.offset>=.15&&source.offset<=.18,'leading silence removed without cutting quiet onset');
  assert(source.offset+source.duration>=.72&&source.offset+source.duration<=.76,'quiet ending retained');
 }
 for(let i=1;i<context.sources.length;i++){
  const previous=context.sources[i-1],gap=context.sources[i].at-previous.at-previous.duration;
  assert(gap>=0&&gap<=.02,'at most 20ms between trimmed clips');
 }
 assert.deepEqual(buffer.getChannelData(1),before,'uploaded samples stay unchanged');announcer.dispose();
});
test('fully silent recordings remain finite and do not produce invalid scheduling',async()=>{
 const buffer={duration:.5,length:500,sampleRate:1000,numberOfChannels:1,getChannelData:()=>new Float32Array(500)} as unknown as AudioBuffer;
 const {announcer,context}=setup({load:async()=>buffer});assert(await announcer.play(6.73));
 for(const source of context.sources){assert.equal(source.offset,0);assert.equal(source.duration,.5);assert(Number.isFinite(source.at));}announcer.dispose();
});
