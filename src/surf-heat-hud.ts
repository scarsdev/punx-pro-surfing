import {HEAT_SECONDS,HEAT_WAVE_LIMIT,heatStandings,scoreNeededToLead,type HeatState} from './surf-heat';
import {stabLogoMarkup} from './stab-logo';
import {eventTopWaves,heatBoardName,heatRoundLabel,type HeatBoardEvent} from './heat-board';
import './surf-heat-hud.css';

export function heatSurferColor(id:string){return ({player:'#ef615b','cpu-0':'#59b4ed','cpu-1':'#f4ca60','cpu-2':'#e9f1ef'} as Record<string,string>)[id]??'#b9e9e0';}

const TOP_WAVES_MS=9000;

/** The WSL's broadcast board: colour, name, total, best two and what each surfer needs, with priority on
 * the colour (P, then 2, 3…) and a status bar beneath when there is news. While the player rides it folds
 * to colour, name and total; between rides the event's top five waves show beneath it after they change.
 * Driven by the same standings as the final report. */
export function createSurfHeatHud(){
 const root=document.createElement('section');root.id='heat-clock';root.hidden=true;root.setAttribute('aria-label','Heat clock and live standings');
 root.innerHTML=`<table><colgroup><col class="heat-name-col"><col class="heat-total-col"><col class="heat-pair-col"><col class="heat-needs-col"></colgroup><thead><tr><th colspan="2" scope="colgroup"><div class="heat-heading"><span class="heat-brand">${stabLogoMarkup()}</span><strong class="heat-time">3:00</strong><span class="heat-round"><b>R1</b><b>H1</b></span></div><span class="heat-sr-only">Surfer and total out of 20</span></th><th scope="col" class="heat-detail">BEST 2 <span>SCORES</span><span class="heat-sr-only">out of 10</span></th><th scope="col" class="heat-detail">NEEDS</th></tr></thead><tbody></tbody></table><p class="heat-status" hidden></p><section class="heat-top" hidden aria-label="Event's top five waves"><h2>EVENT’S TOP 5 WAVES</h2><ol></ol></section>`;
 document.body.append(root);
 // Share the rendered boundary with the left gauge, including extra entrants
 // and narrow-screen footer wrapping. Observe layout, never poll each frame.
 const placeGauge=()=>document.body.style.setProperty('--heat-hud-bottom',`${root.getBoundingClientRect().bottom}px`);
 const layout=new ResizeObserver(placeGauge);layout.observe(root);
 window.addEventListener('resize',placeGauge);
 const clock=root.querySelector('.heat-time')!,state=root.querySelector<HTMLElement>('.heat-status')!,body=root.querySelector('tbody')!;
 const round=root.querySelectorAll<HTMLElement>('.heat-round b'),top=root.querySelector<HTMLElement>('.heat-top')!,topList=top.querySelector('ol')!;
 let previous='',previousSecond=-1,previousStatus='',previousTop='',topPending=false,topUntil=0,event:HeatBoardEvent={};const waveKeys=new Map<string,string>();
 const setEvent=(next:HeatBoardEvent)=>{event=next;const [a,b]=heatRoundLabel(next);round[0].textContent=a;round[1].textContent=b;previous='';previousTop='';};
 /** `view`: a board that isn't a timed heat (the World Tour career's sessions, career-ladder.ts) puts its own words in
  * the clock's place (the waves of a showdown, a tape's goals) and its own news on the status bar. */
 return {setEvent,update(heat:HeatState,active:boolean,paused:boolean,waveComplete=false,riding=false,view?:{clock:string;status:string}){
  root.hidden=!active;if(!active)return;
  const seconds=view?-1:Math.ceil(Math.max(0,HEAT_SECONDS-heat.elapsed)),priority=heat.priority;
  // News only, as on the broadcast: the clock and the board say the rest.
  const status=view?view.status:heat.finished?'Heat complete':heat.entrants[0].waves.length>=HEAT_WAVE_LIMIT?'Wave limit · best two count':seconds===0?(waveComplete?'Horn · whitewater run-out':'Last wave · finish your ride'):paused?'Paused':priority?.queue[0]==='player'&&priority.queue.length>1?'Your priority · P to pass':'';
  if(view){if(clock.textContent!==view.clock){clock.textContent=view.clock;root.dataset.urgent='false';previousSecond=-1;}}
  else if(seconds!==previousSecond){clock.textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;root.dataset.urgent=String(seconds<=30);previousSecond=seconds;}
  if(status!==previousStatus){state.textContent=status;state.hidden=!status;previousStatus=status;}
  const compact=String(riding&&!heat.finished);if(root.dataset.compact!==compact)root.dataset.compact=compact;
  // The top five shows for a few seconds once it changes, between rides only.
  const now=performance.now();
  if(topPending&&!riding){topUntil=now+TOP_WAVES_MS;topPending=false;}
  const showTop=!riding&&now<topUntil;if(top.hidden===showTop)top.hidden=!showTop;
  const signature=`${heat.breakId}:${heat.finished}:${priority?.queue.join(',')??''}:${heat.entrants.map(e=>`${e.id}:${e.name}:${e.waves.map(w=>`${w.id}:${w.score}`).join(',')}`).join('|')}`;
  if(signature===previous)return;previous=signature;
  const best=eventTopWaves(heat,event.heats),bestKey=best.map(w=>`${w.name}:${w.score}`).join('|');
  if(bestKey!==previousTop){
   previousTop=bestKey;topPending=best.length>0;
   topList.replaceChildren(...best.map(w=>{const item=document.createElement('li'),name=document.createElement('b'),score=document.createElement('span');
    name.textContent=w.name;score.textContent=w.score.toFixed(2);if(w.inHeat)item.className='is-in-heat';item.append(name,score);return item;}));
  }
  const snapshot=heatStandings(heat),advance=snapshot.standings.length===2?'To Adv':'To 1st';body.replaceChildren();
  for(const e of snapshot.standings){
   const row=document.createElement('tr');row.className=e.computer?'':'is-player';row.style.setProperty('--surfer-color',heatSurferColor(e.id));
   const waveKey=e.waves.map(w=>`${w.id}:${w.score}`).join(',');
   if(waveKeys.has(e.id)&&waveKeys.get(e.id)!==waveKey)row.classList.add('is-updated');waveKeys.set(e.id,waveKey);
   const name=document.createElement('th');name.scope='row';
   const line=document.createElement('div');line.className='heat-surfer';
   // Priority sits on the surfer's colour: P has first choice, then 2, 3; blank while riding or out of waves.
   const order=priority?priority.queue.indexOf(e.id):-1;
   const mark=document.createElement('i');mark.textContent=order<0?'':order===0?'P':String(order+1);
   mark.setAttribute('aria-label',order<0?'No priority':order===0?'Priority':`Priority ${order+1}`);
   const label=document.createElement('b');label.textContent=heatBoardName(e.name);label.title=e.computer?e.name:`${e.name} (you)`;
   line.append(mark,label);name.append(line);
   const total=document.createElement('td');total.className='heat-total';total.textContent=e.total.toFixed(2);
   const pair=document.createElement('td');pair.className='heat-counting heat-detail';
   for(let i=0;i<2;i++){const mark=document.createElement('span');mark.textContent=e.best[i]?.score.toFixed(2)??'';pair.append(mark);}
   const needs=document.createElement('td');needs.className='heat-needs heat-detail';
   const target=scoreNeededToLead(snapshot,e.id);needs.dataset.kind=target.kind;
   if(target.kind==='one-wave'){
    const score=document.createElement('b'),caption=document.createElement('span');score.textContent=target.score!.toFixed(2);caption.textContent=advance;needs.append(score,caption);
    needs.setAttribute('aria-label',`${target.score!.toFixed(2)} on the next wave to take first place`);
   }else{
    // (The leader's needs stay blank, as on the broadcast; two waves is a combination.)
    needs.textContent={unscored:'',leading:'','two-waves':'Combo','perfect-tie':'20 to tie',tied:'Tied 1st'}[target.kind];
    if(!needs.textContent)needs.setAttribute('aria-label',target.kind==='leading'?'Leading':'No score yet');
   }
   row.append(name,total,pair,needs);body.append(row);
  }
 },dispose(){layout.disconnect();window.removeEventListener('resize',placeGauge);document.body.style.removeProperty('--heat-hud-bottom');root.remove();}};
}
