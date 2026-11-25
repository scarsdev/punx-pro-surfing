import * as THREE from 'three';
import {collectibleName,loadCollectibles,markerInstance,outlineGlow} from './collectibles';
import {roundProp,type MarkerFrame,type MarkerSlotFrame} from './prop-replay';
/** Something to collect on the wave: the C-O-M-B-O letters (combo-letters.ts), the stat-point pickups (stat-points.ts),
 * an IG boost (social-status.ts). */
export interface WaveMarker {readonly char:string;readonly spot:string;readonly x:number;readonly u:number;readonly collected:boolean}

/** How they look on the wave: the collectible's model (collectibles.ts) turned to the camera with a slow wobble,
 * bobbing a little above the face at its place, a soft glow round its own outline and a few twinkles, and a spin and a
 * burst of sparks as it is taken. Sizes in metres; `lift` by spot (a big-air pickup floats well above the lip). */
export const COMBO_LETTER_LOOK={height:1.55,lift:{face:.9,lip:1,critical:1,floater:1.4,barrel:.8,deep:.8,air:2.6,high:4.2,super:6.5,peak:9} as Readonly<Record<string,number>>,bob:.18,popSeconds:.55,
 /** Turned back and forth this far (radians) either side of facing the camera. */wobble:.5,sparkles:5,
 /** Not drawn past this far down the line from the rider (m). */range:220} as const;
/** The glow and twinkles: warm gold round the letters; acid round a stat point's coin; the IG gradient's pink round
 * an IG boost's phone; a cold cyan round a secret tape; yellow round a Gilgamesh statue (hueys.ts). */
const PALETTES={gold:{glow:'#ffbf3a',spark:'#fff2c0'},stat:{glow:'#c8ff3a',spark:'#f6ffd0'},ig:{glow:'#ff3f9e',spark:'#ffd6ef'},tape:{glow:'#5fe3ff',spark:'#e0fbff'},statue:{glow:'#ffe45c',spark:'#fff7c8'}} as const;
export type MarkerPalette=keyof typeof PALETTES;

