import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {SURFER_IDS,isSecretSurferId,type RiderId,type SecretSurferId,type SurferId} from './surf-roster';
import type {BoardshortPanel} from './select-boardshorts';
import {dressLookParts,type LookParts} from './surfer-look-parts';

/** Each roster surfer's own look, the same at player select and on the wave (user, 9 Oct 2026: in play every
 * surfer looked like the first one, then bald, whoever was picked): hair colour (none: a shaved head) and
 * crop, and the side panel printed down the outside of each leg of his boardshorts (10-15 cm wide). */
export interface SurferLook extends LookParts {hair?:number;/** Hair sat closer to the scalp (1 as modelled). */crop:number;/** Long at the back over the short crop. */mullet?:boolean;/** A few days' growth on the jaw, chin and lip. */stubble?:boolean;panel:BoardshortPanel}
/** The eight (user, 24 Nov 2026: the game is PUNX now and uses nobody's likeness: "more punk, more radical and more
 * hillbilly"; "weird haircuts, tattoos, scars, jean shorts, hillbilly clothing, goatees, beards, and character").
 * Original characters, slot for slot with SURFER_IDS (surf-roster.ts has their names); the parts: surfer-look-parts.ts.
 * `cloth` on a panel: jean shorts (denim), in place of the black pair. */
const DENIM=0x34506f,STONEWASH=0x7393b4,RAW_DENIM=0x2f4666;
const LOOKS:SurferLook[]=[
 // Cletus Rawlins: sun-bleached mullet, handlebar moustache over stubble, a sunburn, patched jean shorts.
 {hair:0x7a5a34,crop:1,mullet:true,stubble:true,beard:'handlebar',burn:true,scars:['brow'],ink:['bands-r'],skin:0xffe9de,
  panel:{style:'patches',width:.14,color:0xd9a441,color2:0xb5482f,cloth:DENIM}},
 // Spike Dooley: a tall lime mohawk on shaved sides, goatee, a full sleeve and stick-and-poke bolts, tartan.
 {hair:0x1c1714,crop:1,cut:'mohawk',tips:0x7be02c,buzz:{color:0x241b14},beard:'goatee',ink:['sleeve-l','bolts'],
  panel:{style:'tartan',width:.15,color:0xc7302b,color2:0xf2d23a}},
 // Tico Navalha: bleached leopard-spot buzz cut, a rat tail, chinstrap beard, wings across the chest, leopard print.
 {hair:0xe6d28f,crop:1,cut:'none',roots:0x241a12,buzz:{color:0xdcc680,spots:0x2a1c12},back:'rat-tail',beard:'chinstrap',ink:['chest','bands-l'],skin:0xf2d9c4,
  panel:{style:'leopard',width:.15,color:0xff4fa0,color2:0x15110d}},
 // Makoa Grimes: blue liberty spikes, both arms sleeved, a shark's bite in his ribs, two-tone check.
 {hair:0x15151b,crop:1,cut:'spikes',tips:0x2f7bff,buzz:{color:0x15151b},stubble:true,ink:['sleeve-l','sleeve-r'],scars:['bite'],skin:0xe9cdb4,
  panel:{style:'check',width:.13,color:0xf2f2ee,color2:0x141518}},
 // Dazza Muldoon: a ginger skullet (bald on top, long at the back), full beard, sunburnt in a blue singlet, stonewash.
 {hair:0xb5522a,crop:1,cut:'none',roots:0x8a3210,back:'skullet',beard:'full',burn:true,ink:['bands-l','bands-r'],skin:0xffddd0,top:{style:'singlet',color:0x2d5f9e,color2:0x1d3f70},
  panel:{style:'hazard',width:.12,color:0xffd23a,color2:0x141518,cloth:STONEWASH}},
 // Gaz Feral: a pink bihawk, mutton chops, a scar down one cheek, a sleeveless flannel left open.
 {hair:0x2a1d14,crop:1,cut:'bihawk',tips:0xff3fa4,buzz:{color:0x2a1d14},beard:'chops',scars:['cheek'],ink:['neck','belly-star'],top:{style:'flannel',color:0xb3261e,color2:0x1a1512},
  panel:{style:'twin',width:.12,color:0xff3fa4,color2:0xf2f2ee}},
 // Earl Tibbs: trucker cap over a mullet, a beard to his chest, overalls with one strap undone over raw denim.
 {hair:0x3a2a1c,crop:1,mullet:true,beard:'long',burn:true,cap:{front:0xf2ead6,back:0x3f7a4f},top:{style:'overalls',color:RAW_DENIM,color2:0xd9a441},
  panel:{style:'camo',width:.15,color:0x5a6b3a,color2:0x2c3320,cloth:RAW_DENIM}},
 // Bluey Finnegan: a shock of orange hair, handlebar moustache, a web across his back, one sleeve, an old chest scar.
 {hair:0xff6a1a,crop:1,roots:0x6a3a18,beard:'handlebar',ink:['back-web','sleeve-r','neck'],scars:['chest'],skin:0xffe4d6,
  panel:{style:'zigzag',width:.15,color:0xd8f02c,color2:0xf2f2ee}},
];
export const SURFER_LOOKS:Readonly<Record<SurferId,SurferLook>>=Object.fromEntries(SURFER_IDS.map((id,i)=>[id,LOOKS[i]])) as Record<SurferId,SurferLook>;
/** Secret surfers' looks on the game's own body (until their own rigged model rides: surf-roster.ts). */
export const SECRET_LOOKS:Readonly<Record<SecretSurferId,SurferLook>>={'fantasy-queen':{hair:0xe6dfcf,crop:1,panel:{style:'zigzag',width:.15,color:0xd9c6ff,color2:0xf4efe2}},
 'jackal-princess':{hair:0x15110d,crop:1,panel:{style:'twin',width:.14,color:0xe9c46a,color2:0x1d3f8f}},
 'crimson-knight':{hair:0x161414,crop:1,panel:{style:'solid',width:.15,color:0xc8262c,color2:0}},
 'cyber-monk':{crop:1,panel:{style:'chevron',width:.13,color:0xff8a3d,color2:0}},
 'lizard-king':{crop:1,panel:{style:'diagonal',width:.14,color:0x8fb85a,color2:0}},
 'varkor-bloomdaw':{hair:0x3a2a1e,crop:.985,panel:{style:'check',width:.13,color:0x8e2a22,color2:0xd8c8b0}},
 'akane-shiro':{hair:0xb02a22,crop:1,panel:{style:'dots',width:.12,color:0xff7a8a,color2:0}}};
