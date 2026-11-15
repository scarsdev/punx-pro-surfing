import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cameraShake,CAMERA_SHAKE,impactShakeScale,IMPACT_SHAKE_FOV} from './camera-shake';
test('camera shake is small, smooth and always moving',()=>{
 let peak=0,step=0,prev=cameraShake(0);const seen=new Set<string>();
 for(let t=0;t<60;t+=1/60){const s=cameraShake(t);peak=Math.max(peak,...s.map(Math.abs));step=Math.max(step,...s.map((v,i)=>Math.abs(v-prev[i])));prev=s;seen.add(s[0].toFixed(5));}
 assert(peak<=CAMERA_SHAKE*1.01&&peak>CAMERA_SHAKE*.5,'about 0.2 deg at most');
 assert(step<CAMERA_SHAKE*.15,'no jerks between frames');assert(seen.size>500);
});
test('an impact jolt moves the picture as much on a zoom lens as on a chase camera',()=>{
 // The share of the frame's height a jolt of `a` rad throws, through a view `fov` deg high.
 const share=(a:number,fov:number)=>Math.tan(a)/Math.tan(fov*Math.PI/360)/2;
 const jolt=.016*1.4;
 assert.equal(impactShakeScale(IMPACT_SHAKE_FOV),1);assert.equal(impactShakeScale(68),1);
 assert.ok(share(jolt,3)>.3,'the full jolt threw a third of the beach filmer\'s frame');
 for(const fov of [3,8,20,48])assert.ok(Math.abs(share(jolt*impactShakeScale(fov),fov)-share(jolt,IMPACT_SHAKE_FOV))<.003);
 assert.equal(impactShakeScale(NaN),1);assert.equal(impactShakeScale(0),1);
});
