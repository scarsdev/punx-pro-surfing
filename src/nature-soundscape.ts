import {allocatedBuffer,assignmentFor,audioEventLevel,clipUrl,connectAllocatedSource,startAllocatedSource} from './audio-allocations';
import {gameAudioOut} from './game-audio-tape';

/** Nature mode: no music, just the ocean. Wind, the breaking wave's roar (hollow
 * inside the barrel, with the hiss of spit blowing past), crashes up and down
 * the reef and the odd gull. Wind, roar and crashes are synthesised from noise
 * unless a recording is assigned to their `nature:` event in Audio Settings;
 * gulls use the beach recordings. One audio context, one clock, no timers. */
export const NATURE_SEAGULLS=['/audio/beach/seagull-1.mp3','/audio/beach/seagull-2.mp3','/audio/beach/seagull-3.mp3'] as const;
export const NATURE_EVENTS={wind:'nature:wind',surf:'nature:surf',crash:'nature:crash'} as const;

export interface NatureInput {
 /** Nature mode is on and a ride scene is showing. */
 active:boolean;
 /** Paused, hidden tab or a menu over the game. */
 suspended:boolean;
 /** Rider speed (m/s): air rushing past the ears. */
 speed:number;
 airborne:boolean;
 /** 0-1: how deep under the lip (0 outside the barrel). */
 tube:number;
 /** 0-1: how close the breaking curl is. */
 curl:number;
 /** -1 (left) to 1 (right): where the curl is from the camera. */
 curlPan:number;
 /** Weather wind speed (m/s). */
 wind:number;
 /** The camera is the surfer's eyes: wind is right at the ears. */
 pov:boolean;
}

const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));

/** Seconds until the next distant crash: sets arrive in bunches, then lulls. */
export function natureCrashGap(random:()=>number=Math.random){
 const r=random();
 return r<.55?3.5+random()*4:r<.9?8+random()*6:15+random()*10;
}

/** Smooth value noise in [0,1] (deterministic for a seed): gusts and swells. */
export function smoothNoise(t:number,seed=0){
 const hash=(n:number)=>{const s=Math.sin(n*127.1+seed*311.7)*43758.5453;return s-Math.floor(s);};
 const i=Math.floor(t),f=t-i,u=f*f*(3-2*f);
 return hash(i)+(hash(i+1)-hash(i))*u;
}

/** Wind strength 0..~1.4: weather wind, gusting, plus air rushing past at speed.
 * The barrel shelters the rider from the wind (its own spit hiss takes over). */
export function natureWindLevel(input:Pick<NatureInput,'wind'|'speed'|'airborne'|'tube'|'pov'>,gust:number){
 const weather=clamp(input.wind/8,0,1.4),rush=clamp(input.speed/14,0,1.2);
 const ears=input.pov?1.35:1;
 return (.1+.32*weather*(.55+.45*clamp(gust))+(.22*rush+(input.airborne?.16:0))*ears)*(1-.45*clamp(input.tube));
}

/** The breaking wave's roar (0..1.2): a far wave murmurs, the curl at your back roars,
 * and inside the tube it is all around you. */
export function natureRoarLevel(curl:number,tube:number){
 return .07+.55*clamp(curl)+.5*clamp(tube);
}

function noiseBuffer(ctx:BaseAudioContext,kind:'pink'|'brown',seconds:number,seed:number){
 const length=Math.floor(ctx.sampleRate*seconds),fade=Math.floor(ctx.sampleRate*.3),buffer=ctx.createBuffer(2,length,ctx.sampleRate);
 const raw=new Float32Array(length+fade);
 let s=seed>>>0||1;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296*2-1;};
 for(let c=0;c<2;c++){
  const data=buffer.getChannelData(c);let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0,brown=0,peak=0;
  for(let i=0;i<raw.length;i++){
   const w=rnd();
   if(kind==='pink'){
    // Paul Kellet's refined pink filter.
    b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;
    raw[i]=b0+b1+b2+b3+b4+b5+b6+w*.5362;b6=w*.115926;
   }else{brown=(brown+.02*w)/1.02;raw[i]=brown;}
  }
  // Seamless loop: the head crossfades from the sample after the end, so the
  // last sample runs straight into the first.
  for(let i=0;i<length;i++){const k=i<fade?i/fade:1;data[i]=raw[i]*k+(k<1?raw[length+i]*(1-k):0);peak=Math.max(peak,Math.abs(data[i]));}
  const gain=.9/(peak||1);for(let i=0;i<length;i++)data[i]*=gain;
 }
 return buffer;
}

