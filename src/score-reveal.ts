import {heatStandings,interferencePenalty,scoreNeededToLead,type HeatState} from './surf-heat';
import {surferProfile} from './surf-roster';
import {judgeSpread} from './surf-judge-panel';
export {judgeSpread};
import './score-reveal.css';

/**
 * The judges' score, revealed (the user, Nov 25 2026: after a pool wave the score was "barely shown or announced so
 * theres no reward or build up on nerves"; then "design a little more like WSL"). A contest broadcast's score graphic
 * over the stopped game: flat panels, upright condensed capitals, a jersey colour for each surfer. The five judges'
 * scores come up one at a time (the high and the low greyed, as they are dropped), the wave score drops into its box, the
 * rival's answer lands on the heat board under it, and each surfer's line says where he stands: LEADS BY, or NEEDS a score.
 * Built for any heat: the pool's runs use it first; a timed heat reads the same without the "of 4".
 * Any key, button or click skips to the end of the build-up; the button there moves on.
 */
export const SCORE_REVEAL={
 /** Seconds: the board in, each judge's score, the hold before the wave score, its roll, then the rival and the board. */
 intro:.55,card:.32,hold:.55,roll:.9,rival:.9,settle:.6,
 /** The judges' scores come up three quickly, then the last two drop in one at a time, each after `wait` (the user: "show
  * 2-3 scores then the last 1-2 drop into place"). */quick:3,wait:.8,

 /** Jersey colours, the player's then the rival's (no red: the HUD's palette). */jerseys:['#ffe23d','#2bb6e6'],
} as const;
export interface ScoreRevealCues {/** A judge's score comes up. */card?:()=>void;/** The wave score lands. */score?:(excellent:boolean)=>void}

const el=<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,text='',parent?:HTMLElement)=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;parent?.append(n);return n;};
const word=(score:number)=>score>=8?'EXCELLENT':score>=6?'GOOD':score>=4?'AVERAGE':score>=2?'FAIR':'POOR';

/** The reveal's words, apart from its drawing. `tags` is each entrant's line on the board, by entrant id. */
export function scoreRevealText(heat:HeatState,score:number){
 const snap=heatStandings(heat),me=snap.standings.find(e=>e.id==='player')!,rival=snap.standings.find(e=>e.id!=='player');
 const n=heat.entrants[0].waves.length;
 const won=!!rival&&me.total>rival.total,tied=!!rival&&me.total===rival.total;
 const tags:Record<string,string>={};
 for(const e of snap.standings){
  const best=Math.max(0,...snap.standings.filter(o=>o.id!==e.id).map(o=>o.total)),chase=scoreNeededToLead(snap,e.id);
  tags[e.id]=heat.finished?(e.rank===1&&e.total>best?'WINNER':e.total===best?'TIED':'')
   :chase.kind==='leading'?`LEADS BY ${(e.total-best).toFixed(2)}`:chase.kind==='one-wave'?`NEEDS ${chase.score!.toFixed(2)}`:chase.kind==='two-waves'?'NEEDS TWO SCORES':chase.kind==='tied'||chase.kind==='perfect-tie'?'TIED':'';
 }
 return {
  kicker:heat.runs?`WAVE ${n} OF ${heat.runs}`:`WAVE ${n}`,
  word:word(score),tags,
  standing:heat.finished?(won?'HEAT WON':tied?'HEAT TIED':'HEAT LOST'):'',
  next:heat.finished?'VIEW EVENT DRAW':heat.runs?`TAKE WAVE ${n+1}`:'PADDLE BACK OUT',
  won,
 };
}

