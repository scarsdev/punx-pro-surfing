import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONTEST_WATER_GAP,playerWaveFootprint,spaceContestWaves,contestGeometryNeedsRefresh,type ContestWaveFootprint} from './contest-spacing';
import {contestPlan} from './contest-plan';
import {createBreakProfile,BREAK_IDS} from './break-profile';
import {ridingDefaults,sampleTravellingWave,waveLifecycle,peelPosition} from './wave';

test('late-heat arrivals cannot overlap a restarted player wave or each other',()=>{
 const waves=[{id:'old',arrival:55,offshore:-31,shoreward:27},{id:'next',arrival:65,offshore:-51,shoreward:44},{id:'future',arrival:78,offshore:-31,shoreward:27}];
 for(const elapsed of [55,71,160])for(const z of [-34,20,120]){
  const primary={offshore:z-31,shoreward:z+27};
  const result=spaceContestWaves(primary,z,elapsed,5,waves);
  let front=primary.offshore;
  for(const w of waves){const at=result.get(w.id)!;assert.ok(front-(at+w.shoreward)>=CONTEST_WATER_GAP-1e-8);front=at+w.offshore;}
 }
 // The previous formula puts this old wave 0.5 m shoreward of the player.
 assert.ok(38+(55-(71-8.5))*5<1);
});

test('restarting or slowing the player rebases the entire set without changing its relative spacing',()=>{
 const waves=[{id:'a',arrival:50,offshore:-31,shoreward:27},{id:'b',arrival:62,offshore:-31,shoreward:27}];
 const place=(z:number)=>spaceContestWaves({offshore:z-31,shoreward:z+27},z,71,5,waves);
 const before=place(120),after=place(-12);
 for(const w of waves)assert.equal(after.get(w.id)!-before.get(w.id)!,-132);
 assert.equal(after.get('a')!-after.get('b')!,before.get('a')!-before.get('b')!);
});

test('widely spaced arrivals retain their period spacing and approach using heat time',()=>{
 const waves=[{id:'a',arrival:20,offshore:-30,shoreward:26},{id:'b',arrival:40,offshore:-30,shoreward:26}];
 const at=spaceContestWaves({offshore:-30,shoreward:26},0,0,5,waves),later=spaceContestWaves({offshore:-30,shoreward:26},0,1,5,waves);
 assert.equal(at.get('a')!-at.get('b')!,100);assert.equal(later.get('a')!-at.get('a')!,5);
 assert.deepEqual(spaceContestWaves({offshore:-30,shoreward:26},0,0,5,[...waves].reverse()),at);
});

test('all six break shapes retain water clearance at normal and large wave heights after a restart',()=>{
 for(const id of BREAK_IDS)for(const height of [4.2,10]){
  const s={...ridingDefaults,height,profile:createBreakProfile(id,1)},elapsed=71;
  const time=40/(s.waveSpeed/3.6)+29/s.speed+8.5,life=waveLifecycle(time,s),focus=peelPosition(life.peelTime,s);
  const primary=playerWaveFootprint(time,s,focus),waves:ContestWaveFootprint[]=[];
  // Test intermediate along-wave positions, not the footprint helper's grid.
  for(let i=0;i<64;i++)for(let j=0;j<=70;j++)assert.ok(sampleTravellingWave(focus-252+i*8,j/70,time,s)[2]>=primary.offshore,`${id}: primary bound`);
  for(const w of contestPlan(id,1).waves.filter(w=>w.arrival>45&&w.arrival<90).slice(0,3)){
   const ws={...s,height:height*w.height/4.2,profile:createBreakProfile(id,w.profile.seed)},t=40/(s.waveSpeed/3.6)+29/s.speed+elapsed-w.arrival,l=waveLifecycle(t,ws),p=peelPosition(l.peelTime,ws);
   let offshore=Infinity,shoreward=-Infinity;
   for(let i=0;i<=128;i++)for(let j=0;j<=70;j++){const r=i/128,x=p+(r<.15?-240+192*r/.15:r<.85?-48+96*(r-.15)/.7:48+192*(r-.85)/.15),z=sampleTravellingWave(x,j/70,t,ws)[2]-l.z;offshore=Math.min(offshore,z);shoreward=Math.max(shoreward,z);}
   waves.push({id:w.id,arrival:w.arrival,offshore,shoreward});
  }
  assert.ok(waves.length>0);
  const positions=spaceContestWaves(primary,life.z,elapsed,s.waveSpeed/3.6,waves);let front=primary.offshore;
  for(const w of waves){const z=positions.get(w.id)!;assert.ok(front-z-w.shoreward>=CONTEST_WATER_GAP-1e-8,`${id}: set clearance`);front=z+w.offshore;}
 }
});

test('replaced, removed and reintroduced sheets refresh even within one geometry interval',()=>{
 assert.equal(contestGeometryNeedsRefresh(10.001,10,10,'b|c','a|b'),true);
 assert.equal(contestGeometryNeedsRefresh(10.001,10,10,'','a'),true);
 assert.equal(contestGeometryNeedsRefresh(10.001,10,10,'a',''),true);
 assert.equal(contestGeometryNeedsRefresh(10.001,10,10,'a','a'),false);
 assert.equal(contestGeometryNeedsRefresh(10.05,10,10,'a','a'),true);
 assert.equal(contestGeometryNeedsRefresh(9.99,10,10,'a','a'),true);
 assert.equal(contestGeometryNeedsRefresh(10,10,-Infinity,'a','a'),true);
});
