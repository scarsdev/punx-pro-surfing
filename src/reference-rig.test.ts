import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {sampleReferenceTurn,TURN_DURATION} from './reference-turn';
import {BOARD,boardWidth,boardRocker} from './surf-board';
async function fixture(){
 const path=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',path),'utf8'));
 json.buffers.forEach((b:{uri:string})=>{b.uri=`data:application/octet-stream;base64,${readFileSync(new URL(b.uri,path)).toString('base64')}`;});
 json.materials=json.materials.map(()=>({pbrMetallicRoughness:{baseColorFactor:[.7,.5,.3,1]}}));delete json.images;delete json.textures;
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{constructor(public type:string){}}});
 return createHumanoidPopup((await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene);
}
const ease=(t:number)=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
for(const kind of ['normal','power','grab'] as const)for(const side of [-1,1])test(`reference ${kind} ${side}: actual rig full-cycle contacts, lengths and continuity`,async t=>{
 const rig=await fixture(),ride=createHumanoidRide(rig),parent=new T.Group();parent.add(rig.root);parent.position.set(2,3,4);parent.rotation.set(.4,.3,-.2);
 let foot=0,palm=0,rotation=0,pointStep=0,norm=0,stretch=0;
 let previous:T.Quaternion[]|undefined,lastPoints:T.Vector3[]|undefined;
 const point=(name:string)=>rig.root.worldToLocal(rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
 try{
  for(let f=0;f<=300;f++){
   const time=f/120,envelope=Math.sin(Math.PI*T.MathUtils.clamp((time-.3)/TURN_DURATION,0,1));
   const grab=kind==='grab'?ease((time-.35)/.3)*(1-ease((time-1.6)/.4)):0;
   const out=ride.update({lean:side*.48*envelope,compression:.25+.36*envelope,rearLoad:.5+.12*envelope,reference:sampleReferenceTurn(kind,time-.3,side),grab,grabRail:-side});
   foot=Math.max(foot,out.maxFootError);
   if(grab===1){
    const rail=new T.Vector3(-.45,boardRocker(-.45)+.012,-side*boardWidth((-.45-BOARD.tail)/BOARD.length));
    const rearPalm=point('hand_r').lerp(point('middle_01_r'),.55);
    const frontPalm=point('hand_l').lerp(point('middle_01_l'),.55);
    const error=rearPalm.distanceTo(rail);palm=Math.max(palm,error);
    assert.ok(out.grabError!==null&&Math.abs(out.grabError-error)<1e-6,'diagnostic must measure the rear palm');
    assert.ok(frontPalm.distanceTo(rail)>.1,'front hand remains free to balance');
   }
   const rotations=[...rig.rests.values()].map(r=>r.bone.quaternion.clone());
   rotations.forEach((q,i)=>{norm=Math.max(norm,Math.abs(q.length()-1));if(previous)rotation=Math.max(rotation,q.angleTo(previous[i]));});
   const points=['pelvis','Head','hand_l','hand_r','foot_l','foot_r'].map(point);
   points.forEach((p,i)=>{assert.ok(p.toArray().every(Number.isFinite));if(lastPoints)pointStep=Math.max(pointStep,p.distanceTo(lastPoints[i]));});
   for(const r of rig.rests.values())if(r.bone.name!=='pelvis')stretch=Math.max(stretch,r.bone.position.distanceTo(r.localP));
   previous=rotations;lastPoints=points;
  }
  t.diagnostic(JSON.stringify({foot,palm,rotationDegrees:T.MathUtils.radToDeg(rotation),pointStep,norm,stretch}));
  assert.ok(foot<.008,`ankles ${foot}`);assert.ok(palm<.025,`palm ${palm}`);
  assert.ok(rotation<T.MathUtils.degToRad(15),`joint step ${T.MathUtils.radToDeg(rotation)}`);
  assert.ok(pointStep<.05,`point step ${pointStep}`);assert.ok(norm<1e-6);assert.ok(stretch<1e-9);
 }finally{rig.dispose();}
});
