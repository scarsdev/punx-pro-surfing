/** Local development community service. Scores are client-reported, never verified. */
import {createServer} from 'node:http';
import {createHash, randomBytes, randomUUID} from 'node:crypto';
import {mkdir, open, readFile, rename, unlink} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const BREAKS=['cloudbreak','jbay','snapper','hts','desert-point','teahupoo','skeleton-bay','g-land','nias','temae','sunset','pipeline','waimea','duranbah','lowers','macaronis','beran','angourie'];
const MAX_BODY=8192, DAY=86400000, VERIFICATION='self-reported';
const tokenHash=token=>createHash('sha256').update(token).digest('hex');
const iso=time=>new Date(time).toISOString();
class RequestError extends Error {constructor(status,code,message){super(message);this.status=status;this.code=code;}}
const reject=(status,code,message)=>{throw new RequestError(status,code,message);};
function object(value){if(!value||typeof value!=='object'||Array.isArray(value))reject(400,'INVALID_PAYLOAD','Expected a JSON object.');return value;}
function allowed(value,keys){object(value);if(Object.keys(value).some(key=>!keys.includes(key)))reject(400,'INVALID_PAYLOAD','Unexpected request field.');}
function boundedNumber(value,min,max,label){if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)reject(400,'INVALID_PAYLOAD',`${label} must be between ${min} and ${max}.`);return value;}
function shortText(value,min,max,label){if(typeof value!=='string'||value.length<min||value.length>max||/[\u0000-\u001f\u007f]/u.test(value))reject(400,'INVALID_PAYLOAD',`${label} must contain ${min}–${max} characters without control characters.`);return value;}
function identifier(value){const result=shortText(value,8,96,'Submission ID');if(!/^[a-zA-Z0-9_:-]+$/.test(result))reject(400,'INVALID_PAYLOAD','Submission ID contains unsupported characters.');return result;}
function playerName(value){return shortText(typeof value==='string'?value.trim():value,1,32,'Player name');}
function loopbackHostname(host){return ['localhost','127.0.0.1','[::1]','::1'].includes(host);}
function originAllowed(origin){try{const u=new URL(origin);return ['http:','https:'].includes(u.protocol)&&loopbackHostname(u.hostname)&&!u.username&&!u.password&&u.origin===origin;}catch{return false;}}
function rounded(n,digits=2){return Number(n.toFixed(digits));}

/** One versioned UTC-day window. No wall-clock/random dependency beyond the requested time. */
export function communityForecast(now=Date.now()){
  const start=Math.floor(now/DAY)*DAY,id=`swell-v1-${new Date(start).toISOString().slice(0,10)}`;
  const hash=createHash('sha256').update(id).digest(),seed=hash.readUInt32BE(0);
  const wind=['offshore','offshore','cross','onshore'][hash[4]%4];
  const conditions={seed,waveIndex:0,swellSize:rounded(.8+hash[5]/255*.8),swellPeriod:rounded(10+hash[6]/255*8),
    swellDirection:rounded((hash[7]/255-.5)*60),tide:rounded(hash[8]/255*2-1),wind,
    windStrength:rounded(.15+hash[9]/255*.65),variability:rounded(.2+hash[10]/255*.55),currentStrength:rounded(.1+hash[11]/255*.55)};
  // Keep issued forecast IDs/conditions stable while the new breaks are playtested.
  const forecastBreaks=BREAKS.slice(0,6);
  const breakId=forecastBreaks[hash[12]%forecastBreaks.length];
  return {id,version:1,conditionsId:`${id}-${tokenHash(JSON.stringify({breakId,conditions})).slice(0,16)}`,
    startsAt:iso(start),endsAt:iso(start+DAY),serverTime:iso(now),seed,breakId,title:'Daily shared swell',conditions};
}

