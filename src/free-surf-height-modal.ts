import {createAssignedCues,freeSurfHeightEvent} from './audio-allocations';
import {DEFAULT_FREE_SURF_HEIGHT,freeSurfHeightName,stepFreeSurfHeight} from './free-surf-height';
import {easeSwellWave,swellSpray,swellWavePath,swellWaveShape,SWELL_SPRAY,SWELL_WAVE} from './free-surf-swell-wave';
import {createSelectPadInput} from './player-select-input';
import './free-surf-height-modal.css';

export function createFreeSurfHeightModal(){
 const root=document.createElement('dialog');root.className='wave-height-modal';
 root.setAttribute('aria-labelledby','wave-height-title');root.setAttribute('aria-describedby','wave-height-help');
 // The menus' quiet type (front-menus.css): the swell by name (free-surf-height.ts) and the wave itself drawn in
 // cream (free-surf-swell-wave.ts), nothing else.
 root.innerHTML=`<div class="wave-height-card"><span class="wave-height-kicker">SET YOUR SWELL  ·  波の高さ</span><p class="wave-height-location"></p><h2 id="wave-height-title">WAVE HEIGHT</h2><div class="wave-height-picker"><button type="button" data-height-down aria-label="Decrease wave height">‹</button><output aria-live="polite" aria-atomic="true"><b>${freeSurfHeightName(DEFAULT_FREE_SURF_HEIGHT)}</b></output><button type="button" data-height-up aria-label="Increase wave height">›</button></div><svg class="wave-height-swell" viewBox="0 0 ${SWELL_WAVE.width} ${SWELL_WAVE.height}" aria-hidden="true"><defs><linearGradient id="wave-height-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient><linearGradient id="wave-height-fade-x"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".16" stop-color="#fff"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="wave-height-fade"><rect width="${SWELL_WAVE.width}" height="${SWELL_WAVE.height}" fill="url(#wave-height-fade-x)"/></mask></defs><g mask="url(#wave-height-fade)"><path class="wave-height-water" fill="url(#wave-height-fill)"/><path class="wave-height-line"/></g><g class="wave-height-spray">${'<circle/>'.repeat(SWELL_SPRAY.count)}</g></svg><p id="wave-height-help">← / →  ADJUST THE SWELL</p><button type="button" class="wave-height-confirm">×  PADDLE OUT</button><button type="button" class="wave-height-back">○  BACK TO THE MAP</button></div>`;
 document.body.append(root);
 const down=root.querySelector<HTMLButtonElement>('[data-height-down]')!,up=root.querySelector<HTMLButtonElement>('[data-height-up]')!,confirm=root.querySelector<HTMLButtonElement>('.wave-height-confirm')!;
 const heightAudio=createAssignedCues();
 // The size's own call ("6 metres!"), on a second voice so the up/down sound isn't cut off.
 const sizeAudio=createAssignedCues();
 const callSize=()=>{try{sizeAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}sizeAudio.setHidden(document.hidden);sizeAudio.play(freeSurfHeightEvent(height));};
 const visibility=()=>{heightAudio.setHidden(document.hidden);sizeAudio.setHidden(document.hidden);};document.addEventListener('visibilitychange',visibility);
 const pad=createSelectPadInput({repeatDirections:false});
 let height=DEFAULT_FREE_SURF_HEIGHT,done:((height:number)=>void)|undefined,previousFocus:HTMLElement|null=null;
 // The wave grows (or settles) into the chosen size and breathes while it's shown; it opens as a ripple growing into
 // the default size. Held still, at its size, when the player asks for less motion.
 const water=root.querySelector<SVGPathElement>('.wave-height-water')!,line=root.querySelector<SVGPathElement>('.wave-height-line')!,drops=[...root.querySelectorAll<SVGCircleElement>('.wave-height-spray circle')];
 const stillMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const wave={height:.04,curl:0};let frame=0,last=0,clock=0;
 function draw(breath:number){
  const path=swellWavePath(wave,breath);line.setAttribute('d',path);water.setAttribute('d',`${path} L${SWELL_WAVE.width} ${SWELL_WAVE.height} L0 ${SWELL_WAVE.height}Z`);
  swellSpray(wave,clock,breath).forEach((d,i)=>{const el=drops[i];el.setAttribute('cx',d.x.toFixed(1));el.setAttribute('cy',d.y.toFixed(1));el.setAttribute('r',d.r.toFixed(2));el.setAttribute('opacity',d.opacity.toFixed(2));});
 }
 function animate(now:number){
  frame=0;if(!root.open)return;
  const dt=last?(now-last)/1000:0;last=now;clock+=Math.min(dt,.1);
  if(stillMotion.matches){Object.assign(wave,swellWaveShape(height));clock=.6;draw(0);return;}
  easeSwellWave(wave,swellWaveShape(height),dt);draw(Math.sin(clock*2*Math.PI/SWELL_WAVE.breathe));
  frame=requestAnimationFrame(animate);
 }
 const play=()=>{if(!frame){last=0;frame=requestAnimationFrame(animate);}};
 function paint(){root.querySelector('output b')!.textContent=freeSurfHeightName(height);root.dataset.height=String(height);down.disabled=height===2;up.disabled=height===6;play();}
 function step(direction:number){const previous=height;height=stepFreeSurfHeight(height,direction);paint();if(height===previous)return;try{heightAudio.setMuted(localStorage.getItem('breakwater-versus-muted')==='true');}catch{}heightAudio.setHidden(document.hidden);heightAudio.play(height>previous?'ui:wave-height-up':'ui:wave-height-down','ui:default');callSize();}
 function close(){heightAudio.stop();sizeAudio.stop();cancelAnimationFrame(frame);frame=0;if(!root.open)return;root.close();done=undefined;previousFocus?.focus({preventScroll:true});}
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
  start(locationName:string,onConfirm:(height:number)=>void){if(root.open)return;height=DEFAULT_FREE_SURF_HEIGHT;Object.assign(wave,{height:.04,curl:0});clock=0;done=onConfirm;previousFocus=document.activeElement as HTMLElement|null;root.querySelector('.wave-height-location')!.textContent=locationName;pad.reset();root.showModal();paint();confirm.focus({preventScroll:true});callSize();},
  update(gamepad:Gamepad|undefined,now:number){if(!root.open)return;const intent=pad.read(gamepad,now);if(intent.dx)step(intent.dx);if(intent.back)close();else if(intent.confirm)commit();},
  dispose(){close();document.removeEventListener('visibilitychange',visibility);root.remove();},
 };
}
