import {BREAK_NAMES,hasBreakFinale,isBreakId,type BreakId} from '../../src/break-profile';
import {createPlayerSelect} from '../../src/player-select';
import {readSelectedSurfer,saveSelectedSurfer} from '../../src/surf-roster';
import {Vector3} from 'three';
import {createRideFinish,finishSummary,FINISH_REVEAL_START,FINISH_REVEAL_SECONDS} from '../../src/ride-finish';
import {createRideFinishHud} from '../../src/ride-finish-hud';
import {advanceSurfHeat,heatStandings,newSurfHeat,recordHeatWave,type HeatState} from '../../src/surf-heat';
import {averageJudgeCards} from '../../src/surf-wave-judging';
import {createSurfHeatHud} from '../../src/surf-heat-hud';
import {createHeatVersus} from '../../src/heat-versus';
import {createFinishPreview} from './finish-preview';

const reviewQuery=new URLSearchParams(location.search);
const requestedBreak=reviewQuery.get('break');
if(reviewQuery.get('controls')==='0')document.querySelector<HTMLElement>('#review-controls')!.hidden=true;
let reviewBreak:BreakId=isBreakId(requestedBreak)?requestedBreak:'cloudbreak';
const venueSelect=document.querySelector<HTMLSelectElement>('#review-break')!;venueSelect.value=reviewBreak;
const versus=createHeatVersus(),playerSelect=createPlayerSelect();
const heatHud=createSurfHeatHud(),finishHud=createRideFinishHud(()=>location.href='/?break='+reviewBreak+'&graphics=4&water=5',()=>({draw:'/debug/results/?view=event',season:'/debug/results/',nextLabel:reviewQuery.get('longLabel')==='1'?'Return to tour hub':undefined}));
const finishPreview=createFinishPreview();
const opponents=1;let mode=reviewQuery.get('view')==='final'?'final':'live',revealStart=0;
let live=makeLive(),previewHeat!:HeatState,illustratedUrl='',finish=makeFinish();
const inactiveFinish=createRideFinish();
function makeLive(){
 const heat=newSurfHeat(reviewBreak,opponents,42,readSelectedSurfer());
 recordHeatWave(heat,averageJudgeCards([9,9,9,9,9]),'first');
 recordHeatWave(heat,averageJudgeCards([6,6,6,6,6]),'second');advanceSurfHeat(heat,148);return heat;
}
function makeFinish(age=12){
 const heat=newSurfHeat(reviewBreak,opponents,42,readSelectedSurfer());
 recordHeatWave(heat,averageJudgeCards([7,7.2,7.1,7.4,6.9]),'one',{move:{name:'Method 540',points:3420},combo:{name:'Power carve + Method 540 + Deep barrel',points:7200}});
 recordHeatWave(heat,averageJudgeCards([8,8.2,8.4,8.3,8.1]),'two');advanceSurfHeat(heat,180);
 const judging=averageJudgeCards([9,8.8,8.7,9.3,8.9]);recordHeatWave(heat,judging,'three',{},true);
 const requestedPoints=Number(reviewQuery.get('points')??12640),points=Number.isFinite(requestedPoints)?Math.max(0,Math.min(999999999,requestedPoints)):12640;
 const summary={...finishSummary(points,7,[],true),preview:false,cards:judging.cards,judging,heat:heatStandings(heat),best:'Method 540 · 3,420 pts'};
 previewHeat=heat;
 const result=createRideFinish();result.start(reviewBreak,new Vector3(),0,summary);result.step(age);return result;
}
function stageFinishUrl(scene:'ill-v3'|'cloudbreak'|'jbay'|'snapper'|'hts'|'teahupoo'){
 const url=new URL('/debug/beach-stage/',location.href);url.searchParams.set('scene',scene);url.searchParams.set('preview','heat');url.searchParams.set('previewBreak',reviewBreak);url.searchParams.set('surferId',readSelectedSurfer());url.searchParams.set('previewHeat',JSON.stringify(previewHeat));return url.href;
}
function stageSceneForBreak(id:BreakId){return id==='desert-point'?'ill-v3':id;}
function usesStageFinish(){return (mode==='reveal'||mode==='final')&&hasBreakFinale(reviewBreak);}
function usesIllustratedFinish(){return usesStageFinish()&&reviewBreak==='desert-point';}
function render(){
 const play=document.querySelector<HTMLAnchorElement>('#review-play')!;play.href='/?break='+reviewBreak+'&graphics=4&water=5';play.textContent='Play '+BREAK_NAMES[reviewBreak].split(' · ')[0]+' ↗';
 heatHud.update(live,mode==='live',false);
 const illustrated=usesIllustratedFinish(),stage=usesStageFinish();illustratedUrl=stage?stageFinishUrl(stageSceneForBreak(reviewBreak)):'';
 finishHud.update(illustrated||mode==='live'||mode==='versus'||mode==='select'?inactiveFinish:finish);
 finishPreview.update(finish,mode==='reveal'||mode==='final',{illustratedUrl:illustratedUrl||undefined});
 document.body.dataset.review=mode;
 document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>{
  b.setAttribute('aria-pressed',String(b.dataset.view===mode));
  b.disabled=(b.dataset.view==='reveal'||b.dataset.view==='final')&&!hasBreakFinale(reviewBreak);
  b.title=b.disabled?'Judging scene for this venue is still in development.':'';
 });
 document.querySelector<HTMLButtonElement>('#score-change')!.hidden=mode!=='live';
}
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-view]'))button.onclick=()=>{
 versus.cancel();playerSelect.cancel();mode=button.dataset.view!;finish=makeFinish(mode==='reveal'?0:FINISH_REVEAL_START+FINISH_REVEAL_SECONDS);
 if(mode==='reveal')revealStart=performance.now();
 render();
 if(mode==='select')playerSelect.start(readSelectedSurfer(),reviewBreak,id=>{saveSelectedSurfer(id);live=makeLive();finish=makeFinish();mode='versus';render();versus.start(newSurfHeat(reviewBreak,opponents,42,id),()=>{mode='live';render();});},()=>{mode='live';render();});
 if(mode==='versus')versus.start(newSurfHeat(reviewBreak,opponents,42,readSelectedSurfer()),()=>{mode='live';render();});
};
document.querySelector<HTMLButtonElement>('#score-change')!.onclick=()=>{
 recordHeatWave(live,averageJudgeCards([9.8,9.8,9.8,9.8,9.8]),`update-${live.entrants[0].waves.length}`);render();
};
venueSelect.onchange=()=>{if(!isBreakId(venueSelect.value))return;versus.cancel();playerSelect.cancel();reviewBreak=venueSelect.value;live=makeLive();finish=makeFinish();mode='live';render();};
let animationFrame=0;
function tick(now:number){const illustrated=usesIllustratedFinish(),stage=usesStageFinish();if(mode==='reveal'){finish.step(Math.max(0,Math.min(FINISH_REVEAL_START+FINISH_REVEAL_SECONDS,(now-revealStart)/1000)-finish.age));if(!illustrated)finishHud.update(finish);}finishPreview.update(finish,mode==='reveal'||mode==='final',{illustratedUrl:stage?illustratedUrl:undefined});animationFrame=requestAnimationFrame(tick);}
render();animationFrame=requestAnimationFrame(tick);

if(import.meta.hot)import.meta.hot.dispose(()=>{cancelAnimationFrame(animationFrame);playerSelect.dispose();versus.dispose();finishHud.dispose();heatHud.dispose();finishPreview.dispose();});
