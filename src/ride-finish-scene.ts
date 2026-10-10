import * as T from 'three';
import {fillSignLine} from './stab-logo';
import {createBeachDressing} from './beach-dressing';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createFinishCrowd,type Guest} from './finish-crowd';
import {sampleReef} from './reef-topography';
import {FINISH_REVEAL_START,FINISH_CARD_INTERVAL,type RideFinish} from './ride-finish';
import {buildTavaruaFinishResort} from './tavarua-finish-resort';
import {tavaruaBeachHeight} from './tavarua-island';
import {createFinishReefSurf} from './finish-reef-surf';
import {createLocationFinishVenue} from './location-finish-venue';
import {isNewFinish,FINISH_VENUES,finishVenueYaw,finishVenueWorldPoint} from './finish-venue-profile';
import {BREAK_CONFIG} from './break-profile';
import {createCoastalFinishWater} from './coastal-finish-water';
import {COASTAL_WATER_PRESETS} from './coastal-water-presets';
import {createFinishDolphins} from './finish-dolphins';

export function createRideFinishScene(){
 const root=new T.Group();root.name='Ride finish venue';root.visible=false;
 const materials=new Map<number,T.MeshStandardMaterial>(),geos=new Set<T.BufferGeometry>(),textures:T.Texture[]=[];
 let crowd:ReturnType<typeof createFinishCrowd>|undefined,key='',mirroredText=false,cards:{mesh:T.Mesh;guest:Guest}[]=[];
 let island:ReturnType<typeof buildTavaruaFinishResort>|undefined,dolphins:ReturnType<typeof createFinishDolphins>|undefined;
 let beachDetails:ReturnType<typeof createBeachDressing>|undefined;
 let coastal:ReturnType<typeof createCoastalFinishWater>|undefined;
 let venue:ReturnType<typeof createLocationFinishVenue>|undefined;
 let reefSurf:ReturnType<typeof createFinishReefSurf>|undefined;
 let groundAt=(x:number,z:number)=>0;
 const staticParts=new Map<T.Material,T.BufferGeometry[]>();
 const material=(color:number)=>{if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}));return materials.get(color)!;};
 const g=<G extends T.BufferGeometry>(geo:G)=>{geos.add(geo);return geo;};
 function part(geo:T.BufferGeometry,color:number,pos:number[],rot?:number[]){geo.translate(...pos as [number,number,number]);if(rot)throw new Error('Use transformed geometry');const m=material(color);if(!staticParts.has(m))staticParts.set(m,[]);staticParts.get(m)!.push(geo);}
 function box(size:number[],pos:number[],color:number){part(new T.BoxGeometry(...size as [number,number,number]),color,pos);}
 function rod(from:number[],to:number[],radius:number,color:number){const a=new T.Vector3(...from),b=new T.Vector3(...to),d=b.clone().sub(a),geo=new T.CylinderGeometry(radius,radius,d.length(),7);geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));part(geo,color,a.add(b).multiplyScalar(.5).toArray());}
 function sign(text:string,w:number,h:number,pos:number[],bg='#073446',fg='#fff0b2'){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=Math.round(768*h/w);const ctx=canvas.getContext('2d')!,height=canvas.height;
  ctx.fillStyle=bg;ctx.fillRect(0,0,768,height);ctx.strokeStyle='#78d9cb';ctx.lineWidth=6;ctx.strokeRect(7,7,754,height-14);ctx.fillStyle=fg;ctx.font=`900 italic ${Math.round(height*.52)}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';fillSignLine(ctx,text,384,height*.53,Math.round(height*.52),714);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;textures.push(map);const m=new T.MeshBasicMaterial({map,side:T.DoubleSide});const mesh=new T.Mesh(g(new T.PlaneGeometry(w,h)),m);mesh.position.fromArray(pos);if(mirroredText){const uv=mesh.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));}root.add(mesh);return mesh;
 }
 function canopy(x:number,z:number,w:number,d:number,label:string){
  const top=4.6;
  for(const dx of [-w/2,w/2])for(const dz of [-d/2,d/2])rod([x+dx,0,z+dz],[x+dx,top-.05,z+dz],.055,0xd2d9d8);
  box([w+.3,.12,d+.3],[x,top,z],0xf3e8c4);const face=-1;box([w,.45,.10],[x,top-.25,z+face*d/2],0x0c6370);const labelMesh=sign(label,w*.86,.39,[x,top-.25,z+face*(d/2+.06)]);if(face<0)labelMesh.rotation.y=Math.PI;
 }
 function camera(x:number,z:number){
  const y=groundAt(x,z);
  for(const dx of [-.45,.45])rod([x+dx,y,z+.25],[x,y+1.4,z],.028,0x303d45);rod([x,y,z-.45],[x,y+1.4,z],.028,0x303d45);
  box([.4,.30,.62],[x,y+1.55,z],0x213441);box([.15,.13,.04],[x,y+1.77,z-.14],0x07111e);box([.31,.24,.10],[x,y+1.55,z+.36],0x0b1319);box([.06,.04,.06],[x+.14,y+1.72,z+.2],0xee554b);
 }

 function clear(){beachDetails?.dispose();beachDetails=undefined;reefSurf?.dispose();reefSurf=undefined;venue?.dispose();venue=undefined;coastal?.dispose();coastal=undefined;dolphins?.dispose();dolphins=undefined;island?.dispose();island=undefined;crowd?.dispose();crowd=undefined;root.traverse(o=>{if(o instanceof T.Mesh&&!Array.from(materials.values()).includes(o.material as T.MeshStandardMaterial)){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});root.clear();geos.forEach(v=>v.dispose());geos.clear();materials.forEach(m=>m.dispose());materials.clear();textures.forEach(t=>t.dispose());textures.length=0;staticParts.clear();cards=[];}
 function build(f:RideFinish){clear();const isIsland=f.id==='cloudbreak';mirroredText=BREAK_CONFIG[f.id].hand===-1;root.position.copy(f.target);root.rotation.y=finishVenueYaw(f.id);root.name=FINISH_VENUES[f.id].title+' finale';
  groundAt=isIsland?(x,z)=>tavaruaBeachHeight(x,z)-f.target.y:(x,z)=>sampleReef('jbay',f.target.x+x,f.target.z+z).height-f.target.y;
  if(isNewFinish(f.id)){
   venue=createLocationFinishVenue(f.id,f.target,f.length);root.add(venue.root);groundAt=venue.groundAt;
   const id=f.id,yaw=finishVenueYaw(id);reefSurf=createFinishReefSurf(id,f.target);reefSurf.setVenueYaw(yaw);root.add(reefSurf.root);
   const sampleBed=(x:number,z:number)=>{const p=finishVenueWorldPoint(id,f.target,x,z);return sampleReef(id,p.x,p.z,f.length);};
   coastal=createCoastalFinishWater({parent:root,seaLevel:-f.target.y,style:{...COASTAL_WATER_PRESETS[id],swellAngle:COASTAL_WATER_PRESETS[id].swellAngle+yaw},onReady:water=>reefSurf?.setMaterial(water.createBreakerMaterial(f.target.y)),sampleBed:(x,z)=>sampleBed(x,z).height,sampleBedColor:(x,z)=>{const c=sampleBed(x,z);return [c.r,c.g,c.b];}});
  }else if(isIsland){island=buildTavaruaFinishResort({root,part,box,rod,sign,canopy});dolphins=createFinishDolphins(-f.target.y+.04);root.add(dolphins.root);}
  else{
   const tx=f.target.x,tz=f.target.z;
   coastal=createCoastalFinishWater({parent:root,seaLevel:-f.target.y,style:COASTAL_WATER_PRESETS.jbay,
    sampleBed:(x,z)=>sampleReef('jbay',tx+x,tz+z).height,
    sampleBedColor:(x,z)=>{const c=sampleReef('jbay',tx+x,tz+z);return [c.r,c.g,c.b];}});
   beachDetails=createBeachDressing('jbay',groundAt,-1);root.add(beachDetails.root);
   canopy(0,7.8,10,4.5,'JEFFREYS BAY OPEN');
   for(const x of [-11,11]){rod([x,0,6],[x,5.0,6],.055,0xe3d9be);const flag=sign('STAB',3.1,.7,[x,4.2,6],x<0?'#f0924d':'#087883');flag.rotation.z=x<0?.12:-.10;flag.rotation.y=Math.PI;}
   for(let i=0;i<7;i++){box([1.9,.09,.65],[-8+i*2.4,.50,12],0xb29c76);for(const dx of [-.7,.7])rod([-8+i*2.4+dx,0,12],[-8+i*2.4+dx,.50,12],.045,0x7e807a);}
  }
  const guests:Guest[]=venue?.guests??[],skins=[0xc58c67,0x79533e,0xe6b794,0x5a3d2d,0xa97050],shirts=[0xe99374,0x128a96,0xe6d1a1,0xf0c15e,0x7085b1];
  function guest(x:number,z:number,role:Guest['role'],seed:number){const y=groundAt(x,z);const person={x,z,y,role,seed,skin:role==='crew'?skins[seed%2?1:3]:skins[seed%skins.length],shirt:role==='crew'?0x168b94:role==='judge'?0xe9e2cf:shirts[seed%shirts.length]};guests.push(person);return person;}
  for(let i=0;i<(venue?0:isIsland?34:24);i++){
   const side=i%2===0?-1:1,x=side*(isIsland?3.4+(i%4)*.9:3.8+(i%4)*1.9)+(isIsland?Math.sin(i*2.4)*.65:0),z=isIsland?-2.7+Math.floor(i/4)*.48+Math.sin(i*1.7)*.6:-2+Math.floor(i/4)*1.7;
   guest(x,z,i%9===0?'crew':i%7===0?'pro':i%3===0?'bikini':'fan',i+3);
  }
  const judgeZ=isIsland?-5:7,tableZ=judgeZ+(isIsland?1:-1);
  const judgeSpots=venue?.judgeSpots??[-2.8,-1.4,0,1.4,2.8].map(x=>[x,judgeZ]);
  judgeSpots.forEach(([x,z],i)=>{const person=guest(x,z,'judge',40+i);const card=sign(f.summary!.cards[i].toFixed(1),.82,.58,[x,person.y+1.1,z],'#fff5d4','#0c5c70');card.rotation.y=Math.atan2(-x,-z);cards.push({mesh:card,guest:person});});
  if(!venue){const tableY=groundAt(0,tableZ);
  box([7.4,.12,1.0],[0,tableY+.86,tableZ],0x176373);
  for(const dx of [-3,3])for(const dz of [-.36,.36])rod([dx,groundAt(dx,tableZ+dz),tableZ+dz],[dx,tableY+.84,tableZ+dz],.045,0xc2d1d0);
  for(const [x,z] of (isIsland?[[-7,1],[7,2],[10,-3]]:[[-11,2],[11,3]])){camera(x,z);guest(x,z-.6,'camera',58+guests.length);}
  if(isIsland){sign('TAVARUA  •  ISLAND SESSION',7.1,.54,[0,tableY+.51,tableZ+.51],'#0b6474','#fff0bb');}
  }
  // Soft contact discs give the crowd a planted connection to sand.
  const shadowGeo=g(new T.CircleGeometry(.28,14));shadowGeo.rotateX(-Math.PI/2);const shadowMat=new T.MeshBasicMaterial({color:0x4c503c,opacity:.20,transparent:true,depthWrite:false});
  const shadows=new T.InstancedMesh(shadowGeo,shadowMat,guests.length),dummy=new T.Object3D();guests.forEach((person,i)=>{dummy.position.set(person.x,person.y+.014,person.z);dummy.scale.set(1,1,.7);dummy.updateMatrix();shadows.setMatrixAt(i,dummy.matrix);});shadows.computeBoundingSphere();root.add(shadows);
  crowd=createFinishCrowd(guests);root.add(crowd.root);
  for(const color of [0x3f7535,0x398242,0x5a994b]){const leaves=materials.get(color);if(leaves)leaves.side=T.DoubleSide;}
  for(const [m,parts] of staticParts){const merged=mergeGeometries(parts,false);parts.forEach(v=>v.dispose());if(merged){const mesh=new T.Mesh(g(merged),m);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}}staticParts.clear();
 }
 return {root,prepare(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,time:number){if(root.visible){island?.prepare(renderer,scene,camera,time);coastal?.prepare(renderer,scene,camera,time);}},setCoastalEnabled(enabled:boolean){island?.setCoastalEnabled(enabled);coastal?.setEnabled(enabled);if(reefSurf)reefSurf.root.visible=enabled;},get waterDiagnostics(){return island?.waterDiagnostics??coastal?.diagnostics;},reset(){key='';root.visible=false;},update(f:RideFinish){root.visible=f.active;if(!f.active)return;const next=`${f.id}:${f.length}:${f.target.x}:${f.target.z}:${f.summary?.total}`;if(next!==key){build(f);key=next;}
  const reveal=f.sample().judging;island?.update(f.age);venue?.update(f.age);reefSurf?.update(f.age);dolphins?.update(f.age);crowd?.update(f.age,reveal);cards.forEach(({mesh,guest},i)=>{mesh.visible=f.age>=FINISH_REVEAL_START+i*FINISH_CARD_INTERVAL;mesh.position.y=guest.y+1.15+.81*reveal;const yaw=mesh.rotation.y;mesh.position.x=guest.x+Math.sin(yaw)*.34;mesh.position.z=guest.z+Math.cos(yaw)*.34;});
 },dispose(){clear();root.removeFromParent();}};
}
