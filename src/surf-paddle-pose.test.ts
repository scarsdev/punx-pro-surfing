import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {placeV4Stance} from './surf-v4-stance';
import {BOARD,boardBottom,boardDeck,boardWidth} from './surf-board';
import {createPaddleEntry} from './surf-takeoff';
import {PADDLE_CLIP_SECONDS,PADDLE_DRAFT,PADDLE_POSE,PADDLE_STROKE,createPaddlePose,paddleBoardDraft,paddleDrive,paddlePoseWeight,type PaddleDrive} from './surf-paddle-pose';

async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const bytes=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bytes.readUInt32LE(12),pack=JSON.parse(bytes.subarray(20,20+size).toString());
 pack.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+size).toString('base64');delete pack.images;delete pack.textures;pack.materials=pack.materials.map(()=>({}));
 const clips=(await new GLTFLoader().parseAsync(JSON.stringify(pack),'')).animations;
 const rig=createHumanoidPopup(model),pose=createPaddlePose(rig),animation=createV4Animation(model,clips);
 const board=new T.Group();board.add(rig.root);
 const sample=(time:number,weight=1,drive?:PaddleDrive)=>{pose.restore();animation.sample('Paddle',time,1);placeV4Stance(rig.root,model,'Paddle',time);pose.update(weight,drive);board.updateMatrixWorld(true);};
 const at=(name:string)=>board.worldToLocal(model.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
 /** Every skinned vertex over the board's outline, in the board frame: its mesh, its heaviest bone, its height over the deck. */
 const overBoard=()=>{
  const out:{mesh:string;bone:string;v:T.Vector3;gap:number;base:number}[]=[];
  model.traverse(o=>{
   if(!(o instanceof T.SkinnedMesh))return;
   const pos=o.geometry.getAttribute('position'),index=o.geometry.getAttribute('skinIndex'),weight=o.geometry.getAttribute('skinWeight');
   for(let i=0;i<pos.count;i++){
    const v=board.worldToLocal(o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld)),t=(v.x-BOARD.tail)/BOARD.length;
    if(t<0||t>1||Math.abs(v.z)>boardWidth(t))continue;
    let bone=0,best=-1;for(let k=0;k<4;k++)if(weight.getComponent(i,k)>best){best=weight.getComponent(i,k);bone=index.getComponent(i,k);}
    out.push({mesh:o.name,bone:o.skeleton.bones[bone].name,v,gap:v.y-boardDeck(v.x,v.z),base:v.y-boardBottom(v.x,v.z)});
   }
  });
  return out;
 };
 const pitch=(a:string,b:string)=>{const d=at(b).sub(at(a));return Math.atan2(d.y,Math.hypot(d.x,d.z));};
 /** Stroking at `rate` cycles a second for `seconds` (the wave `wave` under him), then one more cycle: each frame's joints. */
 const paddle=(rate:number,wave:number,seconds=3)=>{
  pose.clear();let cycle=0;const frames:{cycle:number;at:(n:string)=>T.Vector3}[]=[];
  const step=(record:boolean)=>{sample((cycle*PADDLE_CLIP_SECONDS)%PADDLE_CLIP_SECONDS,1,{cycle,dt:1/60,wave});
   if(record){const joints=new Map(['hand_l','hand_r','upperarm_l','upperarm_r','Head','foot_l','foot_r'].map(n=>[n,at(n)]));frames.push({cycle,at:n=>joints.get(n)!});}
   cycle+=rate/60;};
  for(let i=0;i<seconds*60;i++)step(false);
  const end=cycle+1;while(cycle<end)step(true);
  return frames;
 };
 return {model,pose,sample,at,overBoard,pitch,paddle};
}
const STROKE=Array.from({length:12},(_,i)=>i*.1);
const SKIN='SuperHero_Male',CLOTH=new Set(['Surfer_Wind_Tshirt','Surfer_Black_Boardshorts']);

