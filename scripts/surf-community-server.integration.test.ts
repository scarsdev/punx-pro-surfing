import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCommunityServer} from './surf-community-server.mjs';
import {CommunityError,SurfCommunityClient} from '../src/surf-community-client';

function storage(){const values=new Map<string,string>();return {getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);},removeItem:(k:string)=>{values.delete(k);}};}

test('browser client contract runs two independent players through the actual HTTP service',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'breakwater-client-contract-'));
  const {server,flush}=await createCommunityServer({dataFile:join(dir,'data.json'),now:()=>Date.UTC(2026,8,27,12)});
  await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  t.after(async()=>{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));await flush();await rm(dir,{recursive:true,force:true});});
  const baseUrl=`http://127.0.0.1:${(server.address() as import('node:net').AddressInfo).port}/community`,aStorage=storage();
  const alice=new SurfCommunityClient({baseUrl,storage:aStorage}),bob=new SurfCommunityClient({baseUrl,storage:storage()});
  assert.equal((await alice.health()).verification,'self-reported');
  const a=await alice.register('A'),b=await bob.register('B');assert.notEqual(a.id,b.id);
  assert.equal((await new SurfCommunityClient({baseUrl,storage:aStorage}).profile()).id,a.id);
  const forecast=await alice.getForecast(),heat=await alice.createHeat({forecastId:forecast.id,label:'Local session'});
  assert.equal((await bob.joinHeat(heat.id)).standings.length,2);
  for(const [client,scores] of [[alice,[4,6,3]],[bob,[7,8,1]]] as const){
    for(let index=0;index<scores.length;index++)await client.submitHeat(heat.id,{submissionId:`player-wave-${index+1}`,conditionsId:heat.conditionsId,waveNumber:index+1,score:scores[index],tubeSeconds:index});
  }
  const standings=(await alice.getHeat(heat.id)).standings;assert.equal(standings[0].player.id,b.id);assert.equal(standings[0].total,15);assert.equal(standings[1].total,10);
  const result={submissionId:'client-tube-result',breakId:forecast.breakId,tubeSeconds:5.3,waveScore:1400,cleanExit:true as const,forecastId:forecast.id};
  await alice.postTube(result);assert.equal((await alice.postTube(result)).duplicate,true);
  assert.equal((await bob.getTubeLeaderboard({forecastId:forecast.id})).entries[0].player.id,a.id);
  await assert.rejects(alice.postTube({...result,tubeSeconds:9}),error=>error instanceof CommunityError&&error.status===409&&error.code==='DUPLICATE_SUBMISSION');
  await bob.updateProfile('B renamed');assert.equal((await alice.getHeat(heat.id)).standings[0].player.name,'B renamed');
});