/** A short, dense stereo tail: open ocean air, plus the hollow ring of the tube. */
function impulse(ctx:BaseAudioContext,seconds:number,decay:number){
 const length=Math.floor(ctx.sampleRate*seconds),buffer=ctx.createBuffer(2,length,ctx.sampleRate);
 let s=0x9e3779b9;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296*2-1;};
 for(let c=0;c<2;c++){const d=buffer.getChannelData(c);for(let i=0;i<length;i++)d[i]=rnd()*Math.pow(1-i/length,decay);}
 return buffer;
}

export function createNatureSoundscape(options:{random?:()=>number}={}){
 const random=options.random??Math.random;
 let ctx:AudioContext|undefined,master:GainNode|undefined,disposed=false,unlocked=false,blocked=false,error='';
 let loading:Promise<void>|undefined,transition:Promise<void>|undefined;
 let input:NatureInput={active:false,suspended:true,speed:0,airborne:false,tube:0,curl:0,curlPan:0,wind:0,pov:false};
 let volume=.8,muted=false,clock=0,lastParams=-1,nextCrashAt:number|undefined,crashes=0,calls=0,lastLevels={wind:0,roar:0,mist:0};
 let pink:AudioBuffer|undefined,brown:AudioBuffer|undefined,gulls:AudioBuffer[]=[],recordings:{wind?:AudioBuffer;surf?:AudioBuffer;crash?:AudioBuffer}={};
 // Continuous layers.
 let windGain:GainNode,windBand:BiquadFilterNode,whistleGain:GainNode,whistleBand:BiquadFilterNode,rumbleGain:GainNode;
 let roarGain:GainNode,roarLow:BiquadFilterNode,roarHollow:BiquadFilterNode,roarPan:StereoPannerNode,roarSend:GainNode,fizzGain:GainNode;
 let mistGain:GainNode,swellGain:GainNode,dry:GainNode,reverb:ConvolverNode,reverbIn:GainNode;
 const loops:AudioBufferSourceNode[]=[];
 const voices=new Set<AudioScheduledSourceNode>();
 const held=()=>!input.active||input.suspended||muted||volume===0;

 function loop(buffer:AudioBuffer,destination:AudioNode,rate=1){
  const source=ctx!.createBufferSource();source.buffer=buffer;source.loop=true;source.playbackRate.value=rate;
  connectAllocatedSource(ctx!,source,destination);startAllocatedSource(ctx!,source,0,random()*buffer.duration);loops.push(source);return source;
 }
 function build(){
  const c=ctx!;
  master=c.createGain();master.gain.value=0;
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=8;limiter.ratio.value=4;limiter.attack.value=.01;limiter.release.value=.3;
  master.connect(limiter);limiter.connect(gameAudioOut(c));
  dry=c.createGain();dry.connect(master);
  reverb=c.createConvolver();reverb.buffer=impulse(c,2.6,2.4);reverbIn=c.createGain();reverbIn.gain.value=.5;reverbIn.connect(reverb);reverb.connect(master);
  const gain=(value:number,to:AudioNode=dry)=>{const g=c.createGain();g.gain.value=value;g.connect(to);return g;};
  const filter=(type:BiquadFilterType,frequency:number,q:number,to:AudioNode)=>{const f=c.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.Q.value=q;f.connect(to);return f;};
  // Wind: a breathy band of pink noise, a faint whistle in the gusts, and
  // low buffeting as air rushes past the ears.
  windGain=gain(0);whistleGain=gain(0);rumbleGain=gain(0);
  if(recordings.wind)loop(recordings.wind,windGain);
  else{windBand=filter('bandpass',650,.7,windGain);loop(pink!,windBand,.9);}
  whistleBand=filter('bandpass',1250,9,whistleGain);loop(pink!,whistleBand,1.07);
  loop(brown!,filter('lowpass',140,.7,rumbleGain),1.3);
  // The breaking wave: deep roar and whitewater fizz, panned toward the curl.
  // A resonant low band makes it hollow inside the tube.
  roarPan=c.createStereoPanner();roarPan.connect(dry);roarSend=gain(.12,reverbIn);roarPan.connect(roarSend);
  roarGain=gain(0,roarPan);fizzGain=gain(0,roarPan);
  roarHollow=filter('peaking',210,2.2,roarGain);roarHollow.gain.value=0;
  roarLow=filter('lowpass',420,.6,roarHollow);
  loop(recordings.surf??pink!,roarLow,recordings.surf?1:.85);
  loop(brown!,roarLow,.9);
  loop(pink!,filter('highpass',1600,.5,filter('lowpass',7500,.5,fizzGain)),.8);
  // Spit: fine mist hissing past inside the barrel.
  mistGain=gain(0);loop(pink!,filter('highpass',4800,.6,mistGain),1.18);
  // Ocean presence: water lapping and distant surf, rising and falling with the swell.
  swellGain=gain(0);loop(brown!,filter('lowpass',520,.5,swellGain),.6);
 }
 function setParams(){
  if(!ctx||!master)return;
  const now=ctx.currentTime,k=(p:AudioParam,v:number,tau=.12)=>p.setTargetAtTime(v,now,tau);
  k(master.gain,held()?0:volume,held()?.25:.6);
  const gust=smoothNoise(clock*.16,1)*.7+smoothNoise(clock*.55,2)*.3,flutter=smoothNoise(clock*2.3,3);
  const windLevel=natureWindLevel(input,gust)*audioEventLevel(NATURE_EVENTS.wind);
  k(windGain.gain,windLevel*(.82+.18*flutter)*.55,.15);
  if(windBand)k(windBand.frequency,420+520*gust+180*clamp(input.speed/14),.3);
  k(whistleGain.gain,windLevel*Math.max(0,gust-.55)*.18,.4);
  k(whistleBand.frequency,1050+420*gust,.5);
  const rush=clamp(input.speed/14)*(input.pov?1:.55)+(input.airborne?.35:0);
  k(rumbleGain.gain,(.05+.4*rush)*(.7+.3*flutter)*(1-.5*clamp(input.tube))*audioEventLevel(NATURE_EVENTS.wind),.1);
  const roar=natureRoarLevel(input.curl,input.tube)*(.85+.15*smoothNoise(clock*1.7,4))*audioEventLevel(NATURE_EVENTS.surf),tube=clamp(input.tube);
  k(roarGain.gain,roar*.85,.2);
  k(roarLow.frequency,380+1300*clamp(input.curl)+900*tube,.25);
  k(roarHollow.gain,9*tube,.25);
  k(roarPan.pan,clamp(input.curlPan,-1,1)*.65*(1-tube),.25);
  k(roarSend.gain,.12+.45*tube,.3);
  k(fizzGain.gain,(.03+.16*clamp(input.curl)+.22*tube)*audioEventLevel(NATURE_EVENTS.surf),.2);
  const mist=tube*(.6+.4*smoothNoise(clock*3.1,5));
  k(mistGain.gain,.32*mist,.12);
  // Sets roll through: a slow swell of ocean noise under everything.
  k(swellGain.gain,(.1+.08*smoothNoise(clock*.11,6))*(1-.6*tube),.6);
  lastLevels={wind:windLevel,roar,mist};
 }
 function syncContext(){
  if(!ctx||disposed||!unlocked||blocked||transition)return;
  // Fade out before suspending so leaving nature mode never clicks.
  const suspend=held()&&(master?.gain.value??0)<.01;
  if(suspend?ctx.state!=='running':ctx.state==='running')return;
  transition=(suspend?ctx.suspend():ctx.resume()).catch(e=>{if(!disposed){blocked=true;error=String(e);}})
   .finally(()=>{transition=undefined;if(!disposed)syncContext();});
 }
 function track(source:AudioScheduledSourceNode,...nodes:AudioNode[]){
  voices.add(source);
  source.onended=()=>{voices.delete(source);source.disconnect();nodes.forEach(n=>n.disconnect());};
 }
 /** A wave breaking: the swell drawing up, the lip's impact and the wash of whitewater.
  * strength 0-1; pan -1..1; distance 0 (on you) to 1 (far down the reef or the beach). */
 function crash(strength=.7,pan=0,distance=.8){
  if(!ctx||!master||!brown||!pink||held()||ctx.state!=='running')return false;
  const c=ctx,at=c.currentTime+.03,near=1-clamp(distance),peak=clamp(strength)*(.18+.82*near*near)*audioEventLevel(NATURE_EVENTS.crash);
  const draw=.5+.7*random(),panner=c.createStereoPanner();panner.pan.value=clamp(pan,-1,1);panner.connect(dry);
  const send=c.createGain();send.gain.value=.25+.35*clamp(distance);panner.connect(send);send.connect(reverbIn);
  const body=c.createBufferSource(),low=c.createBiquadFilter(),level=c.createGain();
  if(recordings.crash){
   body.buffer=recordings.crash;low.type='lowpass';low.frequency.value=900+9000*near;
   level.gain.value=peak*1.4;low.connect(level);level.connect(panner);
   connectAllocatedSource(c,body,low);startAllocatedSource(c,body,at);track(body,low,level,panner,send);crashes++;return true;
  }
  body.buffer=pink;body.playbackRate.value=.8+.3*random();low.type='lowpass';low.Q.value=.7;
  const floor=140+260*near,bright=500+2600*near*clamp(strength);
  low.frequency.setValueAtTime(floor*.7,at);low.frequency.linearRampToValueAtTime(floor*1.3,at+draw);
  low.frequency.exponentialRampToValueAtTime(bright,at+draw+.05);low.frequency.exponentialRampToValueAtTime(floor,at+draw+3.8);
  level.gain.setValueAtTime(0,at);level.gain.linearRampToValueAtTime(peak*.22,at+draw);
  level.gain.linearRampToValueAtTime(peak,at+draw+.05);level.gain.setTargetAtTime(peak*.4,at+draw+.12,.45);level.gain.setTargetAtTime(0,at+draw+1.3,1.2);
  body.connect(low);low.connect(level);level.connect(panner);
  body.start(at,random()*(pink.duration-8));body.stop(at+draw+7);track(body,low,level);
  // Whitewater fizz: the hiss of foam that follows the impact.
  const fizz=c.createBufferSource(),band=c.createBiquadFilter(),fizzLevel=c.createGain();
  fizz.buffer=pink;band.type='bandpass';band.frequency.value=2200+1800*near;band.Q.value=.45;
  fizzLevel.gain.setValueAtTime(0,at+draw);fizzLevel.gain.linearRampToValueAtTime(peak*.32,at+draw+.15);fizzLevel.gain.setTargetAtTime(0,at+draw+.6,1.4);
  fizz.connect(band);band.connect(fizzLevel);fizzLevel.connect(panner);fizz.start(at+draw,random()*(pink.duration-8));fizz.stop(at+draw+7);track(fizz,band,fizzLevel,panner,send);
  // A heavy lip landing close by thumps in the chest.
  if(near>.55&&strength>.5){
   const thump=c.createOscillator(),thumpLevel=c.createGain();thump.type='sine';
   thump.frequency.setValueAtTime(62,at+draw);thump.frequency.exponentialRampToValueAtTime(34,at+draw+.5);
   thumpLevel.gain.setValueAtTime(0,at+draw);thumpLevel.gain.linearRampToValueAtTime(peak*.55,at+draw+.02);thumpLevel.gain.setTargetAtTime(0,at+draw+.05,.22);
   thump.connect(thumpLevel);thumpLevel.connect(panner);thump.start(at+draw);thump.stop(at+draw+1.6);track(thump,thumpLevel);
  }
  crashes++;return true;
 }
 /** A gull's call from where the bird is (-1..1 pan; 0 overhead .. 1 far away).
  * Gulls often call two or three times in a row. */
 function gull(pan=0,distance=.4){
  if(!ctx||!master||gulls.length!==NATURE_SEAGULLS.length||held()||ctx.state!=='running')return false;
  const c=ctx,repeats=random()<.45?1:random()<.7?2:3,pitch=.9+.2*random(),level=clamp(1-clamp(distance)*.8)*.9;
  const panner=c.createStereoPanner();panner.pan.value=clamp(pan,-1,1);panner.connect(dry);
  const send=c.createGain();send.gain.value=.15+.35*clamp(distance);panner.connect(send);send.connect(reverbIn);
  const index=Math.floor(random()*gulls.length);let at=c.currentTime+.02,remaining=repeats;
  for(let i=0;i<repeats;i++){
   const source=c.createBufferSource(),gain=c.createGain();source.buffer=gulls[(index+(i&&random()<.4?1:0))%gulls.length];
   source.playbackRate.value=pitch*(1+(random()-.5)*.05);gain.gain.value=level*(i?.8:1);
   connectAllocatedSource(c,source,gain);gain.connect(panner);startAllocatedSource(c,source,at);
   if(--remaining===0)track(source,gain,panner,send);else track(source,gain);
   at+=source.buffer!.duration/source.playbackRate.value+.12+.3*random();
  }
  calls++;return true;
 }
 async function recording(id:string){
  const clip=assignmentFor(id)?.clip;const url=clip?clipUrl(clip):undefined;
  if(!url)return undefined;
  try{return await allocatedBuffer(ctx!,url,id);}catch{return undefined;}
 }
 function unlock(){
  if(disposed)return Promise.resolve();
  if(loading)return loading;
  loading=(async()=>{
   try{
    ctx??=new AudioContext();
    // Resume within the gesture's call stack, before any fetch or await.
    const resumed=ctx.resume();
    if(!pink){pink=noiseBuffer(ctx,'pink',9,0x51ed);brown=noiseBuffer(ctx,'brown',14,0xb10e);}
    await resumed;if(disposed)return;unlocked=true;blocked=false;error='';
    if(!master){
     const [wind,surf,crashClip]=await Promise.all([recording(NATURE_EVENTS.wind),recording(NATURE_EVENTS.surf),recording(NATURE_EVENTS.crash)]);
     if(disposed)return;recordings={wind,surf,crash:crashClip};build();
    }
    if(gulls.length!==NATURE_SEAGULLS.length){const decoded=await Promise.all(NATURE_SEAGULLS.map(url=>allocatedBuffer(ctx!,url)));if(disposed)return;gulls=decoded;}
    nextCrashAt??=ctx.currentTime+2+random()*3;
    setParams();syncContext();
   }catch(e){if(!disposed){blocked=true;error=e instanceof Error?e.message:String(e);}}
  })().finally(()=>{loading=undefined;});
  return loading;
 }
 return {
  unlock,crash,gull,
  update(next:NatureInput,dt:number){
   if(disposed)return;input=next;
   if(!held())clock+=clamp(dt,0,.1);
   if(!ctx||!master)return;
   // Parameter ramps are smoothed on the audio clock; 20 updates a second is plenty.
   if(Math.abs(clock-lastParams)>=.05||held()!==(master.gain.value<.01)){lastParams=clock;setParams();}
   syncContext();
   if(!held()&&ctx.state==='running'&&nextCrashAt!==undefined&&ctx.currentTime>=nextCrashAt){
    // Other waves of the set, breaking down the reef or on the beach behind.
    crash(.45+.5*random(),random()*1.6-.8,.55+.4*random());
    nextCrashAt=ctx.currentTime+natureCrashGap(random);
   }
  },
  setVolume(value:number){volume=Number.isFinite(value)?clamp(value):.8;setParams();syncContext();},
  setMuted(value:boolean){muted=value;setParams();syncContext();},
  get volume(){return volume;},get muted(){return muted;},
  get status(){return {ready:!!master&&gulls.length===NATURE_SEAGULLS.length,unlocked,running:ctx?.state==='running'&&!held(),
   crashes,calls,voices:voices.size,levels:lastLevels,recordings:Object.entries(recordings).filter(([,b])=>!!b).map(([k])=>k),error};},
  dispose(){
   if(disposed)return;disposed=true;
   for(const v of [...loops,...voices]){v.onended=null;try{v.stop();}catch{/* never started */}v.disconnect();}
   loops.length=0;voices.clear();master?.disconnect();if(ctx)void ctx.close();
  },
 };
}
export type NatureSoundscape=ReturnType<typeof createNatureSoundscape>;
