import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {loadPropModel,propInstance,swimClock,type Forward,type PropModel} from './prop-models';
import {WILDLIFE,pickWeighted,type Encounter,type Species} from './wildlife';
import {createWhaleSplash} from './whale-splash';
import {applyEncounterFrame,encounterFrame,encounterFromFrame,wildlifeFrameKey,type WildlifeFrame} from './wildlife-replay';
import {createJetSkiWake,type JetSkiPose,type JetSkiWake,type WakeLook,type WakeWater} from './jet-ski-wake';

/**
 * The animals on the wave (wildlife.ts), drawn in the wave's own frame (a child of the mirrored wave world, so they swim
 * the right way on lefts). Each species is a real model when one is listed in public/assets/wildlife/models.json
 * (generated with Tripo; see the README there), else a procedural stand-in built the way the finish's dolphins are.
 * A model faces +x (down the line), up +y, in metres; its swim is a tail beat (the stand-ins' tail meshes, or a bend
 * of the whole model along its length for a loaded one).
 */
export const WILDLIFE_LOOK={
 /** Body length (m) a loaded model is scaled to. */
 length:{dolphins:2.4,turtle:1.1,whale:13,orca:7,shark:3.4,jellyfish:.36,jetski:3.3,kayak:4.3,dinghy:3.8,loneski:3.3,kook:2.2} as Readonly<Record<Species,number>>,
 /** How far under the face (m) each swims. */depth:{dolphins:.35,turtle:.04,shark:.55,jellyfish:0,whale:0,orca:0,jetski:0,kayak:0,dinghy:0,loneski:0,kook:0} as Readonly<Record<Species,number>>,
 /** A hurdle's hull sits this share of its height under the water (the rest of it, riders and all, above; the dinghy's
  * share is of its height with its driver, inflatable-boat-crew.glb, keeping the hull's old waterline). */draft:{jetski:.12,kayak:.1,dinghy:.132,loneski:.2,kook:.02} as Readonly<Partial<Record<Species,number>>>,
 /** A breach as the warning goes: seconds and height (m) above the face. */dolphinBreach:{seconds:1.3,height:2.2,stagger:.35},
 /** Then they porpoise like real ones: each arcs out of the water every `every` s for `seconds`, this high (m). */porpoise:{every:3.4,seconds:.8,height:.9},
 /** A whale or orcas out the back: this far to seaward of the wave (m), and how high it rises (m). */breach:{whale:{seaward:32,rise:11},orca:{seaward:20,rise:6}},
} as const;
type Surface=(x:number,u:number)=>readonly [number,number,number];
interface Model {object:T.Object3D;swim(time:number):void;
 /** Its voice slot when someone aboard calls out (a listed model's `calls`). */calls?:string;
 /** A floating hurdle: its centre's height above the water so its hull sits at its draft. */float?:number}

