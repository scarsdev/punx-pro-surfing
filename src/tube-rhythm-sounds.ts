/** The tube rhythm's built-in sounds (tube-rhythm.ts), played until a slot has its own (audio-allocations.ts sfx:tube-*).
 * The user, Nov 21 2026: "give each press a SFX for a perfect/good/sloppy press. ATM theres no audio feedback". The first
 * ones were single soft oscillator blips the surf drowned; these are drawn sample by sample once (no files to load, so a
 * press answers the frame it lands) and sit level with the game's other effects.
 *
 * Our own sounds, each told apart by ear before the word shows: dead on is a bright two-note bell rising a fifth, near it
 * one clean mallet note, a sloppy press a dull flam of two plucks a semitone apart (out of tune, a touch late of itself),
 * a miss a low falling bwomp with a thud, and the beat a woodblock tick, higher on a phrase's first. Pure: samples out. */

export type TubeSound='beat'|'accent'|'perfect'|'good'|'sloppy'|'miss';
export const TUBE_SOUND_KINDS:readonly TubeSound[]=['beat','accent','perfect','good','sloppy','miss'];
/** Each sound's length (s) and its play level on the effects master (samples peak at `PEAK`). The presses sit over the
 * beat's tick, which only keeps time. */
export const TUBE_SOUNDS:Record<TubeSound,{seconds:number;gain:number}>={
 beat:{seconds:.09,gain:.24},accent:{seconds:.1,gain:.32},
 perfect:{seconds:.52,gain:.6},good:{seconds:.34,gain:.44},sloppy:{seconds:.34,gain:.46},miss:{seconds:.42,gain:.5},
};
export const PEAK=.9;

function mulberry32(seed:number){let a=seed>>>0||1;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
/** Rises over `attack` s, then decays with time constant `tau`. */
const env=(t:number,attack:number,tau:number)=>t<0?0:t<attack?t/attack:Math.exp(-(t-attack)/tau);
/** A one-pole low-pass's coefficient at `hz`. */
const pole=(hz:number,rate:number)=>1-Math.exp(-2*Math.PI*hz/rate);

/** Adds a struck tone at `at` s: `partials` [ratio, level, decay tau]; `glide` the pitch (× the base) over time. */
function strike(out:Float32Array,rate:number,at:number,f:number,level:number,attack:number,partials:readonly (readonly [number,number,number])[],glide?:(t:number)=>number){
 const start=Math.max(0,Math.round(at*rate)),phase=partials.map(()=>0);
 for(let i=start;i<out.length;i++){
  const t=(i-start)/rate,g=glide?glide(t):1;let v=0;
  for(let k=0;k<partials.length;k++){const [ratio,amp,tau]=partials[k];phase[k]+=2*Math.PI*f*g*ratio/rate;v+=amp*Math.sin(phase[k])*env(t,attack,tau);}
  out[i]+=level*v;
 }
}
/** Adds a burst of noise at `at` s, banded between `low` and `high` Hz (one-pole filters), decaying with `tau`. */
function burst(out:Float32Array,rate:number,seed:number,at:number,level:number,tau:number,low:number,high:number){
 const rng=mulberry32(seed),start=Math.max(0,Math.round(at*rate)),a=pole(high,rate),b=pole(Math.max(1,low),rate);
 let lp=0,floor=0;
 for(let i=start;i<out.length;i++){
  const t=(i-start)/rate,x=rng()*2-1;lp+=a*(x-lp);floor+=b*(lp-floor);
  out[i]+=level*(low>0?lp-floor:lp)*env(t,.0008,tau);
 }
}
/** One-pole low-pass over the whole sound, `passes` times (a duller sound). */
function muffle(out:Float32Array,rate:number,hz:number,passes=1){
 const a=pole(hz,rate);for(let p=0;p<passes;p++){let y=0;for(let i=0;i<out.length;i++){y+=a*(out[i]-y);out[i]=y;}}
}

/** The sound's samples at `rate` (mono), peaking at PEAK, faded out at its end. */
export function renderTubeSound(kind:TubeSound,rate=44100):Float32Array{
 const out=new Float32Array(Math.max(1,Math.ceil(TUBE_SOUNDS[kind].seconds*rate)));
 if(kind==='beat'||kind==='accent'){
  // A woodblock: a short hollow tone over a click.
  const f=kind==='accent'?1650:1250;
  strike(out,rate,0,f,1,.0015,[[1,1,.016],[2.71,.28,.007]]);
  burst(out,rate,7,0,.45,.004,1000,4500);
 }else if(kind==='perfect'){
  // Dead on: a bell struck twice, rising a fifth (E6 → B6), with a bright sparkle on each.
  const bell=[[1,1,.2],[2,.42,.11],[3,.16,.06],[4.17,.09,.035]] as const;
  strike(out,rate,0,1318.5,.9,.002,bell);strike(out,rate,.065,1975.5,1,.002,bell);
  burst(out,rate,11,0,.35,.018,4500,12000);burst(out,rate,12,.065,.3,.022,4500,12000);
 }else if(kind==='good'){
  // Near it: one clean mallet note (C6) with a soft click.
  strike(out,rate,0,1046.5,1,.002,[[1,1,.13],[3,.2,.04],[5.4,.07,.02]]);
  burst(out,rate,21,0,.4,.006,2000,6000);
 }else if(kind==='sloppy'){
  // Off: two plucks a semitone apart (G4 then a flat-ish A♭4), the second a touch late, sagging, dull.
  const pluck=[[1,1,.085],[3,1/9,.05],[5,1/25,.03]] as const,sag=(t:number)=>1-.04*(1-Math.exp(-t/.05));
  strike(out,rate,0,392,.9,.003,pluck,sag);strike(out,rate,.038,415.3,.8,.003,pluck,sag);
  burst(out,rate,31,0,.5,.012,0,900);
  muffle(out,rate,1500);
 }else{
  // A miss: a low bwomp falling from ~200 Hz to ~70, over a thud.
  const saw=[1,2,3,4,5,6].map(k=>[k,1/k,.13] as const);
  strike(out,rate,0,1,1,.004,saw,t=>70+130*Math.exp(-t/.08));
  burst(out,rate,41,0,.7,.03,0,250);
  muffle(out,rate,650,2);
 }
 let peak=0;for(const v of out)peak=Math.max(peak,Math.abs(v));
 const k=peak>0?PEAK/peak:0,fade=Math.min(out.length,Math.round(.006*rate));
 for(let i=0;i<out.length;i++){const tail=out.length-i;out[i]*=k*(tail<fade?tail/fade:1);}
 return out;
}
