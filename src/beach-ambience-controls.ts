import {createBeachAmbience,type BeachAmbienceMix} from './beach-ambience';

export function createBeachAmbienceControls(parent:HTMLElement,readMix:()=>BeachAmbienceMix){
 const audio=createBeachAmbience(),controls=document.createElement('details');controls.id='beach-ambience-controls';
 controls.innerHTML='<summary>Beach ambience · occasional sounds</summary><small>Seagulls, a passing plane and distant coastal sounds. Quiet gaps vary from 18 seconds to 3 minutes.</small><button id="beach-ambience-toggle">Enable beach sounds</button><label>Beach volume <output id="beach-ambience-volume-value">22%</output><input id="beach-ambience-volume" aria-label="Beach volume" type="range" min="0" max="100" step="1" value="22"></label>';
 parent.append(controls);
 const toggle=controls.querySelector<HTMLButtonElement>('#beach-ambience-toggle')!,slider=controls.querySelector<HTMLInputElement>('input')!,output=controls.querySelector('output')!;
 try{
  const value=localStorage.getItem('breakwater-beach-volume');if(value!==null&&Number.isFinite(Number(value)))audio.setVolume(Number(value));
  audio.setMuted(localStorage.getItem('breakwater-beach-muted')==='true');
 }catch{/* Browser storage is optional. */}
 slider.value=String(Math.round(audio.volume*100));output.textContent=`${slider.value}%`;
 const save=()=>{try{localStorage.setItem('breakwater-beach-volume',String(audio.volume));localStorage.setItem('breakwater-beach-muted',String(audio.muted));}catch{}};
 function update(){
  audio.update(readMix());const status=audio.status;
  const label=status.error?'Retry beach sounds':!status.ready?'Enable beach sounds':audio.muted?'Unmute beach sounds':'Mute beach sounds';
  if(toggle.textContent!==label)toggle.textContent=label;
  toggle.title=status.error||'Quiet, occasional beach sounds. Pauses with the game and when this tab is hidden.';
  Object.assign(controls.dataset,{ready:String(status.ready),playing:String(status.playing),muted:String(audio.muted),volume:String(audio.volume),
   starts:String(status.starts),clip:status.lastClip,gap:String(status.lastGap),remaining:String(status.remaining),suspended:String(status.suspended),
   durations:status.durations.join(','),error:status.error});
 }
 const unlock=(event:Event)=>{
  if(event.target instanceof Element&&event.target.closest('#beach-ambience-controls'))return;
  if(!audio.status.ready||audio.status.error)void audio.unlock();
 };
 toggle.addEventListener('click',()=>{
  if(!audio.status.ready||audio.status.error)void audio.unlock();else{audio.setMuted(!audio.muted);save();}
  update();
 });
 slider.addEventListener('input',()=>{audio.setVolume(Number(slider.value)/100);output.textContent=`${slider.value}%`;save();void audio.unlock();});
 window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
 document.addEventListener('visibilitychange',update);update();
 return {update,dispose(){window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);document.removeEventListener('visibilitychange',update);audio.dispose();controls.remove();}};
}
