import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FACEPLANT,faceplantPose,faceplantReach,SHORE_RUN,shoreRunHeading} from './beach-faceplant';

test('fins in the sand: he buckles, dives on over the nose, lands face first and skids to a stop lying there',()=>{
 const start=faceplantPose(0);
 assert.equal(start.forward,0);assert.equal(start.clip,FACEPLANT.clip.stand);assert.equal(start.down,0);assert.equal(start.landed,false);
 const hit=FACEPLANT.buckle+FACEPLANT.fly;
 assert.equal(faceplantPose(hit-.01).landed,false,'still in the air');
 assert.equal(faceplantPose(hit).landed,true,'on the sand');
 const mid=faceplantPose(FACEPLANT.buckle+FACEPLANT.fly/2);
 assert.ok(mid.lift>.25&&mid.pitch>.3,`a hop and a head-down dive (${mid.lift.toFixed(2)} m, ${mid.pitch.toFixed(2)} rad)`);
 const lying=faceplantPose(5);
 assert.ok(Math.abs(lying.forward-(FACEPLANT.reach+FACEPLANT.slide))<.01,`comes to rest ${lying.forward.toFixed(2)} m on`);
 assert.equal(lying.down,1);assert.equal(lying.lift,0);assert.equal(lying.pitch,FACEPLANT.slump,'face in the sand');assert.equal(lying.clip,FACEPLANT.clip.lie);
});

test('the fall never jumps or slides back',()=>{
 let previous=faceplantPose(0);
 for(let t=1/120;t<3;t+=1/120){
  const p=faceplantPose(t);
  assert.ok(p.forward>=previous.forward-1e-9,`t=${t.toFixed(3)}: forward ${previous.forward.toFixed(3)} → ${p.forward.toFixed(3)}`);
  assert.ok(Math.abs(p.forward-previous.forward)<.06&&Math.abs(p.lift-previous.lift)<.03&&Math.abs(p.pitch-previous.pitch)<.04,`t=${t.toFixed(3)}: smooth`);
  assert.ok(p.clip<=previous.clip+1e-9&&previous.clip-p.clip<.03,`t=${t.toFixed(3)}: the clip runs backwards smoothly (${previous.clip.toFixed(3)} → ${p.clip.toFixed(3)})`);
  previous=p;
 }
});

test('at full pace he flies and skids further (arcade), up to twice as far',()=>{
 const slow=faceplantPose(5,3).forward,pace=faceplantPose(5,FACEPLANT.pace).forward,fast=faceplantPose(5,12).forward,flat=faceplantPose(5,30).forward;
 assert.equal(slow,pace,'never shorter than at his pace');
 assert.ok(Math.abs(fast-2*pace)<.01&&Math.abs(flat-fast)<.01,`${pace.toFixed(2)} → ${fast.toFixed(2)} m, capped`);
 assert.ok(Math.abs(faceplantReach(12)-fast)<.01,'faceplantReach is where he comes to rest');
 for(let t=1/120,previous=faceplantPose(0,12);t<3;t+=1/120){const p=faceplantPose(t,12);assert.ok(p.forward>=previous.forward-1e-9&&p.forward-previous.forward<.12,`t=${t.toFixed(3)}`);previous=p;}
});

test('riding in to the sand he angles in, never turned straight in',()=>{
 const straightIn=-Math.PI/2,off=(h:number)=>Math.abs(Math.atan2(Math.sin(h-straightIn),Math.cos(h-straightIn)));
 // Riding down the line (along the crest), either way: he turns in until SHORE_RUN.angle off straight in, no further.
 for(const start of [0,Math.PI,-Math.PI/2+.3]){
  const end=shoreRunHeading(start,straightIn,5);
  assert.ok(off(end)<=SHORE_RUN.angle+1e-9,`from ${start.toFixed(2)}: ${off(end).toFixed(2)} rad off straight in`);
  assert.ok(off(end)>=Math.min(off(start),SHORE_RUN.angle)-1e-9,'keeps his angle where he had one');
  assert.equal(shoreRunHeading(start,straightIn,0),start,'from his own heading');
 }
});
