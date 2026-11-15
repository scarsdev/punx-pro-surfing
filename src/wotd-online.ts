import type {Board,BoardRow} from './wotd-board';

/** The game's side of the Wave of the Day's online board (wotd-board.ts, at /api/wotd on the friends site and the dev
 * server). Never in the way: no answer within a few seconds, or no board where the game runs (a build served
 * elsewhere), and the game carries on with its own bests (wave-of-the-day.ts). */
export const BOARD_URL='/api/wotd';
const TIMEOUT_MS=6000;
export type {Board,BoardRow};

function readBoard(v:unknown):Board|undefined{
 const b=v as Partial<Board>|null;
 if(!b||!Number.isInteger(b.day)||typeof b.breakId!=='string'||!Number.isInteger(b.total)||!Array.isArray(b.entries))return undefined;
 const entries=b.entries.filter((e):e is BoardRow=>!!e&&typeof e.name==='string'&&Number.isFinite(e.score)&&Number.isInteger(e.rank)).map(e=>({...e,you:e.you===true}));
 return {day:b.day!,breakId:b.breakId,total:b.total!,entries};
}
async function call(init?:RequestInit,day?:number):Promise<Board|undefined>{
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),TIMEOUT_MS);
 try{
  const r=await fetch(day===undefined?BOARD_URL:`${BOARD_URL}?day=${day}`,{...init,signal:ctl.signal,credentials:'same-origin',headers:{'Content-Type':'application/json',...init?.headers}});
  if(!r.ok||!(r.headers.get('content-type')??'').includes('json'))return undefined;
  return readBoard(await r.json());
 }catch{return undefined;}
 finally{clearTimeout(timer);}
}
/** A day's board, or nothing if it can't be reached. */
export const fetchWotdBoard=(day:number)=>call(undefined,day);
/** Your best on the day's wave (and your tries) to the board; the board back, with you on it. */
export function submitWotdBest(w:{day:number;breakId:string},best:{score:number;points:number;surferId:string;board:string;attempts:number}){
 return call({method:'POST',body:JSON.stringify({day:w.day,breakId:w.breakId,...best})});
}
export const yourRow=(b:Board|undefined)=>b?.entries.find(e=>e.you);
/** "#2 OF 6", for the HUD and the menus. */
export const rankText=(b:Board|undefined)=>{const r=yourRow(b);return r&&b?`#${r.rank} OF ${b.total}`:'';};
