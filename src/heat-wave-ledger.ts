import type {HeatSnapshot} from './surf-heat';
import {heatSurferColor} from './surf-heat-hud';
import {surferProfile} from './surf-roster';

/** The score sheet reads the same counting waves as the standings. No second scoring rule. */
export function createHeatWaveLedger(host:HTMLElement){
 host.innerHTML=`<div class="finish-ledger-intro"><p>Every ride, in order · scored out of 10</p><span class="finish-counting-key"><i aria-hidden="true">■</i> Best two count</span></div><div class="finish-wave-rows"></div><section class="finish-wave-detail" aria-label="Selected wave judge scores" hidden></section>`;
 const rows=host.querySelector<HTMLElement>('.finish-wave-rows')!,detail=host.querySelector<HTMLElement>('.finish-wave-detail')!;
 let snapshot:HeatSnapshot|undefined;
 function select(entrantId:string,waveId:string){
  const entrant=snapshot?.standings.find(e=>e.id===entrantId),wave=entrant?.waves.find(w=>w.id===waveId);
  if(!snapshot||!entrant||!wave)return;
  for(const button of Array.from(rows.querySelectorAll<HTMLButtonElement>('.finish-wave-chip')))button.setAttribute('aria-pressed',String(button.dataset.entrant===entrantId&&button.dataset.wave===waveId));
  detail.hidden=false;detail.style.setProperty('--surfer-color',heatSurferColor(entrant.id));detail.replaceChildren();
  const heading=document.createElement('div');heading.className='finish-detail-heading';
  const name=document.createElement('b');name.textContent=`${entrant.name} · Wave ${wave.number}`;
  const result=document.createElement('span');result.textContent=`${wave.score.toFixed(2)} / 10`;heading.append(name,result);
  const cards=document.createElement('div');cards.className='finish-ledger-judges';
  wave.cards.forEach((score,i)=>{
   const country=snapshot!.judges[i],dropped=wave.dropped.includes(i),card=document.createElement('div');card.classList.toggle('is-dropped',dropped);
   const flag=document.createElement('img');flag.src=country.flag;flag.alt=country.name;flag.width=30;flag.height=20;
   const code=document.createElement('small');code.textContent=country.code;
   const value=document.createElement('strong');value.textContent=score.toFixed(1);
   const status=document.createElement('span');status.textContent=dropped?'DROPPED':'COUNTED';
   card.setAttribute('aria-label',`Judge ${i+1}, ${country.name}: ${score.toFixed(1)}, ${dropped?'dropped':'counted'}`);card.append(flag,code,value,status);cards.append(card);
  });
  const note=document.createElement('p');note.className='finish-detail-rule';note.textContent='Highest + lowest dropped. Remaining three averaged.';
  detail.append(heading,cards,note);
  if(wave.criteria){const block=document.createElement('dl');block.className='finish-criteria';block.style.cssText='display:grid;grid-template-columns:1fr auto;gap:8px 24px;margin-top:16px';
   for(const [key,label] of [['commitment','Commitment & risk'],['difficulty','Degree of difficulty'],['execution','Execution'],['variety','Variety / range'],['combination','Combination'],['speedPowerFlow','Speed / power / flow']] as const){const raw=wave.criteria[key];if(raw===undefined)continue;const term=document.createElement('dt'),value=document.createElement('dd');term.textContent=label;value.textContent=`${Math.round(raw*100)} / 100`;value.style.margin='0';block.append(term,value);}detail.append(block);
   const explanation=document.createElement('p');explanation.textContent='Each move is graded on its own: its difficulty, how perfectly it was done, its risk and the size of the wave. The best move sets the wave; others add only what they show that is new, so repeats add little. Linked majors, speed and flow lift it. Marks are hard to come by: an average wave is a 3 or a 4, and 9+ needs majors done perfectly. Every error takes marks off.';detail.append(explanation);
  }
 }
 return {update(heat:HeatSnapshot){
  snapshot=heat;rows.replaceChildren();detail.hidden=true;
  for(const entrant of heat.standings){
   const counting=new Set(entrant.best.map(w=>w.id));
   const row=document.createElement('section');row.className='finish-wave-row';row.style.setProperty('--surfer-color',heatSurferColor(entrant.id));row.setAttribute('aria-label',`${entrant.name} wave scores`);
   const header=document.createElement('div');header.className='finish-wave-row-heading';
   const rank=document.createElement('i');rank.textContent=String(entrant.rank);rank.setAttribute('aria-label',`Position ${entrant.rank}`);
   const flag=document.createElement('img');flag.src=`/flags/${surferProfile(entrant.surferId).flag}.svg`;flag.alt=surferProfile(entrant.surferId).country;
   const name=document.createElement('b');name.textContent=entrant.name;
   const role=document.createElement('small');role.textContent=entrant.computer?'CPU':'YOU';
   const total=document.createElement('span');total.className='finish-wave-row-total';total.innerHTML=`<b>${entrant.total.toFixed(2)}</b><small>/20</small>`;
   header.append(rank,flag,name,role,total);row.append(header);
   const waves=document.createElement('div');waves.className='finish-wave-sequence';
   if(!entrant.waves.length){const empty=document.createElement('p');empty.textContent='No scored waves yet';waves.append(empty);}
   for(const wave of entrant.waves){
    const counts=counting.has(wave.id),button=document.createElement('button');button.type='button';button.className='finish-wave-chip';button.dataset.counting=String(counts);button.dataset.entrant=entrant.id;button.dataset.wave=wave.id;button.setAttribute('aria-pressed','false');button.setAttribute('aria-label',`${entrant.name}, wave ${wave.number}, ${wave.score.toFixed(2)} out of 10${counts?', counting wave':''}`);
    button.innerHTML=`<small>W${String(wave.number).padStart(2,'0')}</small><strong>${wave.score.toFixed(2)}</strong><span>${counts?'■ COUNTING':'SCORED'}</span>`;
    button.onclick=()=>select(entrant.id,wave.id);waves.append(button);
   }
   row.append(waves);rows.append(row);
  }

 }};
}