test('paddling he lies on the deck: chest, hips, thighs and shins down on it, and nothing through the board',async()=>{
 const f=await fixture();
 const lowest=(points:ReturnType<typeof f.overBoard>,bones:RegExp)=>Math.min(...points.filter(p=>p.mesh===SKIN&&bones.test(p.bone)).map(p=>p.gap));
 const PARTS={chest:/^spine_0[23]$/,hips:/^(pelvis|spine_01)$/,thighs:/^thigh_/,shins:/^calf_/};
 for(const time of STROKE){
  f.sample(time,0);const clipChest=lowest(f.overBoard(),PARTS.chest);
  f.sample(time);const points=f.overBoard();
  // Within a loose tee's slack of the deck all the way down him (the clip held his chest up off it).
  for(const [part,bones] of Object.entries(PARTS))assert.ok(lowest(points,bones)<.06,`${part} off the deck at ${time}`);
  assert.ok(lowest(points,PARTS.chest)<clipChest-.015,`chest no lower than the clip's at ${time}`);
  for(const p of points){
   if(p.mesh===SKIN)assert.ok(p.gap>-.003||p.base<.003,`${p.bone} skin inside the board at ${time}`);
   if(CLOTH.has(p.mesh))assert.ok(p.base>0,`${p.bone} cloth through the board's base at ${time}`);
  }
 }
});

test('paddling he keeps a gently arched back with his head up, never a hump',async()=>{
 const f=await fixture();
 f.sample(.3,0);const clipFace=new T.Vector3(0,0,1).transformDirection(f.model.getObjectByName('Head')!.matrixWorld);
 for(const time of STROKE){
  f.sample(time);
  // Each segment rises more than the one behind it, up to the head: arched, not rounded.
  const rises=[['spine_01','spine_02'],['spine_02','spine_03'],['spine_03','neck_01'],['neck_01','Head']].map(([a,b])=>f.pitch(a,b));
  rises.slice(1).forEach((r,i)=>assert.ok(r>=rises[i]-1e-6,`segment ${i+1} rises less than the one behind it at ${time}: ${rises}`));
  const head=f.at('Head').y;
  for(const n of ['pelvis','spine_01','spine_02','spine_03','neck_01'])assert.ok(head>f.at(n).y,`${n} above the head at ${time}`);
  // Looking ahead rather than down at the deck.
  const face=new T.Vector3(0,0,1).transformDirection(f.model.getObjectByName('Head')!.matrixWorld);
  assert.ok(face.y>clipFace.y&&Math.asin(face.y)>-.35,`head down at ${time}`);
 }
});

test('paddling his legs lie straight and together down the deck to the tail',async()=>{
 const f=await fixture();
 for(const time of STROKE){
  f.sample(time);
  const hips=Math.abs(f.at('thigh_l').z-f.at('thigh_r').z),ankles=Math.abs(f.at('foot_l').z-f.at('foot_r').z);
  assert.ok(ankles<hips*.8,`ankles apart at ${time}`);
  for(const s of ['l','r']){
   const hip=f.at(`thigh_${s}`),knee=f.at(`calf_${s}`),ankle=f.at(`foot_${s}`);
   assert.ok(knee.clone().sub(hip).angleTo(ankle.clone().sub(knee))<.45,`knee bent at ${time}`);
   assert.ok(ankle.x<BOARD.tail+.15,`feet short of the tail at ${time}`);
   assert.ok(ankle.y-boardDeck(Math.max(BOARD.tail,ankle.x))<PADDLE_POSE.ankle+.01,`feet up at ${time}`);
  }
 }
});

test('the paddle pose keeps the stroke: each hand travels as in the clip and pulls through the water',async()=>{
 const f=await fixture();
 const travel=(weight:number,side:string)=>STROKE.map(t=>{f.sample(t,weight);return f.at(`hand_${side}`);});
 for(const side of ['l','r']){
  const clip=travel(0,side),laid=travel(1,side),range=(p:T.Vector3[],k:'x'|'y')=>Math.max(...p.map(v=>v[k]))-Math.min(...p.map(v=>v[k]));
  for(const k of ['x','y'] as const)assert.ok(Math.abs(range(laid,k)-range(clip,k))<.02,`hand_${side} ${k} stroke changed`);
  assert.ok(laid.some(v=>v.y<boardDeck(Math.min(BOARD.nose,Math.max(BOARD.tail,v.x)))),`hand_${side} never in the water`);
 }
});

test('the paddle pose turns joints only, and none of it with no weight',async()=>{
 const f=await fixture();
 const names=['spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l','ball_l','thigh_r','calf_r','foot_r'];
 const lengths=()=>names.map(n=>{const b=f.model.getObjectByName(n)!;return f.at(n).distanceTo(f.at(b.parent!.name));});
 f.sample(.4,0);const clip=lengths(),bare=names.map(n=>f.at(n));
 f.sample(.4,1);lengths().forEach((l,i)=>assert.ok(Math.abs(l-clip[i])<1e-4,`${names[i]} stretched`));
 f.sample(.4,0);names.forEach((n,i)=>assert.ok(f.at(n).distanceTo(bare[i])<1e-6,`${n} moved with no weight`));
 f.pose.restore();assert.equal(f.pose.metrics.weight,0);
});

