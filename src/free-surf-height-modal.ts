import {createAssignedCues,freeSurfHeightEvent,freeSurfHeightConfirmEvent} from './audio-allocations';
import {DEFAULT_FREE_SURF_HEIGHT,freeSurfHeightName,POPULAR_FREE_SURF_HEIGHT,stepFreeSurfHeight} from './free-surf-height';
import {freeSurfHeightWave} from './free-surf-height-wave';
import {menuMotionEnabled} from './menu-loop-backdrop';
import {createSelectPadInput} from './player-select-input';
import './free-surf-height-modal.css';

export function createFreeSurfHeightModal(){
 const root=document.createElement('dialog');root.className='wave-height-modal';
 root.setAttribute('aria-labelledby','wave-height-title');root.setAttribute('aria-describedby','wave-height-help');
 // The menus' quiet type (front-menus.css): the swell by name (free-surf-height.ts) over the original wave
 // (free-surf-height-wave.ts), sized by the swell.
 root.innerHTML=`<div class="wave-height-card"><span class="wave-height-kicker">SET YOUR SWELL  ·  波の高さ</span><p class="wave-height-location"></p><h2 id="wave-height-title">WAVE HEIGHT</h2><div class="wave-height-picker"><button type="button" data-height-down aria-label="Decrease wave height">‹</button><output aria-live="polite" aria-atomic="true"><span class="wave-height-popular">MOST POPULAR</span><span class="wave-height-today">TODAY'S SWELL</span><b>${freeSurfHeightName(DEFAULT_FREE_SURF_HEIGHT)}</b></output><button type="button" data-height-up aria-label="Increase wave height">›</button></div>${freeSurfHeightWave}<p id="wave-height-help">← / →  ADJUST THE SWELL</p><button type="button" class="wave-height-confirm">×  PADDLE OUT</button><button type="button" class="wave-height-back">○  BACK TO THE MAP</button></div>`;
 document.body.append(root);
 const down=root.querySelector<HTMLButtonElement>('[data-height-down]')!,up=root.querySelector<HTMLButtonElement>('[data-height-up]')!,confirm=root.querySelector<HTMLButtonElement>('.wave-height-confirm')!;
 const heightAudio=createAssignedCues();
 // The size's own call ("6 metres!"), on a second voice so the up/down sound isn't cut off.
 const sizeAudio=createAssignedCues();
 // The confirmed size's name, on a third voice: it plays on after the picker has closed.
 const confirmAudio=createAssignedCues();
 const callSize=()=>{try{sizeAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}sizeAudio.setHidden(document.hidden);sizeAudio.play(freeSurfHeightEvent(height));};
 const visibility=()=>{heightAudio.setHidden(document.hidden);sizeAudio.setHidden(document.hidden);};document.addEventListener('visibilitychange',visibility);
 const pad=createSelectPadInput({repeatDirections:false});
 let height=DEFAULT_FREE_SURF_HEIGHT,today:number|undefined,done:((height:number)=>void)|undefined,previousFocus:HTMLElement|null=null;
 function paint(){root.querySelector('output b')!.textContent=freeSurfHeightName(height);root.dataset.height=String(height);root.classList.toggle('today',height===today);root.classList.toggle('popular',height===POPULAR_FREE_SURF_HEIGHT&&height!==today);root.style.setProperty('--wave-size-y',String(.52+(height-2)*.17));root.style.setProperty('--wave-size-x',String(.74+(height-2)*.075));down.disabled=height===2;up.disabled=height===6;}
 function step(direction:number){const previous=height;height=stepFreeSurfHeight(height,direction);paint();if(height===previous)return;try{heightAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}heightAudio.setHidden(document.hidden);heightAudio.play(height>previous?'ui:wave-height-up':'ui:wave-height-down','ui:default');callSize();}
 function close(){heightAudio.stop();sizeAudio.stop();if(!root.open)return;root.close();done=undefined;previousFocus?.focus({preventScroll:true});}
 function commit(){if(!root.open)return;const callback=done,value=height;close();try{heightAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}heightAudio.setHidden(document.hidden);heightAudio.play('ui:wave-height-confirm','ui:default');try{confirmAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}confirmAudio.setHidden(document.hidden);confirmAudio.play(freeSurfHeightConfirmEvent(value));callback?.(value);}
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
  /** Open for the location, on `from` (back from the board select) or the default swell; `forecast` is the size on
   * today (daily-forecast.ts), marked TODAY'S SWELL where it shows. */
  start(locationName:string,onConfirm:(height:number)=>void,from=DEFAULT_FREE_SURF_HEIGHT,forecast?:number){if(root.open)return;height=from;today=forecast;done=onConfirm;
   // It moves unless the player paused the menus' motion (home's PAUSE BACKGROUND), as the menu loops do.
   root.dataset.waveMotion=menuMotionEnabled()?'on':'off';previousFocus=document.activeElement as HTMLElement|null;root.querySelector('.wave-height-location')!.textContent=locationName;paint();pad.reset();root.showModal();confirm.focus({preventScroll:true});callSize();},
  update(gamepad:Gamepad|undefined,now:number){if(!root.open)return;const intent=pad.read(gamepad,now);if(intent.dx)step(intent.dx);if(intent.back)close();else if(intent.confirm)commit();},
  dispose(){close();document.removeEventListener('visibilitychange',visibility);root.remove();},
 };
}