async function requestBody(req){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']??''))reject(415,'JSON_REQUIRED','Send application/json.');
  const length=Number(req.headers['content-length']);
  if(Number.isFinite(length)&&length>MAX_BODY){req.resume();reject(413,'BODY_TOO_LARGE','Request exceeds 8 KiB.');}
  return new Promise((resolveBody,rejectBody)=>{
    let size=0,ended=false;const chunks=[];
    req.on('data',chunk=>{if(ended)return;size+=chunk.length;if(size>MAX_BODY){ended=true;rejectBody(new RequestError(413,'BODY_TOO_LARGE','Request exceeds 8 KiB.'));return;}chunks.push(chunk);});
    req.on('error',error=>{if(!ended){ended=true;rejectBody(error);}});
    req.on('aborted',()=>{if(!ended){ended=true;rejectBody(new RequestError(400,'INCOMPLETE_BODY','Request body was interrupted.'));}});
    req.on('end',()=>{if(ended)return;ended=true;try{resolveBody(object(JSON.parse(Buffer.concat(chunks).toString('utf8'))));}catch(error){rejectBody(error instanceof RequestError?error:new RequestError(400,'INVALID_JSON','Request body is not valid JSON.'));}});
  });
}
async function persist(file,state){
  await mkdir(dirname(file),{recursive:true});
  const temporary=`${file}.${randomBytes(8).toString('hex')}.tmp`;
  let handle;
  try{handle=await open(temporary,'wx',0o600);await handle.writeFile(JSON.stringify(state));await handle.sync();await handle.close();handle=undefined;await rename(temporary,file);}
  finally{await handle?.close();await unlink(temporary).catch(error=>{if(error.code!=='ENOENT')throw error;});}
}
function emptyState(){return {version:1,players:[],tubes:[],heats:[]};}
function publicProfile(player){return {id:player.id,name:player.name,createdAt:player.createdAt};}
function publicTube(tube,state){return {...tube,player:publicProfile(state.players.find(p=>p.id===tube.playerId)),playerId:undefined,verification:VERIFICATION};}
function publicHeat(heat,state,now){
  const standings=heat.participants.map(participant=>{
    const scores=participant.waves.map(w=>w.score).sort((a,b)=>b-a),bestTwo=scores.slice(0,2);
    return {rank:0,player:publicProfile(state.players.find(p=>p.id===participant.playerId)),waves:participant.waves,
      bestTwo,total:rounded(bestTwo.reduce((a,b)=>a+b,0),3),tubeSeconds:rounded(participant.waves.reduce((sum,w)=>sum+w.tubeSeconds,0),3),wavesRemaining:10-participant.waves.length};
  }).sort((a,b)=>b.total-a.total||(b.bestTwo[0]??0)-(a.bestTwo[0]??0)||a.player.id.localeCompare(b.player.id));
  standings.forEach((standing,index)=>{const previous=standings[index-1];standing.rank=previous&&previous.total===standing.total&&(previous.bestTwo[0]??0)===(standing.bestTwo[0]??0)?previous.rank:index+1;});
  return {id:heat.id,label:heat.label,createdAt:heat.createdAt,closesAt:heat.closesAt,status:now<Date.parse(heat.closesAt)?'open':'closed',ownerId:heat.ownerId,
    conditionsId:heat.forecast.conditionsId,forecast:heat.forecast,verification:VERIFICATION,maxWaves:10,maxPlayers:8,standings,serverTime:iso(now)};
}

