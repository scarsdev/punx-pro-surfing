import * as T from 'three';
import {createClothMotion} from './surfer-cloth-motion';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {computeVertexNormalsFast} from './fast-normals';
import {roughDiffuse} from './rough-diffuse';
import {fabric} from './surfer-fabric';

export type SurferOutfit='boardshorts'|'tee';
/** Pop-up is deliberately separate from the subsequent wave takeoff/drop. */
export function surferFlutterLevel(clip:string,entryPhase?:string,airborne=false,trick=false,power=0,takingOff=false,riding=true){
 if(entryPhase==='paddling'||entryPhase==='popup'||entryPhase==='missed'||['Paddle','PaddleToStand','PopUp'].includes(clip))return 0;
 if(!riding||clip==='Wipeout')return 0;
 if(airborne||trick||['AirLaunch','AirFlight','AirLand'].includes(clip))return 1;
 if(takingOff||clip==='TakeOff')return .5;
 if(clip.startsWith('BottomTurn'))return .2;
 if(clip.startsWith('PowerCarve')||power>.35)return .35;
 return .2;
}
const clamp=T.MathUtils.clamp;
const smooth=T.MathUtils.smoothstep;
type Vertex={p:T.Vector3;w:Map<number,number>};
/** The tee's sleeve about the arm (m from the arm's line): at least `top` over it and `side` front and back, never less
 * than the skin plus `over` (the deltoid's round); `under` below it plus `hang` toward the cuff. `band`: where the
 * shoulder hands over from the collarbone to the upper arm (m out from the spine). `flutter`: the furthest (m) the
 * sleeve's fabric moves off its rest about the arm, in the wind, hanging or flapping. */
export const SLEEVE={top:.064,side:.076,over:.012,under:.08,hang:.014,band:[.15,.32] as const,flutter:.022};
/** A separate, loose skinned garment. The source skin and rig stay intact so
 * changing outfits never changes contacts or the rider's animation. */
