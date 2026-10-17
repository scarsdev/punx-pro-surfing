import './wave-closeout.css';
import {stabLogoMarkup} from './stab-logo';
import {createPreviousWaveScore} from './previous-wave-score';

/** Deliberately accepts only the published wave score, never judge cards. */
export function createPreviousWaveHud(voice?:{announce:(score:number)=>void;silence:()=>void}){
 const root=document.createElement('section');root.id='previous-wave';root.hidden=true;root.setAttribute('aria-label','Previous wave score');
 root.innerHTML='<div class="previous-wave-brand" aria-hidden="true">'+stabLogoMarkup()+'<span>WORLD TOUR</span></div><div class="previous-wave-surfer"><small>LAST WAVE</small><strong></strong><span class="previous-wave-status" aria-live="polite"></span></div><div class="previous-wave-score"><small>WAVE SCORE</small><b></b><span>/ 10</span><i class="previous-wave-progress" aria-hidden="true"></i></div>';
 const fade=document.createElement('div');fade.id='wave-transition-fade';fade.setAttribute('aria-hidden','true');
 const nameLabel=root.querySelector('strong')!,valueLabel=root.querySelector('b')!,status=root.querySelector('.previous-wave-status')!;
 const reveal=createPreviousWaveScore();
 const render=()=>{
  const s=reveal.sample();root.hidden=s.phase==='hidden';root.dataset.phase=s.phase;
  root.setAttribute('aria-busy',String(s.phase==='pending'||s.phase==='revealing'));
  root.style.opacity=String(s.opacity);root.style.setProperty('--score-progress',String(s.progress));
  const text=s.value===null?'—':s.value.toFixed(2);if(valueLabel.textContent!==text)valueLabel.textContent=text;
  const message=s.phase==='hidden'?'':s.phase==='pending'?'AWAITING SCORE':s.phase==='revealing'?'SCORE COMING IN':'SCORE CONFIRMED';
  if(status.textContent!==message)status.textContent=message;
 };
 document.body.append(root,fade);
 return {show(name:string,score:number){voice?.silence();nameLabel.textContent=name;reveal.start(score);render();},
 /** `covered`: the screen is covered (the black, or a wipeout's page wipe with no black drawn). */
 update(dt:number,carrying:boolean,opacity:number,postHeat:boolean,covered=opacity>0){reveal.step(dt,carrying,covered,postHeat);render();fade.style.opacity=String(opacity);fade.hidden=opacity===0;
  if(dt<=0||carrying||covered||postHeat)voice?.silence();
  else {const score=reveal.takeAnnouncement();if(score!==null)voice?.announce(score);}
 },
 /** A score is on its way in: the last-3-waves strip holds the newest wave back until it has counted in. */
 get holding(){return !reveal.settled;},
 reset(){voice?.silence();reveal.reset();root.hidden=true;fade.hidden=true;},dispose(){voice?.silence();root.remove();fade.remove();}};
}
