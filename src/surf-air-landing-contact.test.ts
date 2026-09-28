import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {ridingDefaults} from './wave';
import {createBreakProfile} from './break-profile';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {airSequenceDemoInput} from './surf-air-sequence-demo';
import {createSurferLab} from './surfer-lab';
import {projectToFace} from './surf-contact';
import {boardDeck} from './surf-board';

test('J-Bay backflip keeps the deck on the water throughout assisted landing and ride-out',t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'document');
 // The 28 Sep wake-rail-exit rail curls load their atlas through THREE.TextureLoader whenever a document exists, so the stub needs an <img>.
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElementNS:()=>({style:{},addEventListener(){},removeEventListener(){}}),createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillStyle:''})})}});
 const lab=createSurferLab();
 try{
  const s={...ridingDefaults,height:3,profile:createBreakProfile('jbay',1,700,0)},setup=superAirPracticeSetup(s)!,m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.superAirReady=true;
  lab.visual='procedural';lab.enabled=true;const board=lab.root.children[0];let landed=-1,minGap=Infinity,samples=0;
  for(let i=0;i<6*120&&!m.reason;i++){
   const input=airSequenceDemoInput({specials:[{id:'backflip',turns:1}]},m.aerial);
   stepDynamicRide(m,0,1/120,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),carryAssist:true,...input},{stall:0,armDrag:0});
   if(m.aerial.phase==='landing'&&landed<0)landed=m.age;
   if(landed>=0){
    lab.update(setup.time+m.age,s,6,.2,0,false,m);samples++;
    for(const x of [-.45,0,.45]){
     const pt=new Vector3(x,boardDeck(x),0).applyQuaternion(board.quaternion).add(board.position),water=projectToFace(pt,m.u,setup.time+m.age,s);
     const gap=pt.sub(water.position).dot(water.normal);minGap=Math.min(minGap,gap);
     assert.ok(gap>-.012,`deck submerged at +${(m.age-landed).toFixed(3)}s / x=${x}: ${gap}`);
    }
    assert.equal(m.aerial.pierceContact,false,'open-face landing has no lip tear');
    if(m.age-landed>.95)break;
   }
  }
  assert.equal(m.reason,'');assert.equal(m.aerial.landings,1);assert.ok(samples>100,'check contact and the whole recovery, not a single frame');
  t.diagnostic(JSON.stringify({samples,minDeckGap:minGap}));
 }finally{lab.dispose();if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');}
});
