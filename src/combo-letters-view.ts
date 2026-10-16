import * as THREE from 'three';
import {type ComboLetter} from './combo-letters';

/** How the letters look on the wave (combo-letters.ts): a glowing gold coin with the letter, bobbing a little above
 * the face at its place, a pop as it is taken. Sizes in metres. */
export const COMBO_LETTER_LOOK={size:2.2,lift:{face:.9,lip:1,barrel:.8,air:2.6},bob:.18,popSeconds:.45,popScale:1.9,
 /** Not drawn past this far down the line from the rider (m). */range:220} as const;

function letterTexture(char:string){
 const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 const g=canvas.getContext('2d')!,c=size/2;
 const glow=g.createRadialGradient(c,c,size*.18,c,c,size*.5);glow.addColorStop(0,'#ffe45cdd');glow.addColorStop(.55,'#ffb34766');glow.addColorStop(1,'#ffb34700');
 g.fillStyle=glow;g.fillRect(0,0,size,size);
 g.beginPath();g.arc(c,c,size*.3,0,Math.PI*2);g.fillStyle='#10161aee';g.fill();g.lineWidth=size*.035;g.strokeStyle='#ffe45c';g.stroke();
 g.font=`italic 900 ${Math.round(size*.36)}px system-ui,-apple-system,Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';
 g.lineWidth=size*.03;g.strokeStyle='#10161a';g.strokeText(char,c,c+size*.02);g.fillStyle='#ffe45c';g.fillText(char,c,c+size*.02);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

/** The letters as sprites in the scene. `surface` gives the wave-local point at (x, u) now; `toWorld` maps it into the
 * scene (the wave frame is mirrored for lefts, so the sprites stay outside it and never read backwards). */
export function createComboLettersView(scene:THREE.Scene){
 const group=new THREE.Group();group.name='combo-letters';scene.add(group);
 const textures=new Map<string,THREE.CanvasTexture>();
 const texture=(char:string)=>{let t=textures.get(char);if(!t){t=letterTexture(char);textures.set(char,t);}return t;};
 const sprites=Array.from({length:5},()=>{
  const material=new THREE.SpriteMaterial({transparent:true,depthWrite:false,fog:false});
  const sprite=new THREE.Sprite(material);sprite.visible=false;sprite.renderOrder=5;group.add(sprite);return sprite;
 });
 const pops=sprites.map(()=>-1),local=new THREE.Vector3();let time=0,shown:readonly ComboLetter[]|undefined;
 return {
  group,
  /** Each frame: the wave's letters (none: hidden), the rider's x, and the wave's surface now. */
  update(letters:readonly ComboLetter[]|undefined,active:boolean,riderX:number,dt:number,surface:(x:number,u:number)=>readonly [number,number,number],toWorld:(v:THREE.Vector3)=>THREE.Vector3){
   time+=Math.max(0,Math.min(.1,dt));
   if(letters!==shown){shown=letters;pops.fill(-1);letters?.forEach((l,i)=>{if(sprites[i]){sprites[i].material.map=texture(l.char);sprites[i].material.needsUpdate=true;}});}
   sprites.forEach((sprite,i)=>{
    const l=letters?.[i];
    if(!l){sprite.visible=false;return;}
    if(l.collected&&pops[i]<0)pops[i]=0;
    if(pops[i]>=0)pops[i]+=Math.max(0,Math.min(.1,dt));
    const popping=pops[i]>=0&&pops[i]<COMBO_LETTER_LOOK.popSeconds,ahead=l.x-riderX;
    sprite.visible=(active&&!l.collected||popping)&&ahead>-40&&ahead<COMBO_LETTER_LOOK.range;
    if(!sprite.visible)return;
    const p=surface(l.x,l.u),lift=l.spot==='lip'?COMBO_LETTER_LOOK.lift.lip:l.spot==='barrel'?COMBO_LETTER_LOOK.lift.barrel:l.spot==='air'?COMBO_LETTER_LOOK.lift.air:COMBO_LETTER_LOOK.lift.face;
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
