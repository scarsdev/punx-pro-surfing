import type {HighlightKind,SessionReplayFrame} from './session-replay';
import {replayFrameBytes} from './session-replay';
import {isClipSound,type ClipSound} from './tape-sound';
export type ReplayCameraMode='drone'|'water'|'jetski'|'free'|'fly';
/** The fly camera's shot (the player, Oct 2026: fly around in the replays for promo angles): where it stands and
 * looks (world x, y, z, yaw, pitch), the move recorded as it flew (flat keys of clip time, x, y, z, yaw, pitch),
 * and whether it keeps the rider in the middle of the frame wherever it is. */
export interface ReplayFlyCamera {pose:[number,number,number,number,number];path?:number[];track:boolean}
export interface ReplayCameraOptions {mode:ReplayCameraMode;fov:number;shake:number;yaw:number;pitch:number;distance:number;pan:[number,number,number];fly?:ReplayFlyCamera;
 /** Depth of field: the background behind the rider thrown out of focus, as a long lens does. On unless false. */dof?:boolean}
export const DEFAULT_REPLAY_CAMERA:ReplayCameraOptions={mode:'jetski',fov:48,shake:0,yaw:.55,pitch:.25,distance:10,pan:[0,0,0]};
/** `sound`: the game sound heard under the clip (game-audio-tape.ts); clips saved before it was recorded have none. */
/** `rig`: the names of the surfer's parts its poses were recorded on (super-air-replay-pose.ts), so it still plays after
 * the rig changes; clips saved before Nov 25 2026 have none and play only on the rig they were saved with. */
