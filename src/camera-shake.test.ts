import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cameraShake,CAMERA_SHAKE} from './camera-shake';
test('camera shake is small, smooth and always moving',()=>{
 let peak=0,step=0,prev=cameraShake(0);const seen=new Set<string>();
 for(let t=0;t<60;t+=1/60){const s=cameraShake(t);peak=Math.max(peak,...s.map(Math.abs));step=Math.max(step,...s.map((v,i)=>Math.abs(v-prev[i])));prev=s;seen.add(s[0].toFixed(5));}
 assert(peak<=CAMERA_SHAKE*1.01&&peak>CAMERA_SHAKE*.5,'about 0.2 deg at most');
 assert(step<CAMERA_SHAKE*.15,'no jerks between frames');assert(seen.size>500);
});
