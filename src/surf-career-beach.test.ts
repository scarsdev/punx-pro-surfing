import test from 'node:test';
import assert from 'node:assert/strict';
import {ridingDefaults,resolveSessionWaveSettings} from './wave';
import {newCultureCareer} from './surf-career-progress';
import {resolveCareerSession,careerWaveRecipe,CAREER_BEACH_SHOULDER_OFFSET} from './surf-career-session';
import {startV4Ride} from './surf-line-demo';
import {startPaddleEntry,stepPaddleEntry,paddleLocalWaveState,takeoffBehindLip} from './surf-takeoff';
const session=resolveCareerSession(newCultureCareer());
for(const hz of [60,120])for(const crossShore of [undefined,.45])test(`Local beach catches on the shoulder with ${crossShore===undefined?'on-screen':'keyboard'} paddle at ${hz}Hz`,()=>{
 const s=resolveSessionWaveSettings(careerWaveRecipe(session));
 const origin=40/(s.waveSpeed/3.6)+29/s.speed,m=startV4Ride(origin,s);let t=startPaddleEntry(m,origin,s);m.x+=CAREER_BEACH_SHOULDER_OFFSET;
 let planted=false;
 for(let n=0;n<20*hz&&!m.reason&&m.takeoff?.phase!=='riding';n++){
  const e=m.takeoff!,local=paddleLocalWaveState(m.x,e.worldZ!,t,s),before=e.phase;
  stepPaddleEntry(m,1/hz,t,s,{effort:1,crossShore,rail:0,pop:local.catchable&&e.speed>2.3});
  if(before==='paddling'&&e.phase==='popup'){planted=true;assert.equal(takeoffBehindLip(m.x,t,s),false);}
  t+=1/hz;
 }
 assert.equal(m.reason,'');assert.equal(m.takeoff?.phase,'riding');assert.equal(planted,true);assert.ok(s.height<2.2);
});