export function createSurferTshirt(body:T.SkinnedMesh){
 const bones=body.skeleton.bones;
 const joint=(name:string)=>body.worldToLocal(bones.find(b=>b.name===name)!.getWorldPosition(new T.Vector3()));
 const pelvis=joint('pelvis'),neck=joint('neck_01'),shoulder=joint('upperarm_l'),elbow=joint('lowerarm_l');
 const boneIndex=(name:string)=>bones.findIndex(b=>b.name===name);
 const upperL=boneIndex('upperarm_l'),upperR=boneIndex('upperarm_r'),clavicleL=boneIndex('clavicle_l'),clavicleR=boneIndex('clavicle_r');
 const hem=pelvis.y+.025,collar=neck.y+.006,cuff=T.MathUtils.lerp(shoulder.x,elbow.x,.80);
 const geometry=body.geometry,p=geometry.getAttribute('position'),si=geometry.getAttribute('skinIndex'),sw=geometry.getAttribute('skinWeight');
 const read=(i:number):Vertex=>({p:new T.Vector3().fromBufferAttribute(p,i),w:new Map(Array.from({length:4},(_,k)=>[si.getComponent(i,k),sw.getComponent(i,k)]))});
 function cut(poly:Vertex[],axis:'x'|'y',limit:number,above:boolean){
  const out:Vertex[]=[];
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length];
   // Only open the neck: a horizontal crop would cut holes in both shoulders.
   const distance=(v:Vertex)=>v.p[axis]-limit-(axis==='y'&&!above?.060*smooth(Math.abs(v.p.x),.05,.11):0);
   const da=distance(a),db=distance(b),inside=above?da>=0:da<=0,next=above?db>=0:db<=0;
   if(inside)out.push(a);
   if(inside!==next){const t=da/(da-db),w=new Map<number,number>();for(const [j,n]of a.w)w.set(j,n*(1-t));for(const [j,n]of b.w)w.set(j,(w.get(j)??0)+n*t);out.push({p:a.p.clone().lerp(b.p,t),w});}
  }return out;
 }
 const positions:number[]=[],indices:number[]=[],weights:number[]=[],colors:number[]=[],freedom:number[]=[],directions:number[]=[],sleeves:number[]=[];
 const cream=new T.Color(0xb6b4a4),seam=new T.Color(0x89897c);
 const index=geometry.index!;
 function emit(v:Vertex){
  const q=v.p.clone(),arm=smooth(Math.abs(q.x),shoulder.x-.045,shoulder.x+.065);
  const centerZ=T.MathUtils.lerp(pelvis.z,neck.z,smooth(q.y,hem,collar));
  const torsoDir=new T.Vector3(q.x,0,q.z-centerZ).normalize();
  const armDir=new T.Vector3(0,q.y-shoulder.y,q.z-shoulder.z).normalize();
  const dir=torsoDir.lerp(armDir,arm).normalize();
  const collarPin=smooth(q.y,collar-.045,collar)*(1-smooth(Math.abs(q.x),.06,.13));
  const looseHem=1-smooth(q.y,hem,hem+.43),looseCuff=smooth(Math.abs(q.x),shoulder.x+.01,cuff);
  const free=Math.max(looseHem*(1-arm),looseCuff*arm*(.65-.35*armDir.y))*(1-collarPin);
  // Rebuild the torso as a roomy oval envelope: no pectoral/abdominal
  // grooves from the source skin. Straight sides, dropped hem, wide sleeves.
  const angle=Math.atan2((v.p.z-centerZ)/.12,v.p.x/.18);
  const lower=1-smooth(q.y,hem+.12,shoulder.y-.06);
  const radiusX=.222+lower*.014,radiusZ=.149+lower*.009;
  const bodyBlend=(1-arm)*(1-smooth(q.y,shoulder.y-.030,shoulder.y+.045));
  q.addScaledVector(dir,T.MathUtils.lerp(.021,.017,arm)*(1-collarPin)+.009*collarPin);
  q.x=T.MathUtils.lerp(q.x,Math.cos(angle)*radiusX,bodyBlend);
  q.z=T.MathUtils.lerp(q.z,centerZ+Math.sin(angle)*radiusZ,bodyBlend);
  // Thin fabric rests over the top of the arm and hangs underneath it;
  // flattened openings and irregular folds must not resemble padded tubes.
  // (The sleeve keeps the shoulder's own round over the top, a little proud of the skin, so the deltoid joins the
  // torso; underneath it hangs only a little: a deep flap swung up beside his head whenever the arm rose, and the
  // shoulder read as a box with an arm coming out of it. User, Oct 2026: "we have an arm and a torso but not really a
  // joining shoulder".)
  const own=Math.hypot(v.p.y-shoulder.y,v.p.z-shoulder.z)+SLEEVE.over;
  const sleeveHang=looseCuff*(SLEEVE.hang+.006*Math.sin(Math.atan2(armDir.z,armDir.y)*3));
  q.y=T.MathUtils.lerp(q.y,shoulder.y+armDir.y*(armDir.y>0?Math.max(SLEEVE.top,own):SLEEVE.under)-sleeveHang,arm);
  q.z=T.MathUtils.lerp(q.z,shoulder.z+armDir.z*(Math.max(SLEEVE.side,own)+.008*Math.sin(looseCuff*4+armDir.y*3)),arm);
  q.addScaledVector(dir,.0045*Math.sin(angle*9+q.y*3)*(1-collarPin));
  positions.push(q.x,q.y,q.z);freedom.push(free);sleeves.push(arm);directions.push(dir.x,dir.y,dir.z);
  // The shoulder bends over a broad band (SLEEVE.band, m out from the spine) rather than the body's own 8 cm: lifted
  // overhead, that narrow band folded the tee into a crease between a torso and an arm.
  const upper=v.p.x>0?upperL:upperR,share=v.w.get(upper)??0;
  const w=new Map(v.w);
  if(share>1e-6||arm>0){const rest=1-share,want=smooth(Math.abs(v.p.x),SLEEVE.band[0],SLEEVE.band[1]);
   if(rest>1e-6){for(const [j,n] of v.w)if(j!==upper)w.set(j,n/rest*(1-want));}else w.set(v.p.x>0?clavicleL:clavicleR,1-want);
   w.set(upper,want);}
  const ranked=[...w].filter(([,n])=>n>1e-8).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ranked.reduce((n,[,w])=>n+w,0);while(ranked.length<4)ranked.push([0,0]);indices.push(...ranked.map(([j])=>j));weights.push(...ranked.map(([,w])=>w/sum));
  const c=q.y<hem+.012||Math.abs(v.p.x)>cuff-.01||v.p.y>collar-.009?seam:cream;colors.push(c.r,c.g,c.b);
 }
 for(let f=0;f<index.count;f+=3){
  let poly=[read(index.getX(f)),read(index.getX(f+1)),read(index.getX(f+2))];
  poly=cut(cut(cut(cut(poly,'y',hem,true),'y',collar,false),'x',-cuff,true),'x',cuff,false);
  for(let k=1;k<poly.length-1;k++)[poly[0],poly[k],poly[k+1]].forEach(emit);
 }
 const raw=new T.BufferGeometry();
 raw.setAttribute('position',new T.Float32BufferAttribute(positions,3));raw.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));raw.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));raw.setAttribute('color',new T.Float32BufferAttribute(colors,3));raw.setAttribute('clothSleeve',new T.Float32BufferAttribute(sleeves,1));raw.setAttribute('clothFreedom',new T.Float32BufferAttribute(freedom,1));raw.setAttribute('clothDirection',new T.Float32BufferAttribute(directions,3));
 const cloth=mergeVertices(raw,1e-5);raw.dispose();cloth.computeVertexNormals();cloth.computeBoundingSphere();
 const shirt=new T.SkinnedMesh(cloth,roughDiffuse(fabric(new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide})),'cloth'));
 shirt.name='Surfer_Wind_Tshirt';shirt.position.copy(body.position);shirt.quaternion.copy(body.quaternion);shirt.scale.copy(body.scale);body.parent!.add(shirt);shirt.bind(body.skeleton,body.bindMatrix);shirt.frustumCulled=false;shirt.visible=false;
 shirt.userData={hem,collar,cuff};return shirt;
}