export const surferLook=(id:RiderId):SurferLook=>isSecretSurferId(id)?SECRET_LOOKS[id]:SURFER_LOOKS[id];
/** No print: boardshorts with the panel shader before a surfer is known. */
export const PLAIN_PANEL:BoardshortPanel={style:'solid',width:0,color:0,color2:0};

/** The roster's real hair: the CC0 Quaternius beach crowd's, fitted to the same base body as the roster and the
 * game's rider (the same Head bone rest: the crowd's own placement fits). */
export const LOOK_HAIR_URL='/assets/tavarua-cc/crowd-male.glb';
type HairSource={geometry:T.BufferGeometry;material:T.MeshStandardMaterial;position:T.Vector3;quaternion:T.Quaternion};
let hair:Promise<HairSource>|undefined;
/** The crowd's hair, loaded once; the rest of that model (bodies, faces, their textures) is let go. */
export function loadLookHair(){
 return hair??=new GLTFLoader().setPriority('high').loadAsync(LOOK_HAIR_URL).then(gltf=>{
  const mesh=gltf.scene.getObjectByName('BeachHair') as T.Mesh|undefined;
  if(!mesh)throw new Error('The beach crowd has no BeachHair');
  const kept={geometry:mesh.geometry,material:mesh.material as T.MeshStandardMaterial,position:mesh.position.clone(),quaternion:mesh.quaternion.clone()};
  gltf.scene.traverse(o=>{
   if(!(o instanceof T.Mesh)||o===mesh)return;
   o.geometry.dispose();
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(m===kept.material)continue;
    for(const value of Object.values(m))if(value instanceof T.Texture&&!Object.values(kept.material).includes(value))value.dispose();
    m.dispose();
   }
  });
  return kept;
 });
}
/** Where a body's head is, for hair cut to the roster body: its eye line [height, forward] (m, the model at rest,
 * +z the face) and the head's size beside the roster's. */
