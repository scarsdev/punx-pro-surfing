import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Quaternion,Vector3} from 'three';
import {BOARD,RIDER_STANCE,boardBottom,boardWidth} from './surf-board';
import {faceContact,projectToFace} from './surf-contact';
import {ridingDefaults} from './wave';
import {createBreakProfile} from './break-profile';
import {backsideRailLoad,boardContactLift,boardContactOrientation} from './surf-board-contact';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {authoredRideOrientation} from './surf-authored-frame';
import {startDynamicRide,stepDynamicRide,dynamicDemoInput} from './surf-dynamics';
import {startV4Ride,createSurfLineDemo} from './surf-line-demo';
import {surferStanceSign} from './surfer-stance';

const time=12,s={...ridingDefaults,profile:createBreakProfile('cloudbreak',1,360,0)};
const station=RIDER_STANCE.rearX*.6+RIDER_STANCE.frontX*.4;
const width=boardWidth((station-BOARD.tail)/BOARD.length);
const heel=new Vector3(station,boardBottom(station,-width),-width);
const nose=new Vector3(BOARD.nose-.035,boardBottom(BOARD.nose-.035),0);
const opposite=new Vector3(station,boardBottom(station,width),width);
function fixture(u=.145,bank=.65){
 const c=faceContact(24,u,time,s),forward=c.along.clone().multiplyScalar(Math.cos(.4)).addScaledVector(c.across,Math.sin(.4));
 const up=c.normal.clone().applyAxisAngle(forward,-bank),side=new Vector3().crossVectors(forward,up);
 const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,up,side));
 const gap=(local:Vector3,lift:number)=>{
  const p=local.clone().applyQuaternion(q).add(c.position).addScaledVector(c.normal,lift);
  const water=projectToFace(p,u,time,s);return p.sub(water.position).dot(water.normal);
 };
 return {c,q,gap};
}
test('loaded backside rail enters the actual curved face; nose and opposite rail stay clear',t=>{
 const f=fixture(),old=boardContactLift(f.c,f.q,time,s,0),lift=boardContactLift(f.c,f.q,time,s,1);
 t.diagnostic(JSON.stringify({oldHeel:f.gap(heel,old),heel:f.gap(heel,lift),nose:f.gap(nose,lift),opposite:f.gap(opposite,lift),drop:old-lift}));
 assert.ok(f.gap(heel,old)>.025,'baseline reproduces the air gap');
 assert.ok(f.gap(heel,lift)<-.045,'loaded rail must bite below the water, not float just above it');
 assert.ok(f.gap(heel,lift)>-.13,'bounded immersion, not a submerged whole board');
 assert.ok(f.gap(nose,lift)>=.008,'rockered nose stays clear');
 assert.ok(f.gap(opposite,lift)>.08,'outside rail remains above water');
});
test('release blends continuously back to unchanged trim/crest clearance and is repeatable when paused',()=>{
 const f=fixture(),forward=new Vector3(1,0,0).applyQuaternion(f.q),side=new Vector3(0,0,1).applyQuaternion(f.q);
 const expected=.04+Math.abs(f.c.normal.dot(forward))*BOARD.length*.45+Math.abs(f.c.normal.dot(side))*BOARD.width*.5;
 assert.equal(boardContactLift(f.c,f.q,time,s,0),expected);
 let previous=expected;
 for(let i=0;i<=100;i++){
  const next=boardContactLift(f.c,f.q,time,s,i/100);
  assert.ok(next<=previous+1e-9);assert.ok(Math.abs(next-previous)<.004);previous=next;
  assert.equal(next,boardContactLift(f.c,f.q,time,s,i/100),'no accumulated sinking on repeated render');
 }
});
test('load is backside-only, fades with bank and near the crest, and never applies in air',()=>{
 assert.equal(backsideRailLoad(.65,.145,1),1);
 assert.equal(backsideRailLoad(.65,.145,-1),0);
 assert.equal(backsideRailLoad(-.65,.145,1),0);
 assert.equal(backsideRailLoad(0,.145,1),0);
 assert.equal(backsideRailLoad(.65,.145,1,false),0);
 assert.equal(backsideRailLoad(.65,.236,1),0);
 assert.ok(backsideRailLoad(.2,.145,1)>0&&backsideRailLoad(.2,.145,1)<1);
 assert.ok(backsideRailLoad(.65,.225,1)>0&&backsideRailLoad(.65,.225,1)<1);
 for(const handedness of [1,-1])for(const stance of ['natural','goofy'] as const){
  const sign=surferStanceSign(stance,handedness);
  assert.equal(backsideRailLoad(.65,.145,sign),sign===1?1:0);
 }
});

test('loaded nose-down correction preserves the rail bank and tangent heading; inactive attitudes are exact',()=>{
 const {c,q}=fixture();
 const pitchAxis=new Vector3(1,0,0).applyQuaternion(q).cross(c.normal).normalize();
 const down=q.clone().premultiply(new Quaternion().setFromAxisAngle(pitchAxis,-.18));
 const direction=(q:Quaternion,x:number,y:number,z:number)=>new Vector3(x,y,z).applyQuaternion(q);
 const heading=(q:Quaternion)=>{const v=direction(q,1,0,0);return v.addScaledVector(c.normal,-v.dot(c.normal)).normalize();};
 const bank=(q:Quaternion)=>Math.atan2(c.normal.dot(direction(q,0,0,1)),c.normal.dot(direction(q,0,1,0)));
 const fixed=boardContactOrientation(c,down,1);
 assert.ok(c.normal.dot(direction(down,1,0,0))<-.10,'exercise the source nose-down attitude');
 assert.ok(c.normal.dot(direction(fixed,1,0,0))>-.036,'fore/aft axis no longer spears the face');
 assert.ok(heading(down).distanceTo(heading(fixed))<1e-8,'same heading along the face');
 assert.ok(Math.abs(bank(down)-bank(fixed))<1e-8,'keep the engaged heel bank');
 assert.deepEqual(boardContactOrientation(c,down,0),down,'frontside, entry, crest and aerial gate are unchanged');
 assert.deepEqual(boardContactOrientation(c,q,1),q,'already-planing attitude needs no pitch change');
 assert.deepEqual(boardContactOrientation(c,down,1),fixed,'paused renders do not accumulate pitch');
});

