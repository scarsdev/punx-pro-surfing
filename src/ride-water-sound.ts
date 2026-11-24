import {allocatedBuffer,assignmentFor,audioEventLevel,clipUrl,connectAllocatedSource,startAllocatedSource} from './audio-allocations';
import {gameAudioOut} from './game-audio-tape';
import {smoothNoise} from './nature-soundscape';

/** The board on the water, made from the ride's own numbers (a trial, Nov 24 2026: the idea of sound synthesised from
 * the same data that drives the motion, so it can never drift from the picture). Three layers of filtered noise, no
 * recordings: the hull planing (louder and brighter with speed, gone the moment he leaves the water), the rail
 * cutting in (with the bank of a carve, and a slash as he goes rail to rail), and the slap of a landing (with the
 * height he fell from). It sits under the recorded move sounds and the music, in every mode; `?ridesound=off`
 * silences it and `?ridesound=150` sets its level in percent. One audio context, no timers. */
export interface RideWaterInput {
 /** A ride is on screen and its sound may play. */
 active:boolean;
 /** Paused, a hidden tab, a replay or a menu over the game. */
 suspended:boolean;
 /** Board speed (m/s). */
 speed:number;
 /** Signed bank of the board (rad): the rail he is on. */
 bank:number;
 /** The board is on the water (not in the air, not paddling, not wiped out). */
 grounded:boolean;
 /** 0-1: how deep under the lip. */
 tube:number;
 /** Height above the water while in the air (m). */
 airHeight:number;
 /** The ride's count of landed airs: a rise is a landing. */
 landings:number;
 /** -1 (left) to 1 (right): where the rider is on screen. */
 pan:number;
 /** Metres from the lens to the rider. */
 distance:number;
}

const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const smooth=(v:number)=>{const k=clamp(v);return k*k*(3-2*k);};
/** Speeds (m/s) the planing hiss runs over (trim at Lowers measured 15.5, a cutback scrubs to 7), and the bank (rad) a rail's cut runs over. */
export const RIDE_WATER={speed:[2,20] as const,bank:[.16,.75] as const,slash:5,level:.2};

/** The hull's hiss, 0-1: nothing while he is slow or in the air, full at racing speed. */
export function planeLevel(speed:number,grounded:boolean){
 return grounded?Math.pow(clamp((speed-RIDE_WATER.speed[0])/(RIDE_WATER.speed[1]-RIDE_WATER.speed[0])),1.4):0;
}
/** Its pitch (Hz): the hiss brightens as the board runs faster. */
export function planeTone(speed:number){return 320+480*clamp(speed/RIDE_WATER.speed[1]);}
/** The rail's load, 0-1, from the bank alone (trim is silent). */
export function railLoad(bank:number){return smooth((Math.abs(bank)-RIDE_WATER.bank[0])/(RIDE_WATER.bank[1]-RIDE_WATER.bank[0]));}
/** The rail cutting in, 0-1.3: its load at speed, plus a slash while the bank is changing fast (rail to rail). */
export function carveLevel(bank:number,bankRate:number,speed:number,grounded:boolean){
 if(!grounded)return 0;
 // (A carve scrubs speed, 15.5 to 7 m/s in a Lowers cutback, so the rail is at full voice from 6 m/s: measured
 // Nov 24, the first cut played 3 dB under trim.)
 const pace=smooth((speed-1)/5);
 return pace*(railLoad(bank)+.3*clamp(Math.abs(bankRate)/RIDE_WATER.slash));
}
/** A landing's slap, 0-1: a small hop is a pat, a big air cracks. */
export function landingSlap(height:number,speed:number){return clamp(.28+.5*clamp(height/2.5)+.22*clamp(speed/12));}
/** How much of it reaches a lens `distance` metres away (0.4-1: a far lens still hears the board, as on a broadcast). */
export function lensShare(distance:number){return .4+.6*Math.exp(-Math.max(0,distance-4)/30);}
/** Its two loops' slots in Audio Settings: a recording assigned there replaces the built-in noise for that layer, and
 * is driven by the ride in the same way. */
