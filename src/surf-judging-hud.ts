import type {SurfScoring} from './surf-scoring';
import {judgeSurfWave} from './surf-wave-judging';
import {formulaPoints} from './surf-score-formula';
import type {SessionRecords} from './surf-session-records';
import './surf-judging-hud.css';

/** Fits alongside the existing ride score, rather than replacing its celebration. */
export function createSurfJudgingHud(){
 const root=document.createElement('details');root.id='surf-judging-hud';root.hidden=true;root.setAttribute('aria-label','Live scoring breakdown');
 root.innerHTML='<summary><span>WAVE CRITERIA</span><strong class="judge-live">0.00 / 10</strong></summary><div class="judge-content"><p class="judge-context"></p><p class="judge-move">Link your first section</p><dl></dl><p class="judge-equation"></p><p class="judge-coach"></p><p class="judge-flow"></p><p class="judge-pbs"></p></div>';
 document.body.append(root);
 const get=(s:string)=>root.querySelector<HTMLElement>(s)!;
 const live=get('.judge-live'),context=get('.judge-context'),move=get('.judge-move'),list=get('dl'),equation=get('.judge-equation'),coach=get('.judge-coach'),flow=get('.judge-flow'),pbs=get('.judge-pbs');
 const labels=['Commitment','Difficulty','Variety','Combination','Speed / power / flow','Section'];
 const values=labels.map(label=>{const term=document.createElement('dt'),value=document.createElement('dd');term.textContent=label;list.append(term,value);return value;});
 const write=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value;};
 let mode:boolean|undefined,elapsed=1;
 return {update(score:SurfScoring,dt:number,options:{visible:boolean;heat:boolean;practice?:boolean;used?:number;limit?:number;best:SessionRecords}){
  root.hidden=!options.visible;if(!options.visible)return;
  if(mode!==options.heat){mode=options.heat;root.open=mode&&window.innerHeight>900;elapsed=1;}
  elapsed+=Math.max(0,dt);if(elapsed<.15)return;elapsed=0;
  const judging=judgeSurfWave(score.completed),m=score.active??score.last,f=m?.factors;
  write(live,`${judging.score.toFixed(2)} / 10`);
  write(context,options.heat?`HEAT · Best 2 count · ${options.used??0}/${options.limit??10} waves used`:options.practice?'PRACTICE / REPLAY · Personal bests disabled':'FREE SURF · Personal bests saved on this device');
  write(move,m?`${m.status==='building'?'BUILDING':m.status==='bailed'?'LOST':'BANKED'} · ${m.name}`:'Link your first section');
  list.hidden=!f;equation.hidden=!f;
  if(f){
   const link=score.combo.phase==='linking'?score.combo.multiplier:f.combination;
   const text=[`${f.commitment.toFixed(2)}×`,`${Math.round(f.difficulty)} pts`,`${f.variety.toFixed(2)}×${f.repeat?` · repeat ${f.repeat+1}`:' · fresh'}`,`${link.toFixed(1)}×${score.combo.phase==='linking'?' pending':''}`,`${f.speedPowerFlow.toFixed(2)}×`,`${f.section.toFixed(2)}× · ${f.sectionName==='wall'?'open wall':f.sectionName==='air'?'air section':'barrel'}`];
   values.forEach((el,i)=>write(el,text[i]));
   write(equation,`${m!.status==='bailed'?'0':Math.round(formulaPoints(f)).toLocaleString()} criteria pts${m!.status==='building'?' · finish to bank':''}${(m!.multiplier??1)!==1?' · arcade bonus separate':''}`);
  }
  write(coach,m?.status==='bailed'?'Move lost. Banked maneuvers stay; the link bonus is lost.':f?.repeat?'Change your maneuver: repeating this move reduces variety.':score.combo.phase==='linking'?`Link another section in ${Math.ceil(score.combo.remaining)}s. Finish clean to bank the bonus.`:f&&f.commitment<1?'Commit a fuller maneuver nearer the critical section.':'Carry speed, engage the rail and connect different maneuvers.');
  write(flow,`LIVE FLOW ${score.flowFactor.toFixed(2)}× · ${score.flowSeconds.toFixed(1)}s on the water`);
  write(pbs,`BESTS · Air ${options.best.biggestAir.toFixed(1)}m · Tube ${options.best.longestTube.toFixed(1)}s · Wave ${Math.round(options.best.highestWave).toLocaleString()} pts`);
  root.dataset.waveScore=String(judging.score);root.dataset.flow=String(score.flowFactor);root.dataset.repeat=String(f?.repeat??0);
 },dispose(){root.remove();}};
}