// ── Procedural stand-ins: vertex-coloured shapes merged into one mesh, a separate tail/flipper mesh to beat. ──
function paint(g:T.BufferGeometry,colour:(x:number,y:number,z:number)=>number){
 const p=g.attributes.position,c=new T.Color(),a:number[]=[];
 for(let i=0;i<p.count;i++){c.setHex(colour(p.getX(i),p.getY(i),p.getZ(i)));a.push(c.r,c.g,c.b);}
 g.setAttribute('color',new T.Float32BufferAttribute(a,3));return g;
}
class Parts {
 readonly list:T.BufferGeometry[]=[];
 /** A tapered body along x (length, height, width), dark above and pale below. */
 body(length:number,height:number,width:number,top:number,belly:number,taper=(t:number)=>.5+.5*Math.sin(t*Math.PI*.86)){
  const g=new T.SphereGeometry(1,24,14),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),t=(x+1)/2,k=taper(t);p.setXYZ(i,x*length/2,p.getY(i)*height/2*k,p.getZ(i)*width/2*k);}
  this.list.push(paint(g,(_x,y)=>y<-height*.08?belly:top));return this;
 }
 ellipsoid(size:readonly [number,number,number],at:readonly [number,number,number],colour:number,below?:number){
  const g=new T.SphereGeometry(1,14,9);g.scale(...size);g.translate(...at);
  this.list.push(paint(g,(_x,y)=>below!==undefined&&y<at[1]?below:colour));return this;
 }
 /** A flat fin: triangles from a fan of points, both sides. */
 fin(points:readonly number[],colour:number){
  const g=new T.BufferGeometry(),n=points.length/3,index:number[]=[];
  for(let i=1;i<n-1;i++)index.push(0,i,i+1,0,i+1,i);
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(index);
  this.list.push(paint(g,()=>colour));return this;
 }
 merge(){
  const flat=this.list.map(g=>{const n=g.index?g.toNonIndexed():g.clone();n.deleteAttribute('uv');n.deleteAttribute('normal');return n;});
  // Welded back together so the bodies shade smooth, not faceted.
  const joined=mergeGeometries(flat,false)!,merged=mergeVertices(joined,1e-4);merged.computeVertexNormals();[...this.list,...flat,joined].forEach(g=>g.dispose());return merged;
 }
}
const skin=(roughness=.35)=>new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness,metalness:.02,side:T.DoubleSide});
function standIn(body:Parts,tail?:{parts:Parts;at:readonly [number,number,number];beat:(t:number,mesh:T.Mesh)=>void}):Model{
 const object=new T.Group(),material=skin();object.add(new T.Mesh(body.merge(),material));
 let tailMesh:T.Mesh|undefined;
 if(tail){tailMesh=new T.Mesh(tail.parts.merge(),material);tailMesh.position.set(...tail.at);object.add(tailMesh);}
 return {object,swim(t){if(tailMesh&&tail)tail.beat(t,tailMesh);}};
}
function dolphin():Model{
 const body=new Parts().body(2.2,.62,.6,0x5c7d8a,0xd7e3df)
  .ellipsoid([.22,.06,.07],[1.17,-.06,0],0x7d9ea8,0xc9d6d3)
  .ellipsoid([.34,.2,.21],[.8,.06,0],0x6f929c)
  .fin([-.2,.25,0,.12,.62,0,.34,.26,0],0x4f6f7b)
  .fin([.42,-.12,.18,-.05,-.3,.55,.1,-.17,.2],0x5e808b).fin([.42,-.12,-.18,-.05,-.3,-.55,.1,-.17,-.2],0x5e808b);
 const fluke=new Parts().fin([0,0,0,-.42,.03,-.5,-.5,0,-.12,-.32,0,0,-.5,0,.12,-.42,.03,.5],0x55767f);
 return standIn(body,{parts:fluke,at:[-1.08,0,0],beat:(t,m)=>{m.rotation.z=Math.sin(t*6.5)*.32;}});
}
function shark():Model{
 const body=new Parts().body(3.2,.78,.72,0x667780,0xe4e8e6,t=>.35+.65*Math.sin(Math.min(1,t*1.05)*Math.PI*.9))
  .ellipsoid([.42,.16,.2],[1.48,-.03,0],0x6c7d85,0xd8dcda)
  .fin([-.15,.3,0,.18,1.02,0,.55,.3,0],0x5a6a72)
  .fin([.55,-.2,.2,.05,-.42,.85,.25,-.25,.22],0x5f6f77).fin([.55,-.2,-.2,.05,-.42,-.85,.25,-.25,-.22],0x5f6f77)
  .fin([-.95,-.25,0,-1.1,-.48,0,-.8,-.27,0],0x5f6f77);
 const tail=new Parts().fin([0,0,0,-.62,.85,0,-.38,0,0,-.55,-.5,0],0x58676f);
 return standIn(body,{parts:tail,at:[-1.55,.02,0],beat:(t,m)=>{m.rotation.y=Math.sin(t*3.2)*.38;}});
}
function turtle():Model{
 const body=new Parts().ellipsoid([.55,.17,.44],[0,0,0],0x5b5531,0xc9b77f)
  .ellipsoid([.46,.07,.37],[0,.12,0],0x6b6235)
  .ellipsoid([.17,.1,.11],[.62,.02,0],0x7a7449,0xa59b6a)
  .ellipsoid([.22,.035,.09],[-.38,-.04,.33],0x6a6440).ellipsoid([.22,.035,.09],[-.38,-.04,-.33],0x6a6440);
 const flippers=new Parts().ellipsoid([.42,.035,.12],[-.05,0,.38],0x6e6843).ellipsoid([.42,.035,.12],[-.05,0,-.38],0x6e6843);
 return standIn(body,{parts:flippers,at:[.25,-.04,0],beat:(t,m)=>{m.rotation.x=Math.sin(t*1.6)*.35;}});
}
function whale(top=0x2b3337,belly=0x9ba5a8):Model{
 const body=new Parts().body(12.4,2.7,3.0,top,belly,t=>.32+.68*Math.sin(Math.min(1,t*1.04)*Math.PI*.82))
  .ellipsoid([1.4,.5,.9],[5.1,.55,0],0x323b40)
  .fin([-2.6,1.05,0,-1.9,1.55,0,-1.4,1.05,0],0x262d31)
  .fin([3.2,-.55,1.1,.4,-.9,4.9,.0,-.75,4.7,2.5,-.6,1.3],0xdfe6e5).fin([3.2,-.55,-1.1,.4,-.9,-4.9,0,-.75,-4.7,2.5,-.6,-1.3],0xdfe6e5);
 const fluke=new Parts().fin([0,0,0,-1.6,.12,-2.3,-2.1,0,-.5,-1.4,0,0,-2.1,0,.5,-1.6,.12,2.3],0x262d31);
 return standIn(body,{parts:fluke,at:[-6.1,0,0],beat:(t,m)=>{m.rotation.z=Math.sin(t*1.4)*.25;}});
}
function bluebottle():Model{
 const object=new T.Group();
 const float=new T.Mesh(new T.SphereGeometry(1,18,12),new T.MeshStandardMaterial({color:0x7fb8ff,emissive:0x2a5cff,emissiveIntensity:.45,roughness:.15,transparent:true,opacity:.82}));
 float.scale.set(.18,.08,.07);object.add(float);
 const crest=new T.Mesh(new T.SphereGeometry(1,14,8,0,Math.PI*2,0,Math.PI/2),new T.MeshStandardMaterial({color:0xc58cff,emissive:0x6a2cff,emissiveIntensity:.35,transparent:true,opacity:.7}));
 crest.scale.set(.15,.07,.015);crest.position.y=.05;object.add(crest);
 const strands:number[]=[];for(let i=0;i<9;i++){const x=(i/8-.5)*.22,z=((i*37)%9/9-.5)*.08,len=.6+((i*53)%7)/7*.7;strands.push(x,-.04,z,x+.05,-len,z+.04);}
 const lines=new T.BufferGeometry();lines.setAttribute('position',new T.Float32BufferAttribute(strands,3));
 const tentacles=new T.LineSegments(lines,new T.LineBasicMaterial({color:0x5d8cff,transparent:true,opacity:.75}));object.add(tentacles);
 return {object,swim(t){float.rotation.x=Math.sin(t*1.7)*.12;tentacles.rotation.z=Math.sin(t*.9)*.18;}};
}
/** An orca stand-in: the whale's shape, black and white, scaled to its length. */
function orca():Model{const m=whale(0x111417,0xe8eef0);m.object.scale.setScalar(7/13);return m;}
/** Hurdles' stand-ins until their models load: a jet ski and rider, a tandem kayak, a dinghy, a jet ski, a kook. */
function craft(hull:number,length:number,width:number,height:number,riders:number):Model{
 const parts=new Parts().ellipsoid([length/2,height/2,width/2],[0,0,0],hull,0x2b3236);
 for(let i=0;i<riders;i++)parts.ellipsoid([.22,.45,.22],[(i-(riders-1)/2)*length*.32,height/2+.45,0],0x2e3a44).ellipsoid([.13,.13,.13],[(i-(riders-1)/2)*length*.32,height/2+1,0],0xc99a76);
 const object=new T.Group();object.add(new T.Mesh(parts.merge(),skin()));return {object,swim(){},float:height*.4};
}
const STAND_INS:Record<Species,()=>Model>={dolphins:dolphin,shark,turtle,whale:()=>whale(),orca,jellyfish:bluebottle,
 jetski:()=>craft(0x2a7fc4,3.2,1.1,.8,1),kayak:()=>craft(0xd23b2c,4.2,.75,.35,2),dinghy:()=>craft(0xc8332b,3.6,1.7,.55,0),loneski:()=>craft(0x3a3f44,3.2,1.1,.7,0),kook:()=>craft(0xf1e6c8,2.2,.55,.08,1)};
