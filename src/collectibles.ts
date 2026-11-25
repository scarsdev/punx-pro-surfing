import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildGilgameshStatue} from './gilgamesh-statue';

/**
 * The wave's collectibles as models (the user, Oct 17 2026: the flat glowing coins "look cheap and lazy"):
 * public/assets/collectibles/collectibles.glb, built by tools/collectibles/build_collectibles.py. The C-O-M-B-O
 * letters in bevelled gold; the user's Tripo dragon coin for a stat point and VHS cassette for the secret tape; and the
 * IG boost, a smartphone (the user's pick) whose screen shows the follower boost. Each faces +z, one unit tall (the
 * tape one unit long).
 */
export const COLLECTIBLES_URL='/assets/collectibles/collectibles.glb';

/** Their own reflections: a photo studio's softboxes over a dark floor, as an equirect map. Gold and chrome are
 * nearly all reflection, and the sea and sky alone left the gold a dull brown. */
function studioEnvironment(){
 const w=512,h=256,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d')!,sky=g.createLinearGradient(0,0,0,h);
 sky.addColorStop(0,'#3a4250');sky.addColorStop(.45,'#1a1e26');sky.addColorStop(.55,'#0b0d12');sky.addColorStop(1,'#050608');
 g.fillStyle=sky;g.fillRect(0,0,w,h);
 const box=(x:number,y:number,bw:number,bh:number,colour:string)=>{const grad=g.createLinearGradient(x,y,x,y+bh);grad.addColorStop(0,colour);grad.addColorStop(.5,'#ffffff');grad.addColorStop(1,colour);g.fillStyle=grad;g.fillRect(x,y,bw,bh);};
 // A long strip round the horizon, two tall panels either side of the front, a warm key overhead.
 box(0,h*.44,w,h*.05,'#d8dde6');box(w*.12,h*.16,w*.07,h*.32,'#e8ecf2');box(w*.62,h*.18,w*.06,h*.3,'#e8ecf2');box(w*.36,h*.04,w*.2,h*.08,'#ffe2b0');
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.mapping=THREE.EquirectangularReflectionMapping;
 return texture;
}
let pieces:Promise<Map<string,THREE.Object3D>|undefined>|undefined;
/** The models, loaded once, by name (letter-C …, stat-coin, vhs-tape, ig-phone); undefined if they can't be (the caller
 * keeps its stand-in). */
