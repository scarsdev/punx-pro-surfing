import type {BarrelState} from './surf-barrel';
import {barrelSkillLevel,type TubeProgress} from './surf-tube-progress';
import {barrelRiskGauge} from './barrel-risk';
import {barrelRiskReward,type TrickScore} from './surf-scoring';
import './surf-tube-hud.css';

/** Read-only presentation of the same tube state used by physics and scoring. */
export function createTubeDisciplineHud(root:HTMLElement){
 // Keep the ride inspector's existing data node, but retire its visible card.
 root.setAttribute('aria-hidden','true');
 const flow=document.getElementById('flowmeter-hud');
 const canoe=flow?.querySelector('.flow-orb');
 const gauge=document.createElement('section');gauge.id='barrel-depth-gauge';gauge.hidden=true;
 gauge.setAttribute('role','meter');gauge.setAttribute('aria-label','Barrel depth toward wipeout');
 gauge.setAttribute('aria-valuemin','0');gauge.setAttribute('aria-valuemax','100');
 // The same smooth outline drives the exterior mask, light and depth marker.
 // Clip the entire effect AFTER blurring, so no glow can enter the canoe.
 // Follow the flow gauge's arc (M160 812C42 640 42 240 160 70 in the shared
 // 220-wide units): sample the Bezier once, then read its x at any height.
 const arcSamples=Array.from({length:201},(_,i)=>{const t=i/200,u=1-t;
  return {x:u*u*u*160+3*u*u*t*42+3*u*t*t*42+t*t*t*160,y:u*u*u*812+3*u*u*t*640+3*u*t*t*240+t*t*t*70};}).reverse();
 const arcX=(y:number)=>{const c=Math.min(812,Math.max(70,y));let i=arcSamples.findIndex(p=>p.y>=c);if(i<=0)return arcSamples[0].x;
  const a=arcSamples[i-1],b=arcSamples[i];return a.x+(b.x-a.x)*(c-a.y)/Math.max(1e-6,b.y-a.y);};
 // The risk lane sits just inside the arc's concave side; clip at the segments' outer edge.
 const inset=30,edge=(y:number)=>arcX(y)+14;
 const lane=Array.from({length:75},(_,i)=>`${i?'L':'M'}${arcX(70+i*10).toFixed(2)} ${70+i*10}`).join(' ');
 const outline=`M${edge(0).toFixed(2)} 0 `+Array.from({length:89},(_,i)=>`L${edge(i*10).toFixed(2)} ${i*10}`).join(' ');
 gauge.innerHTML=`<svg class="depth-light" viewBox="0 0 300 880" preserveAspectRatio="none" aria-hidden="true">
  <defs>
   <linearGradient id="depth-spectrum" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="860">
    <stop stop-color="#a988ff" stop-opacity="0"/><stop offset=".07" stop-color="#6fe7ff"/>
    <stop offset=".2" stop-color="#72ffad"/><stop offset=".43" stop-color="#b2ff78"/>
    <stop offset=".62" stop-color="#ffdb69"/><stop offset=".79" stop-color="#ff8b58"/>
    <stop offset=".94" stop-color="#ff3c67"/><stop offset="1" stop-color="#ff426e" stop-opacity="0"/>
   </linearGradient>
   <clipPath id="depth-exterior"><path d="${outline}L300 880V0Z"/></clipPath>
  </defs>
  <g clip-path="url(#depth-exterior)">
   <g class="depth-radiance" fill="none" stroke="url(#depth-spectrum)">
    <path class="depth-halo" d="${lane}" transform="translate(${inset} 0)"/>
    <path class="depth-ribbon" d="${lane}" transform="translate(${inset} 0)"/>
    <path class="depth-edge" d="${lane}" transform="translate(${inset-6} 0)"/>
    <path class="depth-trace" d="${lane}" transform="translate(${inset+12} 0)"/>
   </g>
   <g class="depth-marker">
    <ellipse class="depth-marker-halo" cx="8" rx="24" ry="18"/>
    <path class="depth-marker-ray" d="M-8 0H30"/>
    <path class="depth-marker-star" d="M0 -6L4 0 0 6 -4 0Z"/>
   </g>
  </g>
 </svg>`;
 const marker=gauge.querySelector('.depth-marker')!;
 const notice=document.createElement('span');notice.className='tube-record-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 document.body.append(gauge,notice);
 let noticeRemaining=0,exitReward:{id:number;points:number}|undefined,anchorAt=0;
 // Share the canoe's actual responsive bounds without adding a second meter
 // inside its ARIA meter. Cache the layout read; no per-frame reflow is needed.
 function anchor(){
  const bounds=canoe?.getBoundingClientRect();if(!bounds?.height)return;
  gauge.style.left=`${bounds.left}px`;
  gauge.style.top=`${bounds.top}px`;
  gauge.style.width=`${bounds.width*300/220}px`;
  gauge.style.height=`${bounds.height}px`;
 }
 const resize=new ResizeObserver(()=>{anchorAt=0;});if(canoe)resize.observe(canoe);
 const invalidate=()=>{anchorAt=0;};window.addEventListener('resize',invalidate);
 if(import.meta.hot)import.meta.hot.dispose(()=>{gauge.remove();notice.remove();resize.disconnect();window.removeEventListener('resize',invalidate);});
 return {
  announce(text:string){notice.textContent=text;noticeRemaining=5;},
  reset(){notice.textContent='';noticeRemaining=0;exitReward=undefined;gauge.hidden=true;anchorAt=0;},
  update(b:BarrelState|undefined,progress:TubeProgress,_breakId:string,dt:number,score?:TrickScore|null){
   noticeRemaining=Math.max(0,noticeRemaining-dt);if(!noticeRemaining)notice.textContent='';
   const wasHidden=gauge.hidden;
   gauge.hidden=!b||!b.inside&&b.resultTime<=0||!flow||flow.hidden;
   if(b&&!gauge.hidden){
    const now=performance.now();if(wasHidden||now>=anchorAt){anchor();anchorAt=now+250;}
    const reading=barrelRiskGauge(b),clean=!b.inside&&!!b.lastExit&&b.lastExit.id===b.encounterId;
    if(clean&&exitReward?.id!==b.encounterId)exitReward={id:b.encounterId,points:barrelRiskReward(score)};
    const lost=!b.inside&&!clean,points=lost?0:clean?exitReward?.points??0:barrelRiskReward(score);
    const markerY=72+reading.value*736;
    marker.setAttribute('transform',`translate(${arcX(markerY)+inset} ${markerY})`);gauge.dataset.zone=reading.zone;
    Object.assign(gauge.dataset,{depth:String(reading.value),riskBase:String(b.riskPoints),riskSeconds:String(b.riskSeconds),riskReward:String(points),outcome:b.inside?'pending':clean?'clean':'lost',paused:String(dt===0),motion:flow?.dataset.motion??'full'});
    gauge.setAttribute('aria-valuenow',String(Math.round(reading.value*100)));
    gauge.setAttribute('aria-valuetext',b.inside?`${Math.round(reading.value*100)}% toward wipeout. ${reading.label}`:clean?'Clean barrel exit':reading.zone==='wipeout'?'Wipeout':'Barrel ended');
   }
   root.dataset.tubeActive=String(!!b?.inside);root.dataset.tubePressure=String((b?.danger??0)>.6);root.dataset.tubeExit=String((b?.exitWindow??0)>.4&&!!b?.inside);root.dataset.tubeSkill=String(barrelSkillLevel(progress));
  }
 };
}
