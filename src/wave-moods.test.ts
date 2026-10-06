import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,setBreakVariant,waveMoods,waveMoodAt,breakPosition,breakPeelTime,setWaveMoodOverride,WAVE_MOODS} from './break-profile';
import {ridingDefaults,localWaveSettings,barrelDimensions,type WaveSettings} from './wave';

test('without a variant the break is exactly as authored; each wave variant rolls its own sections deterministically',()=>{
 // Cloudbreak: J-Bay's own pacing (break-pacing.ts) now carries its variety instead.
 const p=createBreakProfile('cloudbreak',3);
 assert.deepEqual(waveMoods(p),[]);
 setBreakVariant(p,5);const a=waveMoods(p).map(m=>({...m}));
 setBreakVariant(p,6);const b=waveMoods(p).map(m=>({...m}));
 setBreakVariant(p,5);assert.deepEqual(waveMoods(p),a,'same wave, same sections');
 assert.notDeepEqual(a,b,'a different wave rolls different sections');
 setBreakVariant(p,0);
});

test('sections are 40-55 m long, inside the ride window, with a clean gap between them; some waves are perfect',()=>{
 const p=createBreakProfile('cloudbreak',2);let perfect=0,race=0,fat=0;
 for(let v=1;v<=200;v++){
  setBreakVariant(p,v);const m=waveMoods(p);if(!m.length)perfect++;
  for(const s of m){
   const len=(s.end-s.start)*p.length;assert(len>=WAVE_MOODS.length[0]-1e-6&&len<=WAVE_MOODS.length[1]+1e-6,String(len));
   assert(s.start>=WAVE_MOODS.window[0]&&s.end<=WAVE_MOODS.window[1]+1e-9);
   if(s.kind==='race')race++;else fat++;
  }
  for(let i=1;i<m.length;i++)assert((m[i].start-m[i-1].end)*p.length>=WAVE_MOODS.gap-1e-6);
 }
 assert(perfect>10&&perfect<80,`${perfect} perfect waves of 200`);assert(race>20&&fat>20,`${race} race, ${fat} fat`);
 setBreakVariant(p,0);
});

test('a racing section peels faster; a fat section is less hollow, less vertical, with a smaller throw and barrel',()=>{
 const p=createBreakProfile('jbay',1),s={...ridingDefaults,profile:p} as WaveSettings;
 const x0=breakPosition(p,.4),x1=breakPosition(p,.48),mid=(x0+x1)/2;
 const span=()=>breakPeelTime(p,x1,s.speed)-breakPeelTime(p,x0,s.speed);
 const before=span(),shape=localWaveSettings(s,mid),barrel=barrelDimensions(s,mid);
 setWaveMoodOverride([{kind:'race',start:.4,end:.48}]);
 assert(span()<before*.8,`peel across the section ${span().toFixed(2)} s vs ${before.toFixed(2)} s`);
 setWaveMoodOverride([{kind:'fat',start:.4,end:.48}]);
 const fat=localWaveSettings(s,mid),fatBarrel=barrelDimensions(s,mid);
 assert(fat.hollow<shape.hollow&&fat.steepness<shape.steepness&&fat.throw<shape.throw);
 assert(fatBarrel.depth<barrel.depth&&fatBarrel.projection<barrel.projection);
 assert.equal(waveMoodAt(p,.2).fat,0,'outside the section the wave is back to normal');
 setWaveMoodOverride(undefined);
 assert(Math.abs(span()-before)<1e-9,'clearing the override restores the authored wave');
});
