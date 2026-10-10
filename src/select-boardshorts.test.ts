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
 // The waistband sits close at the back, flush at the tailbone (user, Oct 2026: it stood a shelf off the lower back
 // over the seat, ~4.5 cm out, its inside showing). Measured round the pelvis: how far each band point lies beyond
 // the body's own skin at that height and bearing (the arms left out, as the shorts' cut does).
 const body=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh,skin:T.Vector3[]=[],v=new T.Vector3();
 const ARM=/clavicle|arm|hand|thumb|index|middle|ring|pinky|neck|head/i,joints=body.geometry.getAttribute('skinIndex'),weights=body.geometry.getAttribute('skinWeight');
 for(let i=0;i<body.geometry.getAttribute('position').count;i++){
  let arm=0;for(let k=0;k<4;k++)if(ARM.test(body.skeleton.bones[joints.getComponent(i,k)].name))arm+=weights.getComponent(i,k);if(arm>.2)continue;
  body.getVertexPosition(i,v);body.applyBoneTransform(i,v);v.applyMatrix4(body.matrixWorld);if(Math.abs(v.y-bounds.max.y)<.1)skin.push(v.clone());
 }
 const pelvis=pose.rests.get('pelvis')!.bone.getWorldPosition(new T.Vector3()),radial=(p:T.Vector3)=>({r:Math.hypot(p.x-pelvis.x,p.z-pelvis.z),a:Math.atan2(p.z-pelvis.z,p.x-pelvis.x)});
 let worst=-Infinity;
 for(let i=0;i<position.count;i++){
  const p=new T.Vector3(position.getX(i),position.getY(i),position.getZ(i));
  // (The posed waistband: the stance drops the hips well below their rest height.)
  if(p.y<bounds.max.y-.03)continue;
  const at=radial(p);if(Math.abs(Math.atan2(Math.sin(at.a+Math.PI/2),Math.cos(at.a+Math.PI/2)))>.6)continue; // the back (−z)
  let skinR=0;for(const o of skin){if(Math.abs(o.y-p.y)>.025)continue;const q=radial(o);if(Math.abs(Math.atan2(Math.sin(q.a-at.a),Math.cos(q.a-at.a)))<.12)skinR=Math.max(skinR,q.r);}
  worst=Math.max(worst,at.r-skinR);
 }
 assert.ok(worst<.02,`the back of the waistband stands ${worst.toFixed(3)} m off the body`);
});
