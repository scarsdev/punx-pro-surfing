import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile} from './break-profile';
import {barrelDimensions,localWaveSettings,peelPosition,ridingDefaults,waveLifecycle,type WaveSettings} from './wave';
import {IMPACT_WALL,createImpactWall,wallStrike} from './impact-wall';

const ride=()=>{
 const s={...ridingDefaults,height:5,profile:createBreakProfile('beran',1)} as WaveSettings;
 let t=0;while(waveLifecycle(t,s).breaking<.999)t+=.1;t+=9;
 return {s,t,p:peelPosition(waveLifecycle(t,s).peelTime,s)};
};

test('the lip strikes where it lands behind the curl, not on the unbroken shoulder ahead',()=>{
 const {s,t,p}=ride(),contact=barrelDimensions(s,p).contact;
 assert.ok(wallStrike(p-contact-2,t,s)>.5,'at the landing line');
 assert.equal(wallStrike(p+40,t,s),0,'not ahead of the curl');
});

test('explosion B stands as a continuous white wall from the strike back down the broken section, taller than the wave, with jets at the strike (the user\'s clips)',()=>{
 const {s,t,p}=ride(),contact=barrelDimensions(s,p).contact,wall=createImpactWall();
 wall.update(t,s,[0,0]);
 const pos=wall.mesh.geometry.attributes.position.array as Float32Array,data=wall.mesh.geometry.attributes.wallData.array as Float32Array;
 const behind:number[]=[];let top=0,jets=0;
 for(let i=0;i<IMPACT_WALL.billows+IMPACT_WALL.jets;i++){
  const o=i*4,x=pos[o*3],y=pos[o*3+1],half=data[o*4+1],alpha=data[o*4+2];if(alpha<.3)continue;
  if(i>=IMPACT_WALL.billows){if(p-x<contact+12)jets++;continue;}
  behind.push(p-x);
  if(p-x<contact+25)top=Math.max(top,(y+half)/localWaveSettings(s,x).height);
 }
 behind.sort((a,b)=>a-b);
 assert.ok(behind[0]<contact+6,`it starts at the strike: ${behind[0].toFixed(1)} m behind the curl`);
 let reach=behind[0];for(const b of behind){if(b-reach>8)break;reach=b;}
 assert.ok(reach-behind[0]>50,`unbroken for ${(reach-behind[0]).toFixed(0)} m back`);
 assert.ok(top>1.2,`its top near the curl: ${top.toFixed(2)} wave heights`);
 assert.ok(jets>=5,`jets at the strike: ${jets}`);
 // The same moment draws the same wall (scrubbing, replays).
 const again=createImpactWall();again.update(t,s,[0,0]);
 assert.deepEqual(again.mesh.geometry.attributes.position.array,pos);
});
