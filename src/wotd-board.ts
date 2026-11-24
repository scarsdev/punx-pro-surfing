import {forecastDay,wotdBreak} from './wotd-calendar';

/**
 * The Wave of the Day's online board (the user, Nov 10 2026: "Build online board"): the friends site's
 * /api/wotd (functions/api/wotd.ts), and the dev server's stand-in (scripts/wotd-board-plugin.ts). Who's who comes from
 * Cloudflare Access, which every request on the site has passed: its signed-in email. Only a hash of it is kept, and
 * the name shown is the email's first part. Each surfer has one record a day (their best judged wave, and their tries),
 * under their own key, so two friends posting at once never write over each other. The board is the day's records,
 * best score first, points breaking a tie, the earlier wave a dead heat. Scores are what the game reports: a friends'
 * board, not a contest.
 */
export interface BoardKV {
 get(key:string):Promise<string|null>;
 put(key:string,value:string,options?:{expirationTtl?:number;metadata?:unknown}):Promise<void>;
 list(options:{prefix:string;cursor?:string;limit?:number}):Promise<{keys:{name:string;metadata?:unknown}[];list_complete:boolean;cursor?:string}>;
}
export interface BoardEntry {readonly name:string;readonly score:number;readonly points:number;readonly surferId:string;readonly board:string;readonly attempts:number;readonly at:number}
export interface BoardRow extends BoardEntry {readonly rank:number;readonly you:boolean}
export interface Board {readonly day:number;readonly breakId:string;readonly total:number;readonly entries:readonly BoardRow[]}
/** Records last this long (s): the game shows today's and yesterday's. */
export const BOARD_TTL=120*86400;
/** A day's board shows its top this many (and you, wherever you are). */
export const BOARD_SHOWN=50;

const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
/** The name on the board: the email's first part, as the menus write it ("jo.bloggs" is JO BLOGGS). */
export function boardName(email:string){
 const local=email.split('@')[0]??'';
 return local.replace(/[._+-]+/g,' ').replace(/[^\p{L}\p{N} ]/gu,'').trim().toUpperCase().slice(0,18)||'SURFER';
}
/** A surfer's key from their email: a SHA-256, so no email is kept. */
export async function playerKey(email:string){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.trim().toLowerCase())));
 return Array.from(bytes.slice(0,12),b=>b.toString(16).padStart(2,'0')).join('');
}
const dayPrefix=(day:number)=>`wotd:${day}:`;
function readEntry(v:unknown):BoardEntry|undefined{
 const e=v as Partial<BoardEntry>|null;
 if(!e||typeof e.name!=='string'||!finite(e.score)||!finite(e.points)||!finite(e.at)||!finite(e.attempts))return undefined;
 return {name:e.name,score:e.score,points:e.points,surferId:String(e.surferId??''),board:String(e.board??''),attempts:e.attempts,at:e.at};
}
const better=(a:BoardEntry,b:BoardEntry)=>a.score!==b.score?a.score>b.score:a.points!==b.points?a.points>b.points:a.at<b.at;
/** The day's records, best first, ranked (a dead heat shares its rank). */
export function rankBoard(day:number,records:readonly {key:string;entry:BoardEntry}[],you:string):Board{
 const sorted=[...records].sort((a,b)=>better(a.entry,b.entry)?-1:better(b.entry,a.entry)?1:0);
 let rank=0;const rows=sorted.map((r,i)=>{const prev=sorted[i-1]?.entry;if(!prev||prev.score!==r.entry.score||prev.points!==r.entry.points)rank=i+1;return {...r.entry,rank,you:r.key===you};});
 const shown=rows.filter((r,i)=>i<BOARD_SHOWN||r.you);
 return {day,breakId:wotdBreak(day),total:rows.length,entries:shown};
}
async function readDay(kv:BoardKV,day:number){
 const out:{key:string;entry:BoardEntry}[]=[];let cursor:string|undefined;
 for(let page=0;page<20;page++){
  const r=await kv.list({prefix:dayPrefix(day),cursor,limit:1000});
  for(const k of r.keys){const entry=readEntry(k.metadata);if(entry)out.push({key:k.name.slice(dayPrefix(day).length),entry});}
  if(r.list_complete||!r.cursor)break;cursor=r.cursor;
 }
 return out;
}
/** A posted wave, checked: the day's break, today or yesterday (a session over midnight), a judged score above 0. */
export function readPost(body:unknown,now:number){
 const b=body as Record<string,unknown>|null|undefined,today=forecastDay(now);
 if(!b||typeof b!=='object')return 'bad-body';
 const day=b.day;
 if(!Number.isInteger(day)||(day as number)<today-1||(day as number)>today)return 'bad-day';
 if(b.breakId!==wotdBreak(day as number))return 'bad-break';
 if(!finite(b.score)||b.score<=0||b.score>10)return 'bad-score';
 if(!finite(b.points)||b.points<0||b.points>1e8)return 'bad-points';
 const surferId=typeof b.surferId==='string'&&/^[a-z0-9-]{1,40}$/.test(b.surferId)?b.surferId:'';
 const board=typeof b.board==='string'&&/^[a-z-]{1,20}$/.test(b.board)?b.board:'';
 const attempts=Number.isInteger(b.attempts)&&(b.attempts as number)>0?Math.min(100000,b.attempts as number):1;
 return {day:day as number,score:Math.round(b.score*100)/100,points:Math.round(b.points),surferId,board,attempts};
}
const json=(status:number,body:unknown)=>({status,body});
/** GET ?day= (today by default): the day's board. POST {day,breakId,score,points,surferId,board,attempts}: your best
 * kept if it beats the last (and your tries), then the board. */