/** `event`: the broadcast's top line ('WAVE POOL · ROUND ONE'). */
export function showScoreReveal(heat:HeatState,score:number,next:()=>void,cues:ScoreRevealCues={},instant=false,event='',note=''){
 document.getElementById('score-reveal')?.remove();
 const T=SCORE_REVEAL,text=scoreRevealText(heat,score),snap=heatStandings(heat);
 const me=heat.entrants[0],rival=heat.entrants[1],wave=me.waves.at(-1),answer=heat.runs?rival?.waves.find(w=>w.number===wave?.number):undefined;
 const jersey=(id:string)=>T.jerseys[Math.max(0,heat.entrants.findIndex(e=>e.id===id))%T.jerseys.length];
 const root=el('section','score-reveal');root.id='score-reveal';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',heat.finished?'Heat result':'Wave score');
 const board=el('div','sr-board','',root);
 // The top line: the event and the heat, and which wave this is.
 const bar=el('div','sr-bar','',board);el('span','sr-event',event||'PUNX PRO TOUR',bar);el('span','sr-wave',text.kicker,bar);
 // The surfer just scored: jersey, flag, name; his wave score in its box on the right.
 const top=el('div','sr-top','',board),who=el('div','sr-who','',top);
 el('i','sr-jersey','',who).style.background=jersey(me.id);
 {const p=surferProfile(me.surferId),flag=el('img','sr-flag','',who);flag.src=`/flags/${p.flag}.svg`;flag.alt=p.country;}
 el('h2','sr-name',me.name.toUpperCase(),who);
 const big=el('div','sr-score','',top);el('small','','WAVE SCORE',big);const num=el('strong','','0.00',big);
 // The judges' five scores, in order; the high and the low are the dropped ones.
 const cards=wave?judgeSpread(score,heat.seed,wave.number):[],hi=cards.indexOf(Math.max(...cards)),lo=cards.lastIndexOf(Math.min(...cards));
 const judges=el('div','sr-judging','',board);el('small','',"JUDGES' SCORES",judges);
 const row=el('ol','sr-judges','',judges),tiles=cards.map((c,i)=>{const li=el('li','sr-judge','',row),judge=snap.judges[i];if(judge){const flag=el('img','','',li);flag.src=judge.flag;flag.alt=judge.name;el('small','',judge.code,li);}else el('small','',`J${i+1}`,li);el('b','',c.toFixed(1),li);if(i===hi||i===lo)li.dataset.dropped='true';if(i>=T.quick)li.dataset.late='true';return li;});
 const grade=el('span','sr-word',text.word,judges);grade.dataset.excellent=String(score>=8);
 // The heat board: each surfer's two counting waves and total, and what he leads by or needs.
 const table=el('ol','sr-standings','',board);
 {const head=el('li','sr-head','',table);el('span','','',head);el('em','','HEAT',head);el('small','','BEST TWO',head);el('b','','TOTAL',head);el('u','','',head);}
 for(const e of snap.standings){
  const li=el('li','',undefined,table);li.dataset.you=String(!e.computer);li.style.setProperty('--jersey',jersey(e.id));
  el('span','',`${e.rank}`,li);el('em','',e.name.toUpperCase(),li);
  const waves=el('small','','',li);const penalty=interferencePenalty(e.best[1],e.interferences);
  for(const w of [0,1]){const box=el('i','',e.best[w]?(w===1&&penalty?penalty.counts:e.best[w].score).toFixed(2):'–',waves);if(w===1&&penalty){box.dataset.penalty='true';box.title=`${e.best[1].score.toFixed(2)} · ${penalty.note}`;}if(e.computer&&answer&&e.best[w]?.id===answer.id)box.dataset.fresh='true';}
  el('b','',e.total.toFixed(2),li);el('u','',text.tags[e.id]??'',li);
  if(penalty)el('li','sr-penalty',`${e.name.toUpperCase()} · ${penalty.note} (${e.best[1].score.toFixed(2)})`,table);
 }
 const versus=el('p','sr-versus','',board);
 if(answer){el('span','',`${rival.name.toUpperCase()} · WAVE ${answer.number}`,versus);el('b','',answer.score.toFixed(2),versus);}
 // The judges' note (judges-note.ts): why the wave scored what it did, once the scores are up.
 if(note){const line=el('p','sr-note','',board);el('small','',"JUDGES' NOTE",line);el('span','',note,line);}
 const foot=el('div','sr-foot','',board),standing=el('p','sr-standing',text.standing,foot);standing.dataset.won=String(heat.finished&&text.won);
 const button=el('button','sr-next',text.next,foot);button.type='button';
 document.body.append(root);

 let stage=-1,frame=0,done=false,rolled=false;
 // When each judge's score comes up: the first few quickly, the rest held back and dropped in one at a time.
 const at=cards.map((_,i)=>T.intro+(i<T.quick?i*T.card:(T.quick-1)*T.card+(i-T.quick+1)*T.wait));
 const start=performance.now(),scoreAt=(at.at(-1)??T.intro)+T.hold,rivalAt=scoreAt+T.roll+.35,endAt=rivalAt+(answer?T.rival:0)+T.settle;
 const finish=()=>{
  if(done)return;done=true;cancelAnimationFrame(frame);
  tiles.forEach(t=>t.dataset.shown='true');num.textContent=score.toFixed(2);big.dataset.landed='true';big.dataset.rolling='false';root.dataset.stage='done';
  if(!rolled){rolled=true;cues.score?.(score>=8);}
  button.focus();
 };
 const step=()=>{
  const t=(performance.now()-start)/1000;
  for(let i=0;i<tiles.length;i++)if(t>=at[i]&&tiles[i].dataset.shown!=='true'){tiles[i].dataset.shown='true';cues.card?.();}
  if(t>=scoreAt){
   // The roll: fast numbers easing onto the score, so the last tenths are read as they land.
   const k=Math.min(1,(t-scoreAt)/T.roll),ease=1-(1-k)**3;
   num.textContent=(k<1?score*ease+(1-ease)*(Math.random()*10*(1-k)):score).toFixed(2);big.dataset.rolling=String(k<1);
   if(k>=1&&!rolled){rolled=true;big.dataset.landed='true';cues.score?.(score>=8);}
  }
  const now=t<scoreAt?0:t<rivalAt?1:t<endAt?2:3;
  if(now!==stage){stage=now;root.dataset.stage=['judges','score','rival','done'][now];}
  if(t>=endAt){finish();return;}
  frame=requestAnimationFrame(step);
 };
 let gone=false,padHeld=true,padFrame=0;
 const leave=()=>{if(gone)return;gone=true;cancelAnimationFrame(padFrame);window.removeEventListener('keydown',onKey,true);root.remove();next();};
 // Any key or click skips the build-up; once it is up, the button (Enter, ✕ on the pad through its focus) moves on.
 // (The game's own keys, Space to pause among them, never see a key pressed here.)
 const onKey=(e:KeyboardEvent)=>{e.stopImmediatePropagation();if(e.repeat)return;if(!done){e.preventDefault();finish();return;}if(e.code==='Enter'||e.code==='Space'){e.preventDefault();leave();}};
 // The pad's ✕ (or its Options): the same, on its press.
 const pad=()=>{
  if(gone)return;const down=[...(navigator.getGamepads?.()??[])].some(p=>p&&(p.buttons[0]?.pressed||p.buttons[9]?.pressed));
  if(down&&!padHeld){if(done)leave();else finish();}
  padHeld=down;if(!gone)padFrame=requestAnimationFrame(pad);
 };
 padFrame=requestAnimationFrame(pad);
 window.addEventListener('keydown',onKey,true);
 root.addEventListener('pointerdown',e=>{if(!done){e.preventDefault();finish();}});
 button.addEventListener('click',()=>{if(done)leave();else finish();});
 if(instant)finish();else{root.dataset.stage='judges';frame=requestAnimationFrame(step);}
 return {root,finish};
}
