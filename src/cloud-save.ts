/**
 * Online saves (the user, Nov 26 2026: "make sure users can continue careers/tours they are playing so they dont need
 * to start fresh every time"; "Add online saves"). The game's save is its browser storage; a copy is kept with the
 * sales site against the player's licence key (punx-site functions/api/save.js), so it follows them to their other
 * device and survives cleared browser data.
 *
 * - Every key the game saves under goes, but for what belongs to one machine or one sitting (SKIP).
 * - Each key carries when it last changed. Two copies are merged key by key, the newer value kept; a device that has
 *   never synced takes the online copy wherever the two differ (a fresh browser's defaults never beat a real career).
 * - Before the game starts (game-entry.ts) the online copy is fetched and merged in, briefly; after that the save is
 *   sent whenever it has changed: a few times a minute, and as the page is left.
 * - With no site behind it (the dev server, a lost connection) it does nothing and the game plays from its own storage.
 */
export const CLOUD_SAVE={url:'/api/save',meta:'punx-cloud-save-v1',/** Seconds between looks for a change to send. */every:20,/** The wait for the online copy before the game starts without it (ms). */patience:3500,
 /** The site's limit on a save (bytes). */max:600_000} as const;
const PREFIX=/^(breakwater|punx-|wave-warriors-|stab-)/;
/** Not part of the save: this machine's own (graphics, a pad's rumble), a sitting's (which menu film was last), the
 * developer's switches, and this module's own notes. */
const SKIP=[/^breakwater\.graphics$/,/^breakwater-vibration-v1$/,/^breakwater\.dev/,/^punx-paid-preview/,/^punx-unlocks-override$/,/^punx-cloud-save/,
 /^breakwater-menu-loop-(bag|last):/,/^stab-broadcast-rotation$/,/^stab-stage-/,/^breakwater-community-/,/^breakwater\.community\./,/^breakwater-audio-allocations-v1$/,/^breakwater\.coast-scenery/];
export const savedKey=(key:string)=>PREFIX.test(key)&&!SKIP.some(r=>r.test(key));

/** A key's value (null: deleted) and when it last changed (ms). */
export interface SaveEntry {v:string|null;t:number}
export type SaveEntries=Record<string,SaveEntry>;
/** What this device knows of the last sync: the site's revision, and each key's time and a mark of its value then. */
export interface SaveMeta {rev:number;keys:Record<string,{t:number;h:string|null}>}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>;

/** A short mark of a value: enough to tell it has changed. */
export function mark(value:string){let h=2166136261;for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619);return `${value.length}:${(h>>>0).toString(36)}`;}
export function readMeta(storage:Pick<Storage,'getItem'>):SaveMeta|undefined{
 try{const m=JSON.parse(storage.getItem(CLOUD_SAVE.meta)??'null') as SaveMeta|null;return m&&Number.isInteger(m.rev)&&m.keys&&typeof m.keys==='object'?m:undefined;}catch{return undefined;}
}
/** The save as it stands in this browser, each key with the time it last changed: the last sync's where its value
 * is the same, now where it differs or is new; a key gone since the last sync is marked deleted now. */
export function localEntries(storage:Store,meta:SaveMeta|undefined,now:number):SaveEntries{
 const out:SaveEntries={};
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);if(!key||!savedKey(key))continue;const v=storage.getItem(key);if(v===null)continue;
  const was=meta?.keys[key];out[key]={v,t:was&&was.h===mark(v)?was.t:now};
 }
 for(const [key,was] of Object.entries(meta?.keys??{}))if(!(key in out)&&savedKey(key))out[key]={v:null,t:was.h===null?was.t:now};
 return out;
}
/** Two copies as one: key by key, the newer kept. `first` (this device has never synced): the online copy wins
 * wherever it has the key, whatever the times. `apply`: the keys this browser must now change. */
