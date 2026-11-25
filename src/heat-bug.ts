import './heat-bug.css';
import {HEAT_SECONDS,heatStandings,type HeatState} from './surf-heat';
import {heatNews,heatRunsView,type HeatBoardEvent} from './heat-board';
import {bugNeeds,bugRound,bugSide,headshotStyle} from './heat-bug-data';

/**
 * The heat's score bug along the bottom of the screen, as a Madden broadcast's (user, Oct 2026: "design a madden NFL
 * type HUD that sits along bottom of screen"). Left to right: the brand (STAB, SURFER, WCT); the match (each surfer's
 * headshot, flag and heat total, VS between); the heat (its round, the time left, who has priority); and what second
 * place needs for first. The headshots are rectangular crops of the arcade portraits, filling their blocks ("keep the
 * head shot cutoffs rectangular so we have no white spots"). Writes the DOM only on change.
 */
export function createHeatBug(parent:HTMLElement=document.body){
 const root=document.createElement('section');root.id='heat-bug';root.hidden=true;root.setAttribute('aria-label','Heat score');
 // (The flag a block the headshot's size beside it, the name's abbreviation big across it (user, Oct 2026: "we need a
 // better idea for name abbrev its too hard to see there"); a surfer without a flag, the name on navy.)
 const side=(key:'a'|'b')=>`<div class="bug-side bug-${key}"><span class="bug-shot"><b></b></span><span class="bug-flag"><b class="bug-abbr"></b></span><strong class="bug-total"></strong></div>`;
 root.innerHTML=`<div class="bug-brand"><span class="bug-mark"><img src="/assets/brand/punx-logo-white.svg" alt="PUNX"></span><b>SURFER</b><i>WCT</i></div>`
  +`<div class="bug-match">${side('a')}<span class="bug-vs">VS</span>${side('b')}<div class="bug-live"></div></div>`
  +`<div class="bug-heat"><span class="bug-round"><small></small><b></b></span><b class="bug-clock"></b><span class="bug-priority"><i>P</i><b></b></span></div>`
  +`<div class="bug-needs"><small></small><b></b></div><p class="bug-news" hidden></p>`;
 parent.append(root);
 const q=<T extends HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const sides=(['a','b'] as const).map(k=>({root:q(`.bug-${k}`),shot:q(`.bug-${k} .bug-shot`),initials:q(`.bug-${k} .bug-shot b`),flag:q(`.bug-${k} .bug-flag`),abbr:q(`.bug-${k} .bug-abbr`),total:q(`.bug-${k} .bug-total`)}));
 const round=[q('.bug-round small'),q('.bug-round b')],clock=q('.bug-clock'),priority=q('.bug-priority'),priorityName=q('.bug-priority b');
 const needs=q('.bug-needs'),needsWho=q('.bug-needs small'),needsValue=q('.bug-needs b'),news=q('.bug-news');
 let event:HeatBoardEvent={},previous='',previousClock='',previousNews='';
 const text=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value;};
 return {
  root,
  setEvent(next:HeatBoardEvent){event=next;previous='';},
  /** As the board's update (surf-heat-hud.ts): the heat, whether the bug shows, and a career session's own clock. */
  update(heat:HeatState,active:boolean,paused:boolean,waveComplete=false,view?:{clock:string;status:string}){
   if(root.hidden===active)root.hidden=!active;if(!active)return;
   view??=heatRunsView(heat);
   const seconds=view?-1:Math.ceil(Math.max(0,HEAT_SECONDS-heat.elapsed));
   const time=view?view.clock:`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
   if(time!==previousClock){previousClock=time;text(clock,time);clock.dataset.urgent=String(!view&&seconds<=30);}
   const line=heatNews(heat,seconds,paused,waveComplete,view);if(line!==previousNews){previousNews=line;text(news,line);news.hidden=!line;}
   const signature=`${heat.entrants.map(e=>`${e.id}:${e.name}:${e.waves.map(w=>w.score).join(',')}`).join('|')}:${heat.priority?.queue.join(',')??''}:${JSON.stringify(event)}`;
   if(signature===previous)return;previous=signature;
   const standings=heatStandings(heat).standings,bySlot=heat.entrants.slice(0,2).map(e=>standings.find(s=>s.id===e.id)!);
   root.dataset.solo=String(bySlot.length<2);
   sides.forEach((el,i)=>{
    const e=bySlot[i];el.root.hidden=!e;if(!e)return;
    const who=bugSide(heat,e);el.root.title=who.name;el.root.style.setProperty('--surfer-accent',who.accent);
    if(who.portrait){Object.assign(el.shot.style,headshotStyle(who.portrait.url,who.portrait.crop));text(el.initials,'');}
    else{el.shot.style.backgroundImage='none';text(el.initials,who.initials);}
    el.flag.style.backgroundImage=who.flag?`linear-gradient(#06101a40,#06101a73),url("/flags/${who.flag}.svg")`:'none';
    text(el.abbr,who.abbr);text(el.total,e.total.toFixed(2));
    el.root.classList.toggle('is-leading',standings.length>1&&e.rank===1&&e.total>0&&standings.filter(s=>s.rank===1).length===1);
   });
   const [over,main]=bugRound(event);text(round[0],over);round[0].hidden=!over;text(round[1],main);
   const holder=heat.priority?.queue[0],holderSide=bySlot.find(e=>e.id===holder);
   priority.hidden=!holderSide;if(holderSide)text(priorityName,bugSide(heat,holderSide).abbr);
   const need=bugNeeds(heat);needs.hidden=!need;if(need){text(needsWho,`${need.who} NEEDS`);text(needsValue,need.value);needsValue.classList.toggle('is-score',/^\d/.test(need.value));}
  },
  dispose(){root.remove();},
 };
}
export type HeatBug=ReturnType<typeof createHeatBug>;
