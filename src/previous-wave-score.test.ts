import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPreviousWaveScore,SCORE_ARRIVAL_DELAY,SCORE_COUNT_SECONDS,SCORE_HOLD_SECONDS,SCORE_EXIT_SECONDS} from './previous-wave-score';

test('entire result stays hidden throughout whitewater and black/fade, then comes in during the next ride',()=>{
 const r=createPreviousWaveScore();r.start(7.63);
 assert.equal(r.sample().phase,'hidden');assert.equal(r.sample().value,null);
 r.step(30,true,false,false);r.step(4,false,true,false);
 assert.equal(r.sample().phase,'hidden');assert.equal(r.sample().value,null);
 r.step(0,false,false,false);assert.equal(r.sample().phase,'hidden','paused cut cannot reveal a result');
 r.step(SCORE_ARRIVAL_DELAY/2,false,false,false);assert.equal(r.sample().phase,'pending');assert.equal(r.sample().value,null);
 r.step(SCORE_ARRIVAL_DELAY/2+SCORE_COUNT_SECONDS/2,false,false,false);
 assert.equal(r.sample().phase,'revealing');assert(r.sample().value!>0&&r.sample().value!<7.63);
 r.step(SCORE_COUNT_SECONDS/2,false,false,false);assert.equal(r.sample().phase,'confirmed');assert.equal(r.sample().value,7.63);
 r.step(SCORE_HOLD_SECONDS,false,false,false);assert.equal(r.sample().opacity,1);
 r.step(SCORE_EXIT_SECONDS/2,false,false,false);assert(Math.abs(r.sample().opacity-.5)<1e-10);
 r.step(SCORE_EXIT_SECONDS,false,false,false);assert.equal(r.sample().phase,'hidden');
});
test('reveal is monotonic, exact and frame-rate independent for zero, ordinary and perfect wave scores',()=>{
 for(const score of [0,4.27,7.63,10])for(const hz of [30,60,120]){
  const r=createPreviousWaveScore();r.start(score);let previous=0;
  for(let i=0;i<hz*5;i++){
   r.step(1/hz,false,false,false);const current=r.sample().value;
   if(current!==null){assert(current>=previous&&current<=score);previous=current;}
  }
  assert.equal(r.sample().phase,'confirmed');assert.equal(r.sample().value,score);
 }
});
test('pause freezes the reveal and new rides, reset and post-heat reports cannot leak an old result',()=>{
 const r=createPreviousWaveScore();r.start(8.1);r.step(2,false,false,false);const frozen=r.sample();
 for(const dt of [0,-1,NaN,Infinity])r.step(dt,false,false,false);assert.deepEqual(r.sample(),frozen);
 r.start(3.4);assert.equal(r.sample().phase,'hidden');assert.equal(r.sample().value,null);
 r.reset();r.step(5,false,false,false);assert.equal(r.sample().phase,'hidden');
 r.start(9);r.step(1,false,false,true);r.step(10,false,false,false);assert.equal(r.sample().phase,'hidden');
});

test('judge announcement is available once, as the next-wave score starts counting in',()=>{
 const r=createPreviousWaveScore();
 for(const score of [0,7.63,10]){
  r.start(score);assert.equal(r.takeAnnouncement(),null);
  r.step(20,true,false,false);r.step(1,false,true,false);assert.equal(r.takeAnnouncement(),null);
  r.step(SCORE_ARRIVAL_DELAY-.01,false,false,false);assert.equal(r.takeAnnouncement(),null);
  r.step(.02,false,false,false);assert.equal(r.sample().phase,'revealing');assert.equal(r.takeAnnouncement(),score);
  for(let i=0;i<120;i++){r.step(1/60,false,false,false);assert.equal(r.takeAnnouncement(),null);}
 }
 r.start(4);r.reset();r.step(5,false,false,false);assert.equal(r.takeAnnouncement(),null);
 r.start(8);r.step(5,false,false,true);assert.equal(r.takeAnnouncement(),null,'the final heat report owns its own announcement');
});

test('a started score stays unsettled through the carry and count-up, then settles',()=>{
 const s=createPreviousWaveScore();assert.equal(s.settled,true);
 s.start(6.5);assert.equal(s.settled,false);
 s.step(5,true,false,false);assert.equal(s.settled,false,'still carrying');
 s.step(SCORE_ARRIVAL_DELAY+SCORE_COUNT_SECONDS-.1,false,false,false);assert.equal(s.settled,false,'counting up');
 s.step(.2,false,false,false);assert.equal(s.settled,true);
 s.start(3);s.reset();assert.equal(s.settled,true);
});
