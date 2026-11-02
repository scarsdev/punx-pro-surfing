import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,TOUR_BREAK_IDS,BREAK_CONFIG,createBreakProfile,breakPosition,breakPeelTime,sampleBreak,type BreakId} from './break-profile';
import {ridingDefaults,peelPosition,waveLifecycle,type WaveSettings} from './wave';
import {SNAPPER_SUPERBANK} from './break-pacing';

// The 21 Sep 30% extension applied to the six tour breaks; the 27 Sep ten-breaks
// additions were authored at their final lengths and have no 'previous' length.
type TourBreak=typeof TOUR_BREAK_IDS[number];
const previousLengths:Record<TourBreak,number>={cloudbreak:360,jbay:480,snapper:420,hts:240,'desert-point':540,teahupoo:240};
const previousMax:Record<TourBreak,number>={cloudbreak:550,jbay:550,snapper:700,hts:550,'desert-point':800,teahupoo:720};
const near=(actual:number,expected:number,tolerance=1e-7)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);
const sectionTime=(s:WaveSettings,q:number)=>40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile!,breakPosition(s.profile!,q),s.speed);

// (Teahupoʻo's ride is since its real one, 200 m, with its own sections: teahupoo-geography.test.ts, new-break-profile.test.ts.
// Snapper's runs on past its point, the extended 546 m, down the Superbank to Kirra: snapper-superbank.test.ts.)
const extended=TOUR_BREAK_IDS.filter(id=>id!=='teahupoo'&&id!=='snapper');
test('Snapper\'s point is its ride as extended, the Superbank on past it',()=>assert.equal(SNAPPER_SUPERBANK.point,previousLengths.snapper*1.3));
test('every location has 30% more ride distance with the same section sequence and start',()=>{
 for(const id of extended)for(const seed of [1,2,7]){
  const before=createBreakProfile(id,seed,previousLengths[id]);
  const after=createBreakProfile(id,seed);
  near(breakPosition(after,1)-breakPosition(after,0),(breakPosition(before,1)-breakPosition(before,0))*1.3);
  assert.equal(breakPosition(after,0),breakPosition(before,0));
  for(const q of [0,.1,.25,.5,.75,.9,1])assert.deepEqual(sampleBreak(after,q),sampleBreak(before,q));
  const extendedCustom=createBreakProfile(id,seed,previousMax[id]*1.3);
  near(extendedCustom.length,previousMax[id]*1.3);
  near(createBreakProfile(id,seed,1).length,BREAK_CONFIG[id].minLength);
 }
 assert.equal(createBreakProfile('cloudbreak',2,480*1.3).length,624,'the active custom Cloudbreak ride must not clamp');
});

test('all locations peel more slowly while the wave surface travels shoreward faster',()=>{
 for(const id of BREAK_IDS){
  const after:WaveSettings={...ridingDefaults,profile:createBreakProfile(id,2)};
  const before:WaveSettings={...after,speed:10.5,waveSpeed:18};
  const dt=.001;
  for(const q of [.1,.35,.57,.82,.98]){
   const velocity=(s:WaveSettings)=>{
    const t=sectionTime(s,q);
    return (peelPosition(waveLifecycle(t+dt,s).peelTime,s)-peelPosition(waveLifecycle(t-dt,s).peelTime,s))/(2*dt);
   };
   assert.ok(velocity(after)<velocity(before)*.81,`${id}: peel must slow in every section`);
   near(velocity(after)/velocity(before),after.speed/before.speed,.002);
  }
  const oldTravel=waveLifecycle(21,before).z-waveLifecycle(20,before).z;
  const newTravel=waveLifecycle(21,after).z-waveLifecycle(20,after).z;
  assert.ok(newTravel>=oldTravel*1.199,`${id}: shoreward travel must increase`);
  near(newTravel,after.waveSpeed/3.6);
 }
});

test('longer rides keep their finish at 100% and give more time to reach it',()=>{
 for(const id of extended){
  const after:WaveSettings={...ridingDefaults,profile:createBreakProfile(id,2)};
  const before:WaveSettings={...after,speed:10.5,waveSpeed:18,profile:createBreakProfile(id,2,previousLengths[id])};
  const duration=(s:WaveSettings)=>sectionTime(s,1)-sectionTime(s,0);
  near(duration(after)/duration(before),1.3*before.speed/after.speed);
  near(peelPosition(waveLifecycle(sectionTime(after,1),after).peelTime,after),breakPosition(after.profile!,1));
 }
});
