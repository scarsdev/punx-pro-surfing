import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {SURFER_IDS} from './surf-roster';
import {SURFER_LOOKS,createMulletGeometry,stubbleAt,surferLook} from './surfer-looks';
import {applySurferAppearance} from './surfer-appearance';

test('every surfer has his own look: his own hair, face and a side panel nobody else wears',()=>{
 for(const id of SURFER_IDS)assert.ok(surferLook(id),`${id} has a look`);
 // (User, 24 Nov 2026: punk and hillbilly characters of the game's own, nobody's lookalike: no two alike on top or
 // on the chin, and none left as the plain crop on a clean face the roster started with.)
 for(const id of SURFER_IDS)assert.equal(typeof SURFER_LOOKS[id].hair,'number',`${id} has hair`);
 const heads=SURFER_IDS.map(id=>{const l=SURFER_LOOKS[id];return [l.cut??'crop',l.mullet?'mullet':l.back??'',l.cap?'cap':'',l.beard??'',new T.Color(l.tips??l.hair).getHexString()].join('|');});
 assert.equal(new Set(heads).size,heads.length,'no two surfers share a head of hair');
 for(const id of SURFER_IDS){const l=SURFER_LOOKS[id];assert.ok(l.beard||l.stubble,`${id}: hair on his face`);assert.ok(l.ink?.length||l.scars?.length||l.top,`${id}: ink, a scar or a top of his own`);}
 assert.equal(SURFER_LOOKS['cletus-rawlins'].mullet,true,'the first keeps his mullet');
 const designs=SURFER_IDS.map(id=>{const p=SURFER_LOOKS[id].panel;return `${p.style}|${new T.Color(p.color).getHexString()}`;});
 assert.equal(new Set(designs).size,designs.length,'no two surfers share a boardshorts design');
 for(const id of SURFER_IDS){const w=SURFER_LOOKS[id].panel.width;assert.ok(w>=.1&&w<=.15,`${id}: a 10-15 cm side panel`);}
});

async function rider(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));
 delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class {constructor(public type:string){}}});
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 model.updateWorldMatrix(true,true);
 return model;
}

test('the mullet hangs from under the crop past the shoulders: long down the back only, the sides undercut, outside the body, riding head to upper back',async()=>{
 const model=await rider(),skin=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh;
 const g=createMulletGeometry(skin.geometry.getAttribute('position')),p=g.getAttribute('position'),w=g.getAttribute('weight');g.computeBoundingBox();const b=g.boundingBox!;
 assert.ok(b.max.y>1.76&&b.max.y<1.81,`roots at the crown, under the crop (${b.max.y})`);
 assert.ok(b.min.y>1.3&&b.min.y<1.42,`to the shoulder blades (${b.min.y})`);
 // An undercut: nothing round the ears or forward over the shoulders, and no wider than the back of the head.
 assert.ok(b.max.z<-.02,`all of it behind the ears (${b.max.z})`);assert.ok(b.max.x<.15&&b.min.x>-.15,`a strip down the back (${b.min.x} to ${b.max.x})`);
 let top=9,low=-9;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i);
  // Down the middle of the back (its skin about 12-16 cm behind the head's middle): every lock lies outside it.
  if(y<1.5&&Math.abs(p.getX(i))<.04&&p.getZ(i)<0)assert.ok(p.getZ(i)<-.12,`outside the back (${p.getZ(i)} at ${y})`);
  if(y>1.68)top=Math.min(top,w.getX(i));if(y<1.45)low=Math.max(low,w.getX(i));
  assert.ok(w.getX(i)>=0&&w.getX(i)<=2);
 }
 assert.equal(top,0,'the roots ride the head');assert.equal(low,2,'the ends ride the upper back');
});


test('the ride\'s boardshorts carry the panel print down the outside of each leg only, below the waistband',async()=>{
 const appearance=applySurferAppearance(await rider());
 assert.ok(appearance,'the rider is dressed');
 const g=appearance.shorts.geometry,pos=g.getAttribute('position'),panel=g.getAttribute('panel');
 assert.ok(panel,'the shorts carry where each point lies on the print');
 const {waist,hem}=appearance.shorts.userData as {waist:number;hem:number};
 let outside=0,inside=0,widest=0;
 for(let i=0;i<pos.count;i++){const y=pos.getY(i);if(y>=hem+.1&&y<=waist-.15)widest=Math.max(widest,Math.abs(pos.getX(i)));}
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),across=panel.getX(i),down=panel.getY(i);
  if(y>waist-.03)assert.ok(down<=.005,'nothing printed on the waistband');
  // Mid-thigh: the outermost points carry the print; the inside of the leg (between the legs) never does.
  if(y<hem+.1||y>waist-.15)continue;
  if(Math.abs(x)>widest-.01){outside++;assert.ok(Math.abs(across)<.06&&down>0,`outside of the leg on the print (${across.toFixed(3)}, ${down.toFixed(3)})`);}
  if(Math.abs(x)<.03){inside++;assert.equal(down,-1,'no print between the legs');}
 }
 assert.ok(outside>4&&inside>4,`both sides of the leg checked (${outside} outside, ${inside} inside)`);
});

