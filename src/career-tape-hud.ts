import './career-tape-hud.css';
import {hiddenClue,type GoalState,type TapeGoal} from './career-ladder';
import {hintParts,nextObjective,objectiveCount,objectiveShare,objectiveText} from './objectives';

/** The World Tour career in the water (career-ladder.ts) on an open-world objectives HUD (the user, Oct 28 2026, from
 * Shredders, Horizon Zero Dawn and Ghost Recon Wildlands): the venue's Goal Tape is the mission, each goal an objective.
 * - NEXT OBJECTIVE at top centre, over the ride too: a light title bar, the objective and its count on a green bar, and
 *   its button as a hint below. One at a time, in the tape's order, until the tape is done.
 * - The checklist at the left, beside the flow meter and above the score bug, between waves (in the lineup, paddling
 *   back, paused): a diamond per objective, ticked as it's made.
 * - OBJECTIVE COMPLETE (and MISSION COMPLETE as the last one goes): one yellow banner across the screen that swipes in
 *   and away after 3 s, the top bar off screen meanwhile. Gates won or lost and finds use the same banner.
 * Writes the DOM only on change. */
export function createCareerTapeHud(parent:HTMLElement=document.body){
 // (Plain elements: the page styles every aside and header as the lab's panels.)
 const bar=document.createElement('div');bar.id='next-objective';bar.hidden=true;bar.setAttribute('role','status');
 bar.innerHTML='<div class="obj-head"><span></span></div><div class="obj-goal"><span class="obj-task"></span><b class="obj-count"></b><i class="obj-share"></i></div><div class="obj-hint"></div>';
 const list=document.createElement('div');list.id='objective-list';list.hidden=true;list.setAttribute('role','region');list.setAttribute('aria-label','Objectives');
 list.innerHTML='<div class="objl-head"><b></b><span></span></div><ol></ol>';
 const banner=document.createElement('div');banner.id='objective-banner';banner.hidden=true;banner.setAttribute('role','status');
 banner.innerHTML='<strong></strong><div class="ob-detail"><b></b><small></small></div>';
 // The whole tape along the bottom of the screen while a wave is ridden (the user, Nov 26 2026: "goal list viewable
 // at bottom of screen all times so user can see what few goals they want to try tick off per wave"): short names, a
 // diamond each, ticked as made (the wave under way's at once). The full list at the left takes over between waves.
 const strip=document.createElement('div');strip.id='objective-strip';strip.hidden=true;strip.setAttribute('role','region');strip.setAttribute('aria-label','Goals');
 parent.append(bar,list,banner,strip);
 const head=bar.querySelector<HTMLElement>('.obj-head span')!,task=bar.querySelector<HTMLElement>('.obj-task')!,count=bar.querySelector<HTMLElement>('.obj-count')!,share=bar.querySelector<HTMLElement>('.obj-share')!,hint=bar.querySelector<HTMLElement>('.obj-hint')!;
 const rows=list.querySelector('ol')!;
 let venue='',tape:readonly TapeGoal[]=[],goals:Readonly<Record<string,GoalState|undefined>>={},inHeat=false;
 // Goals the wave under way has already made (main.ts, from the ride so far): not saved or ticked until the wave ends,
 // but the bar moves on to the next at once (the user, Nov 26 2026: "cycles to showing the next urgent goal to
 // complete ... as soon as any goal is completed").
 let madeNow:ReadonlySet<string>=new Set();
 const upNext=()=>nextObjective(tape,madeNow.size?{...goals,...Object.fromEntries([...madeNow].map(id=>[id,{value:0,done:true}]))}:goals,inHeat);
 // The objective on the bar, how long it has been there (NEXT OBJECTIVE, then its own title), and what's shown.
 let onBar:TapeGoal|undefined,barAge=Infinity,barShown:boolean|undefined,listShown:boolean|undefined,stripShown:boolean|undefined,lastCount='';
 type Banner={kicker:string;label:string;detail:string;kind?:'mission'};
 // A banner ends with its swipe (the 3 s CSS animation), so a slow frame never holds it past what's seen; `age` (game
 // time) only backs that up.
 let queue:Banner[]=[],age=Infinity,bannerOn=false;
 /** Goals already called on the wave being ridden (madeOnWave), so the wave's end does not call them again. */
 const called=new Set<string>();
 const BANNER_SECONDS=3,NEXT_SECONDS=3.5;
 const show=(next:Banner)=>{
  banner.querySelector('strong')!.textContent=next.kicker;banner.querySelector('.ob-detail b')!.textContent=next.label;banner.querySelector('.ob-detail small')!.textContent=next.detail;
  banner.dataset.kind=next.kind??'objective';banner.hidden=false;banner.classList.remove('swipe');void banner.offsetWidth;banner.classList.add('swipe');age=0;bannerOn=true;
 };
 const advance=()=>{if(queue.length)show(queue.shift()!);else{banner.hidden=true;bannerOn=false;}};
 banner.addEventListener('animationend',e=>{if(e.target===banner&&(e.animationName==='ob-swipe'||e.animationName==='ob-fade'))advance();});
 const restart=(el:HTMLElement,cls:string)=>{el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);};
 /** The bar's title: NEXT OBJECTIVE while it's new, then its number on the tape and its own title (GOAL 1 · FIRST AIR). */
 const paintHead=()=>{const t=onBar?objectiveText(onBar).title:'',n=onBar?tape.findIndex(g=>g.id===onBar!.id)+1:0,goal=n?`Goal ${n}`:'Current goal',want=barAge<NEXT_SECONDS?'Next objective':t?`${goal} · ${t}`:goal;if(head.textContent!==want){head.textContent=want;restart(head,'flip');}};
 const paintCount=(bump:boolean)=>{
  if(!onBar)return;const s=goals[onBar.id],c=objectiveCount(onBar,s);
  count.textContent=c;share.style.setProperty('--share',String(objectiveShare(onBar,s)));
  if(bump&&c!==lastCount)restart(bar.querySelector('.obj-goal')!,'bump');lastCount=c;
 };
 const paintBar=(g:TapeGoal)=>{
  onBar=g;barAge=0;task.textContent=objectiveText(g,hiddenClue(tape,goals)).task;
  hint.replaceChildren(...(g.hidden?[]:hintParts(g.button??'')).map(p=>{
   if('text' in p)return document.createTextNode(p.text);
   const chip=document.createElement('kbd');chip.className=p.kind;if(p.face)chip.dataset.face=p.face;chip.textContent=p.glyph;return chip;
  }));
  hint.hidden=!hint.childNodes.length;lastCount='';paintCount(false);paintHead();
 };
 const paintStrip=()=>{
  const next=upNext()?.id;
  strip.replaceChildren(...tape.map(g=>{
   const s=goals[g.id],done=!!s?.done||madeNow.has(g.id),secret=g.hidden&&!done,el=document.createElement('span');
   el.dataset.done=String(done);el.dataset.next=String(g.id===next);el.dataset.kind=g.hidden?'hidden':'goal';
   const name=secret?'Hidden':objectiveText(g).title||g.label,c=done||secret?'':objectiveCount(g,s);
   el.innerHTML='<i></i><b></b>';el.querySelector('b')!.textContent=name;if(c){const em=document.createElement('em');em.textContent=c;el.append(em);}
   return el;
  }));
 };
 const paintList=()=>{
  const done=tape.filter(g=>goals[g.id]?.done).length,next=nextObjective(tape,goals,inHeat)?.id,clue=hiddenClue(tape,goals);
  list.querySelector('.objl-head b')!.textContent=venue;list.querySelector('.objl-head span')!.textContent=`Goal tape · ${done}/${tape.length}`;
  rows.replaceChildren(...tape.map((g,i)=>{
   const s=goals[g.id],li=document.createElement('li'),secret=g.hidden&&!s?.done;
   li.dataset.done=String(!!s?.done);li.dataset.kind=g.hidden?'hidden':g.key?'key':'goal';li.dataset.next=String(g.id===next);li.style.setProperty('--i',String(i));
   li.innerHTML='<i></i><span class="objl-label"></span>';
   li.querySelector('.objl-label')!.textContent=secret?`Hidden objective · ${clue??'clear the goals above for a clue'}`:g.label;
   const c=s?.done||secret?'':objectiveCount(g,s);if(c){const em=document.createElement('em');em.textContent=c;li.append(em);}
   if(g.key&&!s?.done){const tag=document.createElement('small');tag.textContent='KEY';li.append(tag);}
   return li;
  }));
 };
 return {
  /** The venue's tape and where each goal stands; `heat` when this session is a heat (its goals come into play). */
  render(name:string,next:readonly TapeGoal[],state:Readonly<Record<string,GoalState|undefined>>,heat=false){
   venue=name;tape=next;goals=state;inHeat=heat;paintList();paintStrip();
   if(onBar&&upNext()?.id===onBar.id)paintCount(true);
  },
  /** The goals the wave being ridden has made so far (none: between waves). */
  madeOnWave(ids:ReadonlySet<string>){
   // A goal made mid-wave is called at once (the user, Nov 27 2026: "as soon as a goal is completed user will see a
   // banner ... so they can achieve multiple goals per wave"), and not again when the wave ends.
   let fresh=0;
   for(const g of tape)if(ids.has(g.id)&&!called.has(g.id)&&!goals[g.id]?.done){
    called.add(g.id);fresh++;
    queue.push({kicker:'Objective complete',label:g.label,detail:`${venue} · ${tape.filter(x=>goals[x.id]?.done||ids.has(x.id)).length} / ${tape.length}`});
   }
   if(!ids.size)called.clear();
   madeNow=ids;paintStrip();
   if(!bannerOn&&queue.length)show(queue.shift()!);
   return fresh;
  },
  /** Goals made on the wave just finished: OBJECTIVE COMPLETE for each not already called mid-wave, and MISSION COMPLETE
   * if that was the tape's last. Returns how many it called now. */
  complete(made:readonly TapeGoal[],tally:string){
   let fresh=0;
   for(const g of made)if(!called.delete(g.id)){queue.push({kicker:'Objective complete',label:g.label,detail:tally});fresh++;}
   if(made.length&&tape.length&&tape.every(g=>goals[g.id]?.done))queue.push({kicker:'Mission complete',label:`${venue} goal tape`,detail:`All ${tape.length} objectives`,kind:'mission'});
   if(!bannerOn&&queue.length)show(queue.shift()!);
   return fresh;
  },
  /** A banner of its own (a gate won or lost, a find), after any already waiting. */
  announce(kicker:string,label:string,detail:string){queue.push({kicker,label,detail});if(!bannerOn)show(queue.shift()!);},
  /** Each frame: `between` is true off the wave (lineup, paddling back, paused); `hidden` clears the lot (a cutscene). */
  update(dt:number,between:boolean,hidden=false){
   if(bannerOn){age+=dt;if(age>BANNER_SECONDS+1.5)advance();}
   // The bar steps off for a banner and comes back with whatever is next (NEXT OBJECTIVE again if it changed).
   const next=upNext(),want=!hidden&&!!next&&!bannerOn;
   if(want&&next!==onBar){paintBar(next);restart(bar,'enter');}
   if(want!==barShown){bar.hidden=!want;barShown=want;if(want)restart(bar,'enter');}
   if(barAge<NEXT_SECONDS){barAge+=dt;if(barAge>=NEXT_SECONDS)paintHead();}
   const wantList=between&&!hidden&&tape.length>0;if(wantList!==listShown){list.hidden=!wantList;listShown=wantList;if(wantList)restart(list,'enter');}
   const wantStrip=!between&&!hidden&&tape.length>0;if(wantStrip!==stripShown){strip.hidden=!wantStrip;stripShown=wantStrip;
    // (Clear of the score bug along the bottom edge, where it is up.)
    if(wantStrip){const bug=document.getElementById('heat-bug')?.getBoundingClientRect();strip.style.bottom=bug&&bug.height&&bug.top>window.innerHeight*.6?`${Math.round(window.innerHeight-bug.top+8)}px`:'';}}
  },
  dispose(){bar.remove();list.remove();banner.remove();strip.remove();},
 };
}
export type CareerTapeHud=ReturnType<typeof createCareerTapeHud>;