export interface HeadFit {eyes:readonly [number,number];scale:number}
export const ROSTER_HEAD:HeadFit={eyes:[1.699,.066],scale:1};
/** The first surfer's own select-screen body (characters/cletus-rawlins/anatomy.glb): a smaller head, set lower and further forward. */
export const ANATOMY_HEAD:HeadFit={eyes:[1.638,.134],scale:.93};
const noise=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
/** A mullet's long back (user's reference, 24 Nov 2026: wavy sun-bleached hair past the shoulders under a short
 * shaggy top): layers of wavy tapering locks from under the crop down the back to the shoulder blades, the sides
 * left short. Draped over this body's own surface at rest (`points`, its vertices): each lock
 * hangs from the skull and lies on whatever it meets below. `weight` per vertex: 0 at the head, 1 on the neck's base,
 * 2 on the upper back (how far down the spine it rides: createLookMullet). */
export interface BackShape {/** Each layer of locks: how many, their length, lift off the skin and width (m). */layers:number[][];/** How far round from straight behind they start (rad). */spread:number;/** How far under the crop's crown they start (m): a bald head's ring of hair. */crown?:number}
const MULLET:BackShape={layers:[[7,.44,0,.07],[10,.4,.01,.05],[9,.33,.02,.046]],spread:.82};
export function createMulletGeometry(points:T.BufferAttribute|T.InterleavedBufferAttribute,head:HeadFit=ROSTER_HEAD,shape:BackShape=MULLET){
 const k=head.scale,eyeY=head.eyes[0],middle=head.eyes[1]-.081*k,Y0=eyeY-.42,DY=.01,NY=56,NA=72;
 // The body's reach from the head's upright axis, by height and bearing (0 = straight behind, +x side positive).
 const reachMap=new Float32Array(NY*NA);
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)-middle,row=Math.floor((y-Y0)/DY);
  // (Not the arms, out to the sides at rest.)
  if(row<0||row>=NY||Math.abs(x)>.15)continue;
  const col=Math.floor((Math.atan2(x,-z)/(Math.PI*2)+.5)*NA)%NA,r=Math.hypot(x,z);
  if(r>reachMap[row*NA+col])reachMap[row*NA+col]=r;
 }
 // (Widened a cell each way, so a lock between two samples still clears the higher.)
 const wide=reachMap.map((_,i)=>{
  const row=Math.floor(i/NA),col=i%NA;let r=0;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)r=Math.max(r,reachMap[T.MathUtils.clamp(row+dr,0,NY-1)*NA+(col+dc+NA)%NA]*(dr||dc?.985:1));
  return r;
 });
 const surface=(y:number,a:number)=>{
  const fy=T.MathUtils.clamp((y-Y0)/DY-.5,0,NY-1.001),fa=((a/(Math.PI*2)+.5)*NA-.5+NA)%NA,r0=Math.floor(fy),c0=Math.floor(fa),ky=fy-r0,ka=fa-c0,c1=(c0+1)%NA;
  return (wide[r0*NA+c0]*(1-ka)+wide[r0*NA+c1]*ka)*(1-ky)+(wide[(r0+1)*NA+c0]*(1-ka)+wide[(r0+1)*NA+c1]*ka)*ky;
 };
 const pos:number[]=[],uv:number[]=[],color:number[]=[],weight:number[]=[],index:number[]=[],SEGMENTS=20,SIDES=6;
 const lock=(from:number,to:number,top:number,bottom:number,width:number,lift:number,seed:number)=>{
  const base=pos.length/3,u0=.17+noise(seed)*.42,v0=.5+noise(seed+7)*.2,phase=noise(seed+3)*6.3,wave=.7+noise(seed+5)*.6,length=top-bottom;
  const bearing=(t:number)=>from+(to-from)*T.MathUtils.smoothstep(t,.1,.55),reaches:number[]=[];
  // Hung from the skull: it swings in under the head only gently, and lies on the neck, shoulders and back below.
  for(let s=0,r=0;s<=SEGMENTS;s++){
   const t=s/SEGMENTS;r=Math.max(surface(top-length*t,bearing(t))+.002+.005*Math.min(1,t*6)+lift*Math.min(1,t*4),r-length/SEGMENTS*.45);reaches.push(r);
  }
  // (Eased along its length, never inside what it lies on.)
  for(let pass=0;pass<2;pass++)for(let s=1;s<SEGMENTS;s++)reaches[s]=Math.max(reaches[s],(reaches[s-1]+reaches[s]*2+reaches[s+1])/4);
  for(let s=0;s<=SEGMENTS;s++){
   const t=s/SEGMENTS,y=top-length*t,a=bearing(t),reach=reaches[s];
   // Waves that open up down its length (tight at the scalp), across and in-and-out.
   const curl=Math.min(1,t*1.6)*wave,across0=Math.sin(t*length*52+phase)*.008*curl,out0=Math.cos(t*length*40+phase*1.7)*.003*curl;
   // Narrow where it leaves the scalp, full most of its length, then drawn to a blunt end.
   const girth=t<.12?.4+5*t:t<.6?1:Math.max(.25,Math.pow(1-(t-.6)/.4,.6)),sin=Math.sin(a),cos=Math.cos(a);
   const x=sin*(reach+out0)+cos*across0,z=middle-cos*(reach+out0)+sin*across0;
   for(let j=0;j<=SIDES;j++){
    // (The seam down the inside, against the neck.)
    const p=j/SIDES*Math.PI*2-Math.PI/2,across=Math.cos(p)*width/2*girth,out=Math.sin(p)*.0075*k*girth;
    pos.push(x+cos*across+sin*out,y,z+sin*across-cos*out);uv.push(u0+j/SIDES*.07,v0+t*length*.9);
    // Darker at the roots, sun-bleached to the ends.
    const shade=.7+.75*Math.pow(t,.8)+(noise(seed+11)-.5)*.14;color.push(shade,shade*(.97+.03*t),shade*(.9+.02*t));
    weight.push(T.MathUtils.clamp((eyeY-.035*k-y)/(.1*k),0,1)+T.MathUtils.clamp((eyeY-.15*k-y)/(.1*k),0,1));
   }
  }
  for(let s=0;s<SEGMENTS;s++)for(let j=0;j<SIDES;j++){
   const a=base+s*(SIDES+1)+j,b=a+SIDES+1;index.push(a,b,a+1,a+1,b,b+1);
  }
 };
 const crown=eyeY+(.09-(shape.crown??0))*k,BACK=shape.spread;
 // Down the back from the crown, in a strip no wider than the back of the head: a broad flat layer against the skin,
 // then two of looser locks; the longest reach the shoulder blades. Nothing from the temples or round the ears, and
 // nothing forward over the shoulders: the sides stay cut right back, an undercut (user, 24 Nov 2026: "less long
 // hair around the sides and a stronger undercut").
 shape.layers.forEach(([count,length,lift,width],layer)=>{
  for(let i=0;i<count;i++){
   const a=((i+.5)/count*2-1)*BACK,seed=layer*100+i,side=Math.pow(Math.abs(a)/BACK,2);
   lock(a,a*(.8+.1*noise(seed+2)),crown-.035*side+layer*.004,crown-(length-.07*side+(noise(seed)-.5)*.04)*k,width*k,lift*k,seed);
  }
 });
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));geometry.setAttribute('weight',new T.Float32BufferAttribute(weight,1));
 geometry.setIndex(index);geometry.computeVertexNormals();
 return geometry;
}
/** A head of the crowd's hair for a roster body's Head bone, in its own material (tinted per look). */
export function createLookHair(source:HairSource){
 const material=source.material.clone();material.roughness=.55;material.side=T.DoubleSide;
 // (Its own geometry: the select screen disposes a body's meshes when it lets the body go.)
 const mesh=new T.Mesh(source.geometry.clone(),material);mesh.name='Look hair';
 mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);
 return mesh;
}
/** The mullet's long back for this body, shown for the looks that wear one (tintLookHair, through `hair`). It rides
 * the body's own skeleton: its roots with the head, its length with the neck and upper back, so it stays on his
 * shoulders as he looks round. */
