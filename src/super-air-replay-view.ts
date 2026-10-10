import type {ReplayResult} from './super-air-replay';
import {stabLogoMarkup} from './stab-logo';
import './super-air-replay.css';
export function createSuperAirReplayView(skip:()=>void){
 const root=document.createElement('section');root.id='super-air-replay';root.hidden=true;root.tabIndex=-1;root.setAttribute('role','dialog');root.setAttribute('aria-label','Super Air instant replay');root.setAttribute('aria-modal','true');
 root.innerHTML=`<div class="replay-letterbox replay-top"></div><div class="replay-letterbox replay-bottom"></div><header><b>${stabLogoMarkup()}<span>SURF BROADCAST</span></b><div class="replay-bug"><i></i> INSTANT REPLAY <small>SUPER AIR</small></div></header><div class="replay-energy" aria-hidden="true"></div><div class="replay-bumper" aria-hidden="true">SUPER<span>AIR</span></div><div class="replay-speed">SLOW MOTION</div><footer><div class="replay-lower"><span class="replay-kicker">ABOVE THE LINE</span><h2>SUPER AIR</h2><p></p></div><div class="replay-result"><strong></strong><span></span></div></footer><div class="replay-progress"><i></i></div><button type="button">BACK TO WAVE <span>SPACE / OPTIONS ↗</span></button>`;
 document.body.append(root);const button=root.querySelector('button')!;button.onclick=skip;
 let focus:HTMLElement|null=null;
 const key=(event:KeyboardEvent)=>{if(root.hidden)return;event.preventDefault();event.stopImmediatePropagation();if(!event.repeat&&['Space','Escape','Enter'].includes(event.code))skip();};
 const keyup=(event:KeyboardEvent)=>{if(!root.hidden){event.preventDefault();event.stopImmediatePropagation();}};
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',keyup,true);
 return {
  root,
  open(result:ReplayResult){focus=document.activeElement instanceof HTMLElement?document.activeElement:null;root.hidden=false;root.dataset.outcome=result.outcome;root.focus({preventScroll:true});document.body.classList.add('super-air-replaying');
   root.querySelector('h2')!.textContent=result.outcome==='landed'?'SUPER AIR':'WIPEOUT REVIEW';
   root.querySelector('.replay-kicker')!.textContent=result.outcome==='landed'?'ABOVE THE LINE · LANDED':'BREAK IT DOWN · LEARN THE LINE';
   root.querySelector('.replay-lower p')!.textContent=result.outcome==='landed'?result.name:result.reason;
   root.querySelector('.replay-result strong')!.textContent=result.outcome==='landed'?result.points.toLocaleString():'WIPEOUT';
   root.querySelector('.replay-result span')!.textContent=result.outcome==='landed'?'POINTS BANKED':'ATTEMPT NOT BANKED';
  },
  update(progress:number,slow:boolean,hold:boolean,intro:boolean){root.style.setProperty('--replay-progress',String(progress));root.dataset.slow=String(slow);root.dataset.hold=String(hold);root.dataset.intro=String(intro);root.querySelector('.replay-speed')!.textContent=hold?'CONTACT REVIEW':slow?'SLOW MOTION · 28%':'SUPER AIR FOLLOW CAM';},
  close(){root.hidden=true;document.body.classList.remove('super-air-replaying');if(focus?.isConnected)focus.focus({preventScroll:true});},
  dispose(){root.remove();document.body.classList.remove('super-air-replaying');window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',keyup,true);},
 };
}
