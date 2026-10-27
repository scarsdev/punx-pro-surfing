import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {applySurferAppearance} from './surfer-appearance';
import {dressRiderInFit} from './skate-wear';
import {SKATE_FITS,skateFit,type SkateFit} from './skate-fits';

async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`);
 // Actual geometry, hierarchy, inverse binds and skin weights; omit GPU images.
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));
 delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class {constructor(public type:string){}}});
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 model.updateWorldMatrix(true,true);
 const appearance=applySurferAppearance(model);assert.ok(appearance);
 return appearance;
}
const fit=(id:string)=>skateFit(id)!;

test('every piece rides the body\'s own skeleton, its weights whole, and none shows until a fit is worn',async()=>{
 const {body,wear}=await fixture();
 assert.ok(wear.pieces.length>=10);
 for(const piece of wear.pieces){
  assert.equal(piece.skeleton,body.skeleton,piece.name);assert.ok(piece.bindMatrix.equals(body.bindMatrix),piece.name);
  assert.equal(piece.visible,false,piece.name);
  const w=piece.geometry.getAttribute('skinWeight');
  for(let i=0;i<w.count;i++){const sum=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i);assert.ok(Math.abs(sum-1)<1e-4,`${piece.name} vertex ${i} weighs ${sum}`);}
  assert.ok(!piece.geometry.getAttribute('position').array.some(Number.isNaN),piece.name);
 }
});
test('a fit shows its pieces only, and says what it covers',async()=>{
 const {wear}=await fixture();
 const shown=()=>wear.pieces.filter(p=>p.visible).map(p=>p.name).sort();
 wear.wear(fit('street'));
 assert.deepEqual(shown(),['Skate beanie','Skate drawstrings','Skate hood down','Skate hoodie','Skate jeans','Skate shades','Skate shades lenses']);
 assert.deepEqual({...wear.covers},{torso:true,legs:true,hair:true});
 wear.wear(fit('denim'));
 assert.deepEqual(shown(),['Skate cap','Skate cap brim','Skate jeans','Skate shades','Skate shades lenses']);
 assert.deepEqual({...wear.covers},{torso:false,legs:true,hair:true});
 wear.wear(fit('hood-up'));assert.ok(shown().includes('Skate hood up')&&shown().includes('Skate backpack')&&shown().includes('Skate cargos'));
 assert.equal(wear.covers.hair,true,'hair goes under the hood');
 wear.wear(SKATE_FITS[0]);assert.deepEqual(shown(),[]);assert.equal(wear.fit,undefined);
});
test('the hoodie hangs from the chest (no wider or deeper at the waist), the trousers narrow to the hem',async()=>{
 const {body,wear}=await fixture();
 const joint=(name:string)=>body.worldToLocal(body.skeleton.bones.find(b=>b.name===name)!.getWorldPosition(new T.Vector3()));
 const shoulders=(joint('upperarm_l').y+joint('upperarm_r').y)/2,waist=joint('spine_01').y;
 const piece=(name:string)=>{const g=wear.pieces.find(p=>p.name===name)!.geometry;return {p:g.getAttribute('position'),part:g.getAttribute('wearInfo')};};
 const span=(name:string,y:number,keep:(x:number,part:number)=>boolean)=>{
  const {p,part}=piece(name);let lo=Infinity,hi=-Infinity,front=-Infinity,back=Infinity;
  for(let i=0;i<p.count;i++){if(Math.abs(p.getY(i)-y)>.03||!keep(p.getX(i),part.getZ(i)))continue;lo=Math.min(lo,p.getX(i));hi=Math.max(hi,p.getX(i));front=Math.max(front,p.getZ(i));back=Math.min(back,p.getZ(i));}
  return {width:hi-lo,depth:front-back};
 };
 const torso=(_:number,part:number)=>part===0,chest=span('Skate hoodie',shoulders-.104,torso),belly=span('Skate hoodie',waist,torso);
 assert.ok(belly.width<=chest.width+.01,`waist ${belly.width.toFixed(3)} m wide, chest ${chest.width.toFixed(3)}`);
 assert.ok(belly.depth<=chest.depth+.01,`waist ${belly.depth.toFixed(3)} m deep, chest ${chest.depth.toFixed(3)}`);
 const left=(x:number)=>x>0,thigh=joint('thigh_l').y,ankle=joint('foot_l').y;
 for(const name of ['Skate jeans','Skate cargos'])assert.ok(span(name,ankle+.1,left).width<span(name,(thigh+joint('calf_l').y)/2,left).width,name);
});
test('the skin under a fit is left out, never the head, hands or feet',async()=>{
 const {body,wear}=await fixture();
 const full=body.geometry.index!.clone(),bones=body.skeleton.bones,si=body.geometry.getAttribute('skinIndex'),sw=body.geometry.getAttribute('skinWeight');
 const on=(i:number,root:string)=>{for(let k=0;k<4;k++){if(sw.getComponent(i,k)<.5)continue;let o:T.Object3D|null=bones[si.getComponent(i,k)];while(o){if(o.name===root)return true;o=o.parent;}}return false;};
 const triangles=(index:T.BufferAttribute)=>{const set=new Set<string>();for(let f=0;f<index.count;f+=3)set.add([index.getX(f),index.getX(f+1),index.getX(f+2)].join());return set;};
 for(const id of SKATE_FITS.map(f=>f.id)){
  wear.wear(fit(id));const kept=triangles(wear.skin(full)),all=triangles(full);
  if(!wear.covers.torso&&!wear.covers.legs){assert.equal(kept.size,all.size,id);continue;}
  assert.ok(kept.size<all.size,`${id} hides skin`);
  for(const t of all)if(!kept.has(t)){const ids=t.split(',').map(Number);
   for(const root of ['Head','hand_l','hand_r','foot_l','foot_r'])assert.ok(!ids.every(i=>on(i,root)),`${id} hid a triangle of the ${root}`);}
 }
});
test('the rider changes into a fit: the tee and boardshorts put away under it, the outfit as chosen kept',async()=>{
 const appearance=await fixture();let current:SkateFit=fit('street');
 const clothing=dressRiderInFit(appearance,()=>current);
 const skin=()=>appearance.body.geometry.index!.count;
 clothing.outfit='tee';
 assert.equal(clothing.outfit,'tee','the player\'s outfit reads back');
 assert.equal(appearance.shirt.visible,false,'no tee under the hoodie');assert.equal(appearance.shorts.visible,false,'no boardshorts under the jeans');
 const dressed=skin();
 current=fit('denim');(appearance.clothing as {skateFit?:()=>void}).skateFit!();
 assert.equal(appearance.shirt.visible,false,'DENIM is bare-chested');assert.ok(skin()>dressed,'the chest shows again');
 current=SKATE_FITS[0];(appearance.clothing as {skateFit?:()=>void}).skateFit!();
 assert.equal(appearance.shirt.visible,true,'back to the tee');assert.equal(appearance.shorts.visible,true,'and the boardshorts');
 clothing.outfit='boardshorts';assert.equal(appearance.shirt.visible,false);assert.equal(clothing.outfit,'boardshorts');
});
