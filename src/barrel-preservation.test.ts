import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,createBreakProfile,breakPosition,breakPeelTime,sampleBreak} from './break-profile';
import {hasBreakPacing} from './break-pacing';
import {breakOpportunities} from './break-cues';
import {ridingDefaults,localWaveSettings,localWavePitch,sampleWave,SECTION_SOFTEN} from './wave';

test('named-break turn and air sections retain the authored hollow, throw and lip fold',()=>{
 for(const id of BREAK_IDS)for(const seed of [1,2,7]){
  const s={...ridingDefaults,profile:createBreakProfile(id,seed)};
  const positions=[...Array.from({length:101},(_,i)=>i/100),...breakOpportunities(s.profile).filter(e=>e.kind==='air').map(e=>e.progress)];
  for(const q of positions){
   const x=breakPosition(s.profile,q),local=localWaveSettings(s,x);
   assert.equal(localWavePitch(s,x),1,`${id}/${q}: partial pitching would leave a hanging lip`);
   // Breaks with authored pacing (break-pacing.ts) may soften into open
   // walls, within SECTION_SOFTEN; their whitewater has no barrel at all.
   const section=sampleBreak(s.profile,q);if(section.whitewater)continue;
   const soft=hasBreakPacing(id),floor={hollow:soft?Math.max(SECTION_SOFTEN.hollowFloor,s.hollow-SECTION_SOFTEN.hollow):s.hollow,throw:s.throw*(soft?SECTION_SOFTEN.projection:1),thickness:s.thickness,
    steepness:s.steepness-(soft?SECTION_SOFTEN.steepness:0),incomingSteepness:s.incomingSteepness-(soft?SECTION_SOFTEN.steepness:0)};
   for(const k of ['hollow','throw','thickness','steepness','incomingSteepness'] as const)
    assert.ok(local[k]>=floor[k]-1e-9,`${id}/${q}: ${k} weakened`);
   // At first curtain contact, the lip must have fallen near the trough.
   // This is before the natural whitewater collapse behind the barrel.
   const time=breakPeelTime(s.profile,x+4,s.speed);
   const crown=sampleWave(x,2/7,time,s),lip=sampleWave(x,3/7,time,s);
   assert.ok(lip[1]<crown[1]*.24,`${id}/${q}: lip remains suspended: ${lip[1]}/${crown[1]}`);
  }
 }
});
