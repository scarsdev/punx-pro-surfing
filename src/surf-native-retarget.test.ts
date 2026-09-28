import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {attachNativeSurfer} from './surf-native-retarget';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {createV4FootContact} from './surf-v4-contact';
import {createV4AirGrab} from './surf-v4-air-grab';
import {createV4RailGrab} from './surf-v4-grab';
import {placeV4Stance} from './surf-v4-stance';
for(const body of ['surfer-tripo','surfer-tripo-lean']) test(`${body}: native retarget preserves source surface and driver across 17 clips, both stances and grabs`,async()=>{
Object.assign(globalThis,{ProgressEvent:class{}});
const base=new URL('../public/assets/',import.meta.url).pathname;

const loader=new GLTFLoader();
async function load(file:string){let j:any;if(file.endsWith('.glb')){const b=readFileSync(file),len=b.readUInt32LE(12);j=JSON.parse(b.subarray(20,20+len).toString());j.buffers[0].uri='data:application/octet-stream;base64,'+b.subarray(28+len).toString('base64');}else{j=JSON.parse(readFileSync(file,'utf8'));j.buffers.forEach((b:any)=>b.uri='data:application/octet-stream;base64,'+readFileSync(file.slice(0,file.lastIndexOf('/')+1)+b.uri).toString('base64'));}delete j.images;delete j.textures;j.materials=(j.materials??[]).map(()=>({}));return loader.parseAsync(JSON.stringify(j),'');}
const native=(await load(base+body+'/surfer-native.glb')).scene;
// Reject Studio exports that omit limb joints or corrupt weights before testing IK.
for(const side of ['L','R'])for(const joint of ['Upperarm','Forearm','Thigh','Calf'])assert(native.getObjectByName(side+'_'+joint) instanceof T.Bone,'Missing weighted limb joint '+side+'_'+joint);
native.traverse(o=>{if(o instanceof T.SkinnedMesh){const w=o.geometry.getAttribute('skinWeight');for(let i=0;i<w.count;i++){let sum=0;for(let k=0;k<4;k++)sum+=w.getComponent(i,k);assert(Math.abs(sum-1)<.002,'Invalid skin weight sum at '+i);}}});
function digest(){const h=createHash('sha256');native.traverse(o=>{if(o instanceof T.SkinnedMesh){for(const attr of Object.values(o.geometry.attributes) as T.BufferAttribute[])h.update(Buffer.from(attr.array.buffer));h.update(JSON.stringify(o.skeleton.boneInverses.map(m=>m.toArray())));}});return h.digest('hex');}
const originalDigest=digest();
const human=createHumanoidPopup((await load(base+'surfer-prototype/Superhero_Male_FullBody.gltf')).scene);
const frame=new T.Group();frame.add(human.root);human.root.position.y=-.017;
const localBounds=new T.Box3().setFromObject(native),expectedScale=1.78/(localBounds.max.y-localBounds.min.y);frame.rotation.set(.7,1.1,-.4);frame.position.set(3,6,-2);frame.updateMatrixWorld(true);
const retarget=attachNativeSurfer(human,native),clips:T.AnimationClip[]=[];
for(const n of ['surfer-study','surfer-aerials','surfer-wipeout','surfer-power-carve-extended']){const pack=await load(base+'surfer-v4/'+n+'.glb');clips.push(...pack.animations.filter(c=>n!=='surfer-study'||!['PowerCarve','Wipeout'].includes(c.name)));}
assert(Math.abs(native.scale.x-expectedScale)<1e-10,'Native body size must not depend on the board pose during asynchronous loading');
const animation=createV4Animation(human.model,clips),feet=createV4FootContact(human.model,frame),air=createV4AirGrab(human,frame),rail=createV4RailGrab(human,frame);
const result:any[]=[];
function check(name:string,sign:number,time:number){const before=[...human.rests.values()].map(r=>[...r.bone.position.toArray(),...r.bone.quaternion.toArray()]);retarget.update();assert.deepEqual([...human.rests.values()].map(r=>[...r.bone.position.toArray(),...r.bone.quaternion.toArray()]),before,'Retarget must not modify animation driver');native.traverse(o=>{assert(o.matrixWorld.elements.every(Number.isFinite));if(o instanceof T.SkinnedMesh)for(let i=0;i<o.geometry.getAttribute('position').count;i+=97)assert(o.getVertexPosition(i,new T.Vector3()).toArray().every(Number.isFinite));});const p=(o:T.Object3D)=>human.root.worldToLocal(o.getWorldPosition(new T.Vector3()));
for(const [n,d] of [['Hip','pelvis'],['Spine02','spine_03'],['L_Upperarm','upperarm_l'],['R_Upperarm','upperarm_r']])assert(p(native.getObjectByName(n)!).distanceTo(p(human.model.getObjectByName(d)!))<.005,`${name}/${sign}: ${n} loses authored body position`);
if(name.startsWith('grab:'))for(const [n,d] of [['L','l'],['R','r']]){
 const bend=(model:T.Object3D,names:string[])=>{const [a,b,c]=names.map(n=>p(model.getObjectByName(n)!));return Math.PI-a.sub(b).angleTo(c.sub(b));};
 const oldBend=bend(human.model,['upperarm_'+d,'lowerarm_'+d,'hand_'+d]),newBend=bend(native,[n+'_Upperarm',n+'_Forearm',n+'_Hand']);
 assert(Math.abs(oldBend-newBend)<T.MathUtils.degToRad(20),`${name}/${sign}/${n}: authored elbow ${T.MathUtils.radToDeg(oldBend)} became ${T.MathUtils.radToDeg(newBend)}`);
}
const {maxFootError,maxPalmError,maxPalmAngle}=retarget.metrics;assert(maxPalmAngle<1e-5,`Palm orientation lost in ${name}, stance ${sign}, time ${time}: ${maxPalmAngle}`);result.push({name,sign,time,maxFootError,maxPalmError,...(maxPalmError>.01?{details:retarget.metrics.diagnostics}:{})});}
for(const sign of [1,-1] as const){human.root.scale.z=sign;frame.position.set(4,3,-2);frame.rotation.set(.2,1.1,-.3);for(const clip of clips){animation.reset();for(let f=0;f<=20;f++){const time=clip.duration*f/20;animation.sample(clip.name,time,sign);placeV4Stance(human.root,human.model,clip.name,animation.poseTime);feet.update(clip.name,0,animation.poseTime);check(clip.name,sign,time);}}
for(const id of ['nose','mute','indy','stalefish','tail','judo','melon','method'])for(let f=0;f<=10;f++){air.restore();animation.sample('AirFlight',.5,sign);placeV4Stance(human.root,human.model,'AirFlight',.5);feet.update('AirFlight',0,.5);air.update(id as any,f/10,sign,'AirFlight');check('grab:'+id,sign,f/10);}air.restore();air.clear();
for(const id of ['rail','pigdog']){rail.restore();animation.sample('BottomTurn',.5,sign);placeV4Stance(human.root,human.model,'BottomTurn',.5);feet.update('BottomTurn',0,.5);rail.update(1,id==='pigdog'?1:-1,sign,'BottomTurn',animation.boardTilt,id==='pigdog'?1:0);check(id,sign,.5);}rail.restore();rail.clear();}
assert.equal(digest(),originalDigest,'Original surface and bind matrices changed');
const worst=[...result].sort((a,b)=>Math.max(b.maxFootError,b.maxPalmError)-Math.max(a.maxFootError,a.maxPalmError)).slice(0,12);
const report={samples:result.length,clips:clips.map(c=>c.name),originalSurfaceUnchanged:true,sourceDigest:originalDigest,worst,grabs:result.filter(r=>r.name.startsWith('grab:')||r.name==='rail'||r.name==='pigdog')};assert.equal(report.samples,894);assert(result.every(r=>r.maxFootError<.003));assert(result.filter(r=>r.name.startsWith('grab:')||r.name==='rail').every(r=>r.maxPalmError<.008));retarget.dispose();assert.equal(human.model.visible,true);animation.dispose();human.dispose();

});