export const RIDE_WATER_EVENTS={wake:'ride:wake',rail:'ride:rail'} as const;
/** A wake recording's playback speed, by board speed (m/s): a touch lower when slow, higher when racing. */
export function wakeRate(speed:number){return .88+.24*clamp(speed/RIDE_WATER.speed[1]);}
/** The lip moves' spray (createRideWaterSound().spray): which button threw it. */
export type LipSpray='square'|'triangle';
/** Each one's shape: the fan's sweep (Hz, over `rise` s) and length (s), the hit's weight, the rain's length (s). */
export const LIP_SPRAY:Readonly<Record<LipSpray,{level:number;from:number;to:number;rise:number;fan:number;hit:number;thump:number;rain:number}>>={
 square:{level:2.2,from:500,to:1900,rise:.09,fan:.45,hit:1.1,thump:420,rain:.5},
 triangle:{level:3.4,from:900,to:3000,rise:.06,fan:.7,hit:.6,thump:650,rain:.8},
};
/** `?ridesound=`: off / 0 silences it, a number is its level in percent (default 100, at most 300). */
export function rideWaterLevel(value:string|null){
 if(value===null||value==='')return 1;
 if(value==='off')return 0;
 const n=Number(value);return Number.isFinite(n)?clamp(n/100,0,3):1;
}

function pinkNoise(ctx:BaseAudioContext,seconds:number,seed:number){
 const length=Math.floor(ctx.sampleRate*seconds),fade=Math.floor(ctx.sampleRate*.25),buffer=ctx.createBuffer(2,length,ctx.sampleRate);
 let s=seed>>>0||1;const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296*2-1;};
 for(let c=0;c<2;c++){
  const data=buffer.getChannelData(c),raw=new Float32Array(length+fade);let b0=0,b1=0,b2=0,peak=0;
  // Paul Kellet's economy pink filter.
  for(let i=0;i<raw.length;i++){const w=rnd();b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;raw[i]=b0+b1+b2+w*.1848;}
  // Seamless loop: the head crossfades from the samples after the end.
  for(let i=0;i<length;i++){const k=i<fade?i/fade:1;data[i]=raw[i]*k+(k<1?raw[length+i]*(1-k):0);peak=Math.max(peak,Math.abs(data[i]));}
  const gain=.9/(peak||1);for(let i=0;i<length;i++)data[i]*=gain;
 }
 return buffer;
}

