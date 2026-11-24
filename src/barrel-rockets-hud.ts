import {BARREL_ROCKETS} from './barrel-rockets';
import './barrel-rockets-hud.css';

/** The Barrel Rockets in hand (barrel-rockets.ts), in the modern HUD's style: a small tag bottom left above the flow
 * meter with a pip a rocket, there while he rides with any in hand. In the tube it lights up with the buttons that
 * fire one; one earned or fired, it calls it out for a moment. Navy, yellow, aqua and white: no red. */
export function createBarrelRocketsHud(parent:HTMLElement=document.body){
 const root=document.createElement('section');root.id='barrel-rockets';root.hidden=true;root.setAttribute('aria-live','polite');
 root.innerHTML=`<span class="br-tag">ROCKET</span><span class="br-pips">${Array.from({length:BARREL_ROCKETS.max},()=>'<i></i>').join('')}</span><small class="br-note"></small>`;
 parent.append(root);
 const pips=[...root.querySelectorAll<HTMLElement>('.br-pips i')],note=root.querySelector<HTMLElement>('.br-note')!;
 let shown=-1,armed=false,keys=false,flashUntil=0,flash='',visible=false;
 return {
  /** Each frame: how many in hand, riding (shown at all), in the tube (armed: the buttons shown), on the keyboard, the time (s). */
  frame(count:number,riding:boolean,inTube:boolean,keyboard:boolean,now:number){
   const flashing=now<flashUntil,show=riding&&(count>0||flashing);
   if(show!==visible){visible=show;root.hidden=!show;}
   if(!show)return;
   if(count!==shown){shown=count;pips.forEach((p,i)=>p.classList.toggle('on',i<count));}
   const arm=inTube&&count>0&&!flashing;
   if(arm!==armed||keyboard!==keys){armed=arm;keys=keyboard;root.classList.toggle('armed',arm);}
   const text=flashing?flash:arm?(keyboard?'K · ROCKET OUT':'L1 + L2 + R1 + R2 · ROCKET OUT'):'';
   if(note.textContent!==text)note.textContent=text;
   root.classList.toggle('flash',flashing);
  },
  /** A callout on the tag for a moment: one earned (and why), or one fired. */
  call(text:string,now:number,seconds=3.2){flash=text;flashUntil=now+seconds;root.classList.remove('pop');void root.offsetWidth;root.classList.add('pop');},
 };
}
