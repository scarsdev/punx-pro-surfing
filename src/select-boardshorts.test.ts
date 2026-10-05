import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {fitBoardshorts} from './select-boardshorts';
import {createSelectPose} from './player-select-pose';
test('boardshorts hang loose to below the knee and stay on the surfer through the idle',async()=>{
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url),json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 model.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model);model.scale.multiplyScalar(1.78/(box.max.y-box.min.y));model.updateMatrixWorld(true);
 const shorts=fitBoardshorts(model.getObjectByName('SuperHero_Male') as T.SkinnedMesh,new T.MeshBasicMaterial());
 assert.ok(shorts.hemY<shorts.kneeY-.03&&shorts.hemY>shorts.kneeY-.1,`hem just below the knee: ${shorts.hemY} vs knee ${shorts.kneeY}`);
 assert.ok(shorts.waistY>shorts.hipY+.05,'waistband over the hips');
 const pose=createSelectPose(model);pose.sample(0,0);shorts.settle(1.2);
 const position=shorts.mesh.geometry.getAttribute('position');const started=performance.now();
 for(let frame=0;frame<=120;frame++){
  pose.sample(frame/60,2);shorts.update(1/60);
  for(let i=0;i<position.count;i++)assert.ok(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)),'cloth blew up');
 }
 if(process.env.TIME_CLOTH)console.log('cloth ms/frame',((performance.now()-started)/121).toFixed(2));
 const bounds=new T.Box3().setFromBufferAttribute(position as T.BufferAttribute);
 assert.ok(bounds.max.y<1.2&&bounds.min.y>.2,`shorts stay on the hips and legs: ${bounds.min.y.toFixed(3)}-${bounds.max.y.toFixed(3)}`);
});