/** A four-pointed twinkle. */
function star(colour:string){
 const size=64,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d')!,c=size/2;
 const core=g.createRadialGradient(c,c,0,c,c,c*.45);core.addColorStop(0,'#ffffff');core.addColorStop(.35,colour);core.addColorStop(1,'#ffffff00');
 g.fillStyle=core;g.fillRect(0,0,size,size);
 g.globalCompositeOperation='lighter';
 for(const [w,h] of [[c*.09,c],[c,c*.09]]){const ray=g.createRadialGradient(c,c,0,c,c,c);ray.addColorStop(0,colour);ray.addColorStop(1,'#ffffff00');g.fillStyle=ray;g.beginPath();g.ellipse(c,c,w,h,0,0,Math.PI*2);g.fill();}
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

/** The markers in the scene. `surface` gives the wave-local point at (x, u) now; `toWorld` maps it into the scene (the
 * wave frame is mirrored for lefts, so the pickups stay outside it and never read backwards); `camera`, what they turn
 * to face. */
export function createComboLettersView(scene:THREE.Scene,{count=5,palette='gold',name='combo-letters',camera}:{count?:number;palette?:MarkerPalette;name?:string;camera?:THREE.Camera}={}){
 const group=new THREE.Group();group.name=name;scene.add(group);
 const colours=PALETTES[palette],sparkTexture=star(colours.spark);
 let models:Map<string,THREE.Object3D>|undefined,disposed=false;
 const slots=Array.from({length:count},(_,i)=>{
  const root=new THREE.Group();root.name=`${name} ${i+1}`;root.visible=false;group.add(root);
  const spin=new THREE.Group();root.add(spin);
  const sparks=Array.from({length:COMBO_LETTER_LOOK.sparkles},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:sparkTexture,transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));s.renderOrder=6;root.add(s);return s;});
  return {root,spin,sparks,model:undefined as THREE.Object3D|undefined,glow:undefined as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>|undefined,char:'',
   /** What it was last drawn as (the replay studio's record: frame()). */drawn:undefined as MarkerSlotFrame|undefined,
   /** The piece's middle in the spin's frame and half its size (m), as drawn: centre(). */middle:new THREE.Vector3(),radius:0};
 });
 void loadCollectibles().then(m=>{if(!disposed)models=m;});
 /** The slot's model for its character, swapped in once the models are loaded. */
 function dress(slot:typeof slots[number],char:string){
  if(!models||slot.char===char&&slot.model)return;
  if(slot.model)slot.spin.remove(slot.model);
  if(slot.glow){slot.glow.geometry.dispose();slot.glow.material.dispose();slot.glow=undefined;}
  slot.model=markerInstance(models,char);slot.char=char;
  if(!slot.model)return;
  // As tall as a letter; a wide piece (the tape) by its width, so it isn't three metres across.
  const box=new THREE.Box3().setFromObject(slot.model),size=box.getSize(new THREE.Vector3());
  slot.model.scale.setScalar(COMBO_LETTER_LOOK.height/Math.max(1e-3,size.y,size.x*.8));
  const drawn=new THREE.Box3().setFromObject(slot.model),drawnSize=drawn.getSize(new THREE.Vector3());
  drawn.getCenter(slot.middle);slot.radius=Math.max(drawnSize.x,drawnSize.y)/2;slot.spin.add(slot.model);
  // (Added after measuring it: the glow's plane is wider than the piece.)
  slot.glow=outlineGlow(slot.model,colours.glow,collectibleName(char)) as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>;slot.model.add(slot.glow);
 }
 const pops=slots.map(()=>-1),local=new THREE.Vector3(),toCamera=new THREE.Vector3();let time=0,shown:readonly WaveMarker[]|undefined;
 type Surface=(x:number,u:number)=>readonly [number,number,number];
 /** A slot drawn at its marker's place on the wave now; `pop`: the seconds since it was taken, while it pops (else -1). */
 function draw(slot:typeof slots[number],i:number,l:{readonly char:string;readonly spot:string;readonly x:number;readonly u:number},pop:number,surface:Surface,toWorld:(v:THREE.Vector3)=>THREE.Vector3){
  const popping=pop>=0,p=surface(l.x,l.u),lift=COMBO_LETTER_LOOK.lift[l.spot]??COMBO_LETTER_LOOK.lift.face;
  slot.drawn={i,char:l.char,spot:l.spot,x:roundProp(l.x,3),u:roundProp(l.u,5)};if(popping)slot.drawn.pop=roundProp(pop,4);
  local.set(p[0],p[1]+lift+Math.sin(time*2.6+i*1.3)*COMBO_LETTER_LOOK.bob,p[2]);
  slot.root.position.copy(toWorld(local));
  // Turned to the camera, wobbling back and forth so the bevels catch the light; taken, a spin and a swell, then gone.
  const share=popping?pop/COMBO_LETTER_LOOK.popSeconds:0;
  let facing=0;if(camera){toCamera.copy(camera.position).sub(slot.root.position);facing=Math.atan2(toCamera.x,toCamera.z);}
  slot.spin.rotation.y=facing+Math.sin(time*1.4+i*1.7)*COMBO_LETTER_LOOK.wobble+share*share*Math.PI*4;
  const swell=popping?(share<.55?1+.45*share/.55:1.45*(1-(share-.55)/.45)):1;
  slot.spin.scale.setScalar(Math.max(1e-3,swell*(1+.03*Math.sin(time*5+i))));
  if(slot.glow){slot.glow.material.opacity=popping?1-share:.85+.15*Math.sin(time*3.1+i);slot.glow.scale.setScalar(popping?1+.5*share:1);}
  slot.sparks.forEach((s,k)=>{
   const a=k/slot.sparks.length*Math.PI*2+time*(.7+.13*k),burst=popping?share*3.2:0;
   const r=COMBO_LETTER_LOOK.height*(.62+.08*Math.sin(time*1.9+k*2.1))+burst;
   s.position.set(Math.cos(a)*r,Math.sin(a*1.3+k)*COMBO_LETTER_LOOK.height*.42+burst*.4*Math.sin(k*2.4),Math.sin(a)*r*.35);
   const twinkle=popping?1-share:Math.max(0,Math.sin(time*4.3+k*1.9+i));
   s.material.opacity=twinkle;s.scale.setScalar(.22+.3*twinkle);
  });
 }
 return {
  group,
  /** Each frame: the wave's markers (none: hidden), the rider's x, and the wave's surface now. `range`: how far ahead
   * they show (m). */
  update(letters:readonly WaveMarker[]|undefined,active:boolean,riderX:number,dt:number,surface:Surface,toWorld:(v:THREE.Vector3)=>THREE.Vector3,range:number=COMBO_LETTER_LOOK.range){
   const step=Math.max(0,Math.min(.1,dt));time+=step;
   if(letters!==shown){shown=letters;pops.fill(-1);}
   slots.forEach((slot,i)=>{
    const l=letters?.[i];
    if(!l){slot.root.visible=false;return;}
    dress(slot,l.char);
    if(l.collected&&pops[i]<0)pops[i]=0;
    if(pops[i]>=0)pops[i]+=step;
    const popping=pops[i]>=0&&pops[i]<COMBO_LETTER_LOOK.popSeconds,ahead=l.x-riderX;
    slot.root.visible=(active&&!l.collected||popping)&&ahead>-40&&ahead<range;
    if(slot.root.visible)draw(slot,i,l,popping?pops[i]:-1,surface,toWorld);
   });
  },
  /** Where marker `i`'s piece is drawn (world: its middle) and half its size (m), while it shows untaken; else none
   * (pickup-touch.ts: touching it takes it). */
  centre(i:number,out:THREE.Vector3){
   const s=slots[i];if(!s?.root.visible||!s.model||pops[i]>=0)return undefined;
   s.spin.updateWorldMatrix(true,false);s.spin.localToWorld(out.copy(s.middle));return {at:out,radius:s.radius};
  },
  /** The markers as drawn this frame, for the replay studio to draw again (prop-replay.ts; none: none showing). */
  frame():MarkerFrame|undefined{
   const list=slots.flatMap(s=>s.root.visible&&s.drawn?[s.drawn]:[]);
   return list.length?{time:roundProp(time,3),list}:undefined;
  },
  /** A replay's markers (a view of its own, never the live one): as recorded in frame `a`, eased toward the next, `b`,
   * by `mix`, on the replayed wave's surface. None (none showing then, or a clip saved before they were recorded): hidden. */
  replay(a:MarkerFrame|undefined,b:MarkerFrame|undefined,mix:number,surface:Surface,toWorld:(v:THREE.Vector3)=>THREE.Vector3){
   group.visible=!!a;if(!a)return;
   const k=b?mix:0;time=a.time+((b?.time??a.time)-a.time)*k;
   slots.forEach((slot,i)=>{
    const f=a.list.find(e=>e.i===i);slot.root.visible=!!f;if(!f)return;
    const g=b?.list.find(e=>e.i===i&&e.char===f.char),pop=f.pop===undefined?-1:g?.pop!==undefined?f.pop+(g.pop-f.pop)*k:f.pop;
    dress(slot,f.char);draw(slot,i,f,pop,surface,toWorld);
   });
  },
  hide(){slots.forEach(s=>s.root.visible=false);},
  dispose(){disposed=true;scene.remove(group);slots.forEach(s=>{s.glow?.geometry.dispose();s.glow?.material.dispose();s.sparks.forEach(p=>p.material.dispose());});sparkTexture.dispose();},
 };
}
