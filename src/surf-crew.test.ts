import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CREW,createCrew} from './surf-crew';
import {CHANNEL_BOATS} from './channel-boats';

// A wave whose face rises toward +z's opposite: its back (u near 1) lies at negative z, out to sea.
const surface=(x:number,u:number)=>[x,Math.sin(u*Math.PI)*2,-u*30] as const;
const view=(over={})=>({dt:.05,riding:true,ski:true,riderX:50,riderU:.2,down:false,...over});

test('the drone flies in front of the face, ahead of him and well up; the ski waits out the back behind him',()=>{
 const crew=createCrew(new T.Group()),[drone,ski]=crew.group.children;
 crew.update(view(),surface);
 const rider=surface(50,.2);
 assert.ok(drone.position.x>rider[0],'ahead down the line');assert.ok(drone.position.y>rider[1]+CREW.drone.height*.8,'well up');
 assert.ok(drone.position.z>rider[2],'in front of the face (toward the shore)');
 assert.ok(ski.position.x<rider[0]-CREW.ski.behind*.8,'behind him up the line');assert.ok(ski.position.z<surface(50,.98)[2],'out the back');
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

test('the channel boats sit out to sea and past the end of the ride, at Teahupoo and Cloudbreak',()=>{
 for(const id of ['teahupoo','cloudbreak'] as const){
  const boats=CHANNEL_BOATS[id]!;assert.ok(boats.length>=4,`${id}: a few`);
  for(const b of boats){assert.ok(b.v<-15,`${id}: seaward of the reef`);assert.ok(b.dx>0,`${id}: past the end of the ride, out of the way`);}
  assert.ok(boats.some(b=>/luxury-yacht/.test(b.file))&&boats.some(b=>/yacht\.glb/.test(b.file)),`${id}: yachts and powerboats`);
 }
});