test('actual live and V4 replay frames engage the rail through the bottom arc without changing body articulation',async t=>{
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const original=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 original.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 const bin=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bin.readUInt32LE(12);
 const pack=JSON.parse(bin.subarray(20,20+size).toString());pack.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');
 for(const j of [original,pack]){delete j.images;delete j.textures;j.materials=j.materials.map(()=>({}));}
 const loader=new GLTFLoader(),gltf=await loader.parseAsync(JSON.stringify(pack),'');
 const model=(await loader.parseAsync(JSON.stringify(original),'')).scene,rig=createHumanoidPopup(model);
 const animation=createV4Animation(model,gltf.animations),dt=1/120;
 try{for(const profile of ['cloudbreak','jbay'] as const)for(const authored of [false,true]){
  const settings={...ridingDefaults,profile:createBreakProfile(profile,1,360,0)},start=40/(settings.waveSpeed/3.6)+29/settings.speed;
  const m=authored?startV4Ride(start,settings):startDynamicRide(start,settings),demo=createSurfLineDemo();animation.reset();
  let wet=0,loaded=0,maxRail=-Infinity,minRail=Infinity,minNose=Infinity,maxLiftStep=0,maxOldStep=0,maxContactStep=0,previous:number|undefined,oldPrevious:number|undefined,previousLoad=0,worst='';
  for(let i=0;i<420;i++){
   const input=authored?demo.update(m,dt):dynamicDemoInput(m);
   stepDynamicRide(m,input.rail,dt,start+m.age,settings,input.crouch,input.foreAft,'power' in input?input.power as number:0);
   animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:m.grab,u:m.u,yawRate:m.yawRate,stanceSign:1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
   const c=faceContact(m.x,m.u,start+m.age,settings),f=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
   const up=c.normal.clone().applyAxisAngle(f,-m.bank);
   const q=authored?authoredRideOrientation(f,c.normal,animation.boardTilt):new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(f,up,new Vector3().crossVectors(f,up)));
   const beforeQ=q.clone(),beforeP=c.position.clone(),pose=[...rig.rests.values()].map(r=>r.bone.quaternion.toArray());
   const load=backsideRailLoad(m.bank,m.u,1,m.aerial.phase==='grounded');
   const contactQ=boardContactOrientation(c,q,load),lift=boardContactLift(c,contactQ,start+m.age,settings,load);
   const old=boardContactLift(c,q,start+m.age,settings,0);
   if(oldPrevious!==undefined)maxOldStep=Math.max(maxOldStep,Math.abs(old-oldPrevious));oldPrevious=old;
   if(previous!==undefined&&(load>0||previousLoad>0))maxContactStep=Math.max(maxContactStep,Math.abs(lift-previous));previousLoad=load;
   if(previous!==undefined&&Math.abs(lift-previous)>maxLiftStep){maxLiftStep=Math.abs(lift-previous);worst=`age ${m.age} / load ${load} / bank ${m.bank} / u ${m.u}`;}previous=lift;
   assert.deepEqual(q,beforeQ);assert.deepEqual(c.position,beforeP);assert.deepEqual([...rig.rests.values()].map(r=>r.bone.quaternion.toArray()),pose);
   if(load>.99&&c.normal.dot(new Vector3(0,0,1).applyQuaternion(q))>.22){
    const gap=(local:Vector3)=>{
     const p=local.clone().applyQuaternion(contactQ).add(c.position).addScaledVector(c.normal,lift),water=projectToFace(p,c.u,start+m.age,settings);
     return p.sub(water.position).dot(water.normal);
    };
    const rail=gap(heel);loaded++;if(rail<-.025)wet++;
    minRail=Math.min(minRail,rail);maxRail=Math.max(maxRail,rail);minNose=Math.min(minNose,gap(nose));
   }
  }
  t.diagnostic(JSON.stringify({profile,authored,loaded,wet,minRail,maxRail,minNose,maxLiftStep,maxOldStep,maxContactStep,worst}));
  assert.ok(loaded>30,'exercise a sustained real bottom turn');
  assert.equal(wet,loaded,'every fully loaded heel sample is wet');
  assert.ok(minRail>-.13,'working rail immersion stays bounded');
  assert.ok(minNose>.008,'nose does not spear the face');
  // The .035 cap applies to frames where contact is engaged: since wave sections may only strengthen the tube (wave.ts localSection),
  // J-Bay's authored crest tilt already steps ~.0354 with load 0 (unchanged by contact), which the relative bound still covers.
  assert.ok(maxContactStep<.035&&maxLiftStep<maxOldStep+.005,'contact must not add a pop to the existing board tilt transition');
 }}finally{animation.dispose();rig.dispose();}
});
