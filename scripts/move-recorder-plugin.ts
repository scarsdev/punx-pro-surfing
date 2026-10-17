import {promises as fs} from 'node:fs';
import path from 'node:path';
import type {Plugin} from 'vite';

/** Dev only: the game posts each lip move it filmed (src/move-recorder.ts) to
 * /__move-recorder. Every move lands in debug/recordings/<time>-<move>/ as
 * frame JPEGs plus moves.json (the ride numbers per frame), to review play. */
export function moveRecorderPlugin():Plugin{
 let root='';
 return {name:'breakwater-move-recorder',apply:'serve',
  configResolved(config){root=config.root;},
  configureServer(server){
   // Each judged wave (main.ts recordFinishedWave) as debug/judging/<time>.json: every move's grade and execution,
   // the errors and the criteria, to tune the judges against real play.
   server.middlewares.use('/__judge-log',(req,res)=>{
    if(req.method!=='POST'){res.statusCode=405;res.end();return;}
    const chunks:Buffer[]=[];let size=0;
    req.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>1024*1024){res.statusCode=413;res.end();req.destroy();return;}chunks.push(chunk);});
    req.on('end',async()=>{
     try{
      const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const dir=path.join(root,'debug/judging');await fs.mkdir(dir,{recursive:true});
      const file=path.join(dir,`${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
      await fs.writeFile(file,JSON.stringify(body,null,1));res.setHeader('content-type','application/json');res.end(JSON.stringify({file:path.relative(root,file)}));
     }catch(error){res.statusCode=400;res.end(String(error));}
    });
   });
   // Each 2-minute run (main.ts endTimedRun) as debug/runs/<time>.json: its score, waves, letters and the targets it
   // was set, to tune the targets (timed-run.ts) against real play.
   server.middlewares.use('/__run-log',(req,res)=>{
    if(req.method!=='POST'){res.statusCode=405;res.end();return;}
    const chunks:Buffer[]=[];let size=0;
    req.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>256*1024){res.statusCode=413;res.end();req.destroy();return;}chunks.push(chunk);});
    req.on('end',async()=>{
     try{
      const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const dir=path.join(root,'debug/runs');await fs.mkdir(dir,{recursive:true});
      const file=path.join(dir,`${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
      await fs.writeFile(file,JSON.stringify(body,null,1));res.setHeader('content-type','application/json');res.end(JSON.stringify({file:path.relative(root,file)}));
     }catch(error){res.statusCode=400;res.end(String(error));}
    });
   });
   server.middlewares.use('/__move-recorder',(req,res)=>{
    if(req.method!=='POST'){res.statusCode=405;res.end();return;}
    const chunks:Buffer[]=[];let size=0;
    req.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>80*1024*1024){res.statusCode=413;res.end();req.destroy();return;}chunks.push(chunk);});
    req.on('end',async()=>{
     try{
      const body=JSON.parse(Buffer.concat(chunks).toString('utf8')) as {name?:string;frames?:Record<string,unknown>[]};
      if(!Array.isArray(body.frames))throw Error('no frames');
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),move=String(body.name??'move').replace(/[^a-z0-9-]/gi,'-').slice(0,40);
      const dir=path.join(root,'debug/recordings',`${stamp}-${move}`);await fs.mkdir(dir,{recursive:true});
      const log:Record<string,unknown>[]=[];
      for(const [i,{image,...frame}] of body.frames.entries()){
       let file:string|undefined;
       if(typeof image==='string'&&image.startsWith('data:image/jpeg;base64,')){file=`f${String(i).padStart(3,'0')}.jpg`;await fs.writeFile(path.join(dir,file),Buffer.from(image.slice(23),'base64'));}
       log.push({...frame,file});
      }
      await fs.writeFile(path.join(dir,'moves.json'),JSON.stringify(log,null,1));
      res.setHeader('content-type','application/json');res.end(JSON.stringify({dir:path.relative(root,dir),frames:log.length}));
     }catch(error){res.statusCode=400;res.end(String(error));}
    });
   });
  }};
}
