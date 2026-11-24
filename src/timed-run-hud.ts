import {COMBO_WORD,type ComboLetter} from './combo-letters';
import {TIMED_RUN,type RunRecord,type RunSummary,type RunTarget,type RunWave} from './timed-run';
import {createSelectPadInput} from './player-select-input';
import {createConfiguredScreenMusic} from './screen-music';
import {riderProfile} from './surf-roster';
import type {RunScore} from './high-score-table';
import './timed-run-hud.css';

export interface RunHudView {
 visible:boolean;remaining:number;
 /** The run's score: its best two waves, the one being ridden among them. */score:number;
 /** The waves that count now, best first (timed-run.ts counting()). */counting?:readonly RunWave[];
 /** The next target and the score of the one before it; none once the last is beaten. */next?:{target:RunTarget;from:number};
 /** What the wave being ridden (or the next) needs on its own for that target: the heat's NEEDS. */needs?:{target:RunTarget;points:number};
 letters?:readonly ComboLetter[];combo:boolean;
 /** The next letter coming up and what it asks, in plain words ("TO GET C HIT THE LIP OR AIR RIGHT AT IT"). */hint?:string;
 /** The horn has gone and the wave is still being ridden. */over:boolean;
}
export type RunCallTone='target'|'letter'|'combo'|'lost'|'horn';
export interface RunResultsActions {again:()=>void;freeSurf:()=>void;menu:()=>void}
/** The break's high scores (high-scores.ts), best first, and this run's place in them (-1: not in them). */
export interface RunHighScores {runs:readonly RunScore[];rank:number}
/** Rows of the results' HIGH SCORES list: the top five, and this run under them when it placed lower. */
export const HIGH_SCORES_SHOWN=5;
const MONTHS=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
/** "15 NOV" (with the year when it isn't this one); none for a best carried over from an old record (no date of its own). */
function runDate(r:RunScore,now=new Date()){
 if(!r.waves.length)return '';
 const d=new Date(r.at);return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear()!==now.getFullYear()?` ${d.getFullYear()}`:''}`;
}
function highScoreRows(scores:RunHighScores){
 const row=(r:RunScore,i:number)=>`<li data-this="${i===scores.rank}"><span>${i+1}</span><b>${points(r.score)}</b><em>${r.surferId?esc(riderProfile(r.surferId).name.toUpperCase()):''}</em><time>${runDate(r)}</time></li>`;
 const top=scores.runs.slice(0,HIGH_SCORES_SHOWN).map(row),own=scores.rank>=HIGH_SCORES_SHOWN?scores.runs[scores.rank]:undefined;
 return top.join('')+(own?row(own,scores.rank):'');
}

const esc=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!));
const points=(n:number)=>Math.round(n).toLocaleString('en-US');
const clock=(seconds:number)=>{const s=Math.max(0,Math.ceil(seconds));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
/** A call (GROM SCORE!, C-O-M-B-O!) holds this long (seconds); a near miss's reason, in the hint's place, this long. */
const CALL_SECONDS=1.8,MISS_SECONDS=2.6;

/** The 2-minute run on screen (timed-run.ts): the clock under the location tag in the top left corner; across the top
 * centre one line (the run's points, the next target and its bar, what a wave NEEDS for it, the best two waves as the
 * heat board shows them), the C-O-M-B-O letters under it with what the next one asks (or why a try for one missed); big
 * calls under that, and the results when the run is over. Modern HUD style: text on the scene with shadows, one accent. */
export function createTimedRunHud(){
 const root=document.createElement('section');root.id='run-hud';root.hidden=true;root.setAttribute('aria-label','Two-minute run');
 root.innerHTML=`<div class="run-row"><div class="run-points"><strong>0</strong><span>PTS</span></div>`
  +`<div class="run-target"><span class="run-target-name"></span><span class="run-target-score"></span><i aria-hidden="true"><b></b></i></div>`
  +`<div class="run-needs"><em>NEEDS</em><strong></strong></div>`
  +`<div class="run-pair" aria-label="The two waves that count"><span class="run-pair-cap">BEST 2</span>${'<span class="run-chip"><i></i><b>—</b></span>'.repeat(TIMED_RUN.counting)}</div></div>`
  +`<div class="run-letters" aria-label="C-O-M-B-O letters">${COMBO_WORD.map(c=>`<span>${c}</span>`).join('')}</div><em class="run-letter-hint" role="status" hidden></em>`;
 const head=document.createElement('div');head.id='run-clock';head.className='run-head';head.hidden=true;
 head.innerHTML='<span class="run-kicker">2-MIN RUN</span><strong class="run-clock">2:00</strong>';
 const call=document.createElement('div');call.id='run-call';call.setAttribute('role','status');call.setAttribute('aria-live','polite');
 const results=document.createElement('section');results.id='run-results';results.hidden=true;results.setAttribute('aria-label','Run results');
 document.body.append(root,head,call,results);
 const clockEl=head.querySelector<HTMLElement>('.run-clock')!,kicker=head.querySelector<HTMLElement>('.run-kicker')!,pointsEl=root.querySelector<HTMLElement>('.run-points strong')!;
 const targetName=root.querySelector<HTMLElement>('.run-target-name')!,targetScore=root.querySelector<HTMLElement>('.run-target-score')!,bar=root.querySelector<HTMLElement>('.run-target b')!;
 const letterEls=[...root.querySelectorAll<HTMLElement>('.run-letters span')];
 const chips=[...root.querySelectorAll<HTMLElement>('.run-chip')].map(el=>({el,tag:el.querySelector('i')!,points:el.querySelector('b')!}));
 const needsEl=root.querySelector<HTMLElement>('.run-needs')!,needsPoints=needsEl.querySelector('strong')!,hintEl=root.querySelector<HTMLElement>('.run-letter-hint')!;
 const shown={clock:'',kicker:'',points:'',pair:'',name:'',score:'',needs:'',bar:'',letters:'',hint:'',urgent:'',hidden:true};
 let callAge=CALL_SECONDS,callSticky=false,missAge=MISS_SECONDS,missText='';
 const pad=createSelectPadInput();let music:ReturnType<typeof createConfiguredScreenMusic>,buttons:HTMLButtonElement[]=[];
 function showCall(text:string,tone:RunCallTone,sticky=false){call.textContent=text;call.dataset.tone=tone;call.classList.remove('run-call-on');void call.offsetWidth;call.classList.add('run-call-on');callAge=0;callSticky=sticky;}
 function clearCall(){call.classList.remove('run-call-on');call.textContent='';callSticky=false;callAge=CALL_SECONDS;}
 function hideResults(){results.hidden=true;results.innerHTML='';buttons=[];music?.reset();}
 return {
  get resultsOpen(){return !results.hidden;},
  update(view:RunHudView,dt:number){
   const hidden=!view.visible;
   if(hidden!==shown.hidden){shown.hidden=hidden;root.hidden=hidden;head.hidden=hidden;}
   const step=Math.max(0,Math.min(.1,dt));callAge+=step;missAge+=step;
   if(!callSticky&&callAge>=CALL_SECONDS&&call.classList.contains('run-call-on'))clearCall();
   if(hidden)return;
   const c=clock(view.remaining);if(c!==shown.clock){shown.clock=c;clockEl.textContent=c;}
   const k=view.over?'FINISH YOUR WAVE':'2-MIN RUN';if(k!==shown.kicker){shown.kicker=k;kicker.textContent=k;}
   const urgent=String(view.over||view.remaining<=10);if(urgent!==shown.urgent){shown.urgent=urgent;head.dataset.urgent=urgent;}
   const p=points(view.score);if(p!==shown.points){shown.points=p;pointsEl.textContent=p;}
   // The two that count, as the heat board's BEST 2: each wave's number (NOW for the one being ridden) and its points.
   const pair=(view.counting??[]).map(w=>`${w.live?'now':w.wave}:${w.points}`).join('|');
   if(pair!==shown.pair){shown.pair=pair;chips.forEach((c,i)=>{const w=view.counting?.[i];
    c.tag.textContent=w?w.live?'NOW':`W${w.wave}`:'';c.points.textContent=w?points(w.points):'—';c.el.dataset.live=String(!!w?.live);c.el.dataset.empty=String(!w);});}
   const needs=view.needs?points(view.needs.points):'';
   if(needs!==shown.needs){shown.needs=needs;needsPoints.textContent=needs;needsEl.hidden=!needs;}
   const last=TIMED_RUN.tiers[TIMED_RUN.tiers.length-1].label;
   const name=view.next?view.next.target.label:`${last} BEATEN`,score=view.next?points(view.next.target.score):'';
   if(name!==shown.name){shown.name=name;targetName.textContent=name;}
   if(score!==shown.score){shown.score=score;targetScore.textContent=score;}
   const fill=view.next?Math.max(0,Math.min(1,(view.score-view.next.from)/Math.max(1,view.next.target.score-view.next.from))):1;
   const width=`${(fill*100).toFixed(1)}%`;if(width!==shown.bar){shown.bar=width;bar.style.width=width;}
   const letters=view.combo?'done':view.letters?.map(l=>l.collected?'1':'0').join('')??'off';
   // A near miss's reason holds the hint's place a moment, then the next letter's ask comes back.
   const missing=missAge<MISS_SECONDS&&!view.combo,hint=view.combo?'':missing?missText:view.hint??'';
   if(hint!==shown.hint||String(missing)!==hintEl.dataset.miss){shown.hint=hint;hintEl.textContent=hint;hintEl.hidden=!hint;hintEl.dataset.miss=String(missing);}
   if(letters!==shown.letters){shown.letters=letters;root.dataset.letters=letters==='done'?'done':letters==='off'?'off':'on';letterEls.forEach((el,i)=>el.dataset.got=String(letters==='done'||letters[i]==='1'));}
  },
  /** A big call across the top: a target beaten, a letter, C-O-M-B-O, letters lost; `sticky` holds it (the horn). */
  call:showCall,clearCall,
  /** A try for a letter missed: why ("C · 6M SHORT OF IT"), flashed in the hint's place under the letters. */
  miss(reason:string){missText=reason;missAge=0;hintEl.classList.remove('run-miss-on');void hintEl.offsetWidth;hintEl.classList.add('run-miss-on');},
  /** The run is over: its count, the break's record, and what next. */
  showResults(summary:RunSummary,record:RunRecord,newBest:boolean,where:string,actions:RunResultsActions,scores?:RunHighScores){
   clearCall();
   const tiers=summary.targets.map(t=>{const made=summary.tiers.includes(t.id);return `<li data-made="${made}"><span>${esc(t.label)}</span><b>${points(t.score)}</b><i>${made?'✓':''}</i></li>`;}).join('');
   // Every wave, in order, the two that count marked: a heat's wave list.
   const counts=new Set(summary.counted),waves=summary.waves.map((w,i)=>`<li data-counts="${counts.has(i)}"><span>W${i+1}</span><b>${points(w)}</b>${counts.has(i)?'<i>✓</i>':''}</li>`).join('');
   const pair=[...summary.counted].sort((a,b)=>a-b).map(i=>`W${i+1}`).join(' + ');
   results.innerHTML=`<div class="run-results-card"><span class="run-results-kicker">TIME'S UP · ${esc(where.toUpperCase())}</span>`
    +`<strong class="run-results-score">${points(summary.score)}<small>PTS</small></strong>`
    +`<span class="run-results-rule">BEST TWO WAVES${pair?` · ${pair}`:''}</span>`
    +(waves?`<ol class="run-results-waves" aria-label="Every wave, the two that count marked">${waves}</ol>`:'')
    +(newBest?'<span class="run-results-best">NEW BEST RUN</span>':`<span class="run-results-record">BEST ${points(record.best)}</span>`)
    +(scores?.runs.length?`<div class="run-results-hiscores"><span>HIGH SCORES${scores.rank>0?` · #${scores.rank+1}`:''}</span><ol aria-label="High scores at this break, best first">${highScoreRows(scores)}</ol></div>`:'')
    +`<ol class="run-results-tiers">${tiers}</ol>`
    +`<p class="run-results-line"><span data-made="${summary.combo}">C-O-M-B-O ${summary.combo?'✓':'—'}</span><span>${summary.scoringWaves} SCORING WAVE${summary.scoringWaves===1?'':'S'} · BEST ${TIMED_RUN.counting} COUNT</span><span>BEST WAVE ${points(summary.bestWave)}</span></p>`
    +`<nav class="run-results-actions"><button type="button" data-act="again">RUN IT AGAIN</button><button type="button" data-act="free">FREE SURF HERE</button><button type="button" data-act="menu">MAIN MENU</button></nav></div>`;
   buttons=[...results.querySelectorAll<HTMLButtonElement>('button')];
   const act={again:actions.again,free:actions.freeSurf,menu:actions.menu} as Record<string,()=>void>;
   buttons.forEach(b=>b.addEventListener('click',()=>{const run=act[b.dataset.act??''];if(run){hideResults();run();}}));
   results.hidden=false;pad.reset();buttons[0]?.focus();
   music??=createConfiguredScreenMusic('screen:run-results',.62);music?.update(true,document.hidden);void music?.unlock();
  },
  hideResults,
  /** Gamepad on the results: up/down picks, ✕ chooses. */
  updateResults(gamepad:Gamepad|undefined,now:number){
   if(results.hidden)return;
   music?.update(true,document.hidden);
   const intent=pad.read(gamepad,now),i=buttons.indexOf(document.activeElement as HTMLButtonElement);
   if(intent.dy||intent.dx){const next=buttons[((i<0?0:i)+(intent.dy||intent.dx)+buttons.length)%buttons.length];next?.focus();}
   else if(intent.confirm)(i>=0?buttons[i]:buttons[0])?.click();
  },
  dispose(){music?.dispose();root.remove();head.remove();call.remove();results.remove();},
 };
}
export type TimedRunHud=ReturnType<typeof createTimedRunHud>;