export function loadCollectibles(){
 return pieces??=new GLTFLoader().setPriority('low').loadAsync(COLLECTIBLES_URL).then(gltf=>{
  const byName=new Map<string,THREE.Object3D>(),studio=studioEnvironment();
  for(const child of [...gltf.scene.children]){
   child.traverse(o=>{
    const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
    mesh.frustumCulled=false;
    for(const m of (Array.isArray(mesh.material)?mesh.material:[mesh.material]) as THREE.MeshStandardMaterial[]){
     // Bright at any range (the old coins ignored the fog too), and the box's window glass see-through.
     m.fog=false;m.envMap=studio;m.envMapIntensity=1.35;
     // The coin's Tripo finish is flat paint: a little metal so the studio catches its relief.
     if(child.name==='stat-coin'){m.metalness=.6;m.roughness=.38;}
    }
   });
   byName.set(child.name,child);
  }
  // (The hidden Gilgamesh statue, hueys.ts: built in code, gilgamesh-statue.ts, not in the file.)
  byName.set('gilgamesh',buildGilgameshStatue(studio));
  return byName;
 }).catch(error=>{console.warn('Collectibles failed to load',error);return undefined;});
}
/** The model for a marker: a letter by its character, '+' the stat coin, 'tape' a secret tape, or a named piece. */
export function collectibleName(char:string){
 return char==='+'?'stat-coin':char==='tape'?'vhs-tape':char.startsWith('phone:')?'ig-phone':/^[A-Z]$/.test(char)?'letter-'+char:char;
}
/** One copy of a piece (shared geometry and materials). */
export function collectibleInstance(models:Map<string,THREE.Object3D>,name:string){
 const source=models.get(name);return source?source.clone(true):undefined;
}
/** The marker's model: an IG boost's phone (social-status.ts boostChar) shows its follower boost on its screen. */
export function markerInstance(models:Map<string,THREE.Object3D>,char:string){
 const object=collectibleInstance(models,collectibleName(char));
 if(object&&char.startsWith('phone:')){
  const screen=object.getObjectByName('phone-screen') as THREE.Mesh|undefined;
  if(screen)screen.material=followerScreen(char.slice(6));
 }
 return object;
}
const screens=new Map<string,THREE.MeshBasicMaterial>();
/** A phone's screen: an IG-style new-followers notification for the boost, in the IG gradient (no logo). */
export function followerScreen(value:string){
 let material=screens.get(value);if(material)return material;
 const w=480,h=1000,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d')!;
 const bg=g.createLinearGradient(0,0,w*.4,h);bg.addColorStop(0,'#1a0f2e');bg.addColorStop(1,'#07060c');g.fillStyle=bg;g.fillRect(0,0,w,h);
 const ig=(x0:number,y0:number,x1:number,y1:number)=>{const grad=g.createLinearGradient(x0,y0,x1,y1);[['0','#feda75'],['.25','#fa7e1e'],['.5','#d62976'],['.75','#962fbf'],['1','#4f5bd5']].forEach(([t,c])=>grad.addColorStop(Number(t),c));return grad;};
 // The island and the status bar.
 g.fillStyle='#000';g.beginPath();g.roundRect(w/2-62,26,124,36,18);g.fill();
 g.fillStyle='#ffffffcc';g.font='600 26px system-ui,-apple-system,Arial,sans-serif';g.textBaseline='middle';g.fillText('9:41',40,44);
 // The avatar ring, a heart in it.
 const cx=w/2,cy=330;
 g.lineWidth=16;g.strokeStyle=ig(cx-120,cy+120,cx+120,cy-120);g.beginPath();g.arc(cx,cy,118,0,Math.PI*2);g.stroke();
 g.fillStyle=ig(cx-80,cy+80,cx+80,cy-80);g.beginPath();g.arc(cx,cy,94,0,Math.PI*2);g.fill();
 g.fillStyle='#fff';g.beginPath();
 const heart=(x:number,y:number,s:number)=>{g.moveTo(x,y+s*.35);g.bezierCurveTo(x,y,x-s*.5,y-s*.25,x-s*.5,y+s*.1);g.bezierCurveTo(x-s*.5,y+s*.45,x,y+s*.7,x,y+s*.9);g.bezierCurveTo(x,y+s*.7,x+s*.5,y+s*.45,x+s*.5,y+s*.1);g.bezierCurveTo(x+s*.5,y-s*.25,x,y,x,y+s*.35);};
 heart(cx,cy-52,118);g.fill();
 // The boost.
 g.textAlign='center';g.fillStyle='#fff';g.font=`italic 900 ${value.length>4?132:156}px system-ui,-apple-system,"Arial Black",Arial,sans-serif`;
 g.fillText('+'+value,cx,580);
 g.font='800 40px system-ui,-apple-system,Arial,sans-serif';g.fillStyle=ig(80,0,w-80,0);g.fillText('NEW FOLLOWERS',cx,672);
 // The notification pill.
 g.fillStyle='#ff3040';g.beginPath();g.roundRect(cx-150,770,300,84,42);g.fill();
 g.fillStyle='#fff';g.beginPath();heart(cx-80,790,44);g.fill();
 g.font='800 40px system-ui,-apple-system,Arial,sans-serif';g.textAlign='left';g.fillText(value,cx-40,814);
 g.fillStyle='#ffffff66';g.beginPath();g.roundRect(cx-80,h-40,160,10,5);g.fill();
 // (On a glTF model's UVs: the top row first, as glTF has it.)
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.flipY=false;
 material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false,fog:false});screens.set(value,material);return material;
}

