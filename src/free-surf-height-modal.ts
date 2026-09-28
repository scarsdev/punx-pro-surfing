import {createAssignedCues} from './audio-allocations';
import {DEFAULT_FREE_SURF_HEIGHT,stepFreeSurfHeight} from './free-surf-height';
import {createSelectPadInput} from './player-select-input';
import './free-surf-height-modal.css';
import {freeSurfHeightWave} from './free-surf-height-wave';

export function createFreeSurfHeightModal(){
 const root=document.createElement('dialog');root.className='wave-height-modal';root.dataset.waveMotion='on';
 root.setAttribute('aria-labelledby','wave-height-title');root.setAttribute('aria-describedby','wave-height-help');
 root.innerHTML=`<div class="wave-height-card">${freeSurfHeightWave}<span class="wave-height-kicker">FREE SURF / SET YOUR SWELL</span><p class="wave-height-location"></p><h2 id="wave-height-title">CHOOSE YOUR<br><em>WAVE HEIGHT.</em></h2><div class="wave-height-picker"><button type="button" data-height-down aria-label="Decrease wave height">‹</button><output aria-live="polite" aria-atomic="true"><b>4</b><span>m</span></output><button type="button" data-height-up aria-label="Increase wave height">›</button></div><div class="wave-height-scale" aria-hidden="true">${[2,3,4,5,6].map(n=>`<span data-height-step="${n}">${n}m</span>`).join('')}</div><p id="wave-height-help">← / → ADJUST · 1 METRE PER TAP</p><button type="button" class="wave-height-confirm">✕ CONFIRM WAVE HEIGHT <span>→</span></button><button type="button" class="wave-height-back">○ BACK TO MAP</button><button type="button" class="wave-height-motion" aria-label="Pause wave animation" aria-pressed="true">Ⅱ WAVE MOTION</button></div>`;
 document.body.append(root);
 const down=root.querySelector<HTMLButtonElement>('[data-height-down]')!,up=root.querySelector<HTMLButtonElement>('[data-height-up]')!,confirm=root.querySelector<HTMLButtonElement>('.wave-height-confirm')!;
 const motion=root.querySelector<HTMLButtonElement>('.wave-height-motion')!;
 motion.onclick=()=>{const playing=root.dataset.waveMotion!=='on';root.dataset.waveMotion=playing?'on':'off';motion.setAttribute('aria-pressed',String(playing));motion.setAttribute('aria-label',playing?'Pause wave animation':'Play wave animation');motion.textContent=playing?'Ⅱ WAVE MOTION':'▷ WAVE MOTION';};
 const heightAudio=createAssignedCues();
 const visibility=()=>heightAudio.setHidden(document.hidden);document.addEventListener('visibilitychange',visibility);
 const pad=createSelectPadInput({repeatDirections:false});
 let height=DEFAULT_FREE_SURF_HEIGHT,done:((height:number)=>void)|undefined,previousFocus:HTMLElement|null=null;
 function paint(){root.querySelector('output b')!.textContent=String(height);root.dataset.height=String(height);root.style.setProperty('--wave-size-y',String(.52+(height-2)*.17));root.style.setProperty('--wave-size-x',String(.74+(height-2)*.075));down.disabled=height===2;up.disabled=height===6;root.querySelectorAll<HTMLElement>('[data-height-step]').forEach(el=>el.classList.toggle('selected',Number(el.dataset.heightStep)===height));}
 function step(direction:number){const previous=height;height=stepFreeSurfHeight(height,direction);paint();if(height===previous)return;try{heightAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}heightAudio.setHidden(document.hidden);heightAudio.play(height>previous?'ui:wave-height-up':'ui:wave-height-down','ui:default');}
 function close(){heightAudio.stop();if(!root.open)return;root.close();done=undefined;previousFocus?.focus({preventScroll:true});}
 function commit(){if(!root.open)return;const callback=done,value=height;close();try{heightAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}heightAudio.setHidden(document.hidden);heightAudio.play('ui:wave-height-confirm','ui:default');callback?.(value);}
 down.onclick=()=>step(-1);up.onclick=()=>step(1);confirm.onclick=commit;root.querySelector<HTMLButtonElement>('.wave-height-back')!.onclick=close;
 root.addEventListener('cancel',event=>{event.preventDefault();close();});
 root.addEventListener('keydown',event=>{
  event.stopPropagation();
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','x','X'].includes(event.key)){
   event.preventDefault();if(event.repeat)return;
   if(event.key==='ArrowLeft')step(-1);else if(event.key==='ArrowRight')step(1);else if(event.key.toLowerCase()==='x')commit();
  }else if(event.key==='Escape'){event.preventDefault();close();}
  else if(event.repeat&&['Enter',' '].includes(event.key))event.preventDefault();
 });
 return {
  get active(){return root.open;},
  start(locationName:string,onConfirm:(height:number)=>void){if(root.open)return;height=DEFAULT_FREE_SURF_HEIGHT;done=onConfirm;previousFocus=document.activeElement as HTMLElement|null;root.querySelector('.wave-height-location')!.textContent=locationName;paint();pad.reset();root.showModal();confirm.focus({preventScroll:true});},
  update(gamepad:Gamepad|undefined,now:number){if(!root.open)return;const intent=pad.read(gamepad,now);if(intent.dx)step(intent.dx);if(intent.back)close();else if(intent.confirm)commit();},
  dispose(){close();document.removeEventListener('visibilitychange',visibility);root.remove();},
 };
}
