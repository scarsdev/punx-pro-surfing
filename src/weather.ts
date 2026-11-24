import {windVector,TEN_KNOTS,type WindPreset,type WindVector} from './wind';
export const WEATHER_PRESETS={
 bluebird:{label:'Bluebird',detail:'Clear sky · clean light',clouds:'clear',wind:'offshore',knots:3,rain:0,haze:.000075},
 windy:{label:'Windy',detail:'Fast clouds · windblown spray',clouds:'scattered',wind:'offshore',knots:22,rain:0,haze:.00011},
 overcast:{label:'Overcast',detail:'Soft light · grey skies',clouds:'overcast',wind:'onshore',knots:8,rain:0,haze:.0002},
 rain:{label:'Rain',detail:'Steady rain · low cloud',clouds:'overcast',wind:'onshore',knots:12,rain:.45,haze:.00028},
 storm:{label:'Storm',detail:'Dark skies · driving rain',clouds:'storm',wind:'cross-left',knots:32,rain:.78,haze:.00037},
 cyclonic:{label:'Cyclonic',detail:'Gale-driven rain · heavy haze',clouds:'storm',wind:'onshore',knots:55,rain:1,haze:.00046},
} as const;
export type WeatherPreset=keyof typeof WEATHER_PRESETS;
export type CloudStyle='clear'|'scattered'|'overcast'|'storm';
export type CloudChoice='preset'|CloudStyle;
export type WindChoice='preset'|WindPreset;
export interface WeatherSelection {preset:WeatherPreset;clouds:CloudChoice;wind:WindChoice}
export const CLOUD_OPTIONS=[['preset','Auto'],['clear','Clear'],['scattered','Scattered'],['overcast','Overcast'],['storm','Storm']] as const;
export const WIND_OPTIONS=[['preset','Auto'],['calm','Calm'],['offshore','Offshore'],['onshore','Onshore'],['cross-left','Cross ←'],['cross-right','Cross →']] as const;
export const WEATHER_STORAGE='breakwater.weather.v1';
export const DEFAULT_WEATHER:WeatherSelection={preset:'bluebird',clouds:'preset',wind:'preset'};
export function sanitizeWeather(value:unknown):WeatherSelection{
 const v=value&&typeof value==='object'?value as Partial<WeatherSelection>:{};
 return {preset:typeof v.preset==='string'&&Object.hasOwn(WEATHER_PRESETS,v.preset)?v.preset:'bluebird',clouds:CLOUD_OPTIONS.some(([id])=>id===v.clouds)?v.clouds!:'preset',wind:WIND_OPTIONS.some(([id])=>id===v.wind)?v.wind!:'preset'};
}
export function readWeather(query:URLSearchParams,store?:Pick<Storage,'getItem'>){
 let saved:unknown;try{saved=JSON.parse(store?.getItem(WEATHER_STORAGE)??'null');}catch{}
 const value=sanitizeWeather(saved);
 return sanitizeWeather({preset:query.get('weather')??value.preset,clouds:query.get('clouds')??value.clouds,wind:query.get('wind')??value.wind});
}
export function saveWeather(value:WeatherSelection,store?:Pick<Storage,'setItem'>){try{store?.setItem(WEATHER_STORAGE,JSON.stringify(sanitizeWeather(value)));}catch{}}
/** The day's wind from the forecast (daily-forecast.ts), blown in place of the preset's own: its way and its knots. */
export interface ForecastWind {readonly wind:WindPreset;readonly knots:number}
/** Whether the day's wind blows under this sky: only where the player left the wind on Auto, under the quiet skies
 * (Bluebird, Overcast); a windy, rainy or stormy sky keeps its own wind. */
export const forecastWindApplies=(selection:WeatherSelection)=>selection.wind==='preset'&&(selection.preset==='bluebird'||selection.preset==='overcast');
export function resolveWeather(selection:WeatherSelection,forecast?:ForecastWind){
 const value=sanitizeWeather(selection),p=WEATHER_PRESETS[value.preset],day=forecast&&forecastWindApplies(value)?forecast:undefined;
 const clouds=value.clouds==='preset'?p.clouds:value.clouds,wind=day?day.wind:value.wind==='preset'?p.wind:value.wind;
 const cover={clear:0,scattered:.44,overcast:.90,storm:1}[clouds],dark={clear:0,scattered:.08,overcast:.48,storm:.85}[clouds];
 const knots=wind==='calm'?0:day?day.knots:p.knots;
 return {...p,preset:value.preset,clouds,wind,knots,cover,dark,sun:1-dark*.94,fill:1-dark*.45,diffuseFill:1+dark*.85,exposure:1-dark*.18,cloudSpeed:.35+knots/16};
}
export function weatherWind(selection:WeatherSelection,handedness=1,forecast?:ForecastWind):WindVector{
 const p=resolveWeather(selection,forecast),v=windVector(p.wind,handedness),scale=p.knots*1852/3600/TEN_KNOTS;
 return [v[0]*scale,v[1]*scale];
}
