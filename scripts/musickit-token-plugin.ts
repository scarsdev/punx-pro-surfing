import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {Plugin} from 'vite';
import {musicKitTokenResponse} from '../src/musickit-token';

/** Local dev: the same GET /api/musickit-token as the friends site's Pages Function (functions/api/musickit-token.ts),
 * so Apple Music works on the dev server too. The key comes from the environment (APPLE_MUSIC_TEAM_ID,
 * APPLE_MUSIC_KEY_ID, APPLE_MUSIC_PRIVATE_KEY or APPLE_MUSIC_PRIVATE_KEY_FILE) or from .local/apple-music.json
 * ({"teamId","keyId","privateKeyFile"}); .local/ is gitignored. Nothing set: 404, and the game says it isn't set up. */
export function musicKitTokenPlugin():Plugin{
 return {name:'stab-musickit-token',configureServer(server){
  server.middlewares.use('/api/musickit-token',(req,res)=>{
   void (async()=>{
    const env=localKey(server.config.root);
    const host=req.headers.host??'127.0.0.1';
    const {status,body}=await musicKitTokenResponse(env,`http://${host}${req.url??''}`);
    res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body));
   })();
  });
 }};
}
function localKey(root:string):Record<string,string|undefined>{
 const env:Record<string,string|undefined>={APPLE_MUSIC_TEAM_ID:process.env.APPLE_MUSIC_TEAM_ID,APPLE_MUSIC_KEY_ID:process.env.APPLE_MUSIC_KEY_ID,APPLE_MUSIC_PRIVATE_KEY:process.env.APPLE_MUSIC_PRIVATE_KEY};
 let file=process.env.APPLE_MUSIC_PRIVATE_KEY_FILE;
 try{
  const local=JSON.parse(readFileSync(resolve(root,'.local/apple-music.json'),'utf8')) as {teamId?:string;keyId?:string;privateKeyFile?:string};
  env.APPLE_MUSIC_TEAM_ID??=local.teamId;env.APPLE_MUSIC_KEY_ID??=local.keyId;file??=local.privateKeyFile&&resolve(root,'.local',local.privateKeyFile);
 }catch{/* No local file: the environment alone. */}
 if(!env.APPLE_MUSIC_PRIVATE_KEY&&file){try{env.APPLE_MUSIC_PRIVATE_KEY=readFileSync(file,'utf8');}catch{/* A missing key file reads as not set up. */}}
 return env;
}
