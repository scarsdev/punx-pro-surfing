import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {setRidePace} from './ride-pace';
import {createSurfScoring} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4;
function climb(pace:'tight'|'classic',rail:number,heading=1.2){
 setRidePace(pace);
 const m=startDynamicRide(t,s),scoring=createSurfScoring();Object.assign(m,{u:.19,heading,course:heading,speed:13,velocityAlong:13*Math.cos(heading),velocityAcross:13*Math.sin(heading)});
 let snapped=false,snapTime=0,landedAcross=NaN,landedSpeed=NaN,names:string[]=[];
 for(let i=1;i<=180&&!m.reason;i++){stepDynamicRide(m,rail,1/120,t+m.age,s);if(m.tailFlair.mode==='snap'&&m.tailFlair.phase!=='idle'){if(!snapped)snapTime=m.age;snapped=true;}
  if(snapped&&m.tailFlair.phase==='landed'&&Number.isNaN(landedAcross)){landedAcross=m.velocityAcross;landedSpeed=m.speed;}
  for(const e of scoring.step(m,1/120,1))names.push(e.name);}
 setRidePace('classic');return {m,snapped,snapTime,names,landedAcross,landedSpeed};
}
test('tight pace: arriving at the lip steep and steering snaps round and back down the face',()=>{
 // Steering into the top turn there is now the snap to tail release (frontside)
 // or the reo (backside), 5 Oct; steering on into the face is still this snap.
 for(const rail of [1]){
  const r=climb('tight',rail);
  assert(r.snapped,`rail ${rail}`);assert.equal(r.m.reason,'');
  assert(r.landedAcross<0,'re-enters heading back down the face');
  assert(r.landedSpeed>11,'keeps its speed');assert(r.names.includes('Vertical snap'),JSON.stringify(r.names));
 }
});
test('no snap in the classic pace, or on a shallow approach',()=>{
 assert.equal(climb('classic',1).snapped,false);
 assert.equal(climb('tight',0).snapped,false,'no steering, no snap');
});
