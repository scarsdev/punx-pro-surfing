import type {MusicMix} from './music-mix';
export type ProjectAsset={id:string;name:string;url:string;type:string;size:number;sha256:string};
export type ProjectAudio={musicMix?:MusicMix;version:1;revision:number;assignments:Record<string,{clip:string|null;volume:number;clips?:string[];shuffle?:boolean;offsetSeconds?:number}>;assets:Record<string,ProjectAsset>;videos:Record<string,{assetId:string;revision:string}>};
let state:ProjectAudio|undefined;
export let projectWritable=false;
export let projectLoadError='';
export const projectAudio=()=>state;
export async function reloadProjectAudio(){
 if(typeof window==='undefined')return;
 const response=await fetch('/audio/user-library/manifest.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(response.status===404)return;
 if(!response.ok)throw Error('Could not read game audio: '+response.status);
 const data=await response.json();if(data.version!==1||!data.assets||!data.assignments||!data.videos)throw Error('The game audio manifest is invalid.');state=data;
}
export const projectAudioReady=(async()=>{if(typeof window==='undefined')return;try{await reloadProjectAudio();}catch(error){projectLoadError=String(error);}})();
export async function connectProjectEditor(){const response=await fetch('/__audio-project',{cache:'no-store'});if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('Saving to the game requires its local development server. Your existing browser saves have not been changed.');state=await response.json();projectWritable=true;return state!;}
export async function projectRequest(action:string,body:unknown){if(!projectWritable)throw Error('Game storage is unavailable. Your edits are not saved; keep this page open or export a backup.');const response=await fetch('/__audio-project/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Breakwater-Editor':'1'},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Error(result.error??'Could not save to the game.');state=result;return state!;}
export async function uploadProjectMedia(id:string,name:string,blob:Blob){if(!projectWritable)throw Error('Game storage is unavailable. Import has not been saved.');const response=await fetch('/__audio-project/upload?'+new URLSearchParams({id,name}),{method:'POST',headers:{'Content-Type':blob.type,'X-Breakwater-Editor':'1'},body:blob});const result=await response.json();if(!response.ok)throw Error(result.error??'Could not save this file to the game.');state=result;return state!;}
await projectAudioReady;
