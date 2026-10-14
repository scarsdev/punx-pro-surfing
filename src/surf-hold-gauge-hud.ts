import type {SquareArcMeterState} from './surf-arc-meter';
import './surf-hold-gauge-hud.css';

/**
 * The hold gauge on the HUD (surf-hold-gauge.ts; user, Oct 2026: "a sloppy to perfect back to sloppy gauge"; "very easy
 * to see and very easy to use for gamers"; then "the gauge is sometimes in users visions when surfing can we make it more
 * HUD design from neon evangelion HUD angled at the users visions and more tech looking digital dial/gauge. Maybe lower
 * along center of screen bottom?"). A cockpit instrument low along the bottom centre, laid back in perspective like a
 * floor display: a thin neon frame with corner brackets, the move's tag and a digital readout; a segmented bar lit up to
 * the hold, each segment in its zone's colour (SLOPPY · GOOD · PERFECT · GOOD · SLOPPY · LAME, the perfect one brightest,
 * Lame in warning stripes), a bright marker, the zone names under it; and the grade it would get now, glowing. Let go,
 * the marker stops where it was and the grade holds a moment, then it goes.
 */
const ZONES=['sloppy','good','perfect','good','sloppy','lame'] as const;
const LABELS={sloppy:'SLOPPY',good:'GOOD',perfect:'PERFECT',lame:'LAME'} as const;
/** Segments across the bar. */
export const HOLD_GAUGE_SEGMENTS=48;
/** Seconds the result stays up after letting go. */
export const HOLD_GAUGE_RESULT=.9;
const MOVES={cutback:{name:'CUTBACK',jp:'カットバック',button:'○'},reentry:{name:'RE-ENTRY',jp:'リエントリー',button:'□'},square:{name:'POWER CARVE',jp:'パワーカーヴ',button:'□'}} as const;
type Grade=keyof typeof LABELS;
const gradeOf=(timing:SquareArcMeterState['timing']):Grade|'hold'=>timing==='spun'?'sloppy':timing??'hold';
const gradeText=(timing:SquareArcMeterState['timing'])=>timing==='spun'?'SPUN OUT':timing?LABELS[timing]:'HOLD';

export function createHoldGaugeHud(parent:HTMLElement=document.body){
 const root=document.createElement('section');root.id='hold-gauge';root.className='hold-gauge';root.hidden=true;
 root.setAttribute('role','meter');root.setAttribute('aria-valuemin','0');root.setAttribute('aria-valuemax','100');
 root.innerHTML=`<div class="hg-panel"><i class="hg-corner hg-tl"></i><i class="hg-corner hg-tr"></i><i class="hg-corner hg-bl"></i><i class="hg-corner hg-br"></i>
  <div class="hg-head"><span class="hg-tag"></span><span class="hg-jp"></span><span class="hg-line"></span><span class="hg-readout"></span></div>
  <div class="hg-track"><div class="hg-segs">${Array.from({length:HOLD_GAUGE_SEGMENTS},()=>'<i></i>').join('')}</div><span class="hg-marker" aria-hidden="true"></span></div>
  <div class="hg-zones">${ZONES.map(z=>`<span data-zone="${z}">${LABELS[z]}</span>`).join('')}</div>
  <div class="hg-foot"><strong class="hg-grade"></strong><span class="hg-prompt"></span></div></div>`;
 parent.append(root);
 const segs=[...root.querySelectorAll<HTMLElement>('.hg-segs i')],labels=[...root.querySelectorAll<HTMLElement>('.hg-zones span')],marker=root.querySelector<HTMLElement>('.hg-marker')!;
 const tag=root.querySelector<HTMLElement>('.hg-tag')!,jp=root.querySelector<HTMLElement>('.hg-jp')!,readout=root.querySelector<HTMLElement>('.hg-readout')!;
 const prompt=root.querySelector<HTMLElement>('.hg-prompt')!,grade=root.querySelector<HTMLElement>('.hg-grade')!;
 const write=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text;};
 let last:SquareArcMeterState|null=null,result=0,barKey='',lit=-1;
 function draw(meter:SquareArcMeterState,released:boolean){
  const kind=meter.kind??'square',m=MOVES[kind],bar=meter.bar;
  if(bar){
   const key=bar.join(',');
   if(key!==barKey){
    barKey=key;lit=-1;
    // Each segment takes its zone's colour; each zone's name sits under its stretch.
    segs.forEach((seg,i)=>{const mid=(i+.5)/segs.length;seg.dataset.zone=ZONES[Math.max(0,bar.findIndex(end=>mid<=end))];});
    let from=0;labels.forEach((l,i)=>{const w=Math.max(0,bar[i]-from);l.style.width=`${w*100}%`;l.dataset.narrow=String(w<.09);from=bar[i];});
   }
  }
  const at=Math.max(0,Math.min(1,meter.at??meter.progress)),upTo=Math.round(at*segs.length);
  if(upTo!==lit){lit=upTo;segs.forEach((seg,i)=>seg.classList.toggle('on',i<upTo));}
  marker.style.left=`${at*100}%`;
  root.dataset.kind=kind;root.dataset.grade=gradeOf(meter.timing);root.dataset.released=String(released);
  write(tag,m.name);write(jp,m.jp);write(readout,meter.readout??`${Math.round(at*100)}%`);
  write(prompt,released?'RELEASED':`HOLD ${m.button} · RELEASE IN THE GREEN`);
  write(grade,gradeText(meter.timing));
  root.setAttribute('aria-label',`${m.name.toLowerCase()} hold timing`);
  root.setAttribute('aria-valuenow',String(Math.round(at*100)));
  root.setAttribute('aria-valuetext',`${gradeText(meter.timing).toLowerCase()}${meter.readout?`, ${meter.readout}`:''}`);
 }
 return {root,
  /** Each frame: the scorer's gauge (or nothing), the frame's seconds, and whether the gauge must stay off (a wipeout,
   * the tail flair's balance game, a replay). */
  update(meter:SquareArcMeterState|null|undefined,dt:number,off=false){
   const live=!!meter?.active&&!!meter.bar&&!off;
   if(live){last=meter!;result=HOLD_GAUGE_RESULT;draw(meter!,false);root.hidden=false;return;}
   // Just let go: the marker stays where it stopped, the grade a moment longer.
   if(last&&result>0&&!off){result-=Math.max(0,dt);if(root.dataset.released!=='true')draw(last,true);root.hidden=result<=0;if(result<=0)last=null;return;}
   last=null;result=0;root.hidden=true;
  },
  dispose(){root.remove();},
 };
}
export type HoldGaugeHud=ReturnType<typeof createHoldGaugeHud>;
