import {validateMusicMix,musicMixOrDefault,type MusicMix} from '../src/music-mix';
import {promises as fs,createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import type {IncomingMessage,ServerResponse} from 'node:http';
import type {Plugin} from 'vite';
import {validAudioOffset} from '../src/audio-timing';
import {BUILTIN_CLIPS} from '../src/audio-library';
const empty=()=>({musicMix:undefined as MusicMix|undefined,version:1,revision:0,assignments:{} as Record<string,any>,assets:{} as Record<string,any>,videos:{} as Record<string,any>,defaults:{} as Record<string,boolean>});
const fail=(message:string,status=400)=>Object.assign(new Error(message),{status});
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** How many clips an event may list (undefined: one clip, no list). Screen playlists and the score precursor's
 * phrases, known here; the dev server adds the game's own events (audio-allocations.ts: playlists and a call's
 * variations) through `listLimit` on save. */
export const defaultListLimit=(id:string)=>id.startsWith('screen:')||id==='score-voice:precursor'?200:undefined;
export type ListLimit=(id:string)=>number|undefined;
/** The id an assignment saved under an earlier id belongs to now (a renamed surfer's select sound), if any. */
export type RenamedId=(id:string)=>string|undefined;
export function createAudioProjectStore(root:string){
 const dir=path.join(root,'public/audio/user-library'),manifest=path.join(dir,'manifest.json'),history=path.join(root,'.audio-project/backups'),lock=path.join(root,'.audio-project/write.lock');
 async function read(){try{const v=JSON.parse(await fs.readFile(manifest,'utf8'));if(v.version!==1||!v.assets||!v.assignments||!v.videos)throw Error('Invalid project audio manifest');return v as ReturnType<typeof empty>;}catch(e:any){if(e.code==='ENOENT')return empty();throw e;}}
 async function transaction(change:(state:ReturnType<typeof empty>)=>Promise<void>|void){
  await fs.mkdir(history,{recursive:true});await fs.mkdir(dir,{recursive:true});let handle;
  for(let attempt=0;attempt<100;attempt++){try{handle=await fs.open(lock,'wx');break;}catch(e:any){if(e.code!=='EEXIST')throw e;await new Promise(r=>setTimeout(r,50));}}
  if(!handle)throw fail('Another audio save is in progress. Try again.',409);
  let temp='';try{const state=await read(),before=JSON.stringify(state,null,2);await change(state);state.revision++;await fs.writeFile(path.join(history,`${Date.now()}-${randomUUID()}.json`),before);temp=manifest+'.'+randomUUID()+'.tmp';await fs.writeFile(temp,JSON.stringify(state,null,2)+'\n');await fs.rename(temp,manifest);return state;}finally{if(temp)await fs.rm(temp,{force:true});await handle.close();await fs.rm(lock,{force:true});}
 }
 function assignments(value:any,state:ReturnType<typeof empty>,listLimit:ListLimit=defaultListLimit){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>1000)throw fail('Invalid assignments.');
  const out:Record<string,any>={};
  const validClip=(id:any)=>typeof id==='string'&&(BUILTIN_CLIPS.some(c=>c.id===id)||state.assets[id]?.type.startsWith('audio/'));
  for(const [id,a] of Object.entries(value) as [string,any][]){if(!/^[a-z][a-z0-9:/._-]{0,240}$/i.test(id)||id.includes('..')||!a||typeof a.volume!=='number'||!Number.isFinite(a.volume)||a.volume<0||a.volume>1||!(a.clip===null||validClip(a.clip)))throw fail('Missing clip or invalid assignment: '+id);out[id]={clip:a.clip,volume:a.volume};if(a.offsetSeconds!==undefined){if(!validAudioOffset(a.offsetSeconds))throw fail('Invalid start offset: '+id);out[id].offsetSeconds=a.offsetSeconds;}if(a.clips!==undefined){const limit=listLimit(id);if(!limit||!Array.isArray(a.clips)||!a.clips.length||a.clips.length>limit||a.clips[0]!==a.clip||!a.clips.every(validClip)||typeof a.shuffle!=='boolean')throw fail('Invalid playlist: '+id);out[id].clips=[...new Set(a.clips)];out[id].shuffle=a.shuffle;}}
  return out;
 }
 async function save(body:any,listLimit:ListLimit=defaultListLimit,renamed:RenamedId=()=>undefined){return transaction(state=>{
  // The editor reads an assignment saved under a renamed id as its new id's (validateAssignments), so its baseline
  // holds the new id while the manifest still holds the old one: compare against the old one, or every change to
  // it is refused as "changed in another tab" (user Nov 2026: the renamed surfers' new name calls would not save).
  const formerKey:Record<string,string>={};for(const key of Object.keys(state.assignments)){const now=renamed(key);if(now&&now!==key)formerKey[now]=key;}
  const stored=(id:string)=>Object.hasOwn(state.assignments,id)?state.assignments[id]:formerKey[id]?state.assignments[formerKey[id]]:undefined;
  if(body.musicMix!==undefined){let nextMix:MusicMix,baseMix:MusicMix;try{nextMix=validateMusicMix(body.musicMix);baseMix=validateMusicMix(body.baseMusicMix);}catch{throw fail('Invalid music mix.');}const current=musicMixOrDefault(state.musicMix);for(const key of ['boost','airLevel'] as const){if(nextMix[key]===baseMix[key])continue;if(current[key]!==baseMix[key]&&current[key]!==nextMix[key])throw fail('Music mix changed in another tab. Export your edits and reload before saving.',409);if(key==='boost')current.boost=nextMix.boost;else current.airLevel=nextMix.airLevel;}state.musicMix=current;}const next=assignments(body.assignments,state,listLimit);const base=body.baseAssignments;if(!base||typeof base!=='object'||Array.isArray(base))throw fail('Missing saved assignment baseline.');for(const id of new Set([...Object.keys(base),...Object.keys(next)])){if(same(base[id],next[id]))continue;if(!same(base[id],stored(id)))throw fail('This assignment changed in another tab: '+id+'. Your edits are still here; export them, then reload before saving.',409);state.defaults??={};if(Object.hasOwn(next,id)){state.assignments[id]=next[id];delete state.defaults[id];}else{delete state.assignments[id];if(formerKey[id])delete state.assignments[formerKey[id]];state.defaults[id]=true;}}});}
 async function recover(body:any){return transaction(async state=>{await fs.writeFile(path.join(history,`recovered-${Date.now()}-${randomUUID()}.json`),JSON.stringify({origin:String(body.origin??''),assignments:body.assignments,videos:body.videos},null,2));for(const [id,a] of Object.entries(body.assignments??{})){if(Object.hasOwn(state.assignments,id)||state.defaults?.[id])continue;try{state.assignments[id]=assignments({[id]:a},state)[id];}catch{/* Preserve incomplete records in the recovery snapshot for manual repair. */}}for(const [channel,v] of Object.entries(body.videos??{}) as [string,any][]){if(/^[123]$/.test(channel)&&!state.videos[channel]&&state.assets[v.assetId]?.type.startsWith('video/'))state.videos[channel]=v;}});}
 async function video(body:any){return transaction(state=>{if(![1,2,3].includes(body.channel)||!state.assets[body.assetId]?.type.startsWith('video/'))throw fail('Invalid movie channel.');if(body.previousRevision!==(state.videos[body.channel]?.revision??null))throw fail('This channel changed in another tab. Reload before replacing it.',409);state.videos[body.channel]={assetId:body.assetId,revision:randomUUID()};});}
 async function upload(id:string,name:string,type:string,source:AsyncIterable<Uint8Array>){
  if(!/^upload:[a-zA-Z0-9-]{1,100}$/.test(id)||!name||name.length>300)throw fail('Invalid media name or ID.');
  const extensions:Record<string,string>={'audio/mpeg':'mp3','audio/mp3':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/wave':'wav','audio/ogg':'ogg','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/aac':'aac','audio/flac':'flac','audio/webm':'webm','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/x-m4v':'m4v'};
  const ext=extensions[type];if(!ext)throw fail('Unsupported media format.');
  await fs.mkdir(dir,{recursive:true});const temp=path.join(dir,'.upload-'+randomUUID()),file=await fs.open(temp,'wx'),hash=createHash('sha256');let size=0;
  try{for await(const chunk of source){size+=chunk.length;if(size>(type.startsWith('video/')?2*1024**3:50*1024**2))throw fail('This media file is too large.',413);hash.update(chunk);await file.writeFile(chunk);}if(!size)throw fail('This file is empty.');await file.sync();await file.close();const digest=hash.digest('hex'),filename=digest+'.'+ext;await fs.rename(temp,path.join(dir,filename));return await transaction(state=>{const old=state.assets[id];if(old&&old.sha256!==digest)throw fail('An existing upload has a different file. Import it with a new ID.',409);state.assets[id]={id,name,type,size,sha256:digest,url:'/audio/user-library/'+filename};});}finally{await file.close().catch(()=>{});await fs.rm(temp,{force:true});}
 }
 return {read,save,recover,video,upload};
}
/** Serve newly imported assets immediately, without Vite's startup public-file cache. */
export function projectMediaMiddleware(root:string){return async(req:IncomingMessage,res:ServerResponse)=>{
 try{
  const name=(req.url??'/').split('?')[0].slice(1);
  if(!/^(manifest\.json|[a-f0-9]{64}\.(mp3|wav|ogg|m4a|aac|flac|webm|mp4|mov|m4v))$/.test(name)){res.statusCode=404;res.end();return;}
  if(req.method!=='GET'&&req.method!=='HEAD'){res.statusCode=405;res.end();return;}
  const filename=path.join(root,'public/audio/user-library',name),stat=await fs.stat(filename);
  const mime:Record<string,string>={json:'application/json',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',webm:'video/webm',mp4:'video/mp4',mov:'video/quicktime',m4v:'video/mp4'};
  res.setHeader('Content-Type',mime[name.split('.').pop()!]??'application/octet-stream');
  res.setHeader('Cache-Control',name==='manifest.json'?'no-store':'public, max-age=31536000, immutable');res.setHeader('Accept-Ranges','bytes');
  let start=0,end=stat.size-1;
  if(req.headers.range){const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
   if(!match||(!match[1]&&!match[2])){res.statusCode=416;res.setHeader('Content-Range',`bytes */${stat.size}`);res.end();return;}
   if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(Number(match[2]),end);}else start=Math.max(0,stat.size-Number(match[2]));
   if(start>end||start>=stat.size){res.statusCode=416;res.setHeader('Content-Range',`bytes */${stat.size}`);res.end();return;}
   res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${stat.size}`);
  }
  res.setHeader('Content-Length',end-start+1);if(req.method==='HEAD'){res.end();return;}
  await pipeline(createReadStream(filename,{start,end}),res);
 }catch(error:any){if(!res.headersSent){res.statusCode=error.code==='ENOENT'?404:500;res.end();}else res.destroy();}
};}
export function audioProjectPlugin():Plugin{return {name:'breakwater-project-audio',configureServer(server){
 const store=createAudioProjectStore(server.config.root);
 server.middlewares.use('/audio/user-library',projectMediaMiddleware(server.config.root));
 // Which events take a list of clips: the game's own event list (audio-allocations.ts: screen playlists and every
 // call with variations, e.g. tricks and the hold gauge's dead centre), loaded live through Vite so an event added
 // since the server started saves too. (Before, only screen playlists could: every save holding a variation was
 // refused, user Oct 2026.)
 async function gameListLimit():Promise<ListLimit>{
  try{
   const {AUDIO_EVENTS}=await server.ssrLoadModule('/src/audio-allocations.ts') as {AUDIO_EVENTS:{id:string;playlist?:boolean;variations?:number}[]};
   const limits=new Map(AUDIO_EVENTS.filter(e=>e.playlist||e.variations).map(e=>[e.id,e.variations??200]));
   return id=>limits.get(id)??defaultListLimit(id);
  }catch{return defaultListLimit;}
 }
 async function renamedId():Promise<RenamedId>{
  try{
   const {formerSurferId}=await server.ssrLoadModule('/src/surf-roster.ts') as {formerSurferId:(id:string)=>string|undefined};
   return key=>{const former=/^ui:surfer-(.+)$/.exec(key),moved=former&&formerSurferId(former[1]);return moved?'ui:surfer-'+moved:undefined;};
  }catch{return ()=>undefined;}
 }
 // User saves must not reload the game or discard an editor draft.
 server.watcher.unwatch([path.join(server.config.root,'public/audio/user-library'),path.join(server.config.root,'.audio-project')]);
 server.middlewares.use('/__audio-project',async(req,res,next)=>{try{
  res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
  if(req.method==='GET'){res.end(JSON.stringify(await store.read()));return;}
  if(req.method!=='POST'){res.statusCode=405;res.end('{}');return;}
  const host=req.headers.host??'',origin=req.headers.origin;
  if(!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)||origin!==`http://${host}`||req.headers['x-breakwater-editor']!=='1')throw fail('Project saves must come from this local game editor.',403);
  const url=new URL(req.url??'/',`http://${host}`);let result;
  if(url.pathname==='/upload')result=await store.upload(url.searchParams.get('id')??'',url.searchParams.get('name')??'',String(req.headers['content-type']??'').split(';')[0],req);
  else{let text='';for await(const chunk of req){text+=chunk;if(text.length>1024*1024)throw fail('Settings payload is too large.',413);}const body=JSON.parse(text);if(url.pathname==='/save')result=await store.save(body,await gameListLimit(),await renamedId());else if(url.pathname==='/recover')result=await store.recover(body);else if(url.pathname==='/video')result=await store.video(body);else throw fail('Unknown audio action.',404);}
  res.end(JSON.stringify(result));
 }catch(e:any){res.statusCode=e.status??500;res.end(JSON.stringify({error:e.message??'Project audio save failed.'}));}});
 }};}