test('stubble grows on the jaw, chin and top lip only: not the lips, nose, cheekbones, ears or down the neck',()=>{
 // (The roster head: eyes at 1.699 m, 6.6 cm forward; the mouth about 8 cm under them.)
 const at=(x:number,dy:number,dz:number)=>stubbleAt(x,1.699+dy,.066+dz);
 assert.ok(at(0,-.115,.01)>.9,'the chin');assert.ok(at(.05,-.1,-.03)>.9,'the jaw');assert.ok(at(.02,-.062,.01)>.5,'the top lip');
 assert.equal(at(0,-.081,.02),0,'the lips bare');assert.equal(at(0,-.03,.03),0,'the nose bare');assert.equal(at(.05,-.02,0),0,'the cheekbone bare');
 assert.equal(at(.07,-.03,-.09),0,'the ear bare');assert.equal(at(0,-.2,-.02),0,'none down the neck');assert.equal(at(.03,.05,.01),0,'none on the forehead');
 assert.equal(SURFER_LOOKS['cletus-rawlins'].stubble,true,'the first surfer wears it');
});

test('the punk parts fit the body: a mohawk stands on the scalp, spikes all over it, a cap over it, a shaved scalp and each beard where they grow',async()=>{
 const {createCrestGeometry,createSpikesGeometry,createCapGeometry,scalpAt,beardAt,scalpReach}=await import('./surfer-look-parts');
 const model=await rider(),skin=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh,points=skin.geometry.getAttribute('position'),head={eyes:[1.699,.066] as const,scale:1};
 const root=new T.Color(0x222222),tip=new T.Color(0x66ff22),box=(g:T.BufferGeometry)=>{g.computeBoundingBox();return g.boundingBox!;};
 const crest=box(createCrestGeometry(points,head,root,tip));
 assert.ok(crest.max.y>1.88&&crest.max.y<1.96,`a mohawk 8-15 cm over the crown (${crest.max.y})`);assert.ok(crest.max.x<.02&&crest.min.x>-.02,'a thin crest down the middle');assert.ok(crest.min.y>1.6,'no lower than the nape');
 const spikes=box(createSpikesGeometry(points,head,root,tip));
 assert.ok(spikes.max.y>1.88&&spikes.max.x>.15&&spikes.min.x<-.15,'spikes stand off the top and both sides');
 const cap=box(createCapGeometry(head,root,tip));
 assert.ok(cap.max.y>1.815&&cap.max.z>.17,`a cap over the crown, its brim out in front (${cap.max.y}, ${cap.max.z})`);assert.ok(cap.max.x>.092,'wider than the skull');
 // The scalp reaches about 9-11 cm from the head's middle, up and back.
 const reach=scalpReach(points,head);for(const d of [new T.Vector3(0,1,0),new T.Vector3(0,.3,-.95).normalize()])assert.ok(reach(d)>.08&&reach(d)<.12,`scalp ${reach(d)}`);
 assert.equal(scalpAt(0,1.8,-.02,head),1,'the crown is scalp');assert.equal(scalpAt(0,1.699,.1,head),0,'the face is not');assert.equal(scalpAt(0,1.66,-.1,head),1,'nor is the nape bare');
 const at=(cut:Parameters<typeof beardAt>[0],x:number,dy:number,dz:number)=>beardAt(cut,x,1.699+dy,.066+dz,head);
 assert.ok(at('goatee',0,-.115,.01)>.9,'a goatee on the chin');assert.equal(at('goatee',.05,-.1,-.03),0,'not on the jaw');
 assert.ok(at('chops',.05,-.1,-.03)>.9,'chops on the jaw');assert.equal(at('chops',0,-.115,.01),0,'not on the chin');
 assert.ok(at('full',.05,-.1,-.03)>.9&&at('full',0,-.115,.01)>.9,'a full beard on both');
 assert.ok(at('handlebar',.01,-.062,.01)>.5,'a handlebar on the top lip');assert.equal(at('handlebar',.05,-.1,-.03),0,'not on the jaw');
});
