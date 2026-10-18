import type {SurfActionAudio} from './surf-action-audio';
import {SCORE_BANDS} from './score-bands';

export function createSurfActionAudioControls(audio:SurfActionAudio,parent:HTMLElement){
 const controls=document.createElement('details');controls.id='surf-action-audio-controls';
 controls.innerHTML='<summary>Trick &amp; score sounds</summary><small>Super-air wedge warning: about 3 seconds ahead at your current down-line speed, once per wedge. Score popups: original 0–999, new 1,000–2,000, high-score fanfare above 2,000; in-flight Super Air rotation callouts, sky-high fire, aerial touchdown, shove-it, Rodeo Clown, Superman air and Perfect catch crowd cheers.</small><button id="surf-action-audio-toggle">Enable trick sounds</button><label>Effects volume <output>80%</output><input aria-label="Trick effects volume" type="range" min="0" max="100" step="1" value="80"></label>';
 parent.append(controls);const toggle=controls.querySelector('button')!,slider=controls.querySelector('input')!,output=controls.querySelector('output')!;
 try{
  const value=localStorage.getItem('breakwater-action-volume');if(value!==null&&Number.isFinite(Number(value)))audio.setVolume(Number(value));
  audio.setMuted(localStorage.getItem('breakwater-action-muted')==='true');
 }catch{}
 slider.value=String(Math.round(audio.volume*100));output.textContent=`${slider.value}%`;
 const save=()=>{try{localStorage.setItem('breakwater-action-volume',String(audio.volume));localStorage.setItem('breakwater-action-muted',String(audio.muted));}catch{}};
 function update(){
  audio.update(document.hidden);const status=audio.status;
  const label=status.error?'Retry trick sounds':!status.ready?'Enable trick sounds':audio.muted?'Unmute trick sounds':'Mute trick sounds';
  if(toggle.textContent!==label)toggle.textContent=label;toggle.title=status.error||'One sound per event, with separate effects volume.';
  Object.assign(controls.dataset,{ready:String(status.ready),playing:status.playing.join(','),looping:status.looping.join(','),muted:String(audio.muted),volume:String(audio.volume),
   scoreStarts:String(status.starts.score),scoreBandStarts:SCORE_BANDS.map(band=>status.starts[band.kind]).join(','),fireStarts:String(status.starts.fire),landingStarts:String(status.starts.landing),shoveitStarts:String(status.starts.shoveit),
   rodeoStarts:String(status.starts.rodeo),supermanStarts:String(status.starts.superman),hiddenPathStarts:String(status.starts.hiddenPath),hiddenReturnStarts:String(status.starts.hiddenReturn),
   superAirApproachStarts:String(status.starts.superAirApproach),rotationMilestone:String(status.lastRotation),
   perfectStarts:String(status.starts.perfect),lastPerfectClip:status.lastPerfectClip,perfectDurations:JSON.stringify(status.perfectDurations),
   fireState:status.fireState,durations:JSON.stringify(status.durations),error:status.error});
 }
 const unlock=(event:Event)=>{
  if(event.target instanceof Element&&event.target.closest('#surf-action-audio-controls'))return;
  if(!audio.status.ready||!audio.status.unlocked||audio.status.error)void audio.unlock();
 };
 toggle.addEventListener('click',()=>{if(!audio.status.ready||audio.status.error)void audio.unlock();else{audio.setMuted(!audio.muted);save();}update();});
 slider.addEventListener('input',()=>{audio.setVolume(Number(slider.value)/100);output.textContent=`${slider.value}%`;save();void audio.unlock();});
 window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);document.addEventListener('visibilitychange',update);update();
 return {update,dispose(){window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);document.removeEventListener('visibilitychange',update);controls.remove();audio.dispose();}};
}
