/** Cloudflare Pages Function: GET /api/musickit-token signs a short-lived Apple Music developer token for the game's
 * Apple Music source (src/apple-music.ts). The friends site sits behind Cloudflare Access, so only signed-in friends
 * reach it. Set three secrets on the Pages project (Settings → Variables and Secrets, or `wrangler pages secret put`):
 * APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID and APPLE_MUSIC_PRIVATE_KEY (the .p8 file's text). Without them it answers
 * 404 and the game says Apple Music isn't set up. */
import {musicKitTokenResponse} from '../../src/musickit-token';

interface Context {request:Request;env:Record<string,string|undefined>}
export async function onRequestGet({request,env}:Context){
 const {status,body}=await musicKitTokenResponse(env,request.url);
 return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
}
