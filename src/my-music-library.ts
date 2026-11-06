/** MY MUSIC: the player's own songs, copied into this browser and never uploaded anywhere.
 *
 * This is the player's library, not the developer audio library (audio-allocations.ts). That one authors the game's own
 * files through the local dev server, so on a static build (the friends site) nobody can add to it. This one works on
 * any build: a folder or a handful of files go into IndexedDB, and the ride's soundtrack player (surf-soundtrack.ts)
 * streams them from object URLs. The song files on the player's computer are never touched. */
export interface MyTrackInfo {id:string;name:string;path:string;type:string;size:number;added:number}
export interface MyTrack extends MyTrackInfo {blob:Blob}
/** Where the songs live: IndexedDB in the browser, a Map in tests. */
export interface MyMusicStore {all():Promise<MyTrack[]>;put(track:MyTrack):Promise<void>;remove(id:string):Promise<void>;clear():Promise<void>}
export interface AddResult {added:number;skipped:{name:string;reason:string}[]}

/** Bigger than any song, small enough to catch a film dropped in by mistake. */
export const MY_MUSIC_MAX_FILE_BYTES=300*1024*1024;
const EXTENSION_TYPES:Record<string,string>={mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',mp4:'audio/mp4',wav:'audio/wav',wave:'audio/wav',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg; codecs=opus',flac:'audio/flac',webm:'audio/webm',aif:'audio/aiff',aiff:'audio/aiff',caf:'audio/x-caf'};
const extension=(name:string)=>/\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase()??'';
/** The file's audio type: what the browser says, else from its extension (the browser leaves .flac or .opus blank). */
export function audioType(file:{name:string;type:string}){return file.type.startsWith('audio/')?file.type:EXTENSION_TYPES[extension(file.name)]??'';}
/** A folder's path for a file picked with its folder (or dropped), else its name. */
export function songPath(file:File){return (file as File&{webkitRelativePath?:string}).webkitRelativePath||file.name;}
/** What the menu calls a song: the file name without its extension, track number or underscores. */
export function songTitle(fileName:string){
 const base=fileName.split('/').pop()!.replace(/\.[a-z0-9]+$/i,'').replace(/_/g,' ').trim();
 const title=base.replace(/^(\d{1,2}-)?\d{1,3}\s*(?:[-.)]\s*|\s+)(?=\S)/,'').trim();
 return title||base||'Untitled';
}
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
/** Album order: by folder path, track numbers counted as numbers (2 before 10). */
export const compareSongPaths=(a:string,b:string)=>collator.compare(a,b);

/** Which picked files to keep: audio the browser can play, not too big, not already in the library. */
export function pickSongs(files:readonly File[],existing:readonly MyTrackInfo[],canPlay:(type:string)=>boolean=browserCanPlay){
 const have=new Set(existing.map(t=>`${t.path}\u0000${t.size}`)),keep:File[]=[],skipped:AddResult['skipped']=[];
 for(const file of [...files].sort((a,b)=>compareSongPaths(songPath(a),songPath(b)))){
  const name=songPath(file),type=audioType(file);
  if(/(^|\/)\.[^/]*$/.test(name))continue; // ._song.mp3 and .DS_Store: macOS bookkeeping, not songs.
  if(!type){skipped.push({name,reason:'not an audio file'});continue;}
  if(!canPlay(type)){skipped.push({name,reason:'this browser can’t play it'});continue;}
  if(!file.size){skipped.push({name,reason:'empty file'});continue;}
  if(file.size>MY_MUSIC_MAX_FILE_BYTES){skipped.push({name,reason:'too big'});continue;}
  const key=`${name}\u0000${file.size}`;if(have.has(key)){skipped.push({name,reason:'already added'});continue;}
  have.add(key);keep.push(file);
 }
 return {keep,skipped};
}
function browserCanPlay(type:string){if(typeof Audio==='undefined')return true;try{return new Audio().canPlayType(type)!=='';}catch{return true;}}