test('he takes the paddle pose and the board its draft while paddling, handing both over through the pop-up',()=>{
 const entry=createPaddleEntry();
 assert.equal(paddlePoseWeight(entry),1);assert.equal(paddleBoardDraft(entry),PADDLE_DRAFT);
 assert.equal(paddlePoseWeight({...entry,phase:'missed',wipedOut:false}),1,'a calm miss paddles on');
 assert.equal(paddlePoseWeight({...entry,phase:'missed',wipedOut:true}),0);assert.equal(paddleBoardDraft({...entry,phase:'missed',wipedOut:true}),0);
 assert.equal(paddlePoseWeight({...entry,phase:'riding'}),0);assert.equal(paddleBoardDraft({...entry,phase:'riding'}),0);
 assert.equal(paddlePoseWeight(undefined),0);assert.equal(paddleBoardDraft(undefined),0);
 let weight=1,draft=PADDLE_DRAFT;
 for(let t=0;t<=1;t+=1/120){
  const w=paddlePoseWeight({...entry,phase:'popup',popupTime:t}),d=paddleBoardDraft({...entry,phase:'popup',popupTime:t});
  assert.ok(w<=weight&&d<=draft,'eases out only');assert.ok(weight-w<.1&&draft-d<.01,'without a jump');weight=w;draft=d;
 }
 assert.equal(weight,0);assert.equal(draft,0);
 assert.equal(paddlePoseWeight({...entry,phase:'popup',popupTime:PADDLE_POSE.release}),0,'gone by the end of the clips\' cross-fade');
});

const deckUnder=(v:T.Vector3)=>boardDeck(Math.min(BOARD.nose,Math.max(BOARD.tail,v.x)),0);
const FLAT_OUT=PADDLE_STROKE.rates[2];

test('flat out he strokes long and deep: in ahead of his head, down under the rail, out by his hip, back over the water',async()=>{
 const f=await fixture(),frames=f.paddle(FLAT_OUT,0);
 for(const s of ['l','r']){
  const hand=frames.map(k=>k.at(`hand_${s}`)),shoulder=frames[0].at(`upperarm_${s}`),head=frames[0].at('Head');
  assert.ok(Math.max(...hand.map(v=>v.x))>head.x+.1,`hand_${s} never reaches past his head`);
  assert.ok(Math.min(...hand.map(v=>v.y-deckUnder(v)))<-.25,`hand_${s} never pulls deep`);
  assert.ok(Math.min(...hand.map(v=>v.x))<shoulder.x-.35,`hand_${s} never finishes by the hip`);
  assert.ok(Math.max(...hand.map(v=>v.y-deckUnder(v)))>.03,`hand_${s} never comes forward over the water`);
  // Down in the water the hand goes by the rail, never through the board.
  for(const v of hand){const t=(v.x-BOARD.tail)/BOARD.length;if(t>0&&t<1&&v.y<deckUnder(v))assert.ok(Math.abs(v.z)>boardWidth(t)+.02,`hand_${s} through the board at ${v.toArray()}`);}
 }
 // The arms half a stroke apart: when one is deepest the other is up out of the water.
 const deepest=frames.reduce((a,b)=>b.at('hand_l').y<a.at('hand_l').y?b:a);
 assert.ok(deepest.at('hand_r').y>deckUnder(deepest.at('hand_r'))-.05,'both arms in the water together');
});

test('flat out his chest rolls onto each pulling arm',async()=>{
 const f=await fixture(),tilt=f.paddle(FLAT_OUT,0).map(k=>k.at('upperarm_l').y-k.at('upperarm_r').y);
 assert.ok(Math.min(...tilt)<-.02&&Math.max(...tilt)>.02,`shoulders stay level: ${Math.min(...tilt).toFixed(3)}..${Math.max(...tilt).toFixed(3)}`);
});

test('he lies low to paddle: shoulders and head just over the deck',async()=>{
 const f=await fixture();
 for(const k of f.paddle(FLAT_OUT,0)){
  for(const s of ['l','r'])assert.ok(k.at(`upperarm_${s}`).y-deckUnder(k.at(`upperarm_${s}`))<.25,'shoulders up off the deck');
  assert.ok(k.at('Head').y-deckUnder(k.at('Head'))<.28,'head held high');
 }
});

