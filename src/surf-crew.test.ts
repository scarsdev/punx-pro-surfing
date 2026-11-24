import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CREW,createCrew} from './surf-crew';
import {CHANNEL_BOATS} from './channel-boats';

// A wave whose face rises toward +z's opposite: its back (u near 1) lies at negative z, out to sea.
const surface=(x:number,u:number)=>[x,Math.sin(u*Math.PI)*2,-u*30] as const;
const view=(over={})=>({dt:.05,riding:true,ski:true,riderX:50,riderU:.2,down:false,...over});

/** The ski shadowing him: up the line of him and out to sea of him (m), from where he rides at x 50, u .2. */
const shadowing=(ski:T.Object3D,x=50)=>{const r=surface(x,.2),d=Math.hypot(ski.position.x-r[0],ski.position.z-r[2]);
 return ski.position.x<x-CREW.ski.behind*.8&&ski.position.z<r[2]-CREW.ski.out*.8&&d<=Math.hypot(CREW.ski.behind,CREW.ski.out)+2;};
test('the drone flies in front of the face, ahead of him and well up; the ski shadows him out the back, close enough to be there when he falls',()=>{
 const crew=createCrew(new T.Group()),[drone,ski]=crew.group.children;
 crew.update(view(),surface);
 const rider=surface(50,.2);
 assert.ok(drone.position.x>rider[0],'ahead down the line');assert.ok(drone.position.y>rider[1]+CREW.drone.height*.8,'well up');
 assert.ok(drone.position.z>rider[2],'in front of the face (toward the shore)');
 assert.ok(shadowing(ski),'up the line of him and out the back, a couple of dozen metres off');
});

test('he goes down: the ski comes in to him; the next wave, it heads back out; no ride, no crew',()=>{
 const crew=createCrew(new T.Group()),ski=crew.group.children[1];
 crew.update(view(),surface);const out=ski.position.clone();
 for(let i=0;i<120;i++)crew.update(view({down:true}),surface);
 const rider=surface(50,.2);
 assert.ok(Math.abs(ski.position.x-rider[0])<1&&Math.abs(ski.position.z-rider[2])<CREW.ski.pickup+1,'alongside him');
 for(let i=0;i<200;i++)crew.update(view(),surface);
 assert.ok(Math.abs(ski.position.z-out.z)<1,'back out the back');
 crew.update(view({riding:false}),surface);assert.equal(crew.group.visible,false);
 crew.update(view({ski:false}),surface);assert.equal(ski.visible,false,'no ski in the pool');
});

test('it keeps up with him down the line, and is in to him a second or two after he falls',()=>{
 const crew=createCrew(new T.Group()),ski=crew.group.children[1];let x=50;
 crew.update(view(),surface);
 for(let i=0;i<200;i++){x+=15*.05;crew.update(view({riderX:x}),surface);}
 const r=surface(x,.2),off=Math.hypot(ski.position.x-r[0],ski.position.z-r[2]);
 assert.ok(off<=Math.hypot(CREW.ski.behind+15*CREW.ski.lag,CREW.ski.out)+2,`riding at 15 m/s, it stays ${off.toFixed(1)} m off`);
 let t=0;while(t<5&&Math.hypot(ski.position.x-r[0],ski.position.z-r[2])>CREW.yell.near){crew.update(view({riderX:x,down:true}),surface);t+=.05;}
 assert.ok(t<=2,`in near him ${t.toFixed(2)} s after he falls`);
});

test('a new wave starts the ski out the back, not racing back past him; it never runs faster than a real ski',()=>{
 const crew=createCrew(new T.Group()),ski=crew.group.children[1];
 // The last wave ended 250 m down the line; the next starts back up at 50 m.
 for(let i=0;i<40;i++)crew.update(view({riderX:300}),surface);
 const last=ski.position.clone();let fastest=0;
 for(let i=0;i<40;i++){crew.update(view(),surface);fastest=Math.max(fastest,ski.position.distanceTo(last)/.05);last.copy(ski.position);}
 assert.ok(fastest<=CREW.ski.top+.5&&fastest>CREW.ski.top*.9,`held to a real ski's pace (${fastest.toFixed(1)} m/s)`);
 crew.reset();crew.update(view(),surface);
 assert.ok(shadowing(ski),'the new wave: out the back behind him at once');
});

test('the lifeguard yells once the ski is in near him, never over his own line, a few times at most',()=>{
 const crew=createCrew(new T.Group()),ski=crew.group.children[1],at:number[]=[],rider=surface(50,.2);
 crew.update(view(),surface);
 // Each line plays 3 s (main.ts: his voice still going).
 let talkingTill=-1;
 for(let i=1;i<=600;i++){const t=i*.05;
  if(crew.update(view({down:true,talking:t<talkingTill}),surface)){at.push(t);talkingTill=t+3;
   if(at.length===1)assert.ok(Math.hypot(ski.position.x-rider[0],ski.position.z-rider[2])<=CREW.yell.near+.5||t>=CREW.yell.late-.06,'his first only once he is in close (or a little later at most)');}}
 assert.equal(at.length,CREW.yell.most);
 assert.ok(at[0]>=CREW.yell.delay-.06&&at[0]<=CREW.yell.late+.06,'soon after he falls');
 for(let i=1;i<at.length;i++)assert.ok(at[i]-at[i-1]>=3+CREW.yell.gap[0]-.06&&at[i]-at[i-1]<=3+CREW.yell.gap[1]+.06,'each line played out, then a breath');
 assert.equal(crew.update(view(),surface),false,'back up: quiet');
 let again=0;for(let i=0;i<100;i++)if(crew.update(view({down:true}),surface))again++;
 assert.ok(again>=1,'the next wipeout, he yells again');
 crew.reset();assert.equal(crew.update(view({down:true,dt:0}),surface),false,'not while the game is stopped');
});