export function createMyMusicLibrary(store:MyMusicStore=indexedDbStore(),urls:{create(blob:Blob):string;revoke(url:string):void}=URL.createObjectURL?{create:b=>URL.createObjectURL(b),revoke:u=>URL.revokeObjectURL(u)}:{create:()=>'',revoke:()=>{}}){
 let tracks:MyTrack[]=[],loaded:Promise<void>|undefined,revision=0;const objectUrls=new Map<string,string>();
 const order=(a:MyTrackInfo,b:MyTrackInfo)=>a.added-b.added||compareSongPaths(a.path,b.path);
 const load=()=>loaded??=store.all().then(rows=>{tracks=rows.sort(order);}).catch(()=>{tracks=[];});
 const urlFor=(t:MyTrack)=>{let url=objectUrls.get(t.id);if(!url){url=urls.create(t.blob);objectUrls.set(t.id,url);}return url;};
 const forget=(id:string)=>{const url=objectUrls.get(id);if(url)urls.revoke(url);objectUrls.delete(id);};
 return {
  ready:()=>load(),
  /** Bumps whenever songs are added or removed, so the player knows to reload its playlist. */
  get revision(){return revision;},
  get count(){return tracks.length;},
  get bytes(){return tracks.reduce((sum,t)=>sum+t.size,0);},
  list():MyTrackInfo[]{return tracks.map(({blob:_blob,...info})=>info);},
  /** The songs as a playlist for the soundtrack player. */
  playlist(){return tracks.map(t=>({url:urlFor(t),title:songTitle(t.name)}));},
  async add(files:readonly File[],canPlay?:(type:string)=>boolean):Promise<AddResult>{
   await load();
   const {keep,skipped}=pickSongs(files,tracks,canPlay);
   const added=Date.now();let count=0;
   for(const [i,file] of keep.entries()){
    const track:MyTrack={id:`song-${added.toString(36)}-${i}-${Math.random().toString(36).slice(2,8)}`,name:file.name,path:songPath(file),type:audioType(file),size:file.size,added:added+i,blob:file};
    try{await store.put(track);tracks.push(track);count++;}
    catch(error){skipped.push({name:track.path,reason:/quota/i.test(String(error))?'browser storage is full':'could not be saved'});}
   }
   if(count){revision++;void persistStorage();}
   return {added:count,skipped};
  },
  async remove(id:string){await load();await store.remove(id);tracks=tracks.filter(t=>t.id!==id);forget(id);revision++;},
  async clear(){await load();await store.clear();for(const id of [...objectUrls.keys()])forget(id);tracks=[];revision++;},
 };
}
export type MyMusicLibrary=ReturnType<typeof createMyMusicLibrary>;

/** Ask the browser to keep the songs when it runs low on space (it may say no; the songs are still saved). */
async function persistStorage(){try{await navigator.storage?.persist?.();}catch{/* Not every browser offers it. */}}

const DB='stab-my-music',STORE='songs';
function request<T>(r:IDBRequest<T>){return new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export function indexedDbStore():MyMusicStore{
 let db:Promise<IDBDatabase>|undefined;
 const open=()=>db??=new Promise<IDBDatabase>((resolve,reject)=>{
  if(typeof indexedDB==='undefined'){reject(Error('This browser has no storage for songs.'));return;}
  const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'});};
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 const run=async<T>(mode:IDBTransactionMode,work:(s:IDBObjectStore)=>IDBRequest<T>)=>{
  const tx=(await open()).transaction(STORE,mode),result=request(work(tx.objectStore(STORE)));
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error);});
  return result;
 };
 return {
  all:()=>run('readonly',s=>s.getAll() as IDBRequest<MyTrack[]>),
  put:async t=>{await run('readwrite',s=>s.put(t));},
  remove:async id=>{await run('readwrite',s=>s.delete(id));},
  clear:async()=>{await run('readwrite',s=>s.clear());},
 };
}

/** Every file in a dropped folder (or the dropped files), folders walked through. Browsers without folder entries
 * (old Safari) give the dropped files alone. */
export async function droppedFiles(data:DataTransfer):Promise<File[]>{
 const entries=[...data.items].map(i=>i.webkitGetAsEntry?.()).filter((e):e is FileSystemEntry=>!!e);
 if(!entries.length)return [...data.files];
 const out:File[]=[];
 const walk=async(entry:FileSystemEntry,depth:number):Promise<void>=>{
  if(entry.isFile){
   const file=await new Promise<File>((ok,fail)=>(entry as FileSystemFileEntry).file(ok,fail)).catch(()=>undefined);if(!file)return;
   // Keep the folder path for album order, as a picked folder has.
   const path=entry.fullPath.replace(/^\//,'');
   if(path!==file.name)Object.defineProperty(file,'webkitRelativePath',{value:path,configurable:true});
   out.push(file);
  }else if(entry.isDirectory&&depth<8){
   const reader=(entry as FileSystemDirectoryEntry).createReader();
   for(;;){const batch=await new Promise<FileSystemEntry[]>((ok,fail)=>reader.readEntries(ok,fail)).catch(()=>[] as FileSystemEntry[]);if(!batch.length)break;for(const e of batch)await walk(e,depth+1);}
  }
 };
 for(const e of entries)await walk(e,0);
 return out;
}
