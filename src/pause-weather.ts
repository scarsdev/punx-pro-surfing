import {WEATHER_PRESETS,CLOUD_OPTIONS,WIND_OPTIONS,DEFAULT_WEATHER,resolveWeather,type WeatherSelection,type WeatherPreset,type CloudChoice,type WindChoice} from './weather';
import type {BmRow} from './brush-menu';
export const TIME_OF_DAY_OPTIONS=[['morning','Morning'],['midday','Midday'],['golden','Golden Hour'],['afternoon','Sunset'],['moonlight','Moonlight']] as const;
export type TimeOfDay=typeof TIME_OF_DAY_OPTIONS[number][0];
export interface PauseWeatherControl {get:()=>WeatherSelection;set:(next:WeatherSelection)=>void;timeOfDay?:{get:()=>TimeOfDay;set:(next:TimeOfDay)=>void}}
const options=(list:readonly (readonly [string,string])[])=>list.map(([value,label])=>({value,label}));
/** The pause menu's WORLD rows (brush-menu.ts): the weather preset, time of day, clouds and wind, and a line saying what
 * that adds up to. Changes apply at once and are remembered (main.ts). */
export function createPauseWeather(control:PauseWeatherControl){
 const time=control.timeOfDay;
 const status=()=>{const selection=control.get(),p=resolveWeather(selection),wind=WIND_OPTIONS.find(([id])=>id===p.wind)![1],cloud=CLOUD_OPTIONS.find(([id])=>id===p.clouds)![1];
  const timeLabel=TIME_OF_DAY_OPTIONS.find(([id])=>id===time?.get())?.[1];
  return `${timeLabel?timeLabel+' · ':''}${wind} ${p.knots} kn · ${cloud} sky · ${p.rain===0?'Dry':p.rain<.6?'Steady rain':'Heavy rain'}`;};
 const rows:BmRow[]=[
  {kind:'choice',id:'pause-weather',label:'Weather',options:Object.entries(WEATHER_PRESETS).map(([value,p])=>({value,label:p.label})),get:()=>control.get().preset,
   set:v=>control.set({preset:v as WeatherPreset,clouds:'preset',wind:'preset'}),def:DEFAULT_WEATHER.preset,help:()=>`${WEATHER_PRESETS[control.get().preset].detail}. Sets its own clouds and wind; change them below. Applies at once and is saved for your next session.`},
  ...(time?[{kind:'choice',id:'pause-time-of-day',label:'Time Of Day',options:options(TIME_OF_DAY_OPTIONS),get:()=>time.get(),set:v=>time.set(v as TimeOfDay),help:'Where the sun sits, and the light it casts over the break.'} satisfies BmRow]:[]),
  {kind:'choice',id:'pause-clouds',label:'Clouds',options:options(CLOUD_OPTIONS),get:()=>control.get().clouds,set:v=>control.set({...control.get(),clouds:v as CloudChoice}),def:DEFAULT_WEATHER.clouds,help:'The procedural cloud cover. Auto follows the weather.'},
  {kind:'choice',id:'pause-wind',label:'Wind',options:options(WIND_OPTIONS),get:()=>control.get().wind,set:v=>control.set({...control.get(),wind:v as WindChoice}),def:DEFAULT_WEATHER.wind,help:'Wind direction over the lineup. Auto follows the weather.'},
  {kind:'note',id:'pause-weather-status',text:status},
 ];
 return {rows,status};
}