test('he kicks only paddling flat out with the wave arriving: feet up off the deck, the legs alternating',async()=>{
 const f=await fixture(),kicking=f.paddle(FLAT_OUT,1),open=f.paddle(FLAT_OUT,0),easy=f.paddle(PADDLE_STROKE.rates[1],1);
 const lift=(frames:typeof kicking,s:string)=>frames.map(k=>k.at(`foot_${s}`).y-deckUnder(k.at(`foot_${s}`)));
 for(const s of ['l','r']){
  assert.ok(Math.max(...lift(kicking,s))>.2,`foot_${s} never kicks up`);
  assert.ok(Math.max(...lift(open,s))<PADDLE_POSE.ankle+.02,`foot_${s} kicks in open water`);
  assert.ok(Math.max(...lift(easy,s))<PADDLE_POSE.ankle+.02,`foot_${s} kicks paddling easy`);
 }
 const l=lift(kicking,'l'),r=lift(kicking,'r'),top=l.indexOf(Math.max(...l));
 assert.ok(r[top]<l[top]-.1,'both feet up together');
});

test('the stroke splashes: each foot slapping down on a kick, each hand going in and coming out',async()=>{
 const f=await fixture(),count=(rate:number,wave:number,seconds:number)=>{
  f.pose.clear();let cycle=0;const seen={kick:0,in:0,out:0};
  for(let i=0;i<seconds*60;i++){f.sample((cycle*PADDLE_CLIP_SECONDS)%PADDLE_CLIP_SECONDS,1,{cycle,dt:1/60,wave});if(i>=120)for(const e of f.pose.splashes)seen[e.kind]++;cycle+=rate/60;}
  return {seen,cycles:(seconds*60-120)*rate/60};
 };
 const hard=count(FLAT_OUT,1,6),open=count(FLAT_OUT,0,6);
 const per=(n:number,c:number)=>n/c;
 assert.ok(Math.abs(per(hard.seen.kick,hard.cycles)-2*PADDLE_STROKE.kickRate)<1,`kicks: ${hard.seen.kick} in ${hard.cycles.toFixed(1)} cycles`);
 for(const k of ['in','out'] as const)assert.ok(Math.abs(per(hard.seen[k],hard.cycles)-2)<.6,`${k}: ${hard.seen[k]} in ${hard.cycles.toFixed(1)} cycles`);
 assert.equal(open.seen.kick,0,'kicking in open water');assert.ok(open.seen.in>0,'no stroke splashes in open water');
 // Thrown at the water by him: the feet behind the tail, the hands by the rails.
 f.pose.clear();let cycle=0;const at:{kind:string;at:T.Vector3}[]=[];
 for(let i=0;i<360;i++){f.sample((cycle*PADDLE_CLIP_SECONDS)%PADDLE_CLIP_SECONDS,1,{cycle,dt:1/60,wave:1});if(i>=120)at.push(...f.pose.splashes.map(e=>({kind:e.kind,at:e.at.clone()})));cycle+=FLAT_OUT/60;}
 for(const e of at){if(e.kind==='kick')assert.ok(e.at.x<BOARD.tail+.15,'kick splash not at his feet');else assert.ok(Math.abs(e.at.z)>.2,'stroke splash on the board');}
});

test('stopping, his hands come to rest in the water by the rail',async()=>{
 const f=await fixture();f.paddle(FLAT_OUT,0);
 const cycle=3*FLAT_OUT+1,still:T.Vector3[]=[];
 for(let i=0;i<90;i++){f.sample((cycle*PADDLE_CLIP_SECONDS)%PADDLE_CLIP_SECONDS,1,{cycle,dt:1/60,wave:0});if(i>=60)still.push(f.at('hand_l'));}
 assert.ok(still[0].distanceTo(still.at(-1)!)<.01,'hands still moving');
 assert.ok(still[0].y<deckUnder(still[0]),'hand out of the water');
});

test('the stroke follows the paddle-in: its clock, and the wave lifting him',()=>{
 const entry=createPaddleEntry();entry.strokeTime=2.4;
 assert.equal(paddleDrive(entry,1/60)!.cycle,2.4/PADDLE_CLIP_SECONDS);
 assert.equal(paddleDrive(entry,1/60)!.wave,0,'no wave yet');
 assert.equal(paddleDrive({...entry,faceSeen:true},1/60)!.wave,1);
 assert.equal(paddleDrive({...entry,phase:'riding'},1/60),undefined);
 assert.equal(paddleDrive(undefined,1/60),undefined);
});
