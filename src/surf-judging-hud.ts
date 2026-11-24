import type {SurfScoring} from './surf-scoring';
import {judgeSurfWave,gradeManeuver,MANEUVER_BANDS} from './surf-wave-judging';
import type {SessionRecords} from './surf-session-records';
import './surf-judging-hud.css';

/** Fits alongside the existing ride score, rather than replacing its celebration. */
export function createSurfJudgingHud(){
 const root=document.createElement('details');root.id='surf-judging-hud';root.hidden=true;root.setAttribute('aria-label','Live scoring breakdown');
 root.innerHTML='<summary><span>WAVE CRITERIA</span><strong class="judge-live">0.00 / 10</strong></summary><div class="judge-content"><p class="judge-context"></p><p class="judge-move">Link your first section</p><dl></dl><p class="judge-equation"></p><p class="judge-coach"></p><p class="judge-flow"></p><p class="judge-pbs"></p></div>';
 document.body.append(root);
 const get=(s:string)=>root.querySelector<HTMLElement>(s)!;
 const live=get('.judge-live'),context=get('.judge-context'),move=get('.judge-move'),list=get('dl'),equation=get('.judge-equation'),coach=get('.judge-coach'),flow=get('.judge-flow'),pbs=get('.judge-pbs');
 const labels=['Move grade','Execution','Commitment & risk','Variety','Combination','Speed / power / flow'];
 const values=labels.map(label=>{const term=document.createElement('dt'),value=document.createElement('dd');term.textContent=label;list.append(term,value);return value;});
 const write=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value;};
 const pct=(n:number|undefined)=>`${Math.round((n??0)*100)} / 100`;
 let mode:boolean|undefined,elapsed=1;
 return {update(score:SurfScoring,dt:number,options:{visible:boolean;heat:boolean;practice?:boolean;used?:number;limit?:number;best:SessionRecords;stack?:number}){
  root.hidden=!options.visible;if(!options.visible)return;
  if(mode!==options.heat){mode=options.heat;root.open=mode&&window.innerHeight>900;elapsed=1;}
  elapsed+=Math.max(0,dt);if(elapsed<.15)return;elapsed=0;
  const judging=judgeSurfWave(score.judged,options.stack),m=score.active??score.last,c=judging.criteria;
  const graded=m&&!m.lame&&m.status!=='bailed'?gradeManeuver(m):undefined;
  const repeats=graded?judging.moves?.filter(x=>x.maneuver===graded.maneuver).length??0:0;
  write(live,`${judging.score.toFixed(2)} / 10`);
  write(context,options.heat?`HEAT · Best 2 count · ${options.used??0}/${options.limit??10} waves used`:options.practice?'PRACTICE / REPLAY · Personal bests disabled':'FREE SURF · Personal bests saved on this device');
  write(move,m?`${m.status==='building'?'BUILDING':m.status==='bailed'?'LOST':'BANKED'} · ${m.name}${graded?` · ${graded.grade.toFixed(1)}`:''}`:'Link your first section');
  list.hidden=!graded;equation.hidden=!c;
  if(graded){
   const text=[`${graded.grade.toFixed(1)} · ${MANEUVER_BANDS[graded.maneuver].label} tops out at ${graded.ceiling.toFixed(1)}`,graded.execution.toUpperCase(),`${Math.round(graded.risk*100)} / 100`,
    repeats>1?`repeat ×${repeats} · adds little`:pct(c?.variety),pct(c?.combination),pct(c?.speedPowerFlow)];
   values.forEach((el,i)=>write(el,text[i]));
  }
  if(c){const counted=judging.moves?.filter(x=>x.counted).length??0;write(equation,`Best move counts in full · ${counted} move${counted===1?'':'s'} counted · execution ${pct(c.execution)}${judging.errors?` · ${judging.errors} error${judging.errors>1?'s':''}`:''}${judging.stack?` · stacks +${judging.stack.toFixed(2)}`:''}`);}
  write(coach,m?.status==='bailed'?`${m.lame?'Lame: held too long.':'Move lost.'} Errors take marks off and stop a wave reaching 9+.`
   :repeats>1?'Same move again: it adds next to nothing. Show range with a different kind of move.'
   :graded&&graded.execution!=='perfect'?'Not perfect: hit the gauge dead centre, land square and commit at the lip.'
   :c&&c.variety<.34?'Mix rail turns, lip moves, airs and barrels: range lifts the score.'
   :'The hardest moves, done perfectly, on the biggest waves earn 8+.');
  write(flow,`LIVE FLOW ${score.flowFactor.toFixed(2)}× · ${score.flowSeconds.toFixed(1)}s on the water`);
  write(pbs,`BESTS · Air ${options.best.biggestAir.toFixed(1)}m · Tube ${options.best.longestTube.toFixed(1)}s · Wave ${Math.round(options.best.highestWave).toLocaleString()} pts`);
  root.dataset.waveScore=String(judging.score);root.dataset.flow=String(score.flowFactor);root.dataset.repeat=String(Math.max(0,repeats-1));
 },dispose(){root.remove();}};
}
