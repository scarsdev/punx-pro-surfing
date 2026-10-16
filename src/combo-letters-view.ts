import * as THREE from 'three';
/** Something to collect on the wave: the C-O-M-B-O letters (combo-letters.ts), the stat-point pickups (stat-points.ts). */
export interface WaveMarker {readonly char:string;readonly spot:string;readonly x:number;readonly u:number;readonly collected:boolean}

/** How they look on the wave: a glowing coin with its letter, bobbing a little above the face at its place, a pop as
 * it is taken. Sizes in metres; `lift` by spot (a big-air pickup floats well above the lip). */
export const COMBO_LETTER_LOOK={size:2.2,lift:{face:.9,lip:1,barrel:.8,air:2.6,high:4.2} as Readonly<Record<string,number>>,bob:.18,popSeconds:.45,popScale:1.9,
 /** Not drawn past this far down the line from the rider (m). */range:220} as const;
/** Gold for the letters; teal and white for a stat point. */
const PALETTES={gold:{glow:['#ffe45cdd','#ffb34766','#ffb34700'],ring:'#ffe45c',ink:'#ffe45c'},stat:{glow:['#7dfff0dd','#2fd6c066','#2fd6c000'],ring:'#bffff6',ink:'#ffffff'}} as const;
export type MarkerPalette=keyof typeof PALETTES;

function letterTexture(char:string,palette:MarkerPalette){
 const colours=PALETTES[palette];
 const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d')!,c=size/2;
 const glow=g.createRadialGradient(c,c,size*.18,c,c,size*.5);glow.addColorStop(0,colours.glow[0]);glow.addColorStop(.55,colours.glow[1]);glow.addColorStop(1,colours.glow[2]);
 g.fillStyle=glow;g.fillRect(0,0,size,size);
 g.beginPath();g.arc(c,c,size*.3,0,Math.PI*2);g.fillStyle='#10161aee';g.fill();g.lineWidth=size*.035;g.strokeStyle=colours.ring;g.stroke();
 g.font=`italic 900 ${Math.round(size*.36)}px system-ui,-apple-system,Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';
 g.lineWidth=size*.03;g.strokeStyle='#10161a';g.strokeText(char,c,c+size*.02);g.fillStyle=colours.ink;g.fillText(char,c,c+size*.02);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

/** The markers as sprites in the scene. `surface` gives the wave-local point at (x, u) now; `toWorld` maps it into the
 * scene (the wave frame is mirrored for lefts, so the sprites stay outside it and never read backwards). */
export function createComboLettersView(scene:THREE.Scene,{count=5,palette='gold',name='combo-letters'}:{count?:number;palette?:MarkerPalette;name?:string}={}){
 const group=new THREE.Group();group.name=name;scene.add(group);
 const textures=new Map<string,THREE.CanvasTexture>();
 const texture=(char:string)=>{let t=textures.get(char);if(!t){t=letterTexture(char,palette);textures.set(char,t);}return t;};
 const sprites=Array.from({length:count},()=>{
  const material=new THREE.SpriteMaterial({transparent:true,depthWrite:false,fog:false});
  const sprite=new THREE.Sprite(material);sprite.visible=false;sprite.renderOrder=5;group.add(sprite);return sprite;
 });
 const pops=sprites.map(()=>-1),local=new THREE.Vector3();let time=0,shown:readonly WaveMarker[]|undefined;
 return {
  group,
  /** Each frame: the wave's markers (none: hidden), the rider's x, and the wave's surface now. `range`: how far ahead
   * they show (m). */
  update(letters:readonly WaveMarker[]|undefined,active:boolean,riderX:number,dt:number,surface:(x:number,u:number)=>readonly [number,number,number],toWorld:(v:THREE.Vector3)=>THREE.Vector3,range:number=COMBO_LETTER_LOOK.range){
   time+=Math.max(0,Math.min(.1,dt));
   if(letters!==shown){shown=letters;pops.fill(-1);letters?.forEach((l,i)=>{if(sprites[i]){sprites[i].material.map=texture(l.char);sprites[i].material.needsUpdate=true;}});}
   sprites.forEach((sprite,i)=>{
    const l=letters?.[i];
    if(!l){sprite.visible=false;return;}
    if(l.collected&&pops[i]<0)pops[i]=0;
    if(pops[i]>=0)pops[i]+=Math.max(0,Math.min(.1,dt));
    const popping=pops[i]>=0&&pops[i]<COMBO_LETTER_LOOK.popSeconds,ahead=l.x-riderX;
    sprite.visible=(active&&!l.collected||popping)&&ahead>-40&&ahead<range;
    if(!sprite.visible)return;
    const p=surface(l.x,l.u),lift=COMBO_LETTER_LOOK.lift[l.spot]??COMBO_LETTER_LOOK.lift.face;
    local.set(p[0],p[1]+lift+Math.sin(time*2.6+i*1.3)*COMBO_LETTER_LOOK.bob,p[2]);
    sprite.position.copy(toWorld(local));
    const share=popping?pops[i]/COMBO_LETTER_LOOK.popSeconds:0,scale=COMBO_LETTER_LOOK.size*(1+(COMBO_LETTER_LOOK.popScale-1)*share)*(1+.05*Math.sin(time*5+i));
    sprite.scale.set(scale,scale,1);sprite.material.opacity=popping?1-share*share:1;
   });
  },
  hide(){sprites.forEach(s=>s.visible=false);},
  dispose(){scene.remove(group);sprites.forEach(s=>s.material.dispose());textures.forEach(t=>t.dispose());},
 };
}
