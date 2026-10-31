import {test} from 'node:test';
import assert from 'node:assert/strict';
import {breakFinishProgress,breakPosition,createBreakProfile,sampleBreak,TEAHUPOO_PASS} from './break-profile';
import {createPullOffTaps,pullOffCrest,pullOffOffered,samplePullOff,waveTop,PULL_OFF} from './pull-off';
import {createBarrelState,pullOutOfTube} from './surf-barrel';
import {peelPosition,ridingDefaults,sampleTravellingWave,waveLifecycle} from './wave';

test('✕ three times fast pulls off where it\'s offered (user: "Maybe surfer hits X 3x fast to pull off")',()=>{
 const taps=createPullOffTaps();let t=0;
 const tap=(offered=true)=>{const a=taps.step(true,t,offered);t+=.08;const b=taps.step(false,t,offered);t+=.12;return a||b;};
 assert.ok(!tap()&&!tap()&&tap(),'the third tap pulls off');
 assert.ok(!tap()&&!tap(),'and starts over');t+=PULL_OFF.within;
 assert.ok(!tap(),'taps further apart don\'t add up');t+=PULL_OFF.within;assert.ok(!tap()&&!tap(false)&&!tap(),'nor where it isn\'t offered');
 // (Held down, it's one tap.)
 taps.reset();assert.ok(!taps.step(true,10,true)&&!taps.step(true,10.1,true)&&!taps.step(true,10.2,true),'held is one tap');
});

test('the pull-off is offered for the last 5 s before the ride\'s end, and at Teahupoʻo all through its pass, where its barrel slows right down (user: "the last 5 seconds before the game auto straightens the users line ... make the barrel slow right down")',()=>{
 const pipe=createBreakProfile('pipeline',1,undefined,0),end=breakPosition(pipe,breakFinishProgress(pipe));
 assert.ok(pullOffOffered(pipe,end-40,10)&&!pullOffOffered(pipe,end-60,10),'5 s at 10 m/s');
 assert.ok(pullOffOffered(pipe,end+5,0),'past it, the wave backing off');
 const t=createBreakProfile('teahupoo',1,undefined,0),pass=breakPosition(t,TEAHUPOO_PASS.from);
 assert.ok(!pullOffOffered(t,pass-80,5)&&pullOffOffered(t,pass+1,0),'Teahupoʻo: from its pass');
 // Its curl slows into the pass to `slow` of its pace.
 const at=(q:number)=>sampleBreak(t,q).pace;
 assert.ok(at(TEAHUPOO_PASS.to+.05)<at(TEAHUPOO_PASS.from-.01)*.6,`slowed (${at(TEAHUPOO_PASS.from-.01).toFixed(2)} → ${at(TEAHUPOO_PASS.to+.05).toFixed(2)})`);
 const s={...ridingDefaults,profile:t},peel=(time:number)=>peelPosition(waveLifecycle(time,s).peelTime,s);
 let a=0;while(peel(a)<pass-30)a+=.05;let b=a;while(peel(b)<pass-20)b+=.05;let c=a;while(peel(c)<pass+40)c+=.05;let d=c;while(peel(d)<pass+50)d+=.05;
 assert.ok(d-c>(b-a)*1.6,`the curl crawls through the pass (10 m in ${(b-a).toFixed(1)} s before it, ${(d-c).toFixed(1)} s in it)`);
});

test('pulling off turns him straight up the face and launches him off its top, the board kicked away tumbling below him, and he drops out the back (user: "pull off the back of the wave"; Medina\'s exit at Teahupoʻo, the user\'s clip)',()=>{
 for(const id of ['teahupoo','pipeline'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id,1,undefined,0)},x=breakPosition(s.profile,1)-8;
  let time=0;while(peelPosition(waveLifecycle(time,s).peelTime,s)<x-10)time+=.05;
  const start={x,u:.2,crest:pullOffCrest(x,.2,time,s),speed:9,heading:0};
  assert.ok(start.crest>.2,`${id}: the top of the face is above him`);
  const at=(age:number)=>samplePullOff(start,age,time+age,s),c=PULL_OFF;
  const top=at(c.climb);
  assert.ok(top.position[1]>at(0).position[1]+1.5&&!top.board,`${id}: up the face on his board (${at(0).position[1].toFixed(1)} → ${top.position[1].toFixed(1)} m)`);
  assert.ok(Math.abs(top.pitch-c.climbPitch)<1e-6&&at(c.climb/2).pitch>0,`${id}: nose up the face`);
  assert.ok(Math.sin(at(c.turn).heading)>.9,`${id}: turned straight up it, out to sea`);
  const off=at(c.climb+.01);assert.ok(Math.hypot(off.position[0]-top.position[0],off.position[1]-top.position[1],off.position[2]-top.position[2])<.3,`${id}: off the top from where he got to`);
  let peak=-Infinity,down=NaN;for(let a=c.climb;a<=c.out;a+=1/60){const p=at(a);peak=Math.max(peak,p.position[1]);if(p.down){down=a;break;}}
  assert.ok(peak>top.position[1]+2.5,`${id}: launched ${(peak-top.position[1]).toFixed(1)} m above the top of the face`);
  const air=at(c.climb+.6);assert.ok(air.board&&Math.hypot(...air.board.offset)>1&&air.board.flip>1&&air.claim>.5,`${id}: the board kicked away tumbling, his arms going up`);
  assert.ok(Number.isFinite(down)&&down-c.climb>.8,`${id}: down on the water out the back ${(down-c.climb).toFixed(2)} s after the launch`);
  const fell=at(down);assert.ok(fell.position[1]<=waveTop(fell.position[0],fell.position[2],time+down,s)+1e-6&&fell.position[2]<top.position[2],`${id}: out the back of the wave`);
  // (Its start is where he is: on the face at his u.)
  const here=sampleTravellingWave(x,.2,time,s);assert.ok(Math.hypot(at(0).position[0]-here[0],at(0).position[1]-here[1],at(0).position[2]-here[2])<1e-6);
 }
});

test('pulling out of the tube banks it as a clean exit',()=>{
 const b=createBarrelState();
 assert.equal(pullOutOfTube(b),false,'not in one');
 Object.assign(b,{inside:true,time:6,maxDepth:.6,exitWindow:.2,encounterId:3});
 assert.equal(pullOutOfTube(b),true);
 assert.ok(!b.inside&&b.completed===1&&b.lastExit?.id===3&&/^Pulled out!/.test(b.result),b.result);
 const quick=createBarrelState();Object.assign(quick,{inside:true,time:.5});pullOutOfTube(quick);
 assert.ok(!quick.inside&&quick.completed===0,'a quick cover isn\'t a barrel');
});
