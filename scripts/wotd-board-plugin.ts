import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {Plugin} from 'vite';
import {memoryBoardKV,wotdBoardResponse} from '../src/wotd-board';

/** Local dev: the same /api/wotd as the friends site's Pages Function (functions/api/wotd.ts), on a KV kept in
 * .local/wotd-board.json (gitignored), so the Wave of the Day's board works on the dev server. There is no Access here:
 * you are you@local ("YOU"), or whoever an x-dev-email header says (to try a board with more than one surfer). */
export function wotdBoardPlugin():Plugin{
 return {name:'stab-wotd-board',configureServer(server){
  const file=resolve(server.config.root,'.local/wotd-board.json');
  let seed={};try{seed=JSON.parse(readFileSync(file,'utf8'));}catch{/* A fresh board. */}
  const kv=memoryBoardKV(seed,all=>{try{mkdirSync(resolve(file,'..'),{recursive:true});writeFileSync(file,JSON.stringify(all));}catch{/* Kept in memory. */}});
  server.middlewares.use('/api/wotd',(req,res)=>{
   void (async()=>{
    let body:unknown;
    if(req.method==='POST'){const chunks:Buffer[]=[];for await(const c of req)chunks.push(c as Buffer);try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{body=undefined;}}
    const who=req.headers['x-dev-email'];
    const {status,body:out}=await wotdBoardResponse({method:req.method??'GET',url:`http://${req.headers.host??'127.0.0.1'}/api/wotd${req.url??''}`,email:typeof who==='string'?who:'you@local',kv,body});
    res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(out));
   })();
  });
 }};
}
