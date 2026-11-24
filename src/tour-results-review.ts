import {isSurferId,type SurferId} from './surf-roster';
import {newCareer,startTourEvent,nextPlayerMatch,createDrawHeat,recordCareerHeat,type Career} from './tour-career';
import {averageJudgeCards} from './surf-wave-judging';
import {mountTourResults} from './tour-results';
/** Design fixture only; this entry never reads or writes a saved career. */
export function sampleCareer(player:SurferId):Career{
 const c=newCareer(player,2026),first=startTourEvent(c,'cloudbreak',731)!;
 function play(event:typeof first,ours:number,rival:number){
  const match=nextPlayerMatch(event,player)!,h=createDrawHeat(event,match,player);h.elapsed=180;h.finished=true;
  h.entrants.forEach((e,i)=>e.waves=[0,1].map(n=>({...averageJudgeCards(Array(5).fill((i?rival:ours)-n*.6) as [number,number,number,number,number]),id:`sample-${event.id}-${match.id}-${i}-${n}`,number:n+1})));
  recordCareerHeat(c,h,event.id,match.id);
 }
 play(first,8.7,7.2);play(first,9.1,8);play(first,8.4,9.2);
 const next=startTourEvent(c,'jbay',984)!;play(next,9.4,7.8);return c;
}
const requested=new URLSearchParams(location.search).get('surferId');
mountTourResults(document.querySelector<HTMLElement>('#app')!,id=>({career:sampleCareer(id),status:'ready'}),undefined,isSurferId(requested)?requested:'cletus-rawlins',true);
