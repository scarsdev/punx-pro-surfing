import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Matrix4} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {stanceRideInput} from './surfer-stance';
import {faceContact} from './surf-contact';
import {nearestWater} from './surf-water-contact';
import {defaults,peelPosition,waveLifecycle} from './wave';

test('rear palm reaches actual wall on small and large faces with planted feet in both stances',async()=>{
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 for(const b of json.buffers)b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64');
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 const gltf=await new GLTFLoader().parseAsync(JSON.stringify(json),'');
 const rig=createHumanoidPopup(gltf.scene),ride=createHumanoidRide(rig);
 try{
  for(const height of [2,4.2,6])for(const sign of [1,-1] as const){
   const s={...defaults,height},time=26,x=peelPosition(waveLifecycle(time,s).peelTime,s)-3,u=.189;
   const c=faceContact(x,u,time,s),side=new Vector3().crossVectors(c.along,c.normal);
   const frame=new Matrix4().makeBasis(c.along,c.normal,side).setPosition(c.position.clone().addScaledVector(c.normal,.04));
   const wall=nearestWater(new Vector3(-.5,.18,-.55).applyMatrix4(frame),time,s,u+.003,u+.075);
   const target=wall.position.clone().applyMatrix4(frame.clone().invert());
   const result=ride.update(stanceRideInput({lean:0,compression:.55,rearLoad:.5,armDrag:1,gravityUp:[c.along.y,c.normal.y,side.y],armDragTarget:target.toArray() as [number,number,number]},sign));
   const palm=new Vector3(...result.palm);palm.z*=sign;palm.applyMatrix4(frame);
   const gap=nearestWater(palm,time,s).distance;
   assert.ok(gap<.075,`height=${height}, stance=${sign}, gap=${gap}, target=${target.toArray()}, palm=${result.palm}`);
   assert.ok(result.maxFootError<.01,'both feet remain planted');
  }
 }finally{rig.dispose();}
});
