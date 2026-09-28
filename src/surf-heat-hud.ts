import {HEAT_SECONDS,HEAT_WAVE_LIMIT,heatStandings,scoreNeededToLead,type HeatState} from './surf-heat';
import './surf-heat-hud.css';
import {BREAK_NAMES} from './break-profile';

export function heatSurferColor(id:string){return ({player:'#ef615b','cpu-0':'#59b4ed','cpu-1':'#f4ca60','cpu-2':'#e9f1ef'} as Record<string,string>)[id]??'#b9e9e0';}

/** A compact broadcast strip, driven by the same standings as the final report. */
export function createSurfHeatHud(){
 const root=document.createElement('section');root.id='heat-clock';root.hidden=true;root.setAttribute('aria-label','Heat clock and live standings');
 root.innerHTML=`<table><colgroup><col class="heat-name-col"><col class="heat-total-col"><col class="heat-pair-col"><col class="heat-needs-col"></colgroup><thead><tr><th colspan="2" scope="colgroup"><div class="heat-heading"><span class="heat-brand" aria-label="Breakwater"><svg viewBox="0 0 30 24" aria-hidden="true"><path d="M27 15C19 23 5 21 4 13C3 6 13 2 19 7C11 5 8 13 15 15C13 11 19 9 22 13M3 21H27"/></svg>BW</span><strong class="heat-time">3:00</strong><span class="heat-round">HEAT</span></div><span class="heat-sr-only">Surfer and total out of 20</span></th><th scope="col">BEST 2 <span>SCORES</span><span class="heat-sr-only">out of 10</span></th><th scope="col">NEEDS</th></tr></thead><tbody></tbody></table><div class="heat-footer"><span class="heat-venue"></span><span class="heat-state"></span></div>`;
 document.body.append(root);
 // Share the rendered boundary with the left gauge, including extra entrants
 // and narrow-screen footer wrapping. Observe layout, never poll each frame.
 const placeGauge=()=>document.body.style.setProperty('--heat-hud-bottom',`${root.getBoundingClientRect().bottom}px`);
 const layout=new ResizeObserver(placeGauge);layout.observe(root);
 window.addEventListener('resize',placeGauge);
 const clock=root.querySelector('.heat-time')!,state=root.querySelector('.heat-state')!,body=root.querySelector('tbody')!;
 let previous='',previousSecond=-1,previousStatus='';const waveKeys=new Map<string,string>();
 return {update(heat:HeatState,active:boolean,paused:boolean,waveComplete=false){
  root.hidden=!active;if(!active)return;
  const seconds=Math.ceil(Math.max(0,HEAT_SECONDS-heat.elapsed));
  const status=heat.finished?'HEAT COMPLETE':heat.entrants[0].waves.length>=HEAT_WAVE_LIMIT?'WAVE LIMIT · BEST TWO COUNT':seconds===0?(waveComplete?'HORN · WHITEWATER RUN-OUT':'LAST WAVE · FINISH YOUR RIDE'):`${paused?'PAUSED':'LIVE'} · ${waveComplete?'WAVE COMPLETE':`WAVE ${heat.entrants[0].waves.length+1}`}`;
  if(seconds!==previousSecond){clock.textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;root.dataset.urgent=String(seconds<=30);previousSecond=seconds;}
  if(status!==previousStatus){state.textContent=status;previousStatus=status;}
  root.dataset.paused=String(paused);
  const signature=`${heat.breakId}:${heat.finished}:${heat.entrants.map(e=>`${e.id}:${e.name}:${e.waves.map(w=>`${w.id}:${w.score}`).join(',')}`).join('|')}`;
  if(signature===previous)return;previous=signature;
  root.querySelector('.heat-venue')!.textContent=BREAK_NAMES[heat.breakId].toLocaleUpperCase();
  const snapshot=heatStandings(heat);body.replaceChildren();
  for(const e of snapshot.standings){
   const row=document.createElement('tr');row.className=e.computer?'':'is-player';row.style.setProperty('--surfer-color',heatSurferColor(e.id));
   const waveKey=e.waves.map(w=>`${w.id}:${w.score}`).join(',');
   if(waveKeys.has(e.id)&&waveKeys.get(e.id)!==waveKey)row.classList.add('is-updated');waveKeys.set(e.id,waveKey);
   const name=document.createElement('th');name.scope='row';
   const line=document.createElement('div');line.className='heat-surfer';
   const rank=document.createElement('i');rank.textContent=String(e.rank);rank.setAttribute('aria-label',`Position ${e.rank}`);
   const label=document.createElement('b');label.textContent=e.name;label.title=e.name;
   const role=document.createElement('small');role.textContent=e.computer?'CPU':e.name.toLowerCase()==='you'?'':'YOU';line.append(rank,label,role);name.append(line);
   const total=document.createElement('td');total.className='heat-total';total.textContent=e.total.toFixed(2);
   const pair=document.createElement('td');pair.className='heat-counting';
   for(let i=0;i<2;i++){const mark=document.createElement('span');mark.textContent=e.best[i]?.score.toFixed(2)??'—';pair.append(mark);}
   const needs=document.createElement('td');needs.className='heat-needs';
   const target=scoreNeededToLead(snapshot,e.id);needs.dataset.kind=target.kind;
   if(target.kind==='one-wave'){
    const score=document.createElement('b'),caption=document.createElement('span');score.textContent=target.score!.toFixed(2);caption.textContent='To 1st';needs.append(score,caption);
    needs.setAttribute('aria-label',`${target.score!.toFixed(2)} on the next wave to take first place`);
   }else{
    needs.textContent={unscored:'—',leading:'Leading','two-waves':'2 waves','perfect-tie':'20 to tie',tied:'Tied 1st'}[target.kind];
   }
   row.append(name,total,pair,needs);body.append(row);
  }
 },dispose(){layout.disconnect();window.removeEventListener('resize',placeGauge);document.body.style.removeProperty('--heat-hud-bottom');root.remove();}};
}