export function createRideWaterSound(options:{level?:number;random?:()=>number}={}){
 const random=options.random??Math.random;
 let level=clamp(options.level??1,0,3),muted=false,disposed=false,error='';
 let ctx:AudioContext|undefined,master:GainNode|undefined,noise:AudioBuffer|undefined;
 let meter:AnalyserNode|undefined,meterData:Float32Array<ArrayBuffer>|undefined;
 let gurgleGain:GainNode,gurgleBand:BiquadFilterNode;
 let recordings:{wake?:AudioBuffer;rail?:AudioBuffer}={},wakeLoop:AudioBufferSourceNode|undefined,wakeTone:BiquadFilterNode|undefined,railLoop:AudioBufferSourceNode|undefined;
 let planeGain:GainNode,planeBand:BiquadFilterNode,bodyGain:GainNode,carveGain:GainNode,carveTop:BiquadFilterNode,pan:StereoPannerNode;
 let input:RideWaterInput={active:false,suspended:true,speed:0,bank:0,grounded:false,tube:0,airHeight:0,landings:0,pan:0,distance:20};
 let loading:Promise<void>|undefined;
 let lastBank=0,bankRate=0,landings=-1,peakHeight=0,lastParams=0,clock=0,slaps=0,sprays=0,last={plane:0,carve:0,slap:0};
 const loops:AudioBufferSourceNode[]=[];
 const held=()=>!input.active||input.suspended||muted||level===0;

 function build(){
  const c=ctx!;noise=pinkNoise(c,7,0x5eaf00d);
  master=c.createGain();master.gain.value=0;
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-14;limiter.knee.value=10;limiter.ratio.value=4;limiter.attack.value=.005;limiter.release.value=.2;
  master.connect(limiter);limiter.connect(gameAudioOut(c));
  // What it puts out, for tuning its level against the recorded sounds (status.db).
  meter=c.createAnalyser();meter.fftSize=4096;meterData=new Float32Array(meter.fftSize);limiter.connect(meter);
  pan=c.createStereoPanner();pan.connect(master);
  const gain=()=>{const g=c.createGain();g.gain.value=0;g.connect(pan);return g;};
  const filter=(type:BiquadFilterType,frequency:number,q:number,to:AudioNode)=>{const f=c.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.Q.value=q;f.connect(to);return f;};
  const loop=(to:AudioNode,rate:number)=>{const s=c.createBufferSource();s.buffer=noise!;s.loop=true;s.playbackRate.value=rate;s.connect(to);s.start(0,random()*noise!.duration);loops.push(s);};
  const play=(buffer:AudioBuffer,to:AudioNode)=>{const s=c.createBufferSource();s.buffer=buffer;s.loop=true;connectAllocatedSource(c,s,to);startAllocatedSource(c,s,0,random()*buffer.duration);loops.push(s);return s;};
  planeGain=gain();bodyGain=gain();gurgleGain=gain();carveGain=gain();
  planeBand=filter('bandpass',600,.35,filter('lowpass',1300,.5,planeGain));gurgleBand=filter('bandpass',450,5,gurgleGain);
  if(recordings.wake){
   // A real wake (Audio Settings, RIDE_WATER_EVENTS.wake), opened up and sped a little by the board's speed.
   wakeTone=filter('lowpass',4000,.5,planeGain);wakeLoop=play(recordings.wake,wakeTone);
  }else{
   // Built in: the hull planing as a low band of noise, the rush of water under the board, and the wake's gurgle
   // (a narrow band wandering through the low mids, the sound of water folding over itself).
   loop(planeBand,.8);loop(filter('lowpass',300,.6,bodyGain),.55);loop(gurgleBand,.7);
  }
  // The rail cutting in: a recording (RIDE_WATER_EVENTS.rail), or more of the same water pushed harder.
  carveTop=filter('lowpass',1500,.6,carveGain);
  if(recordings.rail)railLoop=play(recordings.rail,carveTop);else loop(filter('highpass',260,.5,carveTop),.9);
 }
 function setParams(){
  if(!ctx||!master)return;
  const now=ctx.currentTime,k=(p:AudioParam,v:number,tau:number)=>p.setTargetAtTime(v,now,tau);
  const quiet=held();
  k(master.gain,quiet?0:level*RIDE_WATER.level*lensShare(input.distance),quiet?.08:.12);
  const plane=planeLevel(input.speed,input.grounded),carve=carveLevel(input.bank,bankRate,input.speed,input.grounded),tube=clamp(input.tube);
  // A wake, not a hiss (the player, Nov 24: "too scratchy rather than like a water wake"): everything under ~1.5 kHz,
  // and it only swells slowly. Fast flutter on bright noise is what scratched.
  const swell=.8+.2*smoothNoise(clock*1.6,11),surge=.75+.25*smoothNoise(clock*2.4,13),pace=clamp(input.speed/RIDE_WATER.speed[1]);
  const wakeLevel=audioEventLevel(RIDE_WATER_EVENTS.wake),railLevel=audioEventLevel(RIDE_WATER_EVENTS.rail);
  if(wakeLoop&&wakeTone){
   // The recording carries the character; the ride sets how loud, how open and how fast it runs.
   k(planeGain.gain,plane*1.6*(1+.25*tube)*(.9+.1*swell)*wakeLevel,.12);k(wakeTone.frequency,1400+7000*pace,.25);k(wakeLoop.playbackRate,wakeRate(input.speed),.3);
  }else{
   k(planeGain.gain,plane*.55*(1+.25*tube)*swell*wakeLevel,.12);k(planeBand.frequency,planeTone(input.speed),.25);
   k(bodyGain.gain,plane*.9*(.85+.15*smoothNoise(clock*.9,14))*wakeLevel,.12);
   k(gurgleGain.gain,plane*.5*(.5+.5*smoothNoise(clock*3.1,15))*wakeLevel,.1);k(gurgleBand.frequency,300+420*smoothNoise(clock*4.3,16)+120*pace,.09);
  }
  // The rail: more of the same water, pushed harder and a little brighter. Still no hiss.
  const load=railLoad(input.bank);
  k(carveGain.gain,Math.min(1.3,carve)*(railLoop?1.8:1.1)*surge*railLevel,input.grounded?.09:.04);k(carveTop.frequency,railLoop?2500+7000*load:1100+900*load,.15);
  if(!input.grounded){k(planeGain.gain,0,.04);k(bodyGain.gain,0,.04);k(gurgleGain.gain,0,.04);}
  // He is heard from where he is, a little toward the rail that is cutting.
  k(pan.pan,clamp(input.pan*.55,-1,1),.12);
  last={...last,plane,carve};
 }
 /** A landing: a crack of white water and a low thud, sized by the fall. */
 function slap(strength:number){
  if(!ctx||!master||!noise||held()||ctx.state!=='running')return false;
  const c=ctx,at=c.currentTime+.01,peak=clamp(strength);
  const burst=c.createBufferSource(),band=c.createBiquadFilter(),env=c.createGain();
  burst.buffer=noise;burst.playbackRate.value=.9+.3*random();band.type='bandpass';band.Q.value=.5;
  band.frequency.setValueAtTime(900+2600*peak,at);band.frequency.exponentialRampToValueAtTime(700,at+.5);
  env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(peak*.9,at+.012);env.gain.setTargetAtTime(peak*.25,at+.03,.07);env.gain.setTargetAtTime(0,at+.22,.16);
  burst.connect(band);band.connect(env);env.connect(pan);burst.start(at,random()*(noise.duration-2));burst.stop(at+1.2);
  burst.onended=()=>{burst.disconnect();band.disconnect();env.disconnect();};
  if(peak>.45){
   const thud=c.createOscillator(),thudEnv=c.createGain();thud.type='sine';
   thud.frequency.setValueAtTime(95,at);thud.frequency.exponentialRampToValueAtTime(48,at+.22);
   thudEnv.gain.setValueAtTime(0,at);thudEnv.gain.linearRampToValueAtTime(peak*.45,at+.01);thudEnv.gain.setTargetAtTime(0,at+.04,.09);
   thud.connect(thudEnv);thudEnv.connect(pan);thud.start(at);thud.stop(at+.7);thud.onended=()=>{thud.disconnect();thudEnv.disconnect();};
  }
  slaps++;last={...last,slap:peak};return true;
 }
 /** Spray thrown off the lip (a re-entry, a snap, a fin blast), while that move's SFX slot has no recording: the hit,
  * the fan of water going up, and the rain of it coming back down. `square` (a re-entry) is the heavier hit, `triangle`
  * (a snap or fin blast) the sharper one with the longer fan. strength 0-1. */
 function spray(kind:LipSpray,strength=1){
  if(!ctx||!master||!noise||held()||ctx.state!=='running')return false;
  const c=ctx,at=c.currentTime+.01,shape=LIP_SPRAY[kind],peak=clamp(strength)*shape.level;
  const voice=(rate:number)=>{const s=c.createBufferSource();s.buffer=noise!;s.playbackRate.value=rate*(.94+.12*random());return s;};
  const end=(source:AudioScheduledSourceNode,...nodes:AudioNode[])=>{source.onended=()=>{source.disconnect();nodes.forEach(n=>n.disconnect());};};
  // The fan: a band of water noise sweeping up as it leaves the lip, then thinning out.
  const fan=voice(1),band=c.createBiquadFilter(),fanEnv=c.createGain();band.type='bandpass';band.Q.value=.6;
  band.frequency.setValueAtTime(shape.from,at);band.frequency.exponentialRampToValueAtTime(shape.to,at+shape.rise);band.frequency.exponentialRampToValueAtTime(shape.to*.6,at+shape.rise+shape.fan);
  fanEnv.gain.setValueAtTime(0,at);fanEnv.gain.linearRampToValueAtTime(peak,at+.025);fanEnv.gain.setTargetAtTime(peak*.45,at+shape.rise,.08);fanEnv.gain.setTargetAtTime(0,at+shape.rise+.1,shape.fan/3);
  fan.connect(band);band.connect(fanEnv);fanEnv.connect(pan);fan.start(at,random()*(noise.duration-3));fan.stop(at+shape.rise+shape.fan+1);end(fan,band,fanEnv);
  // The hit: the board meeting the lip.
  const hit=voice(.6),low=c.createBiquadFilter(),hitEnv=c.createGain();low.type='lowpass';low.frequency.value=shape.thump;low.Q.value=.8;
  hitEnv.gain.setValueAtTime(0,at);hitEnv.gain.linearRampToValueAtTime(peak*shape.hit,at+.012);hitEnv.gain.setTargetAtTime(0,at+.03,.07);
  hit.connect(low);low.connect(hitEnv);hitEnv.connect(pan);hit.start(at,random()*(noise.duration-2));hit.stop(at+.6);end(hit,low,hitEnv);
  // The rain: droplets landing back on the face, in gusts.
  const rain=voice(1.4),high=c.createBiquadFilter(),rainEnv=c.createGain(),from=at+shape.rise+.12;high.type='highpass';high.frequency.value=3200;high.Q.value=.5;
  rainEnv.gain.setValueAtTime(0,from);
  for(let i=0;i<10;i++){const t=from+i*shape.rain/10;rainEnv.gain.linearRampToValueAtTime(peak*.3*(1-i/10)*(.45+.55*random()),t+shape.rain/10);}
  rainEnv.gain.linearRampToValueAtTime(0,from+shape.rain*1.15);
  rain.connect(high);high.connect(rainEnv);rainEnv.connect(pan);rain.start(from,random()*(noise.duration-3));rain.stop(from+shape.rain*1.2+.1);end(rain,high,rainEnv);
  sprays++;return true;
 }
 async function recording(id:string){
  const clip=assignmentFor(id)?.clip,url=clip?clipUrl(clip):undefined;
  if(!url)return undefined;
  try{return await allocatedBuffer(ctx!,url,id);}catch{return undefined;}
 }
 /** From a page gesture (pointer, key or pad button): start the audio context. */
 async function unlock(){
  if(disposed||level===0)return;
  try{
   ctx??=new AudioContext();
   // Resume within the gesture's call stack, before any fetch or await.
   const resumed=ctx.resume();
   if(!master&&!loading)loading=(async()=>{const [wake,rail]=await Promise.all([recording(RIDE_WATER_EVENTS.wake),recording(RIDE_WATER_EVENTS.rail)]);if(!disposed&&!master){recordings={wake,rail};build();}})().finally(()=>{loading=undefined;});
   await resumed;await loading;error='';setParams();
  }
  catch(e){error=e instanceof Error?e.message:String(e);}
 }
 return {
  unlock,slap,spray,
  update(next:RideWaterInput,dt:number){
   if(disposed)return;
   const step=clamp(dt,0,.1);
   // The same bank that leans the board, differentiated: a rail-to-rail change is heard as it is seen.
   if(step>0&&next.active&&!next.suspended){const rate=(next.bank-lastBank)/step;bankRate+=(rate-bankRate)*Math.min(1,step*14);clock+=step;}else bankRate=0;
   lastBank=next.bank;
   if(!next.grounded)peakHeight=Math.max(peakHeight,next.airHeight);
   const landed=landings>=0&&next.landings>landings&&next.active&&!next.suspended;
   landings=next.active?next.landings:-1;input=next;
   if(landed){slap(landingSlap(peakHeight,next.speed));peakHeight=0;}
   else if(next.grounded)peakHeight=0;
   if(!ctx||!master)return;
   if(ctx.state==='suspended'&&!held())void ctx.resume().catch(()=>{});
   if(Math.abs(clock-lastParams)>=.03||held()){lastParams=clock;setParams();}
  },
  setLevel(value:number){level=clamp(value,0,3);setParams();},
  setMuted(value:boolean){muted=value;setParams();},
  get level(){return level;},
  /** Its output right now (dB RMS over the last ~90 ms; -120 when silent). */
  get db(){if(!meter||!meterData)return -120;meter.getFloatTimeDomainData(meterData);let sum=0;for(const v of meterData)sum+=v*v;return Math.max(-120,10*Math.log10(sum/meterData.length||1e-12));},
  get status(){return {speed:input.speed,bank:input.bank,ready:!!master,running:ctx?.state==='running'&&!held(),level,recordings:Object.entries(recordings).filter(([,b])=>!!b).map(([k])=>k),slaps,sprays,bankRate,levels:last,db:this.db,error};},
  dispose(){
   if(disposed)return;disposed=true;
   for(const s of loops){try{s.stop();}catch{/* never started */}s.disconnect();}
   loops.length=0;master?.disconnect();if(ctx)void ctx.close();
  },
 };
}
export type RideWaterSound=ReturnType<typeof createRideWaterSound>;
