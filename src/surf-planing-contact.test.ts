import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Quaternion,Vector3} from 'three';
import {ridingDefaults} from './wave';
import {faceContact} from './surf-contact';
import {planingBoardContact} from './surf-planing-contact';
import {readFileSync} from 'node:fs';
test('grounded trim and either rail stay wet on curved faces without submerging the nose',t=>{
 // Pin the pre-wave-pacing peel (21 Sep: 10.5->5 m/s, 18->24 km/h): at the new pace this x=24,t=12 sample sits under the curling lip, not on an open face.
 const s={...ridingDefaults,speed:10.5,waveSpeed:18};
 let maxGap=-Infinity,minGap=Infinity,minNose=Infinity,worst='';
 for(const u of [.10,.14,.18,.22,.25])for(const bank of [-.65,0,.65])for(const heading of [-.5,0,.7])for(const pitch of [-.18,0,.18]){
 const c=faceContact(24,u,12,s),forward=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading)).normalize(),up=c.normal.clone().applyAxisAngle(forward,-bank),side=new Vector3().crossVectors(forward,up);
 const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,up,side)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),pitch));
 const before=q.toArray(),result=planingBoardContact(c,q,12,s,Math.abs(bank)/.65);
 assert.deepEqual(q.toArray(),before);assert.deepEqual(planingBoardContact(c,q,12,s,Math.abs(bank)/.65),result,'No accumulated sinking while paused');
 if(result.railGap>maxGap){maxGap=result.railGap;worst=JSON.stringify({u,bank,heading,pitch});}minGap=Math.min(minGap,result.railGap);minNose=Math.min(minNose,result.noseGap);
 }
 t.diagnostic(JSON.stringify({maxGap,minGap,minNose,worst}));assert(maxGap<.025,'Working rail cannot hover above the water');assert(minGap>-.08);assert(minNose>.001);
});
test('the game applies support to the rigid assembly and skips it for free flight',()=>{
 const source=readFileSync(new URL('./surfer-lab.ts',import.meta.url),'utf8');assert(source.includes('if(!air||!isAirborne(air)){'));assert(source.includes('position.fromArray(air.position)'));assert(source.includes('boardGroup.position.copy(position)'));assert(!source.includes('backsideRailLoad('));
});