export function createLookMullet(hair:T.Mesh,body:T.SkinnedMesh,head:HeadFit=ROSTER_HEAD){
 const geometry=createMulletGeometry(body.geometry.getAttribute('position'),head),weight=geometry.getAttribute('weight'),bones=body.skeleton.bones;
 const joint=(name:string)=>Math.max(0,bones.findIndex(b=>b.name===name)),chain=[joint('Head'),joint('neck_01'),joint('spine_03')];
 const indices:number[]=[],weights:number[]=[];
 for(let i=0;i<weight.count;i++){const w=weight.getX(i),a=Math.min(1,Math.floor(w)),f=Math.min(1,w-a);indices.push(chain[a],chain[a+1],0,0);weights.push(1-f,f,0,0);}
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 const material=(hair.material as T.MeshStandardMaterial).clone();material.vertexColors=true;
 const mullet=new T.SkinnedMesh(geometry,material);mullet.name='Look mullet';mullet.visible=false;mullet.frustumCulled=false;mullet.castShadow=true;
 mullet.position.copy(body.position);mullet.quaternion.copy(body.quaternion);mullet.scale.copy(body.scale);
 body.parent!.add(mullet);mullet.bind(body.skeleton,body.bindMatrix);
 hair.userData.mullet=mullet;hair.userData.body=body;hair.userData.head=head;
 return mullet;
}
/** How much stubble grows at a point of the face (0-1), the body at rest: the jaw from the sideburns down, the chin,
 * the top lip and a little way under the jaw; none on the lips, the nose or the cheekbones. */
