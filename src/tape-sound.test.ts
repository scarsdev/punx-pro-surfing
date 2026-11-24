import test from 'node:test';
import assert from 'node:assert/strict';
import {clipSoundChannels,packClipSound,renderTapeSound,soundRuns,toPcm16,type SoundMark} from './tape-sound';

const RATE=48000;
/** A recording of a steady tone: what the game played, in real time. */
const tone=(hz=440)=>(frame:number,count:number)=>{const out=new Float32Array(count*2);for(let i=0;i<count;i++){const v=Math.sin(2*Math.PI*hz*(frame+i)/RATE);out[i*2]=v;out[i*2+1]=v*.5;}return out;};
/** Tape frames at 60 a second; `real(t)` is the real (recording) second for tape second t. */
function marks(from:number,to:number,real:(t:number)=>number,jitter=0){
 const out:SoundMark[]=[];for(let t=from;t<=to+1e-9;t+=1/60)out.push({time:t,frame:(real(t)+(jitter?Math.sin(t*977)*jitter:0))*RATE});return out;
}
function rms(stereo:Float32Array,from:number,to:number){let sum=0;for(let i=from;i<to;i++)sum+=stereo[i*2]**2;return Math.sqrt(sum/(to-from));}
/** How closely `out` from frame `at` matches the recording from `frame`, at the best shift within the cut's alignment search. */
function aligned(out:Float32Array,at:number,read:(frame:number,count:number)=>Float32Array,frame:number){
 const near=read(Math.round(frame)-300,600+2048);let best=Infinity;
 for(let shift=0;shift<=600;shift++){let e=0;for(let i=0;i<2048;i++)e+=Math.abs(out[(at+i)*2]-near[(shift+i)*2]);best=Math.min(best,e/2048);}
 return best;
}

test('steady tape against real time is one run at the median offset, frame jitter and all',()=>{
 const runs=soundRuns(marks(0,10,t=>t+3,.008),RATE);
 assert.equal(runs.length,1);assert.ok(Math.abs(runs[0].offset-3*RATE)<.004*RATE);
});
test('a pause (the tape stopped, sound kept going) starts a new run where the tape picks up',()=>{
 const runs=soundRuns(marks(0,10,t=>t<5?t:t+20),RATE);
 assert.equal(runs.length,2);assert.ok(Math.abs(runs[1].time-5)<1/60+1e-9);assert.ok(Math.abs(runs[1].offset-20*RATE)<1);
});
test('within one run the sound comes back exactly as it was heard, on the picture',()=>{
 const read=tone(),out=renderTapeSound(marks(0,6,t=>t+2),read,1,5,RATE),want=read(3*RATE,4*RATE);
 assert.equal(out.length,4*RATE*2);
 let worst=0;for(let i=0;i<out.length;i++)worst=Math.max(worst,Math.abs(out[i]-want[i]));
 assert.ok(worst<1e-4,`worst error ${worst}`);
});
test('across a pause the sound picks up where the tape does, with no gap or doubling',()=>{
 const read=tone(),out=renderTapeSound(marks(0,8,t=>t<4?t:t+30),read,2,6,RATE);
 for(let s=0;s+2400<=out.length/2;s+=2400){const level=rms(out,s,s+2400);assert.ok(Math.abs(level-Math.SQRT1_2)<.07,`level ${level} at ${s/RATE}s`);}
 // After the cut it plays the recording from 30 s later (within the alignment search, 256 frames).
 const mismatch=aligned(out,3*RATE,read,(5+30)*RATE);assert.ok(mismatch<.02,`after the pause, mismatch ${mismatch}`);
});
test('through the game\'s slow motion (tape at half speed) the sound keeps its pitch and level and lands back on time',()=>{
 // Tape 0-2 s at 1x, 2-3 s at half speed (2 s of sound), then 1x again.
 const real=(t:number)=>t<2?t:t<3?2+(t-2)*2:4+(t-3),read=tone(220),out=renderTapeSound(marks(0,6,real),read,0,5,RATE);
 assert.equal(out.length,5*RATE*2);
 for(let s=0;s+2400<=out.length/2;s+=2400){const level=rms(out,s,s+2400);assert.ok(Math.abs(level-Math.SQRT1_2)<.1,`level ${level} at ${s/RATE}s`);}
 // Zero crossings an even 220 a second through the slowed stretch: same pitch.
 let crossings=0;for(let i=Math.round(2.2*RATE);i<Math.round(2.8*RATE);i++)if(out[i*2]<0&&out[i*2+2]>=0)crossings++;
 assert.ok(Math.abs(crossings-.6*220)<=3,`${crossings} cycles in 0.6 s`);
 // From 3.5 s of tape it is the recording's 4.5 s again (within the alignment search).
 const mismatch=aligned(out,Math.round(3.5*RATE),read,4.5*RATE);assert.ok(mismatch<.02,`back on time, mismatch ${mismatch}`);
});
test('no marks, no sound: silence the length of the stretch',()=>{
 const out=renderTapeSound([],tone(),0,1,RATE);assert.equal(out.length,RATE*2);assert.ok(out.every(v=>v===0));
});
test('a silent stretch is not kept as a clip sound; a heard one round-trips through 16-bit storage',async()=>{
 assert.equal(packClipSound(toPcm16(new Float32Array(4800)).pcm,0,RATE,0),undefined);
 const stereo=tone()(0,4800),packed=toPcm16(stereo),sound=packClipSound(packed.pcm,packed.peak,RATE,12)!;
 assert.equal(sound.frames,4800);assert.equal(sound.start,12);assert.equal(sound.pcm.size,4800*2*2);
 const [l,r]=await clipSoundChannels(sound);
 for(let i=0;i<4800;i++){assert.ok(Math.abs(l[i]-stereo[i*2])<1e-4);assert.ok(Math.abs(r[i]-stereo[i*2+1])<1e-4);}
});
