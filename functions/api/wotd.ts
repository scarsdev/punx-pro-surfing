/** Cloudflare Pages Function: the Wave of the Day's online board (src/wotd-board.ts). GET /api/wotd?day= reads a day's
 * board; POST /api/wotd sends your best. The friends site sits behind Cloudflare Access, which signs every request in
 * and passes the friend's email on (Cf-Access-Authenticated-User-Email). The records live in a KV namespace bound to
 * the project as WOTD (wrangler.toml); without it the board answers 503 and the game keeps its bests to itself. */
import {wotdBoardResponse,type BoardKV} from '../../src/wotd-board';

interface Context {request:Request;env:{WOTD?:BoardKV}}
const send=({status,body}:{status:number;body:unknown})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
const email=(request:Request)=>request.headers.get('Cf-Access-Authenticated-User-Email');
export async function onRequestGet({request,env}:Context){
 return send(await wotdBoardResponse({method:'GET',url:request.url,email:email(request),kv:env.WOTD}));
}
export async function onRequestPost({request,env}:Context){
 let body:unknown;try{body=await request.json();}catch{body=undefined;}
 return send(await wotdBoardResponse({method:'POST',url:request.url,email:email(request),kv:env.WOTD,body}));
}
