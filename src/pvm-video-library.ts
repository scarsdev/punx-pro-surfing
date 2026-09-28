import {projectAudio,reloadProjectAudio,projectRequest,uploadProjectMedia} from './audio-project';
export const PVM_CHANNELS=[1,2,3] as const;
export type PvmChannel=typeof PVM_CHANNELS[number];
export type PvmVideo={channel:PvmChannel;name:string;blob?:Blob;url?:string;revision:string};
export function validatePvmVideo(channel:number,file:Blob&{name?:string}){
 if(!PVM_CHANNELS.includes(channel as PvmChannel))throw new Error('Choose channel 1, 2 or 3.');
 if(!file.size)throw new Error('This video file is empty.');
 if(file.size>2*1024*1024*1024)throw new Error('Choose a video smaller than 2 GB.');
 if(!file.type.startsWith('video/')&&!/\.(mp4|webm|mov|m4v)$/i.test(file.name??''))throw new Error('Choose an MP4, WebM or MOV video.');
}
function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open('breakwater-pvm-channels',1);r.onupgradeneeded=()=>r.result.createObjectStore('videos',{keyPath:'channel'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function readBrowserPvmVideos():Promise<PvmVideo[]>{const db=await database();try{return await new Promise((resolve,reject)=>{const r=db.transaction('videos').objectStore('videos').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}finally{db.close();}}
/** Project movies stream from normal asset URLs; browser copies remain recovery sources. */
export async function readPvmVideos():Promise<PvmVideo[]>{
 await reloadProjectAudio();const state=projectAudio();if(!state)return readBrowserPvmVideos();
 return Object.entries(state.videos).flatMap(([channel,v])=>{const asset=state.assets[v.assetId];return asset?[{channel:Number(channel) as PvmChannel,name:asset.name,url:asset.url,revision:v.revision}]:[];});
}
export async function recoverBrowserPvmVideos(){
 const rows=await readBrowserPvmVideos().catch(()=>[]),marker='breakwater-pvm-project-recovery-v1',fingerprint=JSON.stringify(rows.map(v=>[v.channel,v.revision]));
 let recovered=false;try{recovered=localStorage.getItem(marker)===fingerprint;}catch{}
 if(!rows.length||recovered)return;
 const videos:Record<string,{assetId:string;revision:string}>={};
 for(const row of rows){if(!row.blob)continue;const assetId='upload:video-'+row.revision;if(!projectAudio()?.assets[assetId])await uploadProjectMedia(assetId,row.name,withVideoType(row.blob,row.name));videos[row.channel]={assetId,revision:row.revision};}
 await projectRequest('recover',{origin:location.origin,videos});try{localStorage.setItem(marker,fingerprint);}catch{}
}
function withVideoType(blob:Blob,name:string){return blob.type?blob:new Blob([blob],{type:/\.webm$/i.test(name)?'video/webm':/\.mov$/i.test(name)?'video/quicktime':'video/mp4'});}
export async function savePvmVideo(channel:PvmChannel,file:File){
 validatePvmVideo(channel,file);const previousRevision=projectAudio()?.videos[channel]?.revision??null,id='upload:video-'+crypto.randomUUID();
 await uploadProjectMedia(id,file.name,withVideoType(file,file.name));
 const state=await projectRequest('video',{channel,assetId:id,previousRevision});const asset=state.assets[id];return {channel,name:asset.name,url:asset.url,revision:state.videos[channel].revision};
}
