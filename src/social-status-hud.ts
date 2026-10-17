import './social-status-hud.css';
import {formatFollowers,socialStatus,type FollowerGain} from './social-status';

/** Social status in the water (social-status.ts): the surfer's following, its title and the way to the next, a
 * compact strip on the scoreboard's navy (surf-heat-hud.css) just under the board top left, shown between waves (as the
 * Goal Tape is); and each gain floated up under it ("+1,240 FOLLOWERS", a new title called out). Writes the DOM only
 * on change. */
export function createSocialStatusHud(parent:HTMLElement=document.body){
 const panel=document.createElement('div');panel.id='social-status';panel.hidden=true;panel.setAttribute('role','region');panel.setAttribute('aria-label','Social status');
 panel.innerHTML='<div class="social-row"><i class="social-heart" aria-hidden="true"></i><b class="social-count"></b><span class="social-unit">FOLLOWERS</span><b class="social-title"></b></div>'
  +'<div class="social-next"><i class="social-bar"><i></i></i><small></small></div>';
 const gain=document.createElement('div');gain.id='social-gain';gain.hidden=true;gain.setAttribute('role','status');
 parent.append(panel,gain);
 const count=panel.querySelector<HTMLElement>('.social-count')!,title=panel.querySelector<HTMLElement>('.social-title')!;
 const bar=panel.querySelector<HTMLElement>('.social-bar i')!,next=panel.querySelector<HTMLElement>('.social-next small')!;
 let followers=-1,shown:boolean|undefined,gainAge=Infinity,placeIn=0,queue:string[][]=[];
 const GAIN_SECONDS=2.4;
 function paint(n:number){
  if(n===followers)return;followers=n;const s=socialStatus(n);
  count.textContent=formatFollowers(n);title.textContent=s.title;
  bar.style.width=`${Math.round(Math.max(0,Math.min(1,s.share))*100)}%`;
  next.textContent=s.next?`${formatFollowers(s.next.at)} · ${s.next.title}`:'TOP OF THE FEED';
 }
 function float(lines:string[]){
  gain.replaceChildren(...lines.map((line,i)=>{const el=document.createElement(i?'small':'b');el.textContent=line;return el;}));
  gain.hidden=false;gain.classList.remove('rise');void gain.offsetWidth;gain.classList.add('rise');gainAge=0;
 }
 return {
  /** The surfer's following now. */
  render(n:number){paint(n);},
  /** A gain: floated up, with a new title called out. */
  gained(g:FollowerGain,label?:string){
   if(!g.gained)return;paint(g.after);
   const lines=[`+${g.gained.toLocaleString('en-US')} FOLLOWERS`,...(label?[label]:[]),...(g.promoted?[`NEW STATUS · ${g.promoted}`]:[])];
   if(gainAge<GAIN_SECONDS)queue.push(lines);else float(lines);
  },
  /** Shown between waves (as the Goal Tape is), just under the scoreboard when it shows; the gains under it. */
  update(dt:number,between:boolean,hidden=false){
   const want=between&&!hidden&&followers>=0;if(want!==shown){panel.hidden=!want;shown=want;placeIn=0;}
   // (Placed four times a second while anything shows: reading the layout every frame costs frame time.)
   if((want||gainAge<=GAIN_SECONDS)&&(placeIn-=dt)<=0){
    placeIn=.25;const board=document.getElementById('heat-clock'),rect=board&&!board.hidden?board.getBoundingClientRect():undefined;
    const top=rect&&rect.height?Math.round(rect.bottom+10):28;panel.style.top=`${top}px`;gain.style.top=`${top+(want?panel.offsetHeight+10:0)}px`;
   }
   if(gainAge<=GAIN_SECONDS){gainAge+=dt;if(gainAge>GAIN_SECONDS){if(queue.length)float(queue.shift()!);else gain.hidden=true;}}
  },
  dispose(){panel.remove();gain.remove();},
 };
}
