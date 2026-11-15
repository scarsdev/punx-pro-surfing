import type {BmRow,BmVisual} from './brush-menu';
import {WATER_COST_NOTE,WATER_COST_SAME,type WaterLookPreview} from './water-look-previews';
import './water-look-panel.css';

/** One row the WORLD tab's picture follows: the preview of its current choice, that choice's name, and the choice the cost is
 * measured against ("A"). */
export interface WaterLookRow {preview:()=>WaterLookPreview|undefined;name:()=>string;against:string}
/** The WORLD tab's picture (water-look-previews.ts): while Water Model or Water Art is focused, a still of the choice
 * it is on and what that choice costs to run (a three-step meter, as the menu's segment bars, and the measured extra
 * time a frame), the help strip's line on how it looks moved under the picture. Other rows show nothing here. `rows` by row id; `stills` all fetched the first time one shows, so
 * stepping through the choices never waits on a load. */
export function waterLookVisual(rows:Readonly<Record<string,WaterLookRow>>,stills:readonly WaterLookPreview[]):BmVisual{
 return host=>{
  const fig=document.createElement('figure');fig.className='wlp';fig.hidden=true;
  fig.innerHTML=`<div class="wlp-frame"><img class="wlp-img" alt="" decoding="async"><span class="wlp-tag"></span></div><p class="wlp-look"></p><figcaption class="wlp-cost"><span class="wlp-cost-kicker">Cost To Run</span><span class="wlp-meter" aria-hidden="true"><i></i><i></i><i></i></span><b></b><span class="wlp-ms"></span><small></small></figcaption>`;
  host.append(fig);
  const img=fig.querySelector('img')!,tag=fig.querySelector<HTMLElement>('.wlp-tag')!,lookEl=fig.querySelector<HTMLElement>('.wlp-look')!,meter=fig.querySelectorAll('.wlp-meter i'),costEl=fig.querySelector('figcaption b')!,msEl=fig.querySelector<HTMLElement>('.wlp-ms')!,note=fig.querySelector('figcaption small')!;
  let fetched=false,shown='';
  return {update(row:BmRow|undefined){
   const spec=row&&'id' in row&&row.id?rows[row.id]:undefined,p=spec?.preview();fig.hidden=!p;if(!spec||!p)return;
   if(!fetched){fetched=true;for(const s of stills){const i=new Image();i.decoding='async';i.src=s.still;}}
   if(shown!==p.still){shown=p.still;img.src=p.still;img.alt=`${spec.name()}: ${p.look}`;fig.dataset.swap='true';requestAnimationFrame(()=>requestAnimationFrame(()=>delete fig.dataset.swap));}
   tag.textContent=spec.name();lookEl.textContent=p.look;
   const steps=p.cost==='Light'?1:p.cost==='Medium'?2:3;meter.forEach((m,i)=>m.classList.toggle('on',i<steps));fig.dataset.cost=p.cost.toLowerCase();
   costEl.textContent=p.cost;msEl.textContent=`${p.base?'The baseline the others are measured against':p.extraMs<WATER_COST_SAME?`About the same frame time as ${spec.against}`:`+${p.extraMs.toFixed(1)} ms a frame vs ${spec.against}`} · ${WATER_COST_NOTE}`;
   note.textContent=p.adds;
  }};
 };
}