/** Models that don't bend to swim. */
const RIGID:ReadonlySet<Species>=new Set(['jetski','kayak','dinghy','loneski','kook']);

// ── Loaded models (prop-models.ts): listed by species in models.json; a species without one keeps its stand-in. ──
/** A model's listing: `height` sizes it by its height (people) instead of its length; `draft` its own share under the
 * water in place of WILDLIFE_LOOK's (a boat with people aboard is taller, its hull sitting the same). A species may list
 * several (variants: the dinghy with a driver or a bikini girl, the jet ski empty or crewed, the kooks): each encounter
 * shows one of them. `calls`: the voice slot of whoever's aboard and calls out as the rider comes past (the bikini girl's,
 * on the loose jet ski and in the dinghy: sfx:bikini-girl-call). `weight`: how often it's the one shown, against its
 * species' other looks' (1 each unless listed): the loose ski's lifeguard look is rare, so it's nearly always the girls
 * (the user, Nov 15 2026: "still not seen or heard ... jetski girls riding along being cheeky"). */
interface ModelEntry {file:string;length?:number;height?:number;forward?:Forward;yaw?:number;bend?:'vertical'|'lateral'|'none';draft?:number;calls?:string;weight?:number}
type Look={model:PropModel;draft:number|undefined;calls?:string;weight:number};
const loaded=new Map<Species,Look[]>();
/** The models listed in public/assets/wildlife/models.json, loaded in the background. A `file` may point into the
 * props folder (`../props/kayak.glb`): the hurdles are props. */
export async function loadWildlifeModels(base='/assets/wildlife/'){
 let manifest:Partial<Record<Species,ModelEntry|ModelEntry[]>>;
 try{const r=await fetch(base+'models.json');if(!r.ok||!/json/.test(r.headers.get('content-type')??''))return;manifest=await r.json();}catch{return;}
 await Promise.all(Object.entries(manifest).map(async([species,listed])=>{
  if(!(species in STAND_INS)||!listed)return;
  const entries=(Array.isArray(listed)?listed:[listed]).filter(e=>e?.file);
  const models=await Promise.all(entries.map(async entry=>{
   const model=await loadPropModel(base+entry.file,{length:entry.length??WILDLIFE_LOOK.length[species as Species],height:entry.height,forward:entry.forward,yaw:entry.yaw,
    bend:entry.bend??(species==='shark'?'lateral':RIGID.has(species as Species)?'none':'vertical')});
   return model?{model,draft:entry.draft,...(entry.calls?{calls:entry.calls}:{}),weight:Number.isFinite(entry.weight)&&entry.weight!>0?entry.weight!:1}:undefined;
  }));
  const ok=models.filter((m):m is Look=>!!m);
  if(ok.length)loaded.set(species as Species,ok);
 }));
}
/** Whether a species' own model has loaded (else modelFor gives its stand-in). */
export const hasLoadedModel=(species:Species)=>loaded.has(species);
/** One of a species' models: `pick` (0-1) chooses among its variants, by their weights; the scenery's whales out to sea
 * (ambient-whales.ts) too. */
export function modelFor(species:Species,pick=0):Model{
 const variants=loaded.get(species);
 if(!variants)return STAND_INS[species]();
 const {model:real,draft:own,calls}=variants[pickWeighted(variants.map(v=>v.weight),pick)],draft=own??WILDLIFE_LOOK.draft[species];
 return {object:propInstance(real,species),swim(){},...(draft!==undefined?{float:-real.bottom-draft*real.size.y}:{}),...(calls?{calls}:{})};
}

