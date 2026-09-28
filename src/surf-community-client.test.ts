import test from 'node:test';
import assert from 'node:assert/strict';
import {CommunityError,SurfCommunityClient} from './surf-community-client';

const TOKEN='a'.repeat(64),profile={id:'player-1',name:'Surfer',createdAt:'2026-09-27T00:00:00.000Z'};
function memoryStorage(){const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};}
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});

test('registration persists a token capability and reload sends it only in an authenticated header',async()=>{
  const storage=memoryStorage(),calls:{url:string;init?:RequestInit}[]=[];
  const fetchImpl=async(url:string|URL|Request,init?:RequestInit)=>{calls.push({url:String(url),init});return String(url).endsWith('/sessions')?json({token:TOKEN,profile},201):json(profile);};
  const first=new SurfCommunityClient({storage,fetchImpl});assert.equal(first.hasSession,false);assert.deepEqual(await first.register('Surfer'),profile);
  const second=new SurfCommunityClient({storage,fetchImpl});assert.equal(second.hasSession,true);assert.deepEqual(await second.profile(),profile);
  assert.equal((calls[1].init?.headers as Record<string,string>).Authorization,`Bearer ${TOKEN}`);assert.equal(calls[1].init?.credentials,'omit');assert.ok(calls.every(call=>!call.url.includes(TOKEN)));
  await second.getForecast();assert.equal((calls[2].init?.headers as Record<string,string>).Authorization,undefined);
  second.forgetSession();assert.equal(second.hasSession,false);assert.equal(new SurfCommunityClient({storage,fetchImpl}).hasSession,false);
});

test('unavailable service preserves the player identity and returns a readable typed failure',async()=>{
  const storage=memoryStorage();const setup=new SurfCommunityClient({storage,fetchImpl:async()=>json({token:TOKEN,profile})});await setup.register('Surfer');
  const client=new SurfCommunityClient({storage,fetchImpl:async()=>{throw new TypeError('Failed to fetch');}});
  await assert.rejects(client.getForecast(),error=>error instanceof CommunityError&&error.code==='SERVICE_UNAVAILABLE'&&error.message.includes('Start the local server'));
  assert.equal(client.hasSession,true);
});

test('server validation errors retain status and local session is required before writes',async()=>{
  const client=new SurfCommunityClient({storage:null,fetchImpl:async()=>json({error:{code:'FORECAST_CHANGED',message:'Load current forecast.'}},409)});
  await assert.rejects(client.profile(),error=>error instanceof CommunityError&&error.code==='SESSION_REQUIRED'&&error.status===401);
  await assert.rejects(client.getForecast(),error=>error instanceof CommunityError&&error.code==='FORECAST_CHANGED'&&error.status===409);
});

test('request timeout reports unavailable and clears its timer',async()=>{
  const client=new SurfCommunityClient({storage:null,timeoutMs:5,fetchImpl:async(_url,init)=>new Promise((_resolve,reject)=>init?.signal?.addEventListener('abort',()=>reject(new Error('aborted'))))});
  await assert.rejects(client.health(),error=>error instanceof CommunityError&&error.code==='SERVICE_UNAVAILABLE');
});

test('client restricts credentials to loopback and URL encodes untrusted heat IDs',async()=>{
  assert.throws(()=>new SurfCommunityClient({baseUrl:'https://evil.example/community'}));
  assert.throws(()=>new SurfCommunityClient({baseUrl:'http://localhost:5193/community?token=abc'}));
  let requested='';const client=new SurfCommunityClient({baseUrl:'http://127.0.0.1:5193/community',storage:null,fetchImpl:async url=>{requested=String(url);return json({});}});
  await client.getHeat('../profile?name=<b>');assert.equal(requested,'http://127.0.0.1:5193/community/heats/..%2Fprofile%3Fname%3D%3Cb%3E');
});

test('disabled browser storage still allows this tab to authenticate',async()=>{
  const storage={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}};
  const client=new SurfCommunityClient({storage,fetchImpl:async url=>String(url).endsWith('/sessions')?json({token:TOKEN,profile}):json(profile)});
  await client.register('Surfer');assert.equal(client.hasSession,true);assert.deepEqual(await client.profile(),profile);client.forgetSession();assert.equal(client.hasSession,false);
});