export interface StoredClip {id:string;created:number;label:string;kind:HighlightKind;frames:SessionReplayFrame[];in:number;out:number;thumbnail?:string;sound?:ClipSound;rig?:string[];bytes:number}
export interface EditShot {id:string;clipId:string;in:number;out:number;speed:number;camera:ReplayCameraOptions}
/** `soundVolume`: the level of the clips' own game sound under the soundtrack (0-1; edits from before it: 1). */
export interface EditProject {id:string;name:string;created:number;updated:number;shots:EditShot[];music?:Blob;musicName?:string;musicOffset:number;musicVolume:number;soundVolume?:number}
export interface ClipLibrary {clips:StoredClip[];projects:EditProject[]}
export const CLIP_LIMIT=30,PROJECT_LIMIT=12,LIBRARY_BYTE_LIMIT=180*1024*1024;
export function replayId(){return globalThis.crypto?.randomUUID?.()??`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function normalizeShot(shot:EditShot,clip:StoredClip):EditShot {
 const first=clip.frames[0]?.time??0,last=clip.frames[clip.frames.length-1]?.time??first;
 const start=clamp(Number.isFinite(shot.in)?shot.in:first,first,Math.max(first,last-.1));
 const end=clamp(Number.isFinite(shot.out)?shot.out:last,Math.min(last,start+.1),last);
 const c=shot.camera??DEFAULT_REPLAY_CAMERA;
 const fly=c.fly&&c.fly.pose?.length===5&&c.fly.pose.every(Number.isFinite)?{pose:[...c.fly.pose] as ReplayFlyCamera['pose'],track:!!c.fly.track,
  ...(c.fly.path&&c.fly.path.length>=12&&c.fly.path.length%6===0&&c.fly.path.every(Number.isFinite)?{path:[...c.fly.path]}:{})}:undefined;
 return {...shot,clipId:clip.id,in:start,out:end,speed:clamp(Number.isFinite(shot.speed)?shot.speed:1,.25,2),camera:{...DEFAULT_REPLAY_CAMERA,...c,fov:clamp(c.fov||48,22,95),shake:clamp(c.shake||0,0,1),pan:[...(c.pan??[0,0,0])],fly,
  ...(c.mode==='fly'&&!fly?{mode:DEFAULT_REPLAY_CAMERA.mode}:{})}};
}
export function shotDuration(shot:EditShot){return Math.max(0,shot.out-shot.in)/shot.speed;}
export function projectDuration(project:EditProject){return project.shots.reduce((n,s)=>n+shotDuration(s),0);}
export function resolveProjectTime(project:EditProject,clips:readonly StoredClip[],time:number){
 let offset=0;const t=clamp(time,0,projectDuration(project));
 for(let index=0;index<project.shots.length;index++){
  const shot=project.shots[index],duration=shotDuration(shot),clip=clips.find(c=>c.id===shot.clipId);
  if(t<=offset+duration||index===project.shots.length-1)return clip?{shot,clip,index,time:Math.min(shot.out,shot.in+(t-offset)*shot.speed),offset}:undefined;
  offset+=duration;
 }
}
export function createEditProject(name='My surf edit'):EditProject {const now=Date.now();return {id:replayId(),name,created:now,updated:now,shots:[],musicOffset:0,musicVolume:.7,soundVolume:1};}
export function clipReferenced(library:ClipLibrary,id:string){return library.projects.some(p=>p.shots.some(s=>s.clipId===id));}
export function libraryBytes(library:ClipLibrary){return library.clips.reduce((n,c)=>n+c.bytes,0)+library.projects.reduce((n,p)=>n+(p.music?.size??0),0);}
export function prepareLibrary(library:ClipLibrary):ClipLibrary {
 const clips=library.clips.filter(c=>c.frames.length>1&&c.frames.every(f=>Number.isFinite(f.time)&&f.pose instanceof Float32Array)).map(c=>c.sound===undefined||isClipSound(c.sound)?c:{...c,sound:undefined});
 const projects=library.projects.map(p=>({...p,shots:p.shots.flatMap(s=>{const clip=clips.find(c=>c.id===s.clipId);return clip?[normalizeShot(s,clip)]:[];})}));
 return {clips,projects};
}
export function makeStoredClip(frames:SessionReplayFrame[],label:string,kind:HighlightKind,thumbnail?:string,sound?:ClipSound,rig?:readonly string[]):StoredClip {return {id:replayId(),created:Date.now(),label:label.slice(0,80),kind,frames,in:frames[0].time,out:frames[frames.length-1].time,thumbnail,...(sound?{sound}:{}),...(rig?{rig:[...rig]}:{}),bytes:frames.reduce((n,f)=>n+replayFrameBytes(f),0)+(thumbnail?.length??0)+(sound?.pcm.size??0)};}
export function addStoredClip(library:ClipLibrary,clip:StoredClip):ClipLibrary {
 if(library.clips.length>=CLIP_LIMIT)throw new Error(`Clip roll full (${CLIP_LIMIT}) · delete a clip to save another`);
 if(libraryBytes(library)+clip.bytes>LIBRARY_BYTE_LIMIT)throw new Error('Clip library reached 180 MB. Delete unused clips or project music to make room.');
 return {...library,clips:[clip,...library.clips]};
}
/** One atomic snapshot in a separate database. Never reads or changes the game's audio library. */
export function createClipStore(factory:IDBFactory|undefined=globalThis.indexedDB){
 let connection:Promise<IDBDatabase>|undefined;
 const connect=()=>connection??=new Promise<IDBDatabase>((resolve,reject)=>{
  if(!factory){reject(new Error('This browser does not support saved replay storage.'));return;}
  const request=factory.open('breakwater-replay-studio-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('library');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error??new Error('Could not open clip storage.'));request.onblocked=()=>reject(new Error('Close another replay studio tab to update storage.'));
 });
 return {
  async load():Promise<ClipLibrary>{const db=await connect();return new Promise((resolve,reject)=>{const tx=db.transaction('library','readonly'),req=tx.objectStore('library').get('current');req.onsuccess=()=>resolve(req.result?prepareLibrary(req.result):{clips:[],projects:[]});req.onerror=()=>reject(req.error);});},
  async save(library:ClipLibrary){if(libraryBytes(library)>LIBRARY_BYTE_LIMIT)throw new Error('Replay library exceeds its 180 MB limit.');const db=await connect();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(library,'current');tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error??new Error('Replay storage is full or unavailable.'));});},
  async close(){try{(await connection)?.close();}catch{/* An unsuccessful open has no connection. */}connection=undefined;},
 };
}
