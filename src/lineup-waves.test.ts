import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LINEUP_UNBROKEN_BEHIND,lineupFor,lineupState,lineupWaveDrawn} from './lineup-waves';
import {createBreakProfile} from './break-profile';
import {ridingDefaults,waveLifecycle} from './wave';
import {BREAK_IDS} from './break-profile';

test('every break draws the waves of the set ahead of the ridden one and the next behind it',()=>{
 for(const id of BREAK_IDS){
  const list=lineupFor(id);
  assert(list.filter(n=>n>0).length>=2,`${id}: ${list}`);
  assert(list.some(n=>n<0),`${id}: ${list}`);
  assert(list.length<=8,`${id}: at most MAX (8) waves`);
  assert(!list.includes(0),`${id}: the ridden wave is not one of them`);
 }
 assert.equal(lineupFor('snapper').length,8);
});

test('the set\'s waves ahead give the shoreline drone their crests: inshore of the ridden wave, wave-sized, rolling in',async()=>{
 const {lineupCrestsAhead}=await import('./lineup-waves');
 const {createBreakProfile,BREAK_IDS:ids}=await import('./break-profile');
 const {ridingDefaults,waveLifecycle,peelPosition}=await import('./wave');
 const {swellTrainFrame}=await import('./ocean-swell-train');
 let seen=0;
 for(const id of ids){
  const s={...ridingDefaults,height:3,profile:createBreakProfile(id,1)},t=8,state=waveLifecycle(t,s),f=swellTrainFrame(state.z,s,-100);
  const x=peelPosition(state.peelTime,s),now=lineupCrestsAhead(s,f,x,0),later=lineupCrestsAhead(s,f,x,3);
  assert.equal(now.length%2,0);
  for(let k=0;k<now.length;k+=2){
   seen++;
   assert(now[k]>state.z,`${id}: a wave ahead sits inshore of the ridden one (${now[k]} vs ${state.z})`);
   assert(now[k+1]>-1&&now[k+1]<s.height*2.5,`${id}: crest ${now[k+1]} m`);
  }
  // Looking ahead, the lines have rolled shoreward (larger z); 3 s so the travel outweighs a pitching lip's
  // highest point jumping about along the wave's face.
  if(now.length&&now.length===later.length)assert(later[0]>now[0],`${id}: ${later[0]} after ${now[0]}`);
 }
 assert(seen>0,'some break has a wave ahead in view');
 assert.deepEqual(lineupCrestsAhead({...ridingDefaults,profile:createBreakProfile('lowers',1)},undefined,0),[],'no swell frame yet: nothing');
});

test('the beach cameras leave out the set\'s waves rolling in between them and the rider, and only those (the user, Oct 13)',()=>{
 for(const n of [1,2,3])assert.equal(lineupWaveDrawn(n,false),false,`wave ${n} ahead, from the beach`);
 for(const n of [-1,-2])assert.equal(lineupWaveDrawn(n,false),true,`wave ${-n} behind, out the back, still drawn`);
 for(const n of [-1,1,3])assert.equal(lineupWaveDrawn(n,undefined),true,'every other view draws them all');
});

test('Teahupoʻo\'s set behind the ridden wave stays unbroken swell out over the deep water; the waves ahead have broken (user, Oct 29 2026)',()=>{
 assert.deepEqual(LINEUP_UNBROKEN_BEHIND,['teahupoo']);
 const s={...ridingDefaults,profile:createBreakProfile('teahupoo',1)},t=40;
 assert.equal(lineupState(s,-1,t).breaking,0,'behind: unbroken');
 assert.equal(lineupState(s,1,t).breaking,waveLifecycle(t,s).breaking,'ahead: as the wave itself');
 const pipe={...ridingDefaults,profile:createBreakProfile('pipeline',1)};
 assert.equal(lineupState(pipe,-1,t).breaking,waveLifecycle(t,pipe).breaking,'elsewhere as before');
});