test('a new wave starting under his line: the ski rides along beside him till he is done, then heads out the back',()=>{
 const crew=createCrew(new T.Group()),ski=crew.group.children[1];
 for(let i=0;i<120;i++)crew.update(view({down:true}),surface);
 crew.reset();crew.update(view({talking:true}),surface);
 const rider=surface(50,.2),near=()=>Math.hypot(ski.position.x-rider[0],ski.position.z-rider[2]);
 assert.ok(near()<=Math.hypot(CREW.ski.along.behind,CREW.ski.along.out)+1,`beside him, not out the back (${near().toFixed(1)} m)`);
 for(let i=0;i<60;i++)crew.update(view({talking:true}),surface);
 assert.ok(near()<=Math.hypot(CREW.ski.along.behind,CREW.ski.along.out)+1,'stays with him while he talks');
 assert.equal(crew.update(view({talking:true}),surface),false,'no new line while he is up');
 for(let i=0;i<300;i++)crew.update(view(),surface);
 assert.ok(shadowing(ski),'done: back out the back');
});

test('paddling for the next wave, the ski rides along by where he is drawn, not where the wave puts him',()=>{
 const crew=createCrew(new T.Group()),ski=crew.group.children[1],at={x:80,y:0,z:40};
 crew.update(view({talking:true,riderAt:at}),surface);
 assert.ok(Math.hypot(ski.position.x-at.x,ski.position.z-at.z)<=Math.hypot(CREW.ski.along.behind,CREW.ski.along.out)+.5,'beside him');
});

test('some waves the lifeguard rides up alongside him and heckles him as he rides (the user, Nov 15 2026), then drops back',()=>{
 const crew=createCrew(new T.Group()),ski=crew.group.children[1];
 crew.reset('snapper',()=>0);assert.deepEqual([crew.heckle.will,crew.heckle.after,crew.heckle.lines],[true,CREW.heckle.after[0],2]);
 crew.update(view({up:true}),surface);
 let x=50,talkingTill=-1;const at:number[]=[];
 for(let i=1;i<=400;i++){const t=i*.05,talking=t<talkingTill;x+=12*.05;
  if(crew.update(view({riderX:x,up:true,talking}),surface)){assert.ok(!talking,'never over his own line');at.push(t);talkingTill=t+3;}
  const r=surface(x,.2),off=Math.hypot(ski.position.x-r[0],ski.position.z-r[2]);
  if(t<talkingTill&&t>talkingTill-3)assert.ok(off<=CREW.heckle.near+1,`riding along with him at 12 m/s while he talks (${off.toFixed(1)} m at ${t.toFixed(2)} s)`);
  if(t<talkingTill&&t>talkingTill-3)assert.ok(ski.position.z<r[2],'out the back of him, over the lip, not in front of him on the face');
 }
 assert.equal(at.length,2,'his two lines');
 assert.ok(at[0]>=CREW.heckle.after[0]-.06&&at[0]<=CREW.heckle.after[0]+CREW.heckle.late+.06,`the first ${at[0].toFixed(2)} s into the ride, once the ski's in`);
 assert.ok(at[1]-at[0]>=3+CREW.heckle.gap[0]-.06&&at[1]-at[0]<=3+CREW.heckle.gap[1]+.06,'the second once the first has played out');
 for(let i=0;i<300;i++)crew.update(view({riderX:x,up:true}),surface);
 assert.ok(shadowing(ski,x),'said his piece: back out the back');
});

test('the heckle: rolled per wave (Snapper more often), never begun in the tube or over the girl, never while he is not up',()=>{
 const crew=createCrew(new T.Group());
 crew.reset('snapper',()=>.5);assert.equal(crew.heckle.will,true,'Snapper: more than half the waves');
 crew.reset('pipeline',()=>.5);assert.equal(crew.heckle.will,false,'elsewhere: about 1 in 3');
 let said=0;for(let i=0;i<400;i++)if(crew.update(view({up:true}),surface))said++;
 assert.equal(said,0,'no heckle rolled: quiet');
 for(const quiet of [{tube:true},{hush:true},{up:false}]){
  crew.reset('snapper',()=>0);said=0;
  for(let i=0;i<200;i++)if(crew.update(view({up:true,...quiet}),surface))said++;
  assert.equal(said,0,`quiet while ${JSON.stringify(quiet)}`);
  if(quiet.up===false)continue;
  for(let i=0;i<120&&!said;i++)if(crew.update(view({up:true}),surface))said++;
  assert.equal(said,1,`then he has his say (${JSON.stringify(quiet)})`);
 }
});

test('the channel boats sit out to sea and past the end of the ride, at Teahupoo and Cloudbreak',()=>{
 for(const id of ['teahupoo','cloudbreak'] as const){
  const boats=CHANNEL_BOATS[id]!;assert.ok(boats.length>=4,`${id}: a few`);
  for(const b of boats){assert.ok(b.v<-15,`${id}: seaward of the reef`);assert.ok(b.dx>0,`${id}: past the end of the ride, out of the way`);}
  assert.ok(boats.some(b=>/luxury-yacht/.test(b.file))&&boats.some(b=>/yacht\.glb/.test(b.file)),`${id}: yachts and powerboats`);
 }
});
