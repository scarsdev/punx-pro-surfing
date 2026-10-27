import * as T from 'three';
import {createSurferTshirt,createSurferClothing} from './surfer-clothing';
import {createSkateWear} from './skate-wear';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
type Vertex={p:T.Vector3;weights:Map<number,number>};
/** Remodel the visual surface only. Skeleton, inverse binds and joint lengths
 * remain untouched, so the contact-aware animation keeps its calibration. */
export function applySurferAppearance(model:T.Group){
 const body=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh|undefined;
 if(!body?.isSkinnedMesh||body.userData.surferAppearance)return;
 body.userData.surferAppearance=true;
 model.updateWorldMatrix(true,true);
 const bones=body.skeleton.bones;
 const points=bones.map(b=>body.worldToLocal(b.getWorldPosition(V())));
 const joint=(name:string)=>points[bones.findIndex(b=>b.name===name)];
 const source=body.geometry,geometry=source.clone();body.geometry=geometry;source.dispose();
 const pos=geometry.getAttribute('position'),indices=geometry.getAttribute('skinIndex'),weights=geometry.getAttribute('skinWeight');
 const softness:number[]=[],original:T.Vector3[]=[],slim:T.Vector3[]=[];
 for(let i=0;i<pos.count;i++){
  const p=V().fromBufferAttribute(pos,i),d=V();let soft=0;
  original.push(p.clone());
  for(let k=0;k<4;k++){
   const index=indices.getComponent(i,k),w=weights.getComponent(i,k),name=bones[index].name;
   if(!w)continue;
   let factor=1,axis:T.Vector3|undefined;
   if(name.startsWith('upperarm_')){factor=.85;axis=joint(name.replace('upperarm','lowerarm')).clone().sub(points[index]);soft+=w;}
   else if(name.startsWith('lowerarm_')){factor=.93;axis=joint(name.replace('lowerarm','hand')).clone().sub(points[index]);soft+=w*.7;}
   else if(name.startsWith('thigh_')){factor=.94;axis=joint(name.replace('thigh','calf')).clone().sub(points[index]);soft+=w*.5;}
   else if(name.startsWith('calf_')){factor=.96;axis=joint(name.replace('calf','foot')).clone().sub(points[index]);soft+=w*.4;}
   else if(name.startsWith('spine')||name.startsWith('clavicle')){
    const upper=smooth(1.05,1.38,p.y);
    d.x+=-p.x*(.04+.06*upper)*w;
    d.z+=(points[index].z-p.z)*(.08+.10*upper)*w;soft+=w;
   }
   if(axis){axis.normalize();const radial=p.clone().sub(points[index]);radial.addScaledVector(axis,-radial.dot(axis));d.addScaledVector(radial,(factor-1)*w);}
  }
  slim.push(p.clone().add(d));softness.push(Math.min(1,soft));
 }
 // Weld position duplicates for smoothing across UV seams, leaving face,
 // fingers and feet alone. Soften sculpted muscle grooves without bone scaling.
 const groups=new Map<string,number[]>(),groupOf:number[]=[];
 for(let i=0;i<pos.count;i++){const key=original[i].toArray().map(n=>Math.round(n*1e5)).join(',');const g=groups.get(key);if(g)g.push(i);else groups.set(key,[i]);}
 const lists=[...groups.values()];lists.forEach((g,j)=>g.forEach(i=>groupOf[i]=j));
 const neighbors=lists.map(()=>new Set<number>()),index=geometry.index!;
 for(let f=0;f<index.count;f+=3){const ids=[0,1,2].map(k=>groupOf[index.getX(f+k)]);ids.forEach(a=>ids.forEach(b=>{if(a!==b)neighbors[a].add(b);}));}
 let gp=lists.map(g=>slim[g[0]].clone());
 for(let pass=0;pass<2;pass++)gp=gp.map((p,i)=>{
  if(!neighbors[i].size)return p;const average=V();neighbors[i].forEach(n=>average.add(gp[n]));average.divideScalar(neighbors[i].size);
  return p.clone().lerp(average,.25*softness[lists[i][0]]);
 });
 lists.forEach((g,j)=>g.forEach(i=>pos.setXYZ(i,gp[j].x,gp[j].y,gp[j].z)));
 pos.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
 geometry.setAttribute('surferSoftness',new T.Float32BufferAttribute(softness,1));
 const materials=(Array.isArray(body.material)?body.material:[body.material]) as T.MeshStandardMaterial[];
 for(const material of materials){
  material.normalScale.set(.35,.35);material.roughness=.9;
  material.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float surferSoftness; varying float vSurferSoftness;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSurferSoftness=surferSoftness;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vSurferSoftness;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.235,.13),vSurferSoftness*.30);');
  };
  material.customProgramCacheKey=()=> 'surfer-athletic-skin-v2';material.needsUpdate=true;
 }
 const waist=joint('pelvis').y+.12,hem=joint('calf_l').y-.055;
 const hipZ=joint('pelvis').z,legX=Math.abs(joint('thigh_l').x);
 const vertex=(i:number):Vertex=>({p:V().fromBufferAttribute(pos,i),weights:new Map(Array.from({length:4},(_,k)=>[indices.getComponent(i,k),weights.getComponent(i,k)]))});
 function interpolate(a:Vertex,b:Vertex,t:number):Vertex{
  const w=new Map<number,number>();for(const [j,n]of a.weights)w.set(j,n*(1-t));for(const [j,n]of b.weights)w.set(j,(w.get(j)??0)+n*t);
  return {p:a.p.clone().lerp(b.p,t),weights:w};
 }
 function cut(poly:Vertex[],y:number,above:boolean){
  const out:Vertex[]=[];for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],ina=above?a.p.y>=y:a.p.y<=y,inb=above?b.p.y>=y:b.p.y<=y;
   if(ina)out.push(a);if(ina!==inb)out.push(interpolate(a,b,(y-a.p.y)/(b.p.y-a.p.y)));
  }return out;
 }
 const pp:number[]=[],si:number[]=[],sw:number[]=[],cc:number[]=[],pn:number[]=[];
 // Where each point lies on a side panel's print (select-boardshorts.ts printBoardshortPanel, each surfer's own
 // design: surfer-looks.ts): round the leg from its outside line (m, + toward the front) and down from the
 // waistband's lower edge. Round the back and inside of the leg there is no print (down -1 m: above the band),
 // so a triangle across the inner seam can't sweep the print's middle across it.
 const front=Math.sign(joint('ball_l').z-joint('foot_l').z)||1,bandY=waist-.035;
 function emit(v:Vertex){
  const p=v.p.clone(),join=smooth(.81,.97,p.y),side=p.x>=0?1:-1;
  const cx=side*legX,dx=p.x-cx,dz=p.z-hipZ,angle=Math.atan2(dz,dx),round=Math.atan2(dz*front,dx*side);
  // A nearly straight trouser tube, not an inflated copy of the sculpted
  // quadriceps. Hidden skin has been removed below, allowing a clean drape.
  const radius=.113+.003*smooth(hem,.85,p.y);
  const leg=V(cx+Math.cos(angle)*radius*.97,p.y,hipZ+Math.sin(angle)*radius);
  const hip=V(p.x*1.10,p.y,hipZ+(p.z-hipZ)*1.13);
  p.copy(leg.lerp(hip,join));
  // Boardshorts have a dropped crotch and a roomy seat, not the source
  // briefs' close-fitting groin. Fade to zero before the waist and hems.
  const crotch=(1-smooth(.045,.17,Math.abs(p.x)))*smooth(.63,.80,p.y)*(1-smooth(.86,.99,p.y));
  p.y-=.08*crotch;
  p.z+=Math.sign(p.z-hipZ)*.018*crotch;
  // Very shallow long fabric folds and a flatter reinforced waistband.
  const belt=smooth(waist-.045,waist-.025,p.y),fold=(1-belt)*.003*Math.sin(angle*7+p.y*9);
  p.x+=Math.cos(angle)*fold;p.z+=Math.sin(angle)*fold;
  pp.push(...p.toArray());pn.push(.113*round,Math.abs(round)<1.75?bandY-p.y:-1);
  // Loose hems hang from the thigh rather than shrink-wrapping the bent
  // kneecap. Keep the original pelvis blend at the seat and crotch.
  const garmentWeights=new Map<number,number>();
  for(const [j,w] of v.weights){
   const name=bones[j].name;
   if(name.startsWith('calf_')){
    const thigh=bones.findIndex(b=>b.name===name.replace('calf','thigh'));
    garmentWeights.set(thigh,(garmentWeights.get(thigh)??0)+w*.65);
    garmentWeights.set(j,(garmentWeights.get(j)??0)+w*.35);
   }else garmentWeights.set(j,(garmentWeights.get(j)??0)+w);
  }
  const ranked=[...garmentWeights].filter(([,w])=>w>1e-8).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=ranked.reduce((s,[,w])=>s+w,0);
  while(ranked.length<4)ranked.push([0,0]);si.push(...ranked.map(([j])=>j));sw.push(...ranked.map(([,w])=>w/sum));
  const c=new T.Color(belt>.5?0x101114:p.y<hem+.016?0x222428:0x191b1e);cc.push(c.r,c.g,c.b);
 }
 for(let f=0;f<index.count;f+=3){
  const poly=cut(cut([vertex(index.getX(f)),vertex(index.getX(f+1)),vertex(index.getX(f+2))],hem,true),waist,false);
  for(let k=1;k<poly.length-1;k++)[poly[0],poly[k],poly[k+1]].forEach(emit);
 }
 const raw=new T.BufferGeometry();raw.setAttribute('position',new T.Float32BufferAttribute(pp,3));raw.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));raw.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));raw.setAttribute('panel',new T.Float32BufferAttribute(pn,2));raw.setAttribute('color',new T.Float32BufferAttribute(cc,3));
 const cloth=mergeVertices(raw,1e-5);raw.dispose();cloth.computeVertexNormals();cloth.computeBoundingSphere();
 const shorts=new T.SkinnedMesh(cloth,new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1,side:T.DoubleSide}));
 shorts.name='Surfer_Black_Boardshorts';shorts.position.copy(body.position);shorts.quaternion.copy(body.quaternion);shorts.scale.copy(body.scale);
 body.parent!.add(shorts);shorts.bind(body.skeleton,body.bindMatrix);shorts.frustumCulled=false;
 shorts.userData={waist,hem,knee:joint('calf_l').y,crotchDrop:.08,style:'loose-seat black below-knee boardshorts'};
 const shirt=createSurferTshirt(body);
 // The skate wear is cut from the whole skin too, before any of it is put away under the clothes (skate-wear.ts).
 const wear=createSkateWear(body);
 // Hidden skin is unnecessary under the garment and would poke through on
 // deep compression. Keep skin around the knees: loose hems move with the
 // thighs and must not reveal a missing patch when the lower leg folds back.
 const visible:number[]=[];
 for(let f=0;f<index.count;f+=3){const ids=[index.getX(f),index.getX(f+1),index.getX(f+2)];if(!ids.every(i=>pos.getY(i)>joint('calf_l').y+.015&&pos.getY(i)<waist-.008))visible.push(...ids);}
 geometry.setIndex(visible);
 const clothing=createSurferClothing(shorts,shirt,body);
 return {body,shorts,shirt,clothing,wear};
}
