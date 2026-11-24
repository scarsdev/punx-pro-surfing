import type {SquareArcMeterState} from './surf-arc-meter';
import {bullseyeBand} from './surf-hold-gauge';
import './surf-hold-gauge-hud.css';

/**
 * The hold gauge on the HUD (surf-hold-gauge.ts; user, Oct 2026: "a sloppy to perfect back to sloppy gauge"; "very easy
 * to see and very easy to use for gamers"; "lower along center of screen bottom", out of the rider's way; then "less
 * neon evangelion and more our game whilst keeping it angled but assure the gauge line is angled also"). In the modern
 * HUD's own style (hud-modern.css): no panel, the move's name on an accent tag, heavy italic type on drop shadows, laid
 * back low along the bottom centre. A slanted segmented bar lit up to the hold, each segment in its zone's colour
 * (SLOPPY · GOOD · PERFECT · GOOD · SLOPPY · LAME, the perfect stretch taller and brightest, Lame striped), its needle
 * slanted with it, the zone names under it, and the grade it would get now beside the hold. Let go, the needle stops
 * where it was and the grade holds a moment, then it goes; let go before the gauge was ever up (a tap on the way to the
 * lip), its result shows all the same. The PERFECT zone's centre bar is bracketed: let go on it (BULLSEYE) and the gauge
 * celebrates, a light sweeping the bar, the segments rippling out from the needle, rays off it, DEAD CENTRE, and
 * `onBullseye` fires (its sound, HOLD_BULLSEYE_EVENT).
 */
const ZONES=['sloppy','good','perfect','good','sloppy','lame'] as const;
const LABELS={sloppy:'SLOPPY',good:'GOOD',perfect:'PERFECT',lame:'LAME'} as const;
/** Segments across the bar. */
export const HOLD_GAUGE_SEGMENTS=40;
/** Seconds the result stays up after letting go (a dead-centre one a little longer, for its celebration). */
export const HOLD_GAUGE_RESULT=.9,HOLD_GAUGE_BULLSEYE_RESULT=1.4;
const RAYS=12;
const MOVES={cutback:{name:'CUTBACK',button:'○'},reentry:{name:'RE-ENTRY',button:'□'},snap:{name:'SNAP',button:'△'},tailslide:{name:'TAILSLIDE',button:'△'},square:{name:'POWER CARVE',button:'□'}} as const;
type Grade=keyof typeof LABELS;
const gradeOf=(timing:SquareArcMeterState['timing']):Grade|'hold'=>timing==='spun'?'sloppy':timing??'hold';
/** 'spun': the cutback held on past its power end (surf-cutback.ts): let go now it is the late sloppy, held on he wipes out.
 * (It read SPUN OUT until Nov 6, when the board still spun out there.) */
const gradeText=(timing:SquareArcMeterState['timing'])=>timing==='spun'?'TOO LONG':timing?LABELS[timing]:'HOLD';
/** Held on past the cutback's power end (its late sloppy, then Lame): the warning while there is still time to let go. */
const overHeld=(meter:SquareArcMeterState)=>meter.kind==='cutback'&&(meter.timing==='spun'||meter.timing==='lame');

