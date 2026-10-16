import './career-tape-hud.css';
import type {GoalState,TapeGoal} from './career-ladder';

/** The World Tour career in the water (career-ladder.ts): the venue's Goal Tape, listed between waves (in the lineup and
 * when paused, never over a ride), and GOAL COMPLETE as a goal is made, THPS-style. Writes the DOM only on change. */
export function createCareerTapeHud(parent:HTMLElement=document.body){
 // (Plain elements: the page styles every aside and header as the lab's panels.)
 const tape=document.createElement('div');tape.id='career-tape';tape.hidden=true;tape.setAttribute('role','region');tape.setAttribute('aria-label','Goal tape');
 tape.innerHTML='<div class="tape-head"><span class="tape-venue"></span><b class="tape-count"></b></div><ol></ol>';
 const banner=document.createElement('div');banner.id='career-goal-banner';banner.hidden=true;banner.setAttribute('role','status');
 banner.innerHTML='<span>GOAL COMPLETE</span><strong></strong><small></small>';
 parent.append(tape,banner);
 const list=tape.querySelector('ol')!;
 let queue:{label:string;detail:string}[]=[],age=Infinity,shown:boolean|undefined;
 const BANNER_SECONDS=2.8;
 const show=(next:{label:string;detail:string})=>{banner.querySelector('strong')!.textContent=next.label;banner.querySelector('small')!.textContent=next.detail;banner.hidden=false;banner.classList.remove('pop');void banner.offsetWidth;banner.classList.add('pop');age=0;};
 return {
  /** The venue's tape and where each goal stands. */
  render(venue:string,goals:readonly TapeGoal[],state:Readonly<Record<string,GoalState|undefined>>){
   const done=goals.filter(g=>state[g.id]?.done).length;
   tape.querySelector('.tape-venue')!.textContent=`${venue} · GOAL TAPE`;tape.querySelector('.tape-count')!.textContent=`${done} / ${goals.length}`;
   list.replaceChildren(...goals.map(g=>{
    const s=state[g.id],li=document.createElement('li');li.dataset.done=String(!!s?.done);
    const secret=g.hidden&&!s?.done;
    li.innerHTML='<i></i><span></span><small></small>';
    li.querySelector('i')!.textContent=s?.done?'●':g.hidden?'◎':g.key?'◆':'○';
    li.querySelector('span')!.textContent=secret?'Hidden goal':g.label;
    li.querySelector('small')!.textContent=secret?'Find it':s?.done?'':[g.button,!s?.done&&g.target>1&&s?.value?`${round(s.value)} / ${g.target}${g.unit?` ${g.unit}`:''}`:''].filter(Boolean).join(' · ');
    return li;
   }));
  },
  /** Goals made on the wave just finished: one banner each, in turn. */
  complete(goals:readonly TapeGoal[],tally:string){for(const g of goals)queue.push({label:g.label,detail:tally});if(age>BANNER_SECONDS&&queue.length)show(queue.shift()!);},
  /** Each frame: `between` is true off the wave (lineup, paddling back, paused). */
  update(dt:number,between:boolean,hidden=false){
   const want=between&&!hidden;if(want!==shown){tape.hidden=!want;shown=want;}
   if(age<=BANNER_SECONDS){age+=dt;if(age>BANNER_SECONDS){if(queue.length)show(queue.shift()!);else banner.hidden=true;}}
  },
  dispose(){tape.remove();banner.remove();},
 };
}
const round=(v:number)=>Number.isInteger(v)?String(v):v.toFixed(1);
export type CareerTapeHud=ReturnType<typeof createCareerTapeHud>;