export async function createCommunityServer({dataFile=resolve('.local/community.json'),now=Date.now}={}){
  let state=emptyState(),mutation=Promise.resolve();
  try{const loaded=JSON.parse(await readFile(dataFile,'utf8'));if(loaded.version!==1||!Array.isArray(loaded.players)||!Array.isArray(loaded.tubes)||!Array.isArray(loaded.heats))throw new Error('Unsupported or damaged community data file.');state=loaded;}
  catch(error){if(error.code!=='ENOENT')throw error;}
  const transact=fn=>{const result=mutation.then(async()=>{const next=structuredClone(state),response=fn(next);await persist(dataFile,next);state=next;return response;});mutation=result.catch(()=>{});return result;};
  function authenticated(req,data=state){const auth=req.headers.authorization??'';if(!/^Bearer [a-f0-9]{64}$/.test(auth))reject(401,'SESSION_REQUIRED','Create a local player session first.');const player=data.players.find(p=>p.tokenHash===tokenHash(auth.slice(7)));if(!player)reject(401,'SESSION_REQUIRED','This player session is no longer available.');return player;}
  function currentForecast(id,time){const f=communityForecast(time);if(id!==f.id)reject(409,'FORECAST_CHANGED','The shared swell changed. Load the current forecast and try again.');return f;}
  function findHeat(id,data){const heat=data.heats.find(h=>h.id===id);if(!heat)reject(404,'HEAT_NOT_FOUND','Heat not found.');return heat;}
  const server=createServer(async(req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));};
    try{
      const origin=req.headers.origin;
      if(origin&&!originAllowed(origin))reject(403,'ORIGIN_DENIED','Only local development origins are allowed.');
      if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
      const host=new URL(`http://${req.headers.host??'invalid'}`).hostname;
      if(!loopbackHostname(host))reject(403,'HOST_DENIED','Only loopback hosts are allowed.');
      if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST, PATCH, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600'});res.end();return;}
      const url=new URL(req.url,'http://localhost'),path=url.pathname,method=req.method,time=now();
      if(method==='GET'&&path==='/community/health'){send(200,{ok:true,version:1,verification:VERIFICATION,serverTime:iso(time)});return;}
      if(method==='GET'&&path==='/community/forecast'){send(200,communityForecast(time));return;}
      if(method==='POST'&&path==='/community/sessions'){
        const body=await requestBody(req);allowed(body,['name']);const name=playerName(body.name),token=randomBytes(32).toString('hex');
        const profile=await transact(data=>{if(data.players.length>=10000)reject(503,'CAPACITY_REACHED','The local player limit has been reached.');const player={id:randomUUID(),name,createdAt:iso(time),tokenHash:tokenHash(token)};data.players.push(player);return publicProfile(player);});send(201,{token,profile});return;
      }
      if(path==='/community/profile'&&method==='GET'){send(200,publicProfile(authenticated(req)));return;}
      if(path==='/community/profile'&&method==='PATCH'){
        authenticated(req);const body=await requestBody(req);allowed(body,['name']);const name=playerName(body.name);
        send(200,await transact(data=>{const player=authenticated(req,data);player.name=name;return publicProfile(player);}));return;
      }
      if(path==='/community/tubes'&&method==='POST'){
        authenticated(req);const body=await requestBody(req);allowed(body,['submissionId','breakId','tubeSeconds','waveScore','cleanExit','forecastId']);identifier(body.submissionId);
        if(!BREAKS.includes(body.breakId))reject(400,'INVALID_PAYLOAD','Unknown surf break.');
        boundedNumber(body.tubeSeconds,.1,180,'Clean tube time');boundedNumber(body.waveScore,0,10000000,'Wave score');
        if(body.cleanExit!==true)reject(400,'CLEAN_EXIT_REQUIRED','Only clean exited tubes can enter the leaderboard.');
        if(body.forecastId!==undefined){const f=currentForecast(body.forecastId,time);if(body.breakId!==f.breakId)reject(409,'CONDITIONS_MISMATCH','The result must use the shared swell break.');}
        const response=await transact(data=>{
          const player=authenticated(req,data),existing=data.tubes.find(t=>t.playerId===player.id&&t.submissionId===body.submissionId);
          if(existing){const same=['breakId','tubeSeconds','waveScore','cleanExit','forecastId'].every(k=>existing[k]===body[k]);if(!same)reject(409,'DUPLICATE_SUBMISSION','This submission ID already has a different result.');return {entry:publicTube(existing,data),duplicate:true};}
          if(data.tubes.length>=100000)reject(503,'CAPACITY_REACHED','The local result limit has been reached.');
          const tube={...body,id:randomUUID(),playerId:player.id,createdAt:iso(time)};data.tubes.push(tube);return {entry:publicTube(tube,data),duplicate:false};});send(response.duplicate?200:201,response);return;
      }
      if(path==='/community/tubes'&&method==='GET'){
        const breakId=url.searchParams.get('breakId'),forecastId=url.searchParams.get('forecastId');
        if(breakId&&!BREAKS.includes(breakId))reject(400,'INVALID_PAYLOAD','Unknown surf break.');
        if(forecastId&&!/^swell-v1-\d{4}-\d{2}-\d{2}$/.test(forecastId))reject(400,'INVALID_PAYLOAD','Invalid forecast ID.');
        const sorted=state.tubes.filter(t=>(!breakId||t.breakId===breakId)&&(!forecastId||t.forecastId===forecastId)).sort((a,b)=>b.tubeSeconds-a.tubeSeconds||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
        const players=new Set(),entries=[];for(const tube of sorted){if(players.has(tube.playerId))continue;players.add(tube.playerId);entries.push(publicTube(tube,state));if(entries.length>=50)break;}
        send(200,{verification:VERIFICATION,ranking:'best-clean-tube-seconds',entries,serverTime:iso(time)});return;
      }
      if(path==='/community/heats'&&method==='POST'){
        authenticated(req);const body=await requestBody(req);allowed(body,['forecastId','label']);const forecast=currentForecast(body.forecastId,time),label=body.label===undefined?'Shared swell heat':shortText(body.label,1,64,'Heat label');
        send(201,await transact(data=>{if(data.heats.length>=5000)reject(503,'CAPACITY_REACHED','The local heat limit has been reached.');const player=authenticated(req,data),heat={id:randomUUID(),label,ownerId:player.id,createdAt:iso(time),closesAt:iso(time+DAY),forecast,participants:[{playerId:player.id,waves:[]}]};data.heats.push(heat);return publicHeat(heat,data,time);}));return;
      }
      const match=path.match(/^\/community\/heats\/([a-f0-9-]{36})(?:\/(join|waves))?$/);
      if(match){const [,id,action]=match;
        if(method==='GET'&&!action){send(200,publicHeat(findHeat(id,state),state,time));return;}
        if(method==='POST'&&(action==='join'||action==='waves')){
          authenticated(req);const body=await requestBody(req);
          if(action==='join')allowed(body,[]);
          else{allowed(body,['submissionId','conditionsId','waveNumber','score','tubeSeconds']);identifier(body.submissionId);shortText(body.conditionsId,8,96,'Conditions ID');boundedNumber(body.waveNumber,1,10,'Wave number');if(!Number.isInteger(body.waveNumber))reject(400,'INVALID_PAYLOAD','Wave number must be an integer.');boundedNumber(body.score,0,10,'Judged wave score');boundedNumber(body.tubeSeconds,0,180,'Tube time');}
          const result=await transact(data=>{const player=authenticated(req,data),heat=findHeat(id,data),participant=heat.participants.find(p=>p.playerId===player.id);
            if(time>=Date.parse(heat.closesAt))reject(409,'HEAT_CLOSED','This asynchronous heat has closed.');
            if(action==='join'){if(!participant){if(heat.participants.length>=8)reject(409,'HEAT_FULL','This heat has eight surfers already.');heat.participants.push({playerId:player.id,waves:[]});}return publicHeat(heat,data,time);}
            if(!participant)reject(403,'JOIN_REQUIRED','Join this heat before submitting a wave.');
            if(body.conditionsId!==heat.forecast.conditionsId)reject(409,'CONDITIONS_MISMATCH','Use this heat’s fixed swell conditions.');
            const existing=participant.waves.find(w=>w.submissionId===body.submissionId||w.waveNumber===body.waveNumber);
            if(existing){if(!['submissionId','conditionsId','waveNumber','score','tubeSeconds'].every(k=>existing[k]===body[k]))reject(409,'DUPLICATE_SUBMISSION','This wave or submission ID already has a result.');return publicHeat(heat,data,time);}
            if(participant.waves.length>=10)reject(409,'WAVE_LIMIT','All ten wave attempts have been used.');
            participant.waves.push({...body,createdAt:iso(time)});participant.waves.sort((a,b)=>a.waveNumber-b.waveNumber);return publicHeat(heat,data,time);
          });send(200,result);return;
        }
      }
      reject(404,'NOT_FOUND','Community endpoint not found.');
    }catch(error){if(!res.headersSent)send(error instanceof RequestError?error.status:500,{error:{code:error instanceof RequestError?error.code:'INTERNAL_ERROR',message:error instanceof RequestError?error.message:'The local community service could not complete the request.'}});else res.end();}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
  return {server,flush:()=>mutation};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const port=Number(process.env.COMMUNITY_PORT??5193);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('COMMUNITY_PORT must be a valid TCP port.');
  const {server,flush}=await createCommunityServer({dataFile:resolve(process.env.COMMUNITY_DATA_FILE??'.local/community.json')});
  server.listen(port,'127.0.0.1',()=>process.stdout.write(`Breakwater local community: http://127.0.0.1:${port}/community/health (self-reported results)\n`));
  for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{server.close(async()=>{await flush();process.exitCode=0;});server.closeIdleConnections();});
}
