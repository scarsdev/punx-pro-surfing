import type {BreakId} from './break-profile';

/** 'real': land rebuilt from open elevation data (src/real-coast.ts; breaks without it show the photograph). */
export type CoastScenery='real'|'toon'|'photo'|'3d';
export const COAST_SCENERY_STORAGE='breakwater.coast-scenery.v2';
export function readCoastScenery(query:URLSearchParams,store?:Pick<Storage,'getItem'>):CoastScenery{
 let saved:string|null=null;try{saved=store?.getItem(COAST_SCENERY_STORAGE)??null;}catch{}
 const requested=query.get('scenery');
 const v=requested==='real'||requested==='toon'||requested==='photo'||requested==='3d'?requested:saved;
 return v==='3d'||v==='photo'||v==='toon'?v:'real';
}
export function saveCoastScenery(value:CoastScenery,store?:Pick<Storage,'setItem'>){try{store?.setItem(COAST_SCENERY_STORAGE,value);}catch{}}
export type PhotoTrace=readonly (readonly [number,number])[];
export interface CoastPhoto {
 asset:string;label:string;credit:string;source:string;
 /** Source-image coordinates, measured from its upper left. */
 crop:readonly [number,number];skyline:PhotoTrace;shoreline:PhotoTrace;
 width:number;height:number;inland:number;center:number;tileWidth?:number;terminal?:'right'|'both';levelShore?:boolean;
 /** An offshore island has a fixed location instead of following the beach. */
 island?:readonly [number,number];
}

/** Source images are retained byte-for-byte in public/assets/coast-photos.
 * Traces exclude each photograph's still sky/ocean so game weather and waves remain live.
 * Includes generated fallback panoramas approved by the user. Scenic projections, not surveyed photogrammetry. */
export const COAST_PHOTOS:Partial<Record<BreakId,CoastPhoto>>={
 cloudbreak:{asset:'cloudbreak-reference.png',label:'Cloudbreak offshore ridgeline',credit:'User-supplied photograph · Colombo credit on original',source:'/assets/coast-photos/cloudbreak-reference.png',crop:[0,1],width:7000,height:2350,inland:0,center:0,island:[360,2400],
  skyline:[[0,.263],[.02,.264],[.037,.28],[.058,.28],[.07,.284],[.091,.279],[.11,.298],[.134,.297],[.162,.295],[.19,.287],[.234,.28],[.28,.284],[.34,.286],[.39,.302],[.424,.296],[.449,.306],[.486,.309],[.516,.293],[.548,.302],[.573,.305],[.607,.288],[.637,.282],[.663,.29],[.689,.286],[.714,.28],[.743,.285],[.775,.294],[.8,.292],[.824,.283],[.85,.275],[.875,.263],[.883,.269],[.916,.285],[.946,.28],[.969,.282],[1,.283]],
  shoreline:[[0,.326],[.35,.327],[.40,.331],[.5,.333],[.65,.334],[.8,.335],[1,.337]]},
 jbay:{asset:'jbay-panorama.png',label:'J-Bay beachfront',credit:'Reference-based generated panorama',source:'/assets/coast-photos/jbay-panorama.png',crop:[0,1],width:7200,height:150,inland:27,center:.5,tileWidth:450,
  skyline:[[0,0],[1,0]],shoreline:[[0,.922],[1,.922]]},
 snapper:{asset:'snapper-panorama.png',label:'Rainbow Bay and Snapper Rocks',credit:'Reference-based generated panorama',source:'/assets/coast-photos/snapper-panorama.png',crop:[0,1],width:1050,height:350,inland:125,center:.48,
  skyline:[[0,0],[1,0]],shoreline:[[0,.809],[1,.809]]},
 hts:{asset:'hts-panorama.png',label:'Katiet palm shoreline',credit:'Reference-based generated panorama',source:'/assets/coast-photos/hts-panorama.png',crop:[0,1],width:7200,height:100,inland:20,center:.5,tileWidth:300,
  skyline:[[0,0],[1,0]],shoreline:[[0,.844],[1,.844]]},
 'desert-point':{asset:'desert-point-panorama.png',label:'Bangko-Bangko hills and palm groves',credit:'Reference-based generated panorama',source:'/assets/coast-photos/desert-point-panorama.png',crop:[0,1],width:1800,height:600,inland:160,center:.5,terminal:'both',
  skyline:[[0,0],[1,0]],shoreline:[[0,.730],[1,.730]]},
 teahupoo:{asset:'teahupoo-panorama.png',label:'Teahupoʻo and Tahiti Iti',credit:'User photograph with generated coastal extensions',source:'/assets/coast-photos/teahupoo-panorama.png',crop:[0,1],width:3600,height:1200,inland:600,center:.5,terminal:'right',levelShore:true,
  skyline:[[0,0],[1,0]],shoreline:[[0,.706],[.8,.706],[.9,.694],[.96,.67],[1,.667]]},
};

// The complete Tahiti cutout now includes its forest and natural southern tip.
export const COAST_FRINGES:Partial<Record<BreakId,CoastPhoto>>={};

export function samplePhotoTrace(trace:PhotoTrace,u:number){
 for(let i=1;i<trace.length;i++)if(u<=trace[i][0]){
  const a=trace[i-1],b=trace[i],t=Math.max(0,Math.min(1,(u-a[0])/(b[0]-a[0])));
  return a[1]+(b[1]-a[1])*t;
 }
 return trace[trace.length-1][1];
}
