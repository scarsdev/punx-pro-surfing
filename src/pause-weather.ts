import {WEATHER_PRESETS,CLOUD_OPTIONS,WIND_OPTIONS,resolveWeather,type WeatherSelection,type WeatherPreset,type CloudChoice,type WindChoice} from './weather';
export const TIME_OF_DAY_OPTIONS=[['morning','Morning'],['midday','Midday'],['golden','Golden Hour'],['afternoon','Sunset'],['moonlight','Moonlight']] as const;
export type TimeOfDay=typeof TIME_OF_DAY_OPTIONS[number][0];
export interface PauseWeatherControl {get:()=>WeatherSelection;set:(next:WeatherSelection)=>void;timeOfDay?:{get:()=>TimeOfDay;set:(next:TimeOfDay)=>void}}
const icons={
 bluebird:'<circle cx="24" cy="24" r="8"/><path d="M24 3v7m0 28v7M3 24h7m28 0h7M9 9l5 5m20 20 5 5M9 39l5-5m20-20 5-5"/>',
 windy:'<path d="M5 16h26c10 0 10-12 3-12M5 25h33c9 0 9 12 2 12M5 34h18c8 0 8 10 2 10"/>',
 overcast:'<path d="M9 32c-11-5-3-19 6-14 1-16 24-17 27-1 10 0 11 15 1 15H9zM10 40h30"/>',
 rain:'<path d="M9 28c-11-5-3-19 6-14 1-16 24-17 27-1 10 0 11 15 1 15H9zM15 34l-5 10m17-10-5 10m17-10-5 10"/>',
 storm:'<path d="M9 26c-11-5-3-19 6-14 1-14 24-14 27 0 10 0 11 14 1 14H9zM27 25 17 36h9l-6 11 17-16H26z"/>',
 cyclonic:'<path d="M9 10h30M7 17h29M12 24h24M20 31h15M26 38h9M28 45h8M40 10l-6 7 1 7-6 7 2 7-3 7"/>',
} as const;
export function createPauseWeather(control:PauseWeatherControl){
 const root=document.createElement('section');root.className='pause-weather';
 root.innerHTML='<button type="button" class="pause-weather-toggle" id="pause-weather-toggle" aria-expanded="false" aria-controls="pause-weather-panel"><span>WEATHER & SKY</span><b></b><i aria-hidden="true">＋</i></button><div id="pause-weather-panel" hidden><div class="pause-weather-grid" role="group" aria-label="Weather presets"></div><div class="pause-weather-overrides"><h3 class="pause-time-title">TIME OF DAY</h3><div class="pause-time-options" role="group" aria-label="Time of day"></div><h3>PROCEDURAL CLOUDS</h3><div class="pause-cloud-options" role="group" aria-label="Procedural clouds"></div><h3>WIND DIRECTION</h3><div class="pause-wind-options" role="group" aria-label="Wind direction"></div></div><p class="pause-weather-status" role="status"></p><p class="pause-weather-note">Changes apply immediately and are saved for your next session.</p></div>';
 const toggle=root.querySelector<HTMLButtonElement>('#pause-weather-toggle')!,panel=root.querySelector<HTMLElement>('#pause-weather-panel')!;
 toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));toggle.querySelector('i')!.textContent=panel.hidden?'＋':'−';};
 for(const [id,preset] of Object.entries(WEATHER_PRESETS)){
  const button=document.createElement('button');button.type='button';button.dataset.weather=id;button.setAttribute('aria-label',preset.label);
  button.innerHTML=`<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id as WeatherPreset]}</svg><strong>${preset.label}</strong><small>${preset.detail}</small><span class="weather-selected" aria-hidden="true">✓</span>`;
  button.onclick=()=>{control.set({preset:id as WeatherPreset,clouds:'preset',wind:'preset'});refresh();};root.querySelector('.pause-weather-grid')!.append(button);
 }
 function addOptions(options:readonly (readonly [string,string])[],selector:string,field:'clouds'|'wind'){
  for(const [id,label] of options){const button=document.createElement('button');button.type='button';button.dataset[field]=id;button.textContent=label;
   button.onclick=()=>{const value=control.get();control.set(field==='clouds'?{...value,clouds:id as CloudChoice}:{...value,wind:id as WindChoice});refresh();};root.querySelector(selector)!.append(button);}
 }
 addOptions(CLOUD_OPTIONS,'.pause-cloud-options','clouds');addOptions(WIND_OPTIONS,'.pause-wind-options','wind');
 const time=control.timeOfDay;
 if(time)for(const [id,label] of TIME_OF_DAY_OPTIONS){const button=document.createElement('button');button.type='button';button.dataset.time=id;button.textContent=label;
  button.onclick=()=>{time.set(id);refresh();};root.querySelector('.pause-time-options')!.append(button);}
 else{root.querySelector('.pause-time-title')!.remove();root.querySelector('.pause-time-options')!.remove();}
 function refresh(){
  const selection=control.get(),p=resolveWeather(selection);toggle.querySelector('b')!.textContent=p.label.toUpperCase();
  root.querySelectorAll<HTMLButtonElement>('[data-weather]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.weather===selection.preset)));
  const timeOfDay=time?.get();root.querySelectorAll<HTMLButtonElement>('[data-time]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.time===timeOfDay)));
  for(const field of ['clouds','wind'] as const)root.querySelectorAll<HTMLButtonElement>(`[data-${field}]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[field]===selection[field])));
  const wind=WIND_OPTIONS.find(([id])=>id===p.wind)![1],cloud=CLOUD_OPTIONS.find(([id])=>id===p.clouds)![1];
  const timeLabel=TIME_OF_DAY_OPTIONS.find(([id])=>id===timeOfDay)?.[1];
  root.querySelector('.pause-weather-status')!.textContent=`${timeLabel?timeLabel+' / ':''}${wind} · ${p.knots} kn / ${cloud} sky / ${p.rain===0?'Dry':p.rain<.6?'Steady rain':'Heavy rain'}`;
  Object.assign(root.dataset,{preset:p.preset,clouds:p.clouds,wind:p.wind,knots:String(p.knots),rain:String(p.rain)});
 }
 refresh();return {root,refresh};
}
