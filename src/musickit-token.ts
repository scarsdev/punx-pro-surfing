/** Signs Apple Music developer tokens (an ES256 JWT) with WebCrypto, so the same code runs in the Cloudflare Pages
 * Function on the friends site (functions/api/musickit-token.ts) and in the local dev server
 * (scripts/musickit-token-plugin.ts). Never imported by the game itself: the private key stays on the server.
 *
 * Setup (Apple Developer account): Certificates, Identifiers & Profiles → Identifiers → a Media ID with MusicKit, then
 * Keys → a key with Media Services (MusicKit) → download its .p8 once. The Team ID is on the account's Membership page. */
export interface MusicKitKey {teamId:string;keyId:string;/** The .p8 file's text (PKCS #8 PEM). */privateKey:string}
/** Apple allows up to six months; short-lived tokens keep a leaked one from being much use. */
export const MUSICKIT_TOKEN_SECONDS=12*60*60;

const b64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const text=(value:unknown)=>b64url(new TextEncoder().encode(JSON.stringify(value)));
function pemBytes(pem:string){
 const body=pem.replace(/-----(BEGIN|END) [A-Z ]+-----/g,'').replace(/\s+/g,'');
 if(!body||/[^A-Za-z0-9+/=]/.test(body))throw Error('The MusicKit private key is not a .p8 (PEM) key.');
 return Uint8Array.from(atob(body),c=>c.charCodeAt(0));
}
/** A .p8 key pasted into an environment variable often arrives with its newlines as "\n". */
export const normalizePem=(pem:string)=>pem.replace(/\\n/g,'\n').trim();

export function musicKitKeyFrom(env:Record<string,string|undefined>):MusicKitKey|undefined{
 const teamId=env.APPLE_MUSIC_TEAM_ID?.trim(),keyId=env.APPLE_MUSIC_KEY_ID?.trim(),privateKey=env.APPLE_MUSIC_PRIVATE_KEY;
 if(!teamId||!keyId||!privateKey)return undefined;
 return {teamId,keyId,privateKey:normalizePem(privateKey)};
}

/** The token MusicKit.configure takes. `origins` limits which web pages may use it (Apple's `origin` claim). */
export async function signMusicKitToken(key:MusicKitKey,{now=Date.now(),seconds=MUSICKIT_TOKEN_SECONDS,origins=[] as string[]}={}){
 if(!/^[A-Z0-9]{10}$/.test(key.teamId))throw Error('APPLE_MUSIC_TEAM_ID should be the 10-character Team ID.');
 if(!/^[A-Z0-9]{10}$/.test(key.keyId))throw Error('APPLE_MUSIC_KEY_ID should be the 10-character Key ID.');
 const iat=Math.floor(now/1000),exp=iat+Math.max(60,Math.min(seconds,15777000));
 const header={alg:'ES256',kid:key.keyId,typ:'JWT'},payload:Record<string,unknown>={iss:key.teamId,iat,exp};
 if(origins.length)payload.origin=origins;
 const signingKey=await crypto.subtle.importKey('pkcs8',pemBytes(key.privateKey),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const input=`${text(header)}.${text(payload)}`;
 // WebCrypto's ECDSA signature is already r‖s, the form a JWT wants.
 const signature=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},signingKey,new TextEncoder().encode(input)));
 return {token:`${input}.${b64url(signature)}`,expires:exp*1000};
}

/** The endpoint's whole answer, shared by the Pages Function and the dev server. */
export async function musicKitTokenResponse(env:Record<string,string|undefined>,requestUrl:string):Promise<{status:number;body:Record<string,unknown>}>{
 const key=musicKitKeyFrom(env);
 if(!key)return {status:404,body:{error:'Apple Music is not set up on this server (APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID, APPLE_MUSIC_PRIVATE_KEY).'}};
 try{return {status:200,body:await signMusicKitToken(key,{origins:[new URL(requestUrl).origin]})};}
 catch(e){return {status:500,body:{error:e instanceof Error?e.message:String(e)}};}
}