// ── The view ──
const up=new T.Vector3(),fwd=new T.Vector3(),side=new T.Vector3(),basis=new T.Matrix4(),a=new T.Vector3();
/** The face's outward normal at (x, u) in the wave's frame (the cross-section's own plane). */
function faceNormal(surface:Surface,x:number,u:number,out:T.Vector3){
 const hi=surface(x,u+.012),lo=surface(x,u-.012);a.set(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);
 out.set(0,-a.z,a.y);if(out.y<0)out.negate();if(out.lengthSq()<1e-9)out.set(0,1,0);return out.normalize();
}
function orient(object:T.Object3D,forwardSign:number,normal:T.Vector3){
 up.copy(normal);fwd.set(forwardSign,0,0);side.crossVectors(fwd,up).normalize();fwd.crossVectors(up,side).normalize();
 basis.makeBasis(fwd,up,side);object.quaternion.setFromRotationMatrix(basis);
}
/** The kook riding the shoulder high under the lip (WILDLIFE.kook), so he never looks pasted on: he leans `lean` of the
 * way from the face's normal up to the sky (into the wave, his inside rail biting), and weaves along his line every
 * `weave` s, turning up to `turn` rad down the face and back up, `trim` u either side of it, the nose dipping `pitch` rad
 * as he goes down. His board pushes a wake (KOOK_WAKE). */
export const KOOK_RIDE={lean:.3,weave:3.4,turn:.2,trim:.008,pitch:.08} as const;
/** The kook's wake (jet-ski-wake.ts at a surfboard's size): a thin, faint white line off his tail, barely spreading, and
 * a little rail spray, full at his speed. */
export const KOOK_WAKE:WakeLook={full:3,idle:.4,trail:{life:1.3,longest:5,stern:.13,spread:.05,behind:.9,opacity:.34},
 spray:{count:140,life:[.3,.6],out:[.5,1.2],up:[.6,1.5],mist:.35,drop:[.04,.09],cloud:[.08,.18],stern:.35,from:[.2,-.7],side:.26}};
const sky=new T.Vector3(0,1,0),downFace=new T.Vector3();
/** Where the kook is in his weave at `t` s: how far down the face he's heading (-1 up to 1 down) and across his line (u,
 * up the face). */
export function kookWeave(t:number){const w=t/KOOK_RIDE.weave*Math.PI*2;return {down:Math.sin(w),trim:KOOK_RIDE.trim*Math.cos(w)};}
/** `down`: from kookWeave. */
function ride(object:T.Object3D,normal:T.Vector3,surface:Surface,x:number,u:number,down:number){
 const K=KOOK_RIDE,hi=surface(x,u+.012),lo=surface(x,u-.012),turn=K.turn*down;up.copy(normal).lerp(sky,K.lean).normalize();
 downFace.set(lo[0]-hi[0],lo[1]-hi[1],lo[2]-hi[2]).normalize();fwd.set(Math.cos(turn),0,0).addScaledVector(downFace,Math.sin(turn));
 fwd.addScaledVector(up,-fwd.dot(up)).normalize();side.crossVectors(fwd,up).normalize();
 basis.makeBasis(fwd,up,side);object.quaternion.setFromRotationMatrix(basis);object.rotateZ(-K.pitch*Math.max(0,down));
}
/** One encounter on screen. The view keeps its own clock of when it saw the warning and the end (the encounter's state
 * belongs to wildlife.ts and is only read here). */
interface Actor {encounter:Encounter;members:{model:Model;object:T.Object3D}[];ring?:T.Mesh;blow?:T.Group;shadow?:T.Mesh;drench?:T.Group;wake?:JetSkiWake;warnedAt:number;doneAt:number}
/** A whale's (or orca's) blow: soft puffs of mist rising and spreading, one every `every` s, to `height` m. */
const BLOW={puffs:8,every:2.6,seconds:1.8,height:6,width:3.2,opacity:.6} as const;
function mistTexture(){
 const size=64,canvas=document.createElement('canvas');canvas.width=canvas.height=size;const g=canvas.getContext('2d')!,c=size/2;
 const r=g.createRadialGradient(c,c,0,c,c,c);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.55,'rgba(245,250,250,.45)');r.addColorStop(1,'rgba(245,250,250,0)');
 g.fillStyle=r;g.fillRect(0,0,size,size);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;
}
/** The kayakers beaten (user, Oct 2026: "build the easy and medium ones"): the boat lurches and rocks out, hardest when
 * soaked or run down (`roll`/`yaw` rad, `heave` m down, dying away at `decay` /s, rocking at `rate` rad/s). */
/** A hurdle sprayed sinks (the user, Oct 19 2026: "it should sink them"): soaked, it capsizes over `capsize` s to `over`
 * radians, settles and goes under `depth` m over `sink` s from `settle` s, and is gone at `gone` s. */