export async function wotdBoardResponse(o:{method:string;url:string;email:string|null|undefined;kv:BoardKV|undefined;body?:unknown;now?:number}){
 const now=o.now??Date.now();
 if(!o.kv)return json(503,{error:'not-set-up'});
 const email=o.email?.trim();
 if(!email||!email.includes('@'))return json(401,{error:'signed-out'});
 const you=await playerKey(email);
 if(o.method==='GET'){
  const raw=new URL(o.url).searchParams.get('day'),today=forecastDay(now),day=raw===null?today:Number(raw);
  if(!Number.isInteger(day)||day<today-7||day>today)return json(400,{error:'bad-day'});
  return json(200,rankBoard(day,await readDay(o.kv,day),you));
 }
 if(o.method!=='POST')return json(405,{error:'method'});
 const post=readPost(o.body,now);
 if(typeof post==='string')return json(400,{error:post});
 const key=dayPrefix(post.day)+you,old=readEntry(JSON.parse(await o.kv.get(key)??'null'));
 const wave:BoardEntry={name:boardName(email),score:post.score,points:post.points,surferId:post.surferId,board:post.board,attempts:post.attempts,at:now};
 const kept:BoardEntry=old&&!better(wave,old)?{...old,name:wave.name,attempts:Math.max(old.attempts,post.attempts)}:{...wave,attempts:Math.max(old?.attempts??0,post.attempts)};
 const text=JSON.stringify(kept);
 await o.kv.put(key,text,{expirationTtl:BOARD_TTL,metadata:kept});
 // (A list can lag a write by a while: yours goes in as written.)
 const records=(await readDay(o.kv,post.day)).filter(r=>r.key!==you);records.push({key:you,entry:kept});
 return json(200,rankBoard(post.day,records,you));
}

/** A KV in memory, as Cloudflare's behaves for the board (keys in order, metadata on the list): the dev server's
 * stand-in (scripts/wotd-board-plugin.ts) and the tests. `saved` hears every write. */
export function memoryBoardKV(seed:Record<string,{value:string;metadata?:unknown}>={},saved?:(all:Record<string,{value:string;metadata?:unknown}>)=>void):BoardKV{
 const store=new Map(Object.entries(seed));
 return {
  async get(key){return store.get(key)?.value??null;},
  async put(key,value,options){store.set(key,{value,metadata:options?.metadata});saved?.(Object.fromEntries(store));},
  async list({prefix,cursor,limit=1000}){
   const names=[...store.keys()].filter(k=>k.startsWith(prefix)).sort(),start=cursor?Number(cursor):0,page=names.slice(start,start+limit);
   const done=start+limit>=names.length;
   return {keys:page.map(name=>({name,metadata:store.get(name)!.metadata})),list_complete:done,...(done?{}:{cursor:String(start+limit)})};
  },
 };
}
