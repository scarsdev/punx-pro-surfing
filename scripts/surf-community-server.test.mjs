import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request as httpRequest} from 'node:http';
import {communityForecast,createCommunityServer} from './surf-community-server.mjs';

const START=Date.UTC(2026,8,27,12);
async function fixture(t){
  const dir=await mkdtemp(join(tmpdir(),'breakwater-community-')),dataFile=join(dir,'state.json');let clock=START;
  let app=await createCommunityServer({dataFile,now:()=>clock});
  const listen=async()=>{await new Promise((resolve,reject)=>{app.server.once('error',reject);app.server.listen(0,'127.0.0.1',resolve);});return `http://127.0.0.1:${app.server.address().port}/community`;};
  let base=await listen();
  const stop=async()=>{app.server.closeAllConnections();await new Promise(resolve=>app.server.close(resolve));await app.flush();};
  t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
  const request=async(path,{method='GET',body,token,headers={}}={})=>{
    const response=await fetch(`${base}${path}`,{method,headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`} :{}),...headers},body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)});
    return {status:response.status,headers:response.headers,body:response.status===204?undefined:await response.json()};
  };
  const player=async(name='Surfer')=>(await request('/sessions',{method:'POST',body:{name}})).body;
  return {request,player,dataFile,get base(){return base;},advance(ms){clock+=ms;},async restart(){await stop();app=await createCommunityServer({dataFile,now:()=>clock});base=await listen();}};
}

test('forecast conditions are stable within the UTC window and rotate deterministically',()=>{
  const a=communityForecast(START),b=communityForecast(START+1000),c=communityForecast(START+86400000);
  assert.equal(a.id,b.id);assert.equal(a.conditionsId,b.conditionsId);assert.deepEqual(a.conditions,b.conditions);assert.equal(a.seed,a.conditions.seed);
  assert.notEqual(a.id,c.id);assert.notEqual(a.conditionsId,c.conditionsId);assert.notEqual(a.serverTime,b.serverTime);assert.deepEqual(c,communityForecast(START+86400000));
  assert.equal(Date.parse(a.endsAt)-Date.parse(a.startsAt),86400000);assert.equal(a.version,1);
});

test('profile uses a persisted hashed bearer capability, never caller-supplied identity',async t=>{
  const f=await fixture(t),alice=await f.player('<b>Alice</b>'),bob=await f.player('Bob');
  assert.match(alice.token,/^[a-f0-9]{64}$/);assert.equal(alice.profile.name,'<b>Alice</b>');
  assert.equal((await f.request('/profile',{token:alice.token})).body.id,alice.profile.id);
  assert.equal((await f.request('/profile')).status,401);
  assert.equal((await f.request('/profile',{token:'f'.repeat(64)})).status,401);
  assert.equal((await f.request('/profile',{method:'PATCH',token:alice.token,body:{name:'Wrong',id:bob.profile.id}})).status,400);
  await f.restart();assert.equal((await f.request('/profile',{token:alice.token})).body.id,alice.profile.id);
  const disk=await readFile(f.dataFile,'utf8');assert.ok(!disk.includes(alice.token));assert.ok(disk.includes('tokenHash'));
});

test('body and origin validation reject oversized, malformed and cross-origin writes',async t=>{
  const f=await fixture(t);
  for(const [body,status] of [['{',400],[{name:'  '},400],[{name:'a\nb'},400],[{name:'a',admin:true},400],['x'.repeat(9000),413]])assert.equal((await f.request('/sessions',{method:'POST',body})).status,status);
  assert.equal((await f.request('/sessions',{method:'POST',body:{name:'X'},headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await f.request('/sessions',{method:'POST',body:{name:'X'},headers:{Origin:'https://evil.example'}})).status,403);
  const foreignHost=await new Promise((resolve,reject)=>{const req=httpRequest(`${f.base}/health`,{headers:{Host:'evil.example'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});req.on('error',reject);req.end();});assert.equal(foreignHost,403);
  const ok=await f.request('/health',{headers:{Origin:'http://localhost:5174'}});assert.equal(ok.status,200);assert.equal(ok.headers.get('access-control-allow-origin'),'http://localhost:5174');
  const preflight=await f.request('/heats',{method:'OPTIONS',headers:{Origin:'http://127.0.0.1:5174'}});assert.equal(preflight.status,204);
  const streamed=await new Promise((resolve,reject)=>{
    const req=httpRequest(`${f.base}/sessions`,{method:'POST',headers:{'Content-Type':'application/json','Transfer-Encoding':'chunked'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});req.on('error',reject);req.write('{"name":"');req.write('x'.repeat(10000));req.end('"}');
  });assert.equal(streamed,413);
});

test('tube leaderboard is clean-exit time, not score; retries cannot inflate it',async t=>{
  const f=await fixture(t),a=await f.player('A'),b=await f.player('B');
  const submit=(token,submissionId,tubeSeconds,waveScore,extra={})=>f.request('/tubes',{method:'POST',token,body:{submissionId,breakId:'jbay',tubeSeconds,waveScore,cleanExit:true,...extra}});
  assert.equal((await submit(a.token,'550e8400-e29b-41d4-a716-446655440000:tube:1',4.2,10000)).status,201);
  assert.equal((await submit(b.token,'tube-0002',6.2,100)).status,201);
  const retry=await submit(b.token,'tube-0002',6.2,100);assert.equal(retry.status,200);assert.equal(retry.body.duplicate,true);
  assert.equal((await submit(b.token,'tube-0002',8,100)).status,409);
  assert.equal((await submit(a.token,'tube-0003',5.2,900)).status,201);
  for(const extra of [{cleanExit:false},{playerId:b.profile.id},{tubeSeconds:181},{waveScore:-1},{tubeSeconds:'4.2'},{breakId:'unknown'}])assert.equal((await submit(a.token,'invalid-000',4.2,100,extra)).status,400);
  const board=(await f.request('/tubes?breakId=jbay')).body;assert.equal(board.entries.length,2);assert.equal(board.entries[0].player.id,b.profile.id);assert.equal(board.entries[1].tubeSeconds,5.2);assert.equal(board.verification,'self-reported');
  assert.equal((await f.request('/tubes?breakId=hts')).body.entries.length,0);
  await f.restart();assert.equal((await f.request('/tubes')).body.entries[0].tubeSeconds,6.2);
});

test('shared submissions require the active forecast break and heat conditions remain pinned',async t=>{
  const f=await fixture(t),a=await f.player(),forecast=(await f.request('/forecast')).body;
  const body={submissionId:'forecast-tube-1',breakId:forecast.breakId,tubeSeconds:7,waveScore:1000,cleanExit:true,forecastId:forecast.id};
  assert.equal((await f.request('/tubes',{method:'POST',token:a.token,body:{...body,breakId:forecast.breakId==='jbay'?'hts':'jbay'}})).status,409);
  assert.equal((await f.request('/tubes',{method:'POST',token:a.token,body})).status,201);
  const heat=(await f.request('/heats',{method:'POST',token:a.token,body:{forecastId:forecast.id,label:'Weekend'}})).body;
  f.advance(13*3600000);assert.notEqual((await f.request('/forecast')).body.id,forecast.id);
  const pinned=(await f.request(`/heats/${heat.id}`)).body;assert.deepEqual(pinned.forecast.conditions,forecast.conditions);assert.equal(pinned.conditionsId,forecast.conditionsId);assert.equal(pinned.status,'open');
  assert.equal((await f.request('/heats',{method:'POST',token:a.token,body:{forecastId:forecast.id}})).status,409);
});

test('async heat uses two best of ten, locks waves, rejects mismatches and preserves standings',async t=>{
  const f=await fixture(t),a=await f.player('A'),b=await f.player('B'),outsider=await f.player('Other'),forecast=(await f.request('/forecast')).body;
  const heat=(await f.request('/heats',{method:'POST',token:a.token,body:{forecastId:forecast.id}})).body,path=`/heats/${heat.id}`;
  const submit=(token,waveNumber,score,extra={})=>f.request(`${path}/waves`,{method:'POST',token,body:{submissionId:`wave-${waveNumber}-result`,conditionsId:heat.conditionsId,waveNumber,score,tubeSeconds:2,...extra}});
  assert.equal((await submit(outsider.token,1,9)).status,403);
  assert.equal((await f.request(`${path}/join`,{method:'POST',token:b.token,body:{}})).status,200);
  assert.equal((await submit(a.token,1,7,{conditionsId:'wrong-conditions'})).status,409);
  assert.equal((await submit(a.token,1,11)).status,400);
  for(let n=1;n<=10;n++)assert.equal((await submit(a.token,n,n)).status,200);
  assert.equal((await submit(a.token,10,10)).status,200);
  assert.equal((await submit(a.token,10,9)).status,409);
  assert.equal((await submit(a.token,11,10)).status,400);
  assert.equal((await submit(a.token,1,1,{submissionId:'replacement'})).status,409);
  await submit(b.token,1,9.5);await submit(b.token,2,9.6);await submit(b.token,3,1);
  const view=(await f.request(path)).body;
  assert.equal(view.verification,'self-reported');assert.equal(view.standings[0].player.id,b.profile.id);assert.equal(view.standings[0].total,19.1);assert.deepEqual(view.standings[1].bestTwo,[10,9]);assert.equal(view.standings[1].wavesRemaining,0);assert.equal(view.standings[1].waves.length,10);
  await f.restart();assert.deepEqual((await f.request(path)).body.standings,view.standings);
  f.advance(86400001);assert.equal((await f.request(path)).body.status,'closed');assert.equal((await submit(b.token,4,10)).status,409);
});

test('concurrent retries serialize without duplicate results or lost writes',async t=>{
  const f=await fixture(t),p=await f.player(),body={submissionId:'same-result',breakId:'jbay',tubeSeconds:5,waveScore:500,cleanExit:true};
  const results=await Promise.all(Array.from({length:8},()=>f.request('/tubes',{method:'POST',token:p.token,body})));
  assert.equal(results.filter(r=>r.status===201).length,1);assert.equal(results.filter(r=>r.status===200).length,7);
  const state=JSON.parse(await readFile(f.dataFile,'utf8'));assert.equal(state.tubes.length,1);
});

test('heat joining is idempotent, bounded at eight players, and tied scores share rank',async t=>{
  const f=await fixture(t),people=await Promise.all(Array.from({length:9},(_,n)=>f.player(`Surfer ${n}`))),forecast=(await f.request('/forecast')).body;
  const heat=(await f.request('/heats',{method:'POST',token:people[0].token,body:{forecastId:forecast.id}})).body,path=`/heats/${heat.id}`;
  for(const p of people.slice(1,8))assert.equal((await f.request(`${path}/join`,{method:'POST',token:p.token,body:{}})).status,200);
  assert.equal((await f.request(`${path}/join`,{method:'POST',token:people[7].token,body:{}})).status,200);
  assert.equal((await f.request(`${path}/join`,{method:'POST',token:people[8].token,body:{}})).status,409);
  const view=(await f.request(path)).body;assert.equal(view.standings.length,8);assert.ok(view.standings.every(row=>row.rank===1));
});

test('all eleven initial breaks accept and isolate local tube records',async t=>{
 const f=await fixture(t),p=await f.player('New-break surfer');
 for(const breakId of ['skeleton-bay','g-land','nias','temae','sunset','pipeline','waimea','duranbah','lowers','macaronis','beran','angourie']){
  const result=await f.request('/tubes',{method:'POST',token:p.token,body:{submissionId:`initial-${breakId}`,breakId,tubeSeconds:3.5,waveScore:900,cleanExit:true}});
  assert.equal(result.status,201,breakId);
  const board=(await f.request(`/tubes?breakId=${breakId}`)).body;
  assert.equal(board.entries.length,1,breakId);assert.equal(board.entries[0].tubeSeconds,3.5);
 }
});