export function createHoldGaugeHud(parent:HTMLElement=document.body,{onBullseye}:{onBullseye?:()=>void}={}){
 const root=document.createElement('section');root.id='hold-gauge';root.className='hold-gauge';root.hidden=true;
 root.setAttribute('role','meter');root.setAttribute('aria-valuemin','0');root.setAttribute('aria-valuemax','100');
 root.innerHTML=`<div class="hg-body"><div class="hg-head"><span class="hg-tag"></span><span class="hg-readout"></span><span class="hg-centre">DEAD CENTRE</span><strong class="hg-grade"></strong></div>
  <div class="hg-track"><div class="hg-segs">${Array.from({length:HOLD_GAUGE_SEGMENTS},()=>'<i></i>').join('')}</div><span class="hg-target" aria-hidden="true"></span>
   <span class="hg-sweep" aria-hidden="true"></span><span class="hg-marker" aria-hidden="true"></span>
   <span class="hg-burst" aria-hidden="true">${Array.from({length:RAYS},(_,i)=>`<i style="--a:${Math.round(i*360/RAYS)}deg"></i>`).join('')}</span></div>
  <div class="hg-zones">${ZONES.map(z=>`<span data-zone="${z}">${LABELS[z]}</span>`).join('')}</div>
  <p class="hg-prompt"></p></div>`;
 parent.append(root);
 const segs=[...root.querySelectorAll<HTMLElement>('.hg-segs i')],labels=[...root.querySelectorAll<HTMLElement>('.hg-zones span')],marker=root.querySelector<HTMLElement>('.hg-marker')!;
 const target=root.querySelector<HTMLElement>('.hg-target')!,burst=root.querySelector<HTMLElement>('.hg-burst')!;
 const tag=root.querySelector<HTMLElement>('.hg-tag')!,readout=root.querySelector<HTMLElement>('.hg-readout')!;
 const prompt=root.querySelector<HTMLElement>('.hg-prompt')!,grade=root.querySelector<HTMLElement>('.hg-grade')!;
 const write=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text;};
 // `spent`: this hold's result has had its moment (not shown again while the move it went into plays out).
 let last:SquareArcMeterState|null=null,result=0,spent=false,barKey='',lit=-1;
 function draw(meter:SquareArcMeterState,released:boolean){
  const kind=meter.kind??'square',m=MOVES[kind],bar=meter.bar;
  if(bar){
   const key=bar.join(',');
   if(key!==barKey){
    barKey=key;lit=-1;
    // Each segment takes its zone's colour; each zone's name sits under its stretch.
    segs.forEach((seg,i)=>{const mid=(i+.5)/segs.length;seg.dataset.zone=ZONES[Math.max(0,bar.findIndex(end=>mid<=end))];});
    let from=0;labels.forEach((l,i)=>{const w=Math.max(0,bar[i]-from);l.style.width=`${w*100}%`;l.dataset.narrow=String(w<.09);from=bar[i];});
    // The centre bar's bracket.
    const [a,b]=bullseyeBand(bar);target.style.left=`${a*100}%`;target.style.width=`${(b-a)*100}%`;
   }
  }
  const at=Math.max(0,Math.min(1,meter.at??meter.progress)),upTo=Math.round(at*segs.length);
  if(upTo!==lit){lit=upTo;segs.forEach((seg,i)=>seg.classList.toggle('on',i<upTo));}
  marker.style.left=`${at*100}%`;
  root.dataset.kind=kind;root.dataset.grade=gradeOf(meter.timing);root.dataset.released=String(released);
  write(tag,m.name);write(readout,meter.readout??`${Math.round(at*100)}%`);
  write(prompt,released?'LET GO':overHeld(meter)?`LET GO ${m.button} NOW`:`HOLD ${m.button} · LET GO IN THE GREEN`);
  write(grade,root.dataset.bullseye==='true'?'PERFECT!':gradeText(meter.timing));
  root.setAttribute('aria-label',`${m.name.toLowerCase()} hold timing`);
  root.setAttribute('aria-valuenow',String(Math.round(at*100)));
  root.setAttribute('aria-valuetext',`${gradeText(meter.timing).toLowerCase()}${meter.readout?`, ${meter.readout}`:''}`);
 }
 /** Let go (the needle stopped at `meter`): dead centre, the celebration and its sound. */
 function release(meter:SquareArcMeterState){
  const bar=meter.bar,at=Math.max(0,Math.min(1,meter.at??meter.progress));
  const [a,b]=bar?bullseyeBand(bar):[2,2],hit=meter.timing==='perfect'&&at>=a&&at<=b;
  delete root.dataset.bullseye;
  if(hit){
   const from=at*segs.length;segs.forEach((seg,i)=>seg.style.setProperty('--d',String(Math.round(Math.abs(i+.5-from)*14))));
   burst.style.left=`${at*100}%`;
   void root.offsetWidth; // (restart the animations)
   root.dataset.bullseye='true';result=HOLD_GAUGE_BULLSEYE_RESULT;onBullseye?.();
  }
  draw(meter,true);
 }
 return {root,
  /** Each frame: the scorer's gauge (or nothing), the frame's seconds, and whether the gauge must stay off (a wipeout,
   * the tail flair's balance game, a replay). */
  update(meter:SquareArcMeterState|null|undefined,dt:number,off=false){
   if(off){last=null;result=0;spent=false;delete root.dataset.bullseye;root.hidden=true;return;}
   if(meter?.active&&meter.bar){delete root.dataset.bullseye;last=meter;result=HOLD_GAUGE_RESULT;spent=false;draw(meter,false);root.hidden=false;return;}
   // Let go before the gauge was ever up: its result all the same, once.
   if(meter?.released&&meter.bar&&!last&&!spent){last=meter;result=HOLD_GAUGE_RESULT;release(meter);root.hidden=false;}
   // Just let go: the needle stays where it stopped, the grade a moment longer.
   if(last&&result>0){spent=true;if(root.dataset.released!=='true')release(last);result-=Math.max(0,dt);root.hidden=result<=0;if(result<=0)last=null;return;}
   if(!meter?.released)spent=false;
   last=null;result=0;delete root.dataset.bullseye;root.hidden=true;
  },
  dispose(){root.remove();},
 };
}
export type HoldGaugeHud=ReturnType<typeof createHoldGaugeHud>;
