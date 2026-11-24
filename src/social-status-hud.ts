import './social-status-hud.css';
import type {FollowerGain} from './social-status';

/** Follower gains in the water (social-status.ts): each gain floated up under the scoreboard top left ("+1,240
 * FOLLOWERS", a new title called out). The following itself is shown only on the career page, the World Tour ladder
 * (user, Oct 2026: "the follower count should be only viewable in my career page not on the main screen hud"). Writes
 * the DOM only on change. */
export function createSocialStatusHud(parent:HTMLElement=document.body){
 const gain=document.createElement('div');gain.id='social-gain';gain.hidden=true;gain.setAttribute('role','status');
 parent.append(gain);
 let gainAge=Infinity,placeIn=0,queue:string[][]=[];
 const GAIN_SECONDS=2.4;
 function float(lines:string[]){
  gain.replaceChildren(...lines.map((line,i)=>{const el=document.createElement(i?'small':'b');el.textContent=line;return el;}));
  gain.hidden=false;gain.classList.remove('rise');void gain.offsetWidth;gain.classList.add('rise');gainAge=0;placeIn=0;
 }
 return {
  /** A gain: floated up, with a new title called out. */
  gained(g:FollowerGain,label?:string){
   if(!g.gained)return;
   const lines=[`+${g.gained.toLocaleString('en-US')} FOLLOWERS`,...(label?[label]:[]),...(g.promoted?[`NEW STATUS · ${g.promoted}`]:[])];
   if(gainAge<GAIN_SECONDS)queue.push(lines);else float(lines);
  },
  update(dt:number){
   if(!(gainAge<=GAIN_SECONDS))return;
   // Just under the scoreboard when it shows (placed four times a second: reading the layout every frame costs frame time);
   // else where the stylesheets put it (under the corner logo and location tag, play-corner-logo.css).
   if((placeIn-=dt)<=0){placeIn=.25;const board=document.getElementById('heat-clock'),rect=board&&!board.hidden?board.getBoundingClientRect():undefined;
    gain.style.top=rect&&rect.height?`${Math.round(rect.bottom+10)}px`:'';}
   gainAge+=dt;if(gainAge>GAIN_SECONDS){if(queue.length)float(queue.shift()!);else gain.hidden=true;}
  },
  dispose(){gain.remove();},
 };
}
