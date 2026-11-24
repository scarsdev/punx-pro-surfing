import test from 'node:test';
import assert from 'node:assert/strict';
import {PEAK,TUBE_SOUNDS,TUBE_SOUND_KINDS,renderTubeSound} from './tube-rhythm-sounds';

/** Where most of a sound's energy sits: zero crossings a second, halved (a rough pitch). */
const brightness=(x:Float32Array,rate:number)=>{let z=0;for(let i=1;i<x.length;i++)if(x[i-1]<0!==x[i]<0)z++;return z/2/(x.length/rate);};
const rms=(x:Float32Array)=>{let s=0;for(const v of x)s+=v*v;return Math.sqrt(s/x.length);};

test('each tube rhythm sound is short, peaks at PEAK, ends silent and is the same every time',()=>{
 for(const kind of TUBE_SOUND_KINDS){
  const x=renderTubeSound(kind,48000);
  assert.equal(x.length,Math.ceil(TUBE_SOUNDS[kind].seconds*48000));
  let peak=0;for(const v of x){assert.ok(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));}
  assert.ok(Math.abs(peak-PEAK)<1e-6,`${kind} ${peak}`);
  assert.ok(Math.abs(x[x.length-1])<1e-3,`${kind} ends silent`);
  assert.deepEqual(renderTubeSound(kind,48000),x);
  assert.ok(TUBE_SOUNDS[kind].seconds<=.6&&TUBE_SOUNDS[kind].gain>0&&TUBE_SOUNDS[kind].gain<=.6);
  // (Starts at once: a press answers the frame it lands.)
  let onset=0;while(Math.abs(x[onset])<.1*PEAK)onset++;assert.ok(onset/48000<.012,`${kind} onset ${onset}`);
 }
});

test('the presses sound apart and over the beat: bright dead on, lower near it, dull sloppy, low miss',()=>{
 const r=44100,b=(k:Parameters<typeof renderTubeSound>[0])=>brightness(renderTubeSound(k,r),r);
 assert.ok(b('perfect')>b('good')&&b('good')>b('sloppy')&&b('sloppy')>b('miss'),[b('perfect'),b('good'),b('sloppy'),b('miss')].map(Math.round).join(' > '));
 // Louder than the beat's tick, which only keeps time; the accent over the plain tick.
 const level=(k:Parameters<typeof renderTubeSound>[0])=>rms(renderTubeSound(k,r).subarray(0,Math.round(.08*r)))*TUBE_SOUNDS[k].gain;
 for(const k of ['perfect','good','sloppy','miss'] as const)assert.ok(level(k)>level('accent'),k);
 assert.ok(level('accent')>level('beat'));
});
