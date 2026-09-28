/** Preview settings are carried in the URL, separate from gameplay weather. */
export const OCEAN_DIALS=[
 {key:'windSpeed',query:'oWind',label:'Ocean wind speed',min:0,max:25,step:.5,unit:'m/s',value:10},
 {key:'windDirection',query:'oBearing',label:'Ocean wind direction',min:0,max:360,step:1,unit:'°',value:20},
 {key:'swell',query:'oSwell',label:'Swell size',min:0,max:2,step:.05,unit:'×',value:1},
 {key:'swellDirection',query:'oSwellBearing',label:'Swell direction',min:0,max:360,step:1,unit:'°',value:69},
 {key:'fetch',query:'oFetch',label:'Wind fetch',min:10,max:300,step:5,unit:'km',value:40},
 {key:'detail',query:'oDetail',label:'Surface detail',min:0,max:2,step:.05,unit:'×',value:1},
 {key:'gusts',query:'oGusts',label:'Wind patch variation',min:0,max:2,step:.05,unit:'×',value:1},
] as const;
export type OceanDial=typeof OCEAN_DIALS[number]['key'];
export type OceanTuning=Record<OceanDial,number>&{followWeather:boolean};
export const DEFAULT_OCEAN_TUNING:Readonly<OceanTuning>={followWeather:true,windSpeed:10,windDirection:20,swell:1,swellDirection:69,fetch:40,detail:1,gusts:1};
export function sanitizeOceanTuning(input:Partial<OceanTuning>):OceanTuning{
 const result={...DEFAULT_OCEAN_TUNING,followWeather:input.followWeather??true};
 for(const d of OCEAN_DIALS){const value=input[d.key];result[d.key]=typeof value==='number'&&Number.isFinite(value)?Math.min(d.max,Math.max(d.min,value)):d.value;}
 return result;
}
export function oceanTuningFromQuery(q:URLSearchParams):OceanTuning{
 const result:Partial<OceanTuning>={followWeather:q.get('oWindMode')!=='custom'};
 for(const d of OCEAN_DIALS)if(q.has(d.query))result[d.key]=Number(q.get(d.query));
 return sanitizeOceanTuning(result);
}
export function writeOceanTuning(q:URLSearchParams,tuning:OceanTuning){
 const value=sanitizeOceanTuning(tuning);
 if(value.followWeather)q.delete('oWindMode');else q.set('oWindMode','custom');
 for(const d of OCEAN_DIALS)if(value[d.key]===d.value)q.delete(d.query);else q.set(d.query,String(value[d.key]));
}