export function mergeSaves(local:SaveEntries,remote:SaveEntries,first=false):{merged:SaveEntries;apply:string[];send:boolean}{
 const merged:SaveEntries={},apply:string[]=[];let send=false;
 for(const key of new Set([...Object.keys(local),...Object.keys(remote)])){
  const l=local[key],r=remote[key];
  if(r&&(!l||first||r.t>l.t)){merged[key]=r;if((l?.v??null)!==r.v)apply.push(key);}
  else{merged[key]=l!;if(!r||r.v!==l!.v||r.t!==l!.t)send=true;}
 }
 return {merged,apply,send};
}
export function parseSave(data:string|null|undefined):SaveEntries{
 try{
  const raw=JSON.parse(data??'null') as {v?:number;keys?:Record<string,SaveEntry>}|null,out:SaveEntries={};
  if(!raw||raw.v!==1||!raw.keys||typeof raw.keys!=='object')return {};
  for(const [key,e] of Object.entries(raw.keys))if(savedKey(key)&&e&&(typeof e.v==='string'||e.v===null)&&Number.isFinite(e.t))out[key]={v:e.v,t:e.t};
  return out;
 }catch{return {};}
}
export const packSave=(entries:SaveEntries)=>JSON.stringify({v:1,keys:entries});
/** Write the merged save's changes into this browser, and the note of what is now synced. */
export function applySave(storage:Store,merged:SaveEntries,apply:readonly string[],rev:number){
 for(const key of apply){const e=merged[key];try{if(e.v===null)storage.removeItem(key);else storage.setItem(key,e.v);}catch{/* full storage: the key stays as it was, and is sent as changed next time */}}
 const meta:SaveMeta={rev,keys:Object.fromEntries(Object.entries(merged).map(([key,e])=>[key,{t:e.t,h:e.v===null?null:mark(e.v)}]))};
 try{storage.setItem(CLOUD_SAVE.meta,JSON.stringify(meta));}catch{/* synced again from scratch next time */}
 return meta;
}

type Fetch=(url:string,init?:RequestInit)=>Promise<Response>;
/** The sync itself, over any storage and fetch (cloud-save.test.ts drives two devices through it). */
export function createCloudSave(storage:Store,fetcher:Fetch,clock:()=>number=Date.now){
 let off=false,busy:Promise<void>|undefined,status:'idle'|'synced'|'offline'|'off'='idle';
 const answer=async(r:Response)=>{if(!(r.headers.get('content-type')??'').includes('json'))throw new Error('no save service');return r.json() as Promise<{rev?:number;data?:string|null;error?:string}>;};
 /** Merge the online copy in; send ours where it is the newer. One round, with one more if another device saved meanwhile. */
 async function round(keepalive=false){
  const meta=readMeta(storage);
  let got=await answer(await fetcher(CLOUD_SAVE.url,{credentials:'same-origin',cache:'no-store'}));
  if(got.error||!Number.isInteger(got.rev)){off=true;status='off';return;}
  for(let attempt=0;attempt<3;attempt++){
   const {merged,apply,send}=mergeSaves(localEntries(storage,readMeta(storage)??meta,clock()),parseSave(got.data),!meta&&attempt===0);
   applySave(storage,merged,apply,got.rev!);
   if(!send){status='synced';return;}
   const data=packSave(merged);if(data.length>CLOUD_SAVE.max){status='offline';return;}
   const r=await fetcher(CLOUD_SAVE.url,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({base:got.rev,data}),keepalive:keepalive&&data.length<60_000});
   const sent=await answer(r);
   if(r.ok&&Number.isInteger(sent.rev)){applySave(storage,merged,[],sent.rev!);status='synced';return;}
   if(r.status!==409){status='offline';return;}
   got=sent;
  }
  status='offline';
 }
 const sync=(keepalive=false)=>busy??=(off?Promise.resolve():round(keepalive).catch(()=>{status=off?'off':'offline';})).finally(()=>{busy=undefined;});
 return {
  get status(){return status;},
  /** The whole exchange now (one at a time). */sync,
  /** Whether this browser's save has changed since the last sync. */
  changed(){
   const meta=readMeta(storage);if(!meta)return true;const seen=new Set<string>();
   for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key||!savedKey(key))continue;const v=storage.getItem(key);if(v===null)continue;seen.add(key);if(meta.keys[key]?.h!==mark(v))return true;}
   return Object.entries(meta.keys).some(([key,was])=>was.h!==null&&!seen.has(key)&&savedKey(key));
  },
 };
}

let running:ReturnType<typeof createCloudSave>|undefined;
/** Before the game starts: the online copy merged in (waited for only briefly), then kept up as the game is played. */
export async function startCloudSave(){
 if(running||typeof window==='undefined')return;
 // (The dev server has no save service; `?cloudsave=1` tries it anyway.)
 if(import.meta.env.DEV&&!new URLSearchParams(location.search).has('cloudsave'))return;
 let storage:Storage;try{storage=localStorage;}catch{return;}
 const save=running=createCloudSave(storage,(url,init)=>fetch(url,init));
 await Promise.race([save.sync(),new Promise<void>(done=>setTimeout(done,CLOUD_SAVE.patience))]);
 window.setInterval(()=>{if(save.status!=='off'&&!document.hidden&&save.changed())void save.sync();},CLOUD_SAVE.every*1000);
 const leaving=()=>{if(save.status!=='off'&&save.changed())void save.sync(true);};
 window.addEventListener('pagehide',leaving);document.addEventListener('visibilitychange',()=>{if(document.hidden)leaving();});
}
