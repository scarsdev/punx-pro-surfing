import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {applySurferAppearance} from './surfer-appearance';
import {createSelectPose} from './player-select-pose';
import {createKellySelectPose} from './kelly-select-pose';
import {SURFERS,surferProfile,type SurferId} from './surf-roster';
import {selectionStanceSign} from './surfer-stance';

/** Lazy menu scene with a dedicated anatomical Kelly pilot and the existing
 * roster bodies. Gameplay retargeting is a separate integration gate. */
export function createSelectPreview(host:HTMLElement){
 const canvas=document.createElement('canvas');canvas.className='select-athlete-canvas';canvas.setAttribute('aria-hidden','true');host.append(canvas);
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.05,20);camera.position.set(-4.8,1.22,1.12);camera.lookAt(0,.91,0);
 const hemisphere=new T.HemisphereLight(0xd7f4ff,0x162431,2.3);scene.add(hemisphere);
 const key=new T.DirectionalLight(0xffedda,3.3);key.position.set(2.7,4,4);scene.add(key);
 const rim=new T.DirectionalLight(0x54e8f5,4);rim.position.set(-2,2,-2);scene.add(rim);
 const fill=new T.DirectionalLight(0xaccbff,1);fill.position.set(-3,1,2);scene.add(fill);
 const ring=new T.Mesh(new T.TorusGeometry(.57,.008,8,96),new T.MeshBasicMaterial({color:0x72ede2,transparent:true,opacity:.45}));ring.rotation.x=-Math.PI/2;ring.position.y=.013;scene.add(ring);
 // Soft contact shadow, generated once, with no second render target.
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const ctx=shadowCanvas.getContext('2d')!;
 const gradient=ctx.createRadialGradient(64,64,5,64,64,64);gradient.addColorStop(0,'#000b');gradient.addColorStop(1,'#0000');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
 const shadow=new T.Mesh(new T.PlaneGeometry(1.4,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.005;scene.add(shadow);
 let disposed=false,model:T.Group|undefined,displayRoot:T.Group|undefined,pose:ReturnType<typeof createSelectPose>|undefined,shirt:{value:T.Color}|undefined,hair:T.Group|undefined,id:SurferId='kelly-slater',time=0,lockAge=0,lastWidth=0,lastHeight=0;
 function release(object:T.Object3D){
  const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>(),ss=new Set<T.Skeleton>();
  object.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)ts.add(value);}}if(o instanceof T.SkinnedMesh)ss.add(o.skeleton);});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());ss.forEach(s=>s.dispose());
 }
 function wardrobe(){
  if(!model||!pose)return;
  const index=SURFERS.findIndex(s=>s.id===id),profile=SURFERS[index];shirt?.value.set(profile.accent).multiplyScalar(.26);rim.color.set(profile.accent);(ring.material as T.MeshBasicMaterial).color.set(profile.accent);
  if(id==='kelly-slater'){key.intensity=2.2;hemisphere.intensity=1.65;rim.intensity=1.8;fill.intensity=.7;return;}
  key.intensity=3.3;hemisphere.intensity=2.3;rim.intensity=4;fill.intensity=1;
  if(hair){hair.removeFromParent();release(hair);}hair=new T.Group();hair.name='Selection hair';
  const hairColours=[0x231b13,0x33261b,0x171b17,0x201914,0x786042,0x59402b,0x1c1714,0x392b20];
  const brows=model.getObjectByName('Eyebrows') as T.Mesh|undefined;if(brows){for(const m of Array.isArray(brows.material)?brows.material:[brows.material])if(m instanceof T.MeshStandardMaterial)m.color.set(hairColours[index]);}
  if(index===0)return;
  // A continuous scalp cap with fine swept locks, keeping the forehead and
  // eyes clear. These are roster silhouettes on the current game mesh.
  const head=pose.rests.get('Head')!.bone,rest=pose.rests.get('Head')!;
  const material=new T.MeshStandardMaterial({color:hairColours[index],roughness:.95});
  const long=[1,5,7].includes(index),short=index===6,curly=[2,3].includes(index);
  const verts:number[]=[],indices:number[]=[],rows=18,cols=64;
  function scalp(u:number,v:number,offset=0){
   const az=u*Math.PI*2,back=(1-Math.sin(az))*.5;
   const theta=v*(1.22+back*(long?.85:.55));
   const wave=(short?.0006:curly?.006:.006)*Math.sin(az*15+v*8)*Math.sin(theta);
   const r=1+wave/.10;
   return new T.Vector3(Math.sin(theta)*Math.cos(az)*(.102+offset)*r,.112+Math.cos(theta)*(.108+offset)+(1-v)*(long?.032:short?.004:.015),Math.sin(theta)*Math.sin(az)*(.107+offset)*r-.007);
  }
  function mount(mesh:T.Mesh){
   const inverse=rest.q.clone().invert(),scale=head.getWorldScale(new T.Vector3());
   mesh.quaternion.copy(inverse);mesh.scale.set(1/scale.x,1/scale.y,1/scale.z);hair!.add(mesh);
  }
  for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++)verts.push(...scalp(col/cols,row/rows).toArray());
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const a=row*(cols+1)+col,b=a+cols+1;indices.push(a,a+1,b,b,a+1,b+1);}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));geometry.setIndex(indices);geometry.computeVertexNormals();mount(new T.Mesh(geometry,material));
  const strandMaterial=material.clone();strandMaterial.color.multiplyScalar(1.18);
  if(!short)for(let i=0;i<58;i++){
   const u=i/58,points=Array.from({length:9},(_,k)=>scalp(u+k*.0015,k/8,.0018));
   if(long&&Math.sin(u*Math.PI*2)<.15){const end=points.at(-1)!.clone();end.y-=.035;end.z-=.01;points.push(end);}
   const curve=new T.CatmullRomCurve3(points);mount(new T.Mesh(new T.TubeGeometry(curve,18,curly?.0022:.0015,4,false),strandMaterial));
  }
  head.add(hair);
 }
 type Asset={root:T.Group;model:T.Group;pose:ReturnType<typeof createSelectPose>;shirt?:{value:T.Color}};
 const assets=new Map<string,Promise<Asset>>(),loadedAssets=new Set<Asset>();let request=0;
 function loadPreview(){
  const serial=++request,kelly=id==='kelly-slater',stance=surferProfile(id).stance,assetKey=kelly?'kelly':`legacy-${stance}`;
  if(model)model.visible=false;host.dataset.preview='loading';
  if(!assets.has(assetKey))assets.set(assetKey,new GLTFLoader().loadAsync(kelly?'/assets/characters/kelly-slater/kelly-anatomy.glb':'/assets/surfer-prototype/Superhero_Male_FullBody.gltf').then(gltf=>{
   const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model);model.scale.multiplyScalar((kelly?1.75:1.78)/(bounds.max.y-bounds.min.y));model.updateMatrixWorld(true);
   let localShirt:{value:T.Color}|undefined;
   if(!kelly){
    const appearance=applySurferAppearance(model);if(!appearance)throw new Error('Selection athlete mesh unavailable');
  // Blend a smooth fabric region on the skinned surface: no floating garment,
  // jagged cut triangles or detached shoulder pieces during the ready pose.
  const body=appearance!.body,g=body.geometry,skin=g.getAttribute('skinIndex'),weights=g.getAttribute('skinWeight'),mask=[] as number[];
  for(let i=0;i<skin.count;i++){let covered=0;for(let k=0;k<4;k++){const name=body.skeleton.bones[skin.getComponent(i,k)].name;if(/^(spine_|clavicle_|upperarm_|pelvis)/.test(name))covered+=weights.getComponent(i,k);}mask.push(covered);}
  g.setAttribute('selectJersey',new T.Float32BufferAttribute(mask,1));const jersey={value:new T.Color(0x187184)};localShirt=jersey;
  for(const material of Array.isArray(body.material)?body.material:[body.material]){
   const previous=material.onBeforeCompile;
   material.onBeforeCompile=(shader,renderer)=>{previous.call(material,shader,renderer);shader.uniforms.selectJerseyColour=jersey;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float selectJersey; varying float vSelectJersey; varying float vSelectHeight;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSelectJersey=selectJersey; vSelectHeight=position.y;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 selectJerseyColour; varying float vSelectJersey; varying float vSelectHeight;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,selectJerseyColour,smoothstep(.52,.60,vSelectJersey)*smoothstep(1.045,1.055,vSelectHeight));');
   };material.customProgramCacheKey=()=> 'select-jersey-v1';material.needsUpdate=true;
  }

   }
   model.traverse(o=>{if(o instanceof T.Mesh)o.frustumCulled=false;});
   // Build and sample the pose under a neutral parent. The selection solvers
   // cache world-space rest frames and solve IK in that frame; a negative
   // parent here would bake the mirror into those frames and twist the rig.
   const root=new T.Group();root.name=`Selection ${stance} mirror`;root.add(model);
   const asset={root,model,pose:kelly?createKellySelectPose(model):createSelectPose(model),shirt:localShirt};
   if(disposed)release(model);else loadedAssets.add(asset);return asset;
  }).catch(error=>{assets.delete(assetKey);throw error;}));
  return assets.get(assetKey)!.then(asset=>{
   if(disposed||serial!==request)return;
   displayRoot?.removeFromParent();displayRoot=asset.root;model=asset.model;pose=asset.pose;shirt=asset.shirt;model.visible=true;scene.add(displayRoot);wardrobe();
   host.dataset.preview='ready';host.dataset.character=kelly?'kelly-anatomy':'legacy';host.dataset.stance=stance;host.dataset.stanceMirror=String(selectionStanceSign(stance));render(0,false,false);
  }).catch(error=>{if(!disposed&&serial===request){host.dataset.preview='fallback';console.warn('Selection preview unavailable; retaining portrait.',error);}});
 }
 const ready=loadPreview();
 function render(dt:number,motion:boolean,locked:boolean){
  if(disposed)return;
  const width=host.clientWidth,height=host.clientHeight;if(!width||!height)return;
  if(width!==lastWidth||height!==lastHeight){lastWidth=width;lastHeight=height;renderer.setSize(width,height,false);camera.aspect=width/height;const distance=camera.aspect<.65?5.6:4.8;camera.position.set(-distance,1.22,distance*.23);camera.lookAt(0,.91,0);camera.updateProjectionMatrix();}
  if(motion)time+=Math.min(dt,.05);lockAge=locked?lockAge+Math.min(dt,.05):0;
  // Restore the neutral solver frame for every sample, then mirror the fully
  // posed hierarchy for display. This keeps selection timing and limb roles
  // identical while making a goofy surfer's right foot lead.
  if(displayRoot){
   displayRoot.scale.z=1;
   pose?.sample(motion?time:0,SURFERS.findIndex(s=>s.id===id),motion?lockAge/.55:0);
   displayRoot.scale.z=selectionStanceSign(surferProfile(id).stance);
  }
  renderer.render(scene,camera);
 }
 return {ready,select(next:SurferId){id=next;time=0;lockAge=0;void loadPreview();},render,
  dispose(){disposed=true;for(const asset of loadedAssets){asset.root.removeFromParent();release(asset.model);}loadedAssets.clear();release(scene);renderer.dispose();canvas.remove();},
 };
}