const glows=new Map<string,{texture:THREE.CanvasTexture;width:number;height:number;x:number;y:number}>();
/** A glow that follows a piece's outline (the user: "item glow for an item must match the item shape"): its front
 * silhouette (x, y as it faces +z) blurred into a soft halo with the piece's own shape cut out of it, so drawn over
 * the water it neither tints the piece nor cuts off where it dips into the face. A plane in the piece's own frame:
 * it turns with it. Built once per piece and colour. */
export function outlineGlow(model:THREE.Object3D,colour:string,key:string){
 let glow=glows.get(key+colour);
 if(!glow){
  model.updateMatrixWorld(true);
  const toRoot=model.matrixWorld.clone().invert(),m=new THREE.Matrix4(),v=new THREE.Vector3(),tris:number[]=[];
  model.traverse(o=>{
   const mesh=o as THREE.Mesh;if(!mesh.isMesh||mesh.name==='outline-glow')return;
   m.multiplyMatrices(toRoot,mesh.matrixWorld);
   const pos=mesh.geometry.getAttribute('position'),index=mesh.geometry.index;
   const count=index?index.count:pos.count,at=(i:number)=>index?index.getX(i):i;
   for(let i=0;i<count;i++){v.fromBufferAttribute(pos,at(i)).applyMatrix4(m);tris.push(v.x,v.y);}
  });
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(let i=0;i<tris.length;i+=2){minX=Math.min(minX,tris[i]);maxX=Math.max(maxX,tris[i]);minY=Math.min(minY,tris[i+1]);maxY=Math.max(maxY,tris[i+1]);}
  const margin=.32*Math.max(maxX-minX,maxY-minY),width=maxX-minX+2*margin,height=maxY-minY+2*margin,px=256/Math.max(width,height);
  const cw=Math.ceil(width*px),ch=Math.ceil(height*px),X=(x:number)=>(x-minX+margin)*px,Y=(y:number)=>(maxY+margin-y)*px;
  // The silhouette: every triangle wound the same way and filled as one path (the union, no seams).
  const shape=document.createElement('canvas');shape.width=cw;shape.height=ch;const g=shape.getContext('2d')!;
  g.fillStyle='#fff';g.beginPath();
  for(let i=0;i<tris.length;i+=6){
   const ax=X(tris[i]),ay=Y(tris[i+1]),bx=X(tris[i+2]),by=Y(tris[i+3]),cx=X(tris[i+4]),cy=Y(tris[i+5]);
   const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(area)<1e-4)continue;
   g.moveTo(ax,ay);if(area>0){g.lineTo(bx,by);g.lineTo(cx,cy);}else{g.lineTo(cx,cy);g.lineTo(bx,by);}g.closePath();
  }
  g.fill('nonzero');
  // The halo: the silhouette's blurred shadow in the colour (twice, for body), the silhouette cut out of it.
  const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;const h=canvas.getContext('2d')!,off=cw*4;
  h.shadowColor=colour;h.shadowOffsetX=off;
  for(const blur of [.05,.11])h.shadowBlur=blur*Math.max(cw,ch),h.drawImage(shape,-off,0);
  h.shadowColor='transparent';h.globalCompositeOperation='destination-out';h.drawImage(shape,0,0);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  glow={texture,width,height,x:(minX+maxX)/2,y:(minY+maxY)/2};glows.set(key+colour,glow);
 }
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(glow.width,glow.height),new THREE.MeshBasicMaterial({map:glow.texture,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false,fog:false}));
 plane.name='outline-glow';plane.position.set(glow.x,glow.y,0);plane.renderOrder=4;plane.frustumCulled=false;
 return plane;
}