export function stubbleAt(x:number,y:number,z:number,head:HeadFit=ROSTER_HEAD){
 const k=head.scale,dy=(y-head.eyes[0])/k,dz=(z-head.eyes[1])/k,ax=Math.abs(x)/k,step=T.MathUtils.smoothstep;
 // Forward of the ear. Its upper edge runs from the sideburn at eye height down to below the cheekbone, and up
 // again across the top lip to under the nose.
 const front=step(dz,-.07,-.045),cheek=T.MathUtils.lerp(.005,-.066,step(dz,-.06,-.005)),top=T.MathUtils.lerp(-.046,cheek,step(ax,.024,.036));
 let grow=front*(1-step(dy,top-.012,top))*step(dy,-.165,-.135);
 // The lips bare (the mouth about 8 cm under the eyes), and the base of the nose above them.
 grow*=step(Math.hypot(ax/.03,(dy+.081)/.012),.75,1.15)*(1-(1-step(ax,.012,.024))*step(dy,-.056,-.048));
 return T.MathUtils.clamp(grow,0,1);
}
/** Stubble for this body, shown for the looks that wear it (tintLookHair, through `hair`): the skin of his jaw again
 * as its own thin layer riding the same bones, dark specks of the hair's colour that fade out at its edges. */
export function createLookStubble(hair:T.Mesh,body:T.SkinnedMesh,head:HeadFit=ROSTER_HEAD){
 const source=body.geometry,pos=source.getAttribute('position'),index=source.index,grown=new Float32Array(pos.count);
 for(let i=0;i<pos.count;i++)grown[i]=stubbleAt(pos.getX(i),pos.getY(i),pos.getZ(i),head);
 const kept:number[]=[],corners=index?index.count:pos.count,at=(i:number)=>index?index.getX(i):i;
 for(let i=0;i<corners;i+=3){const a=at(i),b=at(i+1),c=at(i+2);if(grown[a]+grown[b]+grown[c]>0)kept.push(a,b,c);}
 const geometry=new T.BufferGeometry();
 for(const name of ['position','normal','skinIndex','skinWeight'])geometry.setAttribute(name,source.getAttribute(name));
 geometry.setAttribute('grown',new T.BufferAttribute(grown,1));geometry.setIndex(kept);
 const material=new T.MeshStandardMaterial({color:0x2a1e14,roughness:.9,metalness:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float grown;varying float vGrown;varying vec3 vRest;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvGrown=grown;vRest=position;');
  // Specks about half a millimetre across where he stands close; from further off (a speck under a pixel) their even shade.
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying float vGrown;varying vec3 vRest;
float stubbleSpeck(vec3 p){vec3 c=floor(p);return fract(sin(dot(c,vec3(127.1,311.7,74.7)))*43758.5453);}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
{vec3 cell=vRest*2200.;float fine=clamp(1.-length(fwidth(cell))*.45,0.,1.);
 float speck=step(.42,stubbleSpeck(cell))*step(.3,stubbleSpeck(cell*.5+7.));
 diffuseColor.a*=vGrown*mix(.42,speck,fine)*${STUBBLE_OPACITY.toFixed(2)};}`);
 };
 const stubble=new T.SkinnedMesh(geometry,material);stubble.name='Look stubble';stubble.visible=false;stubble.frustumCulled=false;stubble.renderOrder=1;
 stubble.position.copy(body.position);stubble.quaternion.copy(body.quaternion);stubble.scale.copy(body.scale);
 body.parent!.add(stubble);stubble.bind(body.skeleton,body.bindMatrix);
 hair.userData.stubble=stubble;
 return stubble;
}
const STUBBLE_OPACITY=.8;
/** The crop on a head that isn't the roster body's: eyes to eyes, in that model's space. Call with the model at rest. */
export function fitLookHair(mesh:T.Mesh,model:T.Object3D,head:HeadFit){
 const bone=model.getObjectByName('Head');if(!bone)return;
 model.add(mesh);mesh.quaternion.identity();mesh.scale.setScalar(head.scale);
 mesh.position.set(0,head.eyes[0]-head.scale*ROSTER_HEAD.eyes[0],head.eyes[1]-head.scale*ROSTER_HEAD.eyes[1]);
 model.updateMatrixWorld(true);bone.attach(mesh);mesh.userData.fit=mesh.scale.x;
}
/** Dress hair (and brows) to a look: the hair map is a light grey clump texture the colour tints. */
export function tintLookHair(mesh:T.Mesh,look:SurferLook,brows?:T.Mesh){
 // (His mohawk, beard, ink, cap, top: surfer-look-parts.ts. The colour he was born with, where the hair is dyed.)
 dressLookParts(mesh,look);
 const natural=look.roots??look.hair;
 const stubble=mesh.userData.stubble as T.SkinnedMesh|undefined;if(stubble)stubble.visible=!!look.stubble&&natural!==undefined;
 if(stubble&&natural!==undefined)(stubble.material as T.MeshStandardMaterial).color.set(natural).multiplyScalar(.42);
 if(look.hair===undefined){mesh.visible=false;if(mesh.userData.mullet)(mesh.userData.mullet as T.Object3D).visible=false;return;}
 // The crop, unless his head is shaved, stood up in a mohawk or spikes, or under a cap.
 mesh.visible=(look.cut??'crop')==='crop'&&!look.cap;(mesh.material as T.MeshStandardMaterial).color.set(look.hair).multiplyScalar(1.5);
 // Short back and sides for the shortest crop: the same hair, sat closer.
 mesh.scale.setScalar(look.crop*((mesh.userData.fit as number|undefined)??1));
 const mullet=mesh.userData.mullet as T.SkinnedMesh|undefined;
 if(mullet){mullet.visible=!!look.mullet;(mullet.material as T.MeshStandardMaterial).color.copy((mesh.material as T.MeshStandardMaterial).color);}
 if(brows)for(const m of Array.isArray(brows.material)?brows.material:[brows.material])if(m instanceof T.MeshStandardMaterial)m.color.set(natural!);
}