/** Deterministic fabric flutter in bind space, before skinning. Actual geometry
 * moves, so normals, depth and shadow passes agree. No allocations per frame.
 * Wet fabric hangs under world gravity; waist/collar remain anchored. */
export function createSurferClothing(shorts:T.SkinnedMesh,shirt:T.SkinnedMesh,body?:T.SkinnedMesh){
 const bareIndex=body?.geometry.index?.clone();
 let coveredIndex:T.BufferAttribute|undefined;
 if(body&&bareIndex){
  const p=body.geometry.getAttribute('position'),visible:number[]=[];
  const covered=(i:number)=>p.getY(i)>shirt.userData.hem+.012&&Math.abs(p.getX(i))<shirt.userData.cuff-.015&&p.getY(i)<shirt.userData.collar+.06*smooth(Math.abs(p.getX(i)),.05,.11)-.006;
  for(let f=0;f<bareIndex.count;f+=3){const a=bareIndex.getX(f),b=bareIndex.getX(f+1),c=bareIndex.getX(f+2);if(!covered(a)||!covered(b)||!covered(c))visible.push(a,b,c);}
  coveredIndex=new T.Uint16BufferAttribute(visible,1);
 }

 const garments=[shorts,shirt].map((mesh,j)=>{
  const p=mesh.geometry.getAttribute('position') as T.BufferAttribute;
  const rest=new Float32Array(p.array),freedom=new Float32Array(p.count),direction=new Float32Array(p.count*3);
  const sleeve=mesh.geometry.getAttribute('clothSleeve');
  const f=mesh.geometry.getAttribute('clothFreedom'),d=mesh.geometry.getAttribute('clothDirection');
  for(let i=0;i<p.count;i++){
   freedom[i]=j?f.getX(i):Math.pow(1-smooth(p.getY(i),shorts.userData.hem,shorts.userData.waist-.055),1.35);
   if(j){direction[i*3]=d.getX(i);direction[i*3+1]=d.getY(i);direction[i*3+2]=d.getZ(i);}
   else{const x=p.getX(i)-Math.sign(p.getX(i))*.095,z=p.getZ(i)+.043,l=Math.hypot(x,z)||1;direction[i*3]=x/l;direction[i*3+2]=z/l;}
  }
  p.setUsage(T.DynamicDrawUsage);return {mesh,p,rest,freedom,direction,sleeve};
 });
 const gravity=new Float32Array(shirt.skeleton.bones.length*3),matrix=new T.Matrix4();
 const motion=createClothMotion();
 let lastTime=NaN,lastSpeed=NaN,lastFlutter=NaN,lastX=NaN,lastZ=NaN;
 function updateGravity(){
  let changed=false;
  shirt.parent!.updateWorldMatrix(true,true);shirt.skeleton.update();
  for(let j=0;j<shirt.skeleton.bones.length;j++){
   matrix.fromArray(shirt.skeleton.boneMatrices!,j*16).premultiply(shirt.bindMatrixInverse).multiply(shirt.bindMatrix).premultiply(shirt.matrixWorld).invert();
   // Inverse skin transform converts world-down into each bone's bind space.
   for(let axis=0;axis<3;axis++){const value=Math.fround(-matrix.elements[4+axis]),i=j*3+axis;if(gravity[i]!==value)changed=true;gravity[i]=value;}
  }return changed;
 }
 return {
  shirt,shorts,
  reset(){motion.clear();lastTime=NaN;},
  set outfit(value:SurferOutfit){shirt.visible=value==='tee';if(body&&bareIndex&&coveredIndex)body.geometry.setIndex(shirt.visible?coveredIndex:bareIndex);lastTime=NaN;},
  get outfit():SurferOutfit{return shirt.visible?'tee':'boardshorts';},
  update(time:number,speed:number,flutter:number,flowX=0,flowZ=-1){
   time=Number.isFinite(time)?time:0;speed=clamp(Number.isFinite(speed)?speed:0,0,30);flutter=clamp(Number.isFinite(flutter)?flutter:0,0,1);
   if(!Number.isFinite(flowX)||!Number.isFinite(flowZ)){flowX=0;flowZ=-1;}
   const gravityChanged=shirt.visible&&updateGravity();
   if(!gravityChanged&&time===lastTime&&speed===lastSpeed&&flutter===lastFlutter&&flowX===lastX&&flowZ===lastZ)return;
   lastTime=time;lastSpeed=speed;lastFlutter=flutter;lastX=flowX;lastZ=flowZ;
   const fabric=motion.update(time,speed,flowX,flowZ),strength=fabric.strength,air=flutter*1.7;
   for(let g=0;g<garments.length;g++){
    const {mesh,p,rest,freedom,direction,sleeve}=garments[g];if(!mesh.visible)continue;
    const skinIndex=mesh.geometry.getAttribute('skinIndex'),skinWeight=mesh.geometry.getAttribute('skinWeight');
    for(let i=0;i<p.count;i++){
     const n=i*3,x=rest[n],y=rest[n+1],z=rest[n+2],free=freedom[i];
     // Unequal travelling ripples avoid a synchronized breathing silhouette.
     const phase=fabric.phase+y*21+x*17+z*12,fold=fabric.fold+y*12+x*9-z*6;
     const ripple=.62*Math.sin(fold)+.25*Math.sin(phase)+.13*Math.sin(phase*1.71+x*9);
     const amount=free*strength*air*(g?.047:.024);
     const sleeveWeight=sleeve?.getX(i)??0;
     const billow=amount*(.66+.48*ripple)*(1-sleeveWeight*.80);
     const response=g?sleeveWeight:.72;
     const dx=T.MathUtils.lerp(fabric.hemX,fabric.cuffX,response),dz=T.MathUtils.lerp(fabric.hemZ,fabric.cuffZ,response);
     const trail=free*air*(g?.047:.024)*(.60+.18*Math.sin(fold));
     // Cuffs fold and flick, not inflate. Opposite arms have different phases.
     let gx=0,gy=0,gz=0;
     if(g)for(let k=0;k<4;k++){const b=skinIndex.getComponent(i,k)*3,w=skinWeight.getComponent(i,k)*free*.055;gx+=gravity[b]*w;gy+=gravity[b+1]*w;gz+=gravity[b+2]*w;}
     // A sleeve hangs off the arm, never slides along it (bind-space x: the arm's line): raised, gravity ran the cuff
     // back down the arm and crumpled it into a ragged rim.
     gx*=1-sleeveWeight;
     const flap=amount*sleeveWeight*(Math.sin(phase+x*7)+.3*Math.sin(phase*1.43));
     let ox=gx+direction[n]*billow+dx*trail+flap*.18,oy=gy+direction[n+1]*billow+amount*(g?.24:.10)*Math.sin(fold+1.2)+flap*.9,oz=gz+direction[n+2]*billow+dz*trail+flap*.5;
     // A sleeve wraps the arm: it never sinks into it (its offset toward the arm's line is dropped) and moves at most
     // SLEEVE.flutter off it, easing to the torso's freedom toward the armpit. In an air at speed the whole cuff swung
     // ~15 cm as one ring, the arm out through its top and its underside hanging off like a flap (the user, Oct 27:
     // "sometimes the body isnt blended right").
     if(sleeveWeight>0){
      const inward=ox*direction[n]+oy*direction[n+1]+oz*direction[n+2];
      if(inward<0){ox-=inward*direction[n];oy-=inward*direction[n+1];oz-=inward*direction[n+2];}
      const length=Math.hypot(ox,oy,oz),limit=SLEEVE.flutter/sleeveWeight;
      if(length>limit){const k=limit/length;ox*=k;oy*=k;oz*=k;}
     }
     p.setXYZ(i,x+ox,y+oy,z+oz);
    }
    // (Every frame: the typed-array normals, bit-identical to three's: fast-normals.ts.)
    p.needsUpdate=true;computeVertexNormalsFast(mesh.geometry);
   }
  },
 };
}

export function readSurferOutfit():SurferOutfit{
 try{return localStorage.getItem('breakwater:surfer-outfit')==='boardshorts'?'boardshorts':'tee';}catch{return 'tee';}
}
export function saveSurferOutfit(outfit:SurferOutfit){try{localStorage.setItem('breakwater:surfer-outfit',outfit);}catch{/* Outfit still works when storage is unavailable. */}}
