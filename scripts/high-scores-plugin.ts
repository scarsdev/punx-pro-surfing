import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {Plugin} from 'vite';
import {cleanRunScore,mergeHighScores,HIGH_SCORES,type HighScoreTable} from '../src/high-score-table';

/**
 * Dev only: the high-score table (src/high-score-table.ts) kept for good in one file on this Mac, outside every
 * checkout, so every dev server (5173, 5198, ...) and every browser shares it, and clearing a browser's site data or
 * deleting a worktree never loses it:
 *   ~/Library/Application Support/STAB World Tour/high-scores.json   (STAB_SAVES_DIR moves it)
 * Before each save the last version is copied to high-scores.previous.json. The game (src/high-scores.ts) POSTs its own
 * table to /__high-scores and gets the merged one back; GET reads it. On start the server also takes in this checkout's
 * 2-minute run logs (debug/runs/*.json, the best-two rule only), so runs from before the table existed are in it.
 */
export const savesDir=()=>process.env.STAB_SAVES_DIR||path.join(os.homedir(),'Library','Application Support','STAB World Tour');

export function createHighScoreFile(dir=savesDir()){
 const file=path.join(dir,'high-scores.json'),previous=path.join(dir,'high-scores.previous.json');
 let queue:Promise<unknown>=Promise.resolve();
 async function read():Promise<HighScoreTable>{
  try{return mergeHighScores(JSON.parse(await fs.readFile(file,'utf8')));}
  catch(error){
   if((error as NodeJS.ErrnoException).code==='ENOENT')return mergeHighScores();
   // Unreadable (cut short?): the copy from before the last save.
   try{return mergeHighScores(JSON.parse(await fs.readFile(previous,'utf8')));}catch{return mergeHighScores();}
  }
 }
 /** The file's table with these merged in, saved (written beside it, then moved over it, so it is never half written). */
 function add(...tables:unknown[]):Promise<HighScoreTable>{
  const job=queue.then(async()=>{
   const before=await read(),next=mergeHighScores(before,...tables);
   if(JSON.stringify(next)===JSON.stringify(before))return before;
   await fs.mkdir(dir,{recursive:true});
   await fs.copyFile(file,previous).catch(()=>{});
   const temp=`${file}.${process.pid}.tmp`;
   await fs.writeFile(temp,`${JSON.stringify(next,null,1)}\n`);await fs.rename(temp,file);
   return next;
  });
  queue=job.catch(()=>{});return job;
 }
 return {file,read,add};
}

/** 2-minute run logs (debug/runs/<time>.json from /__run-log) as a table: the time from the file's name. */
export async function runLogTable(dir:string):Promise<HighScoreTable>{
 const runs:Record<string,unknown[]>={};
 let names:string[]=[];try{names=await fs.readdir(dir);}catch{return mergeHighScores();}
 for(const name of names){
  const m=/^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z\.json$/.exec(name);if(!m)continue;
  try{
   const log=JSON.parse(await fs.readFile(path.join(dir,name),'utf8')),tiers=Array.isArray(log.tiers)?log.tiers:[];
   const run=cleanRunScore({...log,tier:tiers.at(-1),at:`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`});
   if(run)(runs[run.breakId]??=[]).push(run);
  }catch{/* A log cut short. */}
 }
 return mergeHighScores({version:HIGH_SCORES.version,runs});
}

export function highScoresPlugin():Plugin{
 let root='';
 return {name:'breakwater-high-scores',apply:'serve',
  configResolved(config){root=config.root;},
  configureServer(server){
   const saves=createHighScoreFile();
   void runLogTable(path.join(root,'debug/runs')).then(logs=>saves.add(logs)).catch(error=>server.config.logger.warn(`high scores: run logs not read (${error})`));
   server.middlewares.use('/__high-scores',(req,res)=>{
    const reply=(table:HighScoreTable)=>{res.setHeader('content-type','application/json');res.setHeader('cache-control','no-store');res.end(JSON.stringify(table));};
    if(req.method==='GET'){void saves.read().then(reply,()=>{res.statusCode=500;res.end();});return;}
    if(req.method!=='POST'){res.statusCode=405;res.end();return;}
    // Saved only from this machine's own game (not through a tunnel).
    const host=req.headers.host??'';
    if(!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)||req.headers.origin!==`http://${host}`){res.statusCode=403;res.end('High scores are saved from this local game only.');return;}
    const chunks:Buffer[]=[];let size=0;
    req.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>512*1024){res.statusCode=413;res.end();req.destroy();return;}chunks.push(chunk);});
    req.on('end',()=>{
     let body:unknown;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{res.statusCode=400;res.end('Not JSON.');return;}
     void saves.add(body).then(reply,error=>{server.config.logger.error(`high scores: not saved (${error})`);res.statusCode=500;res.end();});
    });
   });
  }};
}