export const HURDLE_SINK={capsize:.9,over:2.5,settle:.4,sink:1.7,depth:1.8,gone:2.4} as const;
export const KAYAK_REACT={air:{roll:.22,yaw:.12,heave:.12,decay:2,rate:7},spray:{roll:.5,yaw:.35,heave:.3,decay:1.3,rate:8},hit:{roll:1.05,yaw:.6,heave:.45,decay:.9,rate:5}} as const;
/** A lip move's spray coming down on them: puffs thrown over from his side (up the line, -x) onto the boat. */
const DRENCH={puffs:14,seconds:.75,stagger:.3,from:[2.8,2.6] as const,spread:1.4,size:[.5,1.9] as const,opacity:.9} as const;
/** After it is done with: dolphins swim on and turtles dive for this long (s); a stung float blinks this long. */
const LINGER={dolphins:3,turtle:1.6,shark:2,jellyfish:.6,jetski:6,kayak:6,dinghy:6,loneski:6,kook:6} as const;
export function createWildlifeView(parent:T.Object3D){
 const group=new T.Group();group.name='Wildlife on the wave';parent.add(group);
 const ringGeo=new T.TorusGeometry(1,.03,4,36),ringMat=new T.MeshBasicMaterial({color:0xe2fff8,transparent:true,opacity:.7,depthWrite:false});
 const mist=mistTexture();
 // The whales' and orcas' white water as they breach (whale-splash.ts: it was a ring on the water).
 const splash=createWhaleSplash(group);
 const shadowGeo=new T.CircleGeometry(1,24),shadowMat=new T.MeshBasicMaterial({color:0x0b1c22,transparent:true,opacity:.32,depthWrite:false});
 // `wave`: which list the live view shows (a new one, a new number); `replayed`: which recorded list a replay's does.
 let actors:Actor[]=[],shown:readonly Encounter[]=[],time=0,wave=0,replayed='';
 // This wave's members of each species (prop-audio.ts hears the jet ski hurdles' engines), kept with the actors.
 const bySpecies=new Map<Species,T.Object3D[]>(),none:readonly T.Object3D[]=[];
 // Those that can be heard now (prop-audio.ts: their calls): a pod in the face; a whale or orca from its blow until
 // just after it breaches, underwater or not. Refilled each frame, never reallocated.
 const audibleBy=new Map<Species,T.Object3D[]>([['dolphins',[]],['whale',[]],['orca',[]]]);
 const p=new T.Vector3(),n=new T.Vector3();
 // The first kayak's place and face normal (wave frame) as last drawn: the kayak cam (main.ts) films from it.
 const kayakAt=new T.Vector3(),kayakNormal=new T.Vector3();let kayakShown=false,kayakShore=1;
 function clear(){for(const actor of actors){actor.wake?.dispose();for(const m of actor.members)group.remove(m.object);for(const extra of [actor.ring,actor.shadow])if(extra){group.remove(extra);(extra.material as T.Material).dispose();}for(const puffs of [actor.blow,actor.drench])if(puffs){group.remove(puffs);puffs.children.forEach(c=>(c as T.Sprite).material.dispose());}}actors=[];replayed='';}
 function build(list:readonly Encounter[]){
  clear();
  bySpecies.clear();
  actors=list.map(encounter=>{
   const members=encounter.members.map(m=>{const model=modelFor(encounter.species,(m.phase/(Math.PI*2))%1);group.add(model.object);return {model,object:model.object};});
   const kin=bySpecies.get(encounter.species)??[];kin.push(...members.map(m=>m.object));bySpecies.set(encounter.species,kin);
   const actor:Actor={encounter,members,warnedAt:-1,doneAt:-1};
   if(encounter.species==='dolphins'){actor.ring=new T.Mesh(ringGeo,ringMat.clone());actor.ring.visible=false;actor.ring.rotation.x=-Math.PI/2;group.add(actor.ring);}
   if(encounter.species==='whale'||encounter.species==='orca'){actor.blow=new T.Group();for(let k=0;k<BLOW.puffs;k++)actor.blow.add(new T.Sprite(new T.SpriteMaterial({map:mist,transparent:true,depthWrite:false,fog:false,opacity:0})));actor.blow.visible=false;group.add(actor.blow);}
   if(encounter.species==='shark'){actor.shadow=new T.Mesh(shadowGeo,shadowMat.clone());actor.shadow.scale.set(2,1,.7);group.add(actor.shadow);}
   if(RIGID.has(encounter.species)){actor.ring=new T.Mesh(ringGeo,ringMat.clone());actor.ring.visible=false;actor.ring.rotation.x=-Math.PI/2;group.add(actor.ring);
    actor.drench=new T.Group();for(let k=0;k<DRENCH.puffs;k++){const puff=new T.Sprite(new T.SpriteMaterial({map:mist,transparent:true,depthWrite:false,fog:false,opacity:0}));
     puff.userData.seed=[Math.random(),Math.random(),Math.random(),Math.random()];actor.drench.add(puff);}actor.drench.visible=false;group.add(actor.drench);}
   // A jet ski under way throws its wake and spray (jet-ski-wake.ts).
   // (The loose ski too: the bikini girls' gives chase, RIDE_ALONG.)
   if(encounter.species==='jetski'||encounter.species==='loneski')actor.wake=createJetSkiWake(group);
   // So does the kook's board, smaller.
   if(encounter.species==='kook')actor.wake=createJetSkiWake(group,KOOK_WAKE);
   return actor;
  });
 }
 const ring=(mesh:T.Mesh|undefined,k:number,at:readonly [number,number,number],size:number,grow:number)=>{
  if(!mesh)return;mesh.visible=k>=0&&k<=1;if(!mesh.visible)return;
  mesh.position.set(at[0],at[1]+.05,at[2]);mesh.scale.setScalar(size+k*grow);(mesh.material as T.MeshBasicMaterial).opacity=.7*(1-k);
 };
 /** The spray coming down on the kayakers (sprayed: the first moments after), and the ring where it lands. */
 function drench(actor:Actor,since:number,at:readonly [number,number,number]){
  const puffs=actor.drench,on=actor.encounter.how==='spray'&&actor.doneAt>=0&&since<DRENCH.seconds+DRENCH.stagger;
  if(!puffs)return;puffs.visible=on;ring(actor.ring,on?since/(DRENCH.seconds+DRENCH.stagger):-1,at,.8,3.2);if(!on)return;
  puffs.position.set(at[0],at[1],at[2]);
  puffs.children.forEach((puff,j)=>{
   const sprite=puff as T.Sprite,[a,b,c,d]=sprite.userData.seed as number[],t=(since-j/DRENCH.puffs*DRENCH.stagger)/DRENCH.seconds;
   sprite.visible=t>0&&t<1;if(!sprite.visible)return;
   // From up the line, over the top, down onto the boat.
   const fromX=-DRENCH.from[0]*(.7+.6*a),fromY=DRENCH.from[1]*(.7+.6*b),toX=(c-.5)*DRENCH.spread,toZ=(d-.5)*DRENCH.spread;
   sprite.position.set(fromX+(toX-fromX)*t,fromY*(1-t)+.25+Math.sin(t*Math.PI)*.9,(c-.5)*DRENCH.spread*.6*(1-t)+toZ*t);
   sprite.scale.setScalar(DRENCH.size[0]+(DRENCH.size[1]-DRENCH.size[0])*t);sprite.material.opacity=DRENCH.opacity*Math.sin(Math.min(1,t*1.4)*Math.PI*.5)*(1-t);
  });
 }
 // A jet ski hurdle's wake and spray (jet-ski-wake.ts), on the face it runs along, as fast as it runs (stopped once it's
 // done with: aired, sprayed or run down).
 const skiPose:JetSkiPose={at:new T.Vector3(),forward:new T.Vector3(),up:new T.Vector3(),speed:0};
 let faceAt:Surface=()=>[0,0,0],faceX=0,faceU=0,faceWay=-1,faceMetres=1;
 const faceWater:WakeWater=(behind,across,out)=>{const w=faceAt(faceX-faceWay*behind,Math.max(0,faceU+across/faceMetres));return out.set(w[0],w[1],w[2]);};
 function skiWake(wake:JetSkiWake,e:Encounter,x:number,u:number,at:readonly [number,number,number],normal:T.Vector3,stopped:number|undefined,surface:Surface,clock:number,run?:number){
  const hi=surface(x,u+.01),lo=surface(x,u-.01);
  faceAt=surface;faceX=x;faceU=u;faceWay=Math.sign(run??e.speed)||-1;faceMetres=Math.max(.5,Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/.02);
  skiPose.at.set(at[0],at[1],at[2]);skiPose.forward.set(faceWay,0,0);skiPose.up.copy(normal);skiPose.speed=Math.abs(run??e.speed);skiPose.travelled=faceWay*x;skiPose.stopped=stopped;
  wake.update(clock,skiPose,faceWater);
 }
 /** Draws the encounters as they are now on the wave's surface (the live view's and a replay's alike); `clock`: the
  * wave's (the jet skis' spray flies on it, slowed with the ride). */
 function draw(surface:Surface,clock:number){
  splash.begin();
  for(const heard of audibleBy.values())heard.length=0;
  kayakShown=false;
  for(const actor of actors){
   const e=actor.encounter;
   if(e.warned&&actor.warnedAt<0)actor.warnedAt=time;
   if(e.done&&actor.doneAt<0)actor.doneAt=time;
   // Riding along with him (RIDE_ALONG): not left behind yet.
   if(e.along?.rolling)actor.doneAt=time;
   const since=actor.doneAt<0?0:time-actor.doneAt,linger=e.species==='whale'||e.species==='orca'?0:LINGER[e.species];
   const heard=audibleBy.get(e.species);
   if(heard&&(e.species==='dolphins'?actor.doneAt<0||since<linger:e.warned&&(actor.doneAt<0||since<3)))for(const m of actor.members)heard.push(m.object);
   actor.members.forEach((m,i)=>{
    const member=e.members[i];m.model.swim(time+member.phase);
    const x=e.x+member.dx,u=e.u+member.du;
    m.object.visible=actor.doneAt<0||since<(RIGID.has(e.species)&&(e.how==='spray'||e.species==='kook')?HURDLE_SINK.gone:linger);
    switch(e.species){
     case 'whale':case 'orca':{
      // Out the back, seaward of the wave; under until it breaches: up out of the water nose high, and back down.
      const look=WILDLIFE_LOOK.breach[e.species],front=surface(x,.2),back=surface(x,.98);p.set(back[0],back[1],back[2]);
      n.set(0,0,back[2]-front[2]).normalize();p.addScaledVector(n,look.seaward);
      const s=e.breach<0?-1:e.breach/WILDLIFE[e.species].seconds,arc=s<0?0:Math.sin(Math.min(1,s)*Math.PI);
      m.object.visible=s>=0&&s<=1;
      m.object.position.set(p.x,p.y-look.rise*.55+arc*look.rise*1.55,p.z);
      m.object.rotation.set(Math.sin(Math.max(0,s)*Math.PI)*.6,0,Math.PI/2*(1-Math.max(0,s)*1.4)*.8);
      if(actor.blow){
       const show=e.warned&&e.breach<0,k=((time-Math.max(0,actor.warnedAt))%BLOW.every)/BLOW.seconds,small=e.species==='orca'?.6:1;actor.blow.visible=show&&k<=1;
       if(actor.blow.visible){actor.blow.position.set(p.x,p.y,p.z);actor.blow.children.forEach((puff,j)=>{const at=Math.min(1,k*1.4-j/BLOW.puffs*.4),sprite=puff as T.Sprite;
        sprite.visible=at>0;if(!sprite.visible)return;sprite.position.set(0,(.4+at*BLOW.height*(.45+.55*j/BLOW.puffs))*small,0);sprite.scale.setScalar((.6+at*BLOW.width)*small);sprite.material.opacity=BLOW.opacity*Math.sin(Math.min(1,at)*Math.PI)*(1-k*.5);});}
      }
      // Its white water (whale-splash.ts) as it bursts up through the surface (s .115) and crashes back through it (s
      // .885): on its breach's clock, then the view's own once the encounter is done with (so a replay draws it too).
      const W=WILDLIFE[e.species],after=e.breach<0?-1:e.done&&actor.doneAt>=0?W.seconds+time-actor.doneAt:e.breach,size=e.species==='orca'?.55:1,seed=e.id*7919+(e.species==='orca'?17:3);
      if(after>=0){splash.add('launch',p.x,p.y,p.z,0,after-W.seconds*.115,seed,size);splash.add('land',p.x,p.y,p.z,0,after-W.seconds*.885,seed+1,size);}
      return;}
     case 'dolphins':{
      // In the face; each breaches once as the warning goes, staggered.
      const q=surface(x,u);faceNormal(surface,x,u,n);p.set(q[0],q[1],q[2]).addScaledVector(n,-WILDLIFE_LOOK.depth.dolphins);
      const B=WILDLIFE_LOOK.dolphinBreach,P=WILDLIFE_LOOK.porpoise,t=actor.warnedAt<0?-1:(time-actor.warnedAt-i*B.stagger)/B.seconds;
      const cycle=((time+member.phase)%P.every)/P.seconds,breaching=t>=0&&t<=1,arc=breaching?t:cycle<=1?cycle:-1;
      const jump=arc>=0?Math.sin(arc*Math.PI)*(breaching?B.height:P.height):Math.sin(time*1.3+i)*.08;
      p.addScaledVector(n,arc>=0?jump+WILDLIFE_LOOK.depth.dolphins*Math.sin(arc*Math.PI):jump);
      m.object.position.copy(p);orient(m.object,1,n);m.object.rotateZ(arc>=0?Math.cos(arc*Math.PI)*(breaching?.7:.45):Math.sin(time*1.3+i)*.05);
      if(i===0)ring(actor.ring,t<0?-1:t<.2?t/.2:t>.8&&t<1.2?(t-.8)/.4:-1,q,.6,1.8);
      return;}
     case 'turtle':{
      const q=surface(x,u);faceNormal(surface,x,u,n);
      p.set(q[0],q[1],q[2]).addScaledVector(n,-WILDLIFE_LOOK.depth.turtle-(e.rewarded?since:0));m.object.position.copy(p);orient(m.object,1,n);m.object.rotateY(Math.sin(time*.3)*.3);return;}
     case 'shark':{
      const q=surface(x,u);faceNormal(surface,x,u,n);p.set(q[0],q[1],q[2]).addScaledVector(n,-WILDLIFE_LOOK.depth.shark);
      m.object.position.copy(p);orient(m.object,Math.sign(e.speed)||-1,n);m.object.rotateY(Math.sin(time*1.6)*.12);
      if(actor.shadow){actor.shadow.visible=m.object.visible;actor.shadow.position.set(q[0],q[1],q[2]).addScaledVector(n,-1.1);actor.shadow.quaternion.copy(m.object.quaternion);actor.shadow.rotateX(-Math.PI/2);}
      return;}
     case 'jetski':case 'kayak':case 'dinghy':case 'loneski':case 'kook':{
      // Afloat on the face, bow up the line toward him; the kayakers shake with rage once they've seen him coming. The
      // kook rides down the line ahead of him, weaving high on the shoulder (KOOK_RIDE).
      const kook=e.species==='kook',weave=kook?kookWeave(time+member.phase*2):undefined,fu=u+(weave?.trim??0);
      // The loose ski's girls giving chase (RIDE_ALONG): turned about down the line, her nose up as she runs.
      const along=e.species==='loneski'&&e.along?.rolling?e.along:undefined,turned=along?along.turn*along.turn*(3-2*along.turn):0,running=along?Math.min(1,along.v/8):0;
      const q=surface(x,fu);faceNormal(surface,x,fu,n);p.set(q[0],q[1],q[2]).addScaledVector(n,m.model.float??.3);
      m.object.position.copy(p);
      if(weave)ride(m.object,n,surface,x,fu,weave.down);else orient(m.object,Math.sign(e.speed)||-1,n);
      const angry=e.species==='kayak'&&actor.warnedAt>=0;let roll=angry?Math.sin(time*13+member.phase)*.18:Math.sin(time*1.1+member.phase)*.05,yaw=0;
      if(e.species==='kayak'){
       // Beaten: the boat lurches (soaked, run down) or rocks in his wake (aired), and rocks out.
       const k=actor.doneAt<0?undefined:e.hit?KAYAK_REACT.hit:e.how==='air'?KAYAK_REACT.air:undefined;
       if(k){const fade=Math.exp(-since*k.decay);roll+=k.roll*fade*Math.sin(since*k.rate);yaw=k.yaw*fade*Math.sin(since*k.rate*.6);m.object.position.addScaledVector(n,-k.heave*fade*Math.abs(Math.sin(since*k.rate*.5)));}
       if(i===0&&m.object.visible){kayakAt.copy(p);kayakNormal.copy(n);kayakShown=true;kayakShore=Math.sign(surface(x,.1)[2]-surface(x,.9)[2])||1;}
      }
      if(i===0)drench(actor,since,q);
      // Sprayed: it capsizes and goes under (HURDLE_SINK). The kook, beaten any way, falls off the same way.
      if((e.how==='spray'||e.species==='kook')&&actor.doneAt>=0){
       const S=HURDLE_SINK,ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
       roll+=S.over*ease(since/S.capsize)*(member.phase>=0?1:-1);m.object.position.addScaledVector(n,-S.depth*ease((since-S.settle)/S.sink));
      }
      m.object.rotateY(e.species==='dinghy'?member.phase:e.species==='loneski'?Math.sin(time*.4+member.phase)*.25*(1-turned)+Math.PI*turned:yaw);m.object.rotateX(roll);
      m.object.rotateZ(e.species==='jetski'?.08+Math.sin(time*3)*.04:e.species==='kook'?Math.sin(time*2.3+member.phase)*.07:Math.sin(time*.9+member.phase)*.03*(1-running)+(.08+Math.sin(time*3)*.04)*running);
      if(actor.wake){if(m.object.visible&&(e.species!=='loneski'||along))skiWake(actor.wake,e,x,fu,q,n,along?undefined:actor.doneAt<0?undefined:since,surface,clock,along?along.v:undefined);else actor.wake.hide();}
      return;}
     case 'jellyfish':{
      const q=surface(x,u);faceNormal(surface,x,u,n);p.set(q[0],q[1]+Math.sin(time*1.4+member.phase)*.03,q[2]);m.object.position.copy(p);orient(m.object,1,n);m.object.rotateY(member.phase);
      if(member.stung)m.object.visible=false;return;}
    }
   });
  }
  splash.end();
 }
 return {
  group,
  /** This wave's members of a species, as built (the same array until the encounters change). */
  members(species:Species):readonly T.Object3D[]{return bySpecies.get(species)??none;},
  /** The kayakers' boat in world space, the face's normal there, the way down the line and toward the beach (the
   * trough's side of the wave) (false: none on screen). */
  kayakAnchor(position:T.Vector3,normal:T.Vector3,along?:T.Vector3,shore?:T.Vector3){
   if(!kayakShown)return false;group.updateWorldMatrix(true,false);
   position.copy(kayakAt).applyMatrix4(group.matrixWorld);normal.copy(kayakNormal).transformDirection(group.matrixWorld);
   along?.set(1,0,0).transformDirection(group.matrixWorld);shore?.set(0,0,kayakShore).transformDirection(group.matrixWorld);return true;
  },
  /** The voice slot of whoever's aboard an encounter as drawn, who calls out as he comes past (the bikini girl: none for
   * the other looks, or before the models have loaded). */
  calls(encounter:Encounter){return actors.find(a=>a.encounter===encounter)?.members.find(m=>m.model.calls)?.model.calls;},
  /** Where whoever calls out from an encounter is (world space; false: no one drawn there who calls). */
  callerAt(encounter:Encounter,out:T.Vector3){const m=actors.find(a=>a.encounter===encounter)?.members.find(m=>m.model.calls);if(!m?.object.visible)return false;m.object.getWorldPosition(out);return true;},
  /** Those of a species that can be heard now (dolphins, whales, orcas; the same array, refilled each frame). */
  audible(species:Species):readonly T.Object3D[]{return audibleBy.get(species)??none;},
  /** Each frame: this wave's encounters (rebuilt when the list changes) on the wave's surface now; `clock`: the wave's
   * (none: the view's own). */
  update(list:readonly Encounter[],dt:number,surface:Surface,clock?:number){
   time+=Math.max(0,Math.min(.1,dt));swimClock.value=time;
   if(list!==shown){shown=list;wave++;build(list);}
   draw(surface,clock??time);
  },
  /** This frame's encounters as drawn, for the replay studio to draw again (wildlife-replay.ts; none: none on this wave). */
  frame():WildlifeFrame|undefined{return actors.length?{wave,time:Math.round(time*1e3)/1e3,list:actors.map(a=>encounterFrame(a.encounter,a.warnedAt,a.doneAt))}:undefined;},
  /** A replay's encounters (on a view of its own, never the live one): as recorded in frame `a`, eased toward the next,
   * `b`, by `mix`, on the replayed wave's surface and `clock` (none: the view's). None (a clip saved before they were
   * recorded): hidden. */
  replay(a:WildlifeFrame|undefined,b:WildlifeFrame|undefined,mix:number,surface:Surface,clock?:number){
   group.visible=!!a;if(!a)return;
   const key=wildlifeFrameKey(a),next=b&&wildlifeFrameKey(b)===key?b:undefined,k=next?mix:0;
   if(key!==replayed){build(a.list.map(encounterFromFrame));replayed=key;}
   time=a.time+((next?.time??a.time)-a.time)*k;swimClock.value=time;
   actors.forEach((actor,i)=>{const f=a.list[i];applyEncounterFrame(actor.encounter,f,next?.list[i],k);actor.warnedAt=f.warnedAt??-1;actor.doneAt=f.doneAt??-1;});
   draw(surface,clock??time);
  },
  clear,
  dispose(){clear();splash.dispose();ringGeo.dispose();shadowGeo.dispose();ringMat.dispose();shadowMat.dispose();mist.dispose();group.removeFromParent();},
 };
}
export type WildlifeView=ReturnType<typeof createWildlifeView>;
