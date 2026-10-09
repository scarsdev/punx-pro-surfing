import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {SURFER_IDS} from './surf-roster';
import {SURFER_LOOKS,surferLook} from './surfer-looks';
import {applySurferAppearance} from './surfer-appearance';

test('every surfer has his own look: hair (Jimmy Slade alone shaved) and a side panel nobody else wears',()=>{
 for(const id of SURFER_IDS)assert.ok(surferLook(id),`${id} has a look`);
 assert.equal(SURFER_LOOKS['kelly-slater'].hair,undefined,'Jimmy Slade keeps his shaved head');
 for(const id of SURFER_IDS.filter(id=>id!=='kelly-slater'))assert.equal(typeof SURFER_LOOKS[id].hair,'number',`${id} has hair`);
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
