/** A spoken score uses the same two decimal places as the judges' display. */
export const SCORE_VOICE_PREFIX='score-voice:';
export const SCORE_PRECURSOR=SCORE_VOICE_PREFIX+'precursor';
export const SCORE_ENDING=SCORE_VOICE_PREFIX+'out-of-ten';
export const SCORE_VOICE_CATEGORY='Score announcer';
export const SCORE_VOICE_EVENTS=[
 {id:SCORE_PRECURSOR,name:'Wave Score · Precursor phrases',category:SCORE_VOICE_CATEGORY,playlist:true,variants:true,note:'One introductory phrase before each confirmed wave score. Add several recordings and shuffle them without immediate repeats. Optional: leave unassigned to read only the score.'},
 ...Array.from({length:11},(_,n)=>({id:SCORE_VOICE_PREFIX+n,name:`Wave Score · Number ${n}`,category:SCORE_VOICE_CATEGORY,note:n===0?'Record “zero” for scores such as 8.03 and 8.00.':'The spoken number '+n+'. Used when reading the confirmed wave score.'})),
 {id:SCORE_VOICE_PREFIX+'point',name:'Wave Score · Decimal point',category:SCORE_VOICE_CATEGORY,note:'Your recording of “point”: 6.73 reads “six point seven three”.'},
 {id:SCORE_ENDING,name:'Wave Score · Out of ten (optional)',category:SCORE_VOICE_CATEGORY,note:'Optional ending after the score. Assign a recording of the full phrase “out of ten”, or leave unassigned.'},
];
type Assignment={clip:string|null;volume:number;clips?:string[];shuffle?:boolean};
type Assignments=Record<string,Assignment>;
export function scoreNumberEvents(score:number):string[]{
 if(!Number.isFinite(score)||score<0||score>10)throw Error('Enter a wave score between 0 and 10.');
 const display=score.toFixed(2);
 return (display==='10.00'?['10']:[display[0],'point',display[2],display[3]]).map(n=>SCORE_VOICE_PREFIX+n);
}
export function missingScoreVoices(score:number,assignments:Assignments,resolve:(clip:string)=>string|undefined){
 return [...new Set(scoreNumberEvents(score))].filter(id=>{const a=assignments[id];return !a?.clip||a.volume<=0||!resolve(a.clip);});
}
export function scoreVoiceName(id:string){return SCORE_VOICE_EVENTS.find(e=>e.id===id)?.name??id;}
interface ScoreAnnouncerOptions {
 assignments:()=>Assignments;
 resolve:(clip:string)=>string|undefined;
 audio:()=>{context:AudioContext;destination:AudioNode}|undefined;
 ready?:()=>Promise<unknown>;
 level?:(id:string)=>number;
 onLevelsChanged?:(update:()=>void)=>()=>void;
 random?:()=>number;
 load?:(context:AudioContext,url:string)=>Promise<AudioBuffer>;
}
/** Skip only quiet file edges; preserve interior pauses and soft consonants. */
export function speechWindow(buffer:AudioBuffer){
 const full={offset:0,duration:buffer.duration};
 if(!buffer.length||!buffer.numberOfChannels)return full;
 const size=Math.max(1,Math.round(buffer.sampleRate*.005));
 const levels=new Float32Array(Math.ceil(buffer.length/size));
 let peak=0;
 for(let channel=0;channel<buffer.numberOfChannels;channel++){
  const data=buffer.getChannelData(channel);
  for(let i=0;i<levels.length;i++){
   const start=i*size,end=Math.min(start+size,data.length);let sum=0;
   for(let j=start;j<end;j++)sum+=data[j]*data[j];
   levels[i]=Math.max(levels[i],Math.sqrt(sum/(end-start)));peak=Math.max(peak,levels[i]);
  }
 }
 if(peak<.0001)return full;
 const threshold=Math.max(.0001,peak*.01);
 let first=0,last=levels.length-1;
 while(first<levels.length&&levels[first]<threshold)first++;
 while(last>first&&levels[last]<threshold)last--;
 const offset=Math.max(0,first*size/buffer.sampleRate-.015);
 const end=Math.min(buffer.duration,(last+1)*size/buffer.sampleRate+.025);
 return end>offset?{offset,duration:end-offset}:full;
}
/** Preload the entire sentence, then schedule it as one cancellable sequence. */
export function createScoreAnnouncer(options:ScoreAnnouncerOptions){
 let generation=0,busy=false,error='',disposed=false,lastIntro='',cursor=0,introKey='';
 let bag:string[]=[];
 const cache=new Map<string,Promise<AudioBuffer>>();
 const windows=new WeakMap<AudioBuffer,ReturnType<typeof speechWindow>>();
 const voices=new Set<{source:AudioBufferSourceNode;gain:GainNode;id:string}>();
 function stop(){generation++;busy=false;for(const v of voices){v.source.onended=null;try{v.source.stop();}catch{/* Already ended. */}v.source.disconnect();v.gain.disconnect();}voices.clear();}
 const unlisten=options.onLevelsChanged?.(()=>{
  for(const v of voices){const level=options.level?.(v.id)??1;if(level===0&&v.id!==SCORE_PRECURSOR&&v.id!==SCORE_ENDING){stop();break;}v.gain.gain.value=level;}
 });
 function chooseIntro(a:Assignment){
  const ids=[...new Set(a.clips??(a.clip?[a.clip]:[]))],key=JSON.stringify([ids,a.shuffle]);
  if(key!==introKey){introKey=key;bag=[];cursor=0;}
  if(!ids.length)return;
  let clip:string;
  if(a.shuffle){
   if(!bag.length){bag=[...ids];for(let i=bag.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor((options.random??Math.random)()*(i+1))));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag.length>1&&bag[0]===lastIntro)[bag[0],bag[1]]=[bag[1],bag[0]];}
   clip=bag.shift()!;
  }else clip=ids[cursor++%ids.length];
  lastIntro=clip;return clip;
 }
 async function play(score:number){
  stop();error='';if(disposed)return false;const token=generation;busy=true;
  try{
   await options.ready?.();if(token!==generation)return false;
   const assignments=options.assignments(),missing=missingScoreVoices(score,assignments,options.resolve);
   if(missing.length)throw Error('Assign audible clips for: '+missing.map(scoreVoiceName).join(', ')+'.');
   const audio=options.audio();if(!audio||audio.context.state!=='running')throw Error('Audio is not unlocked. Click or press a game control first.');
   const {context,destination}=audio;
   const sequence=scoreNumberEvents(score).map(id=>({id,clip:assignments[id].clip!}));
   const intro=assignments[SCORE_PRECURSOR];if(intro?.clip&&intro.volume>0){const clip=chooseIntro(intro);if(clip)sequence.unshift({id:SCORE_PRECURSOR,clip});}
   const ending=assignments[SCORE_ENDING];if(ending?.clip&&ending.volume>0)sequence.push({id:SCORE_ENDING,clip:ending.clip});
   const buffers=await Promise.all(sequence.map(async part=>{
    const url=options.resolve(part.clip);if(!url)throw Error('Missing uploaded clip for '+scoreVoiceName(part.id)+'.');
    let buffer=cache.get(url);if(!buffer){buffer=(options.load??(async(ctx,src)=>{const response=await fetch(src);if(!response.ok)throw Error('Could not load score recording.');return ctx.decodeAudioData(await response.arrayBuffer());}))(context,url);cache.set(url,buffer);void buffer.catch(()=>cache.delete(url));}return buffer;
   }));
   if(token!==generation||disposed)return false;
   if(context.state!=='running')throw Error('Score audio was interrupted.');
   let at=context.currentTime+.04;
   sequence.forEach((part,i)=>{
    const source=context.createBufferSource(),gain=context.createGain(),voice={source,gain,id:part.id};
    source.buffer=buffers[i];gain.gain.value=options.level?.(part.id)??assignments[part.id].volume;source.connect(gain);gain.connect(destination);voices.add(voice);
    source.onended=()=>{source.disconnect();gain.disconnect();voices.delete(voice);if(token===generation&&!voices.size)busy=false;};
    let window=windows.get(buffers[i]);if(!window){window=speechWindow(buffers[i]);windows.set(buffers[i],window);}
    source.start(at,window.offset,window.duration);at+=window.duration+.015;
   });return true;
  }catch(e){if(token===generation){stop();error=e instanceof Error?e.message:String(e);}return false;}
 }
 return {play,stop,get busy(){return busy;},get error(){return error;},dispose(){stop();disposed=true;cache.clear();unlisten?.();}};
}
