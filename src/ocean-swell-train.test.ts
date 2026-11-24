import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SWELL_PERIOD_RANGE,TAKEOFF_GRACE_SECONDS,createSwellClock,nextSetWaveEta,takeoffStuffed,swellPeriod,swellTrain,swellTrainFrame,swellHeight,setPeriodRange} from './ocean-swell-train';
import {BREAK_IDS,createBreakProfile} from './break-profile';
import {ridingDefaults,waveLifecycle,type WaveSettings} from './wave';

const s:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile('lowers',1)};
// Range raised from 12-18 s: at the game's wave speed 12 s lines looked crowded.
test('every break gets an 18-27 s set period (Snapper and Angourie their own), and the lines arrive that often',()=>{
 for(const id of BREAK_IDS)for(const seed of [1,2,7])for(const height of [.8,2,4,7,12]){const T=swellPeriod({...s,height,profile:createBreakProfile(id,seed)}),[lo,hi]=setPeriodRange(id);assert(T>=lo&&T<=hi,`${id} ${T}`);
  if(id!=='snapper'&&id!=='angourie')assert(lo===SWELL_PERIOD_RANGE[0]&&hi===SWELL_PERIOD_RANGE[1],id);}
 // (Angourie at half the open sea's period: twice the waves, the user.)
 assert.deepEqual(setPeriodRange('angourie'),[SWELL_PERIOD_RANGE[0]/2,SWELL_PERIOD_RANGE[1]/2]);
 // A fixed point seaward sees successive crests one period apart.
 const T=swellPeriod(s),crests:number[]=[];let prev=0,rising=false;
 for(let t=0;t<130;t+=.05){const f=swellTrainFrame(waveLifecycle(t,s).z,s,-100),y=swellTrain(0,-400,f);if(rising&&y<prev&&t>1)crests.push(t);rising=y>prev;prev=y;}
 const gaps=crests.slice(1).map((c,i)=>c-crests[i]);
 assert(gaps.length>=3);// Lines bend a little along their length, so arrivals wander by under a second.
 for(const g of gaps)assert(Math.abs(g-T)<1,`${g} vs ${T}`);
 assert(Math.abs(gaps.reduce((a,b)=>a+b,0)/gaps.length-T)<.4);
});
test('bigger swell has a longer period and wider spacing between lines',()=>{
 const at=(height:number)=>{const w={...s,height};return {T:swellPeriod(w),L:swellTrainFrame(waveLifecycle(0,w).z,w,-100).spacing};};
 const small=at(1.5),mid=at(4),big=at(6);
 assert(small.T<19&&big.T>26,`${small.T} ${big.T}`);
 assert(small.T<mid.T&&mid.T<big.T);assert(small.L<mid.L&&mid.L<big.L);
});
test('a 4 m wave has clearly visible lines behind it: over a metre crest to trough',()=>{
 const f=swellTrainFrame(waveLifecycle(30,s).z,s,-100);let lo=Infinity,hi=-Infinity;
 for(let z=-450;z<-200;z+=1){const y=swellTrain(0,z,f);lo=Math.min(lo,y);hi=Math.max(hi,y);}
 assert(hi-lo>.8&&hi-lo<=swellHeight(s)+1e-9,String(hi-lo));
});
test('nothing near the ridden wave mesh, around the rider, or at the horizon',()=>{
 const f=swellTrainFrame(waveLifecycle(30,s).z,s,-100,{x:0,z:-300});
 for(let z=-106;z<=200;z+=2)assert.equal(swellTrain(20,z,f),0,'seam-free next to the wave mesh and shoreward of it');
 for(const [x,z] of [[0,-300],[6,-306],[-8,-296]])assert.equal(swellTrain(x,z,f),0,'rider floats on calm water');
 assert.equal(swellTrain(0,-850,f),0,'faded before the stretched horizon rows');
 assert.equal(swellTrain(0,-400,swellTrainFrame(waveLifecycle(30,s).z,s,-Infinity)),0,'no swell before the wave mesh is known');
});
test('the sea surface is continuous: no kinks at troughs or crests',()=>{
 const f=swellTrainFrame(waveLifecycle(30,s).z,s,-100);let worst=0;
 for(let z=-650;z<-120;z+=.25)worst=Math.max(worst,Math.abs(swellTrain(37,z,f)-swellTrain(37,z+.25,f)));
 assert(worst<.05,String(worst));
});
test('after the ridden wave stops, the lines keep rolling shoreward at its speed',()=>{
 const clock=createSwellClock(),speed=s.waveSpeed/3.6;
 let z=0;for(let n=0;n<=100;n++)z=clock.crestZ(20+n/10,s,.1);
 assert(Math.abs(z-waveLifecycle(30,s).z)<1e-6,'locked to the ridden wave while it runs');
 for(let n=0;n<50;n++)z=clock.crestZ(30,s,.1); // wave passed: its clock stops for 5 s
 assert(Math.abs(z-(waveLifecycle(30,s).z+5*speed))<1e-6,'carries on shoreward');
 const held=clock.crestZ(30,s,0);assert.equal(held,clock.crestZ(30,s,0),'paused holds still');
 assert(Math.abs(clock.crestZ(0,s,.1)-waveLifecycle(0,s).z)<1e-6,'a new wave re-locks the set to it');
});
test('after a blown takeoff the next line of the set arrives about one period behind the passed wave',()=>{
 const speed=s.waveSpeed/3.6,start=waveLifecycle(0,s).z,passed=15; // the missed wave has gone through the lineup
 const f=swellTrainFrame(passed,s,-100),eta=nextSetWaveEta(f,start,s);
 const T=swellPeriod(s),since=(passed-start)/speed; // the passed wave left the start this long ago
 assert(Math.abs(eta+since-T)<1e-6,'wave-to-wave gap is the set period');
 assert(eta>0&&eta<T);
 assert(nextSetWaveEta(swellTrainFrame(start+f.spacing,s,-100),start,s)<=1e-9,'here when the line reaches the start');
});
test('only a blown takeoff earns the next wave of the set, not a finished ride',()=>{
 assert(takeoffStuffed('missed','Wave passed',0));assert(takeoffStuffed('popup','Pearled',0));
 assert(takeoffStuffed('riding','Pearled',TAKEOFF_GRACE_SECONDS-.5),'wiped out on the drop');
 assert(!takeoffStuffed('riding','Wipeout',TAKEOFF_GRACE_SECONDS+5),'a real ride that ended');
 assert(!takeoffStuffed('paddling','',0),'still paddling, nothing failed');
});
test('a line makes way where a wave of the set stands up out of it, and only there',()=>{
 const f=swellTrainFrame(waveLifecycle(30,s).z,s,-100),line=f.crestZ-2*f.spacing,peak=(q:typeof f)=>{let hi=-Infinity;for(let z=line-20;z<=line+20;z+=.5)hi=Math.max(hi,swellTrain(0,z,q));return hi;};
 const other=(q:typeof f)=>{let hi=-Infinity;for(let z=line-f.spacing-20;z<=line-f.spacing+20;z+=.5)hi=Math.max(hi,swellTrain(0,z,q));return hi;};
 assert(peak(f)>.4,String(peak(f)));
 const gone={...f,quiet:[line,40,1]},half={...f,quiet:[line,40,.5]};
 assert(Math.abs(peak(gone))<1e-9,String(peak(gone)));
 assert(Math.abs(peak(half)-peak(f)/2)<.02,`${peak(half)} vs ${peak(f)}`);
 // The next line out is untouched.
 assert(Math.abs(other(gone)-other(f))<1e-9);
});
test("Snapper's set stacks down the point: lines 60-85 m apart, the next wave 9-13 s behind",()=>{
 for(const seed of [1,2,7])for(const height of [1.5,4,6]){const w={...s,height,profile:createBreakProfile('snapper',seed)},T=swellPeriod(w),L=swellTrainFrame(waveLifecycle(0,w).z,w,-100).spacing;
  assert(T>=9&&T<=13,String(T));assert(L>=60&&L<=85,String(L));}
});
