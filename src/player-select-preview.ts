import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {applySurferAppearance} from './surfer-appearance';
import {createSelectPose,SELECT_BOARD} from './player-select-pose';
import {createKellySelectPose} from './kelly-select-pose';
import {createSurfBoard} from './surf-board-visual';
import {SURFERS,surferProfile,type SurferId} from './surf-roster';
import {selectionStanceSign} from './surfer-stance';
import {fitBoardshorts,printBoardshortPanel,type BoardshortPanel} from './select-boardshorts';

/** The roster's real hair: the CC0 Quaternius beach crowd's, fitted to the
 * same base body as the roster, in place of a code-built scalp cap. */
const SELECT_KIT_URL='/assets/tavarua-cc/crowd-male.glb';
/** Black boardshorts for everyone (Kelly keeps his own hair). */
const SHORTS=0x141518;
/** Per roster slot: his side panel down the outside of each leg, 10-15 cm wide. */
const PANELS:BoardshortPanel[]=[
 {style:'solid',width:.11,color:0xf2f2ee,color2:0x141518},
 {style:'chevron',width:.13,color:0xff6a2a,color2:0},
 {style:'twin',width:.12,color:0x1fb35a,color2:0xffd23a},
 {style:'diagonal',width:.14,color:0xffb21f,color2:0},
 {style:'pinstripes',width:.11,color:0x3d9bff,color2:0},
 {style:'check',width:.13,color:0xe8352b,color2:0xf2f2ee},
 {style:'dots',width:.12,color:0x22c7c2,color2:0},
 {style:'zigzag',width:.15,color:0xa86cff,color2:0xf2f2ee},
];
const HAIR=[0x231b13,0x33261b,0x171b17,0x201914,0x786042,0x59402b,0x1c1714,0x392b20];

/** A fine woven-fabric normal map, drawn once (tiles over any UV layout). */
function fabricNormal(){
 const size=128,canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d')!,image=ctx.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const warp=Math.sin(x*Math.PI/2),weft=Math.sin(y*Math.PI/2),i=(y*size+x)*4;
  image.data[i]=128+48*warp*(y%4<2?1:-1);image.data[i+1]=128+48*weft*(x%4<2?1:-1);image.data[i+2]=255;image.data[i+3]=255;
 }
 ctx.putImageData(image,0,0);const texture=new T.CanvasTexture(canvas);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(18,18);return texture;
}

/** Lazy menu scene with a dedicated anatomical Kelly pilot and the existing
 * roster bodies, each standing on the game's shortboard in a surf stance,
 * lit like a studio portrait. Gameplay retargeting is a separate integration gate. */
export function createSelectPreview(host:HTMLElement){
 const canvas=document.createElement('canvas');canvas.className='select-athlete-canvas';canvas.setAttribute('aria-hidden','true');host.append(canvas);
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.05,30);
 // Studio light: soft image-based light off a room (skin and fabric get real
 // reflections; flat ambient left them plastic), a warm key casting soft
 // shadows, a cool fill and a near-white rim (a fully coloured rim flooded the
 // whole body with the surfer's accent colour).
 const pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;pmrem.dispose();
 scene.environment=environment;scene.environmentIntensity=.55;
 const hemisphere=new T.HemisphereLight(0xdff4ff,0x1a2430,.55);scene.add(hemisphere);
 const key=new T.DirectionalLight(0xfff0e0,2.6);key.position.set(-2.6,4.2,3.2);key.target.position.set(0,.8,0);scene.add(key,key.target);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-1.4,right:1.4,top:1.4,bottom:-1.4,near:.5,far:12});key.shadow.bias=-.0003;key.shadow.normalBias=.02;key.shadow.radius=4;
 const fill=new T.DirectionalLight(0xb9d4ff,.7);fill.position.set(3,1.6,2.4);scene.add(fill);
 const rim=new T.DirectionalLight(0xffffff,2.2);rim.position.set(1.4,2.6,-3);scene.add(rim);
 const ring=new T.Mesh(new T.TorusGeometry(.57,.008,8,96),new T.MeshBasicMaterial({color:0x72ede2,transparent:true,opacity:.45}));ring.rotation.x=-Math.PI/2;ring.position.y=.013;ring.scale.set(1.75,1,1);scene.add(ring);
 // Real shadows on the pedestal, with the soft contact pool kept underneath.
 const floor=new T.Mesh(new T.PlaneGeometry(4,4),new T.ShadowMaterial({opacity:.42}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const ctx=shadowCanvas.getContext('2d')!;
 const gradient=ctx.createRadialGradient(64,64,5,64,64,64);gradient.addColorStop(0,'#0008');gradient.addColorStop(1,'#0000');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
 const shadow=new T.Mesh(new T.PlaneGeometry(2.3,.8),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.004;scene.add(shadow);
 const weave=fabricNormal();
 let disposed=false,model:T.Group|undefined,displayRoot:T.Group|undefined,pose:ReturnType<typeof createSelectPose>|undefined,kit:Kit|undefined,id:SurferId='kelly-slater',time=0,lockAge=0,lastWidth=0,lastHeight=0;
 function release(object:T.Object3D){
  const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>(),ss=new Set<T.Skeleton>();
  object.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const value of Object.values(m))if(value instanceof T.Texture&&value!==weave&&value!==environment)ts.add(value);}}if(o instanceof T.SkinnedMesh)ss.add(o.skeleton);});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());ss.forEach(s=>s.dispose());
 }
 function wardrobe(){
  if(!model||!pose)return;
  const index=SURFERS.findIndex(s=>s.id===id),profile=SURFERS[index];
  // Only a hint of the surfer's colour in the rim and the ring.
  rim.color.set(0xffffff).lerp(new T.Color(profile.accent),.3);(ring.material as T.MeshBasicMaterial).color.set(profile.accent);
  kit?.print.set(PANELS[index]);
  if(id==='kelly-slater'){key.intensity=2.1;hemisphere.intensity=.45;rim.intensity=1.6;fill.intensity=.55;scene.environmentIntensity=.45;return;}
  key.intensity=2.6;hemisphere.intensity=.55;rim.intensity=2.2;fill.intensity=.7;scene.environmentIntensity=.55;
  if(kit?.hair&&kit.hairMesh){
   // The hair map is a light grey clump texture: the colour tints it.
   kit.hair.color.set(HAIR[index]).multiplyScalar(1.5);
   // Short back and sides for the shortest crop: the same hair, sat closer.
   kit.hairMesh.scale.setScalar(index===6?.985:1);
  }
  const brows=model.getObjectByName('Eyebrows') as T.Mesh|undefined;if(brows){for(const m of Array.isArray(brows.material)?brows.material:[brows.material])if(m instanceof T.MeshStandardMaterial)m.color.set(HAIR[index]);}
 }
 type Kit={shorts:T.MeshPhysicalMaterial;print:ReturnType<typeof printBoardshortPanel>;cloth:ReturnType<typeof fitBoardshorts>;hair?:T.MeshStandardMaterial;hairMesh?:T.Mesh};
 type Asset={root:T.Group;model:T.Group;pose:ReturnType<typeof createSelectPose>;kit?:Kit};
 let kitSource:Promise<T.Group>|undefined;
 const loadKit=()=>kitSource??=new GLTFLoader().loadAsync(SELECT_KIT_URL).then(g=>g.scene);
 /** Loose boardshorts in a woven fabric, cut to the body and bound to its skeleton. */
 function boardshorts(body:T.SkinnedMesh,under:T.SkinnedMesh[]=[]){
  // Matte polyester: little sky in it (glossier, it read as plastic).
  const material=new T.MeshPhysicalMaterial({color:SHORTS,sheenColor:new T.Color(SHORTS).lerp(new T.Color(0xffffff),.35),roughness:.93,sheen:.45,sheenRoughness:.8,envMapIntensity:.5,normalMap:weave,normalScale:new T.Vector2(.35,.35),vertexColors:true,side:T.DoubleSide});
  return {shorts:material,print:printBoardshortPanel(material),cloth:fitBoardshorts(body,material,under)};
 }
 /** Dress a roster body in loose boardshorts and the kit's hair. */
 function dress(model:T.Group,body:T.SkinnedMesh,source:T.Group):Kit{
  const garment=boardshorts(body);
  const kitHair=source.getObjectByName('BeachHair') as T.Mesh,material=(kitHair.material as T.MeshStandardMaterial).clone();
  material.roughness=.55;material.side=T.DoubleSide;
  const hairMesh=new T.Mesh(kitHair.geometry.clone(),material);hairMesh.name='Selection hair';hairMesh.position.copy(kitHair.position);hairMesh.quaternion.copy(kitHair.quaternion);hairMesh.scale.copy(kitHair.scale);
  // Same head bone rest in both files: the kit's own placement fits.
  (model.getObjectByName('Head') as T.Bone).add(hairMesh);
  return {...garment,hair:material,hairMesh};
 }
 const assets=new Map<string,Promise<Asset>>(),loadedAssets=new Set<Asset>();let request=0;
 function loadPreview(){
  const serial=++request,kelly=id==='kelly-slater',stance=surferProfile(id).stance,assetKey=kelly?'kelly':`legacy-${stance}`;
  if(model)model.visible=false;host.dataset.preview='loading';
  if(!assets.has(assetKey))assets.set(assetKey,Promise.all([new GLTFLoader().loadAsync(kelly?'/assets/characters/kelly-slater/kelly-anatomy.glb':'/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),kelly?undefined:loadKit()]).then(([gltf,kitScene])=>{
   const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model);model.scale.multiplyScalar((kelly?1.75:1.78)/(bounds.max.y-bounds.min.y));model.updateMatrixWorld(true);
   let localKit:Kit|undefined;
   if(kelly){
    // His own graphite boardshorts were cut tight to the skin: loose ones in their place.
    // (The skin is cut away under them: they set where the new pair must cover.)
    const own=model.getObjectByName('Surfer_Black_Boardshorts') as T.SkinnedMesh|undefined;
    localKit=boardshorts(model.getObjectByName('SuperHero_Male') as T.SkinnedMesh,own?[own]:[]);
    if(own){own.removeFromParent();release(own);}
   }else{
    const raw=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh|undefined,fullSkin=raw?.geometry.index?.clone();
    const appearance=applySurferAppearance(model);if(!appearance||!fullSkin)throw new Error('Selection athlete mesh unavailable');
    // The game's shrink-wrapped shorts and shirt (and the skin cut away under
    // them) give way to loose boardshorts.
    appearance.body.geometry.setIndex(fullSkin);
    for(const garment of [appearance.shorts,appearance.shirt] as (T.Object3D|undefined)[]){if(!garment)continue;garment.removeFromParent();release(garment);}
    for(const material of (Array.isArray(appearance.body.material)?appearance.body.material:[appearance.body.material]) as T.MeshStandardMaterial[]){
     // Full skin detail under studio light (the game softens it for distance).
     material.normalScale.set(1,1);material.roughness=.62;material.needsUpdate=true;
    }
    localKit=dress(model,appearance.body,kitScene!);
   }
   model.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;}});
   // Build and sample the pose under a neutral parent. The selection solvers
   // cache world-space rest frames and solve IK in that frame; a negative
   // parent here would bake the mirror into those frames and twist the rig.
   const root=new T.Group();root.name=`Selection ${stance} mirror`;root.add(model);
   const board=createSurfBoard();board.root.position.set(SELECT_BOARD.x,SELECT_BOARD.y,0);root.add(board.root);
   const asset={root,model,pose:kelly?createKellySelectPose(model):createSelectPose(model),kit:localKit};
   if(disposed)release(root);else loadedAssets.add(asset);return asset;
  }).catch(error=>{assets.delete(assetKey);throw error;}));
  return assets.get(assetKey)!.then(asset=>{
   if(disposed||serial!==request)return;
   displayRoot?.removeFromParent();displayRoot=asset.root;model=asset.model;pose=asset.pose;kit=asset.kit;model.visible=true;scene.add(displayRoot);wardrobe();
   // Hang the shorts on this surfer's opening pose before the first frame.
   displayRoot.scale.x=1;displayRoot.updateMatrixWorld(true);pose.sample(0,SURFERS.findIndex(s=>s.id===id),0);kit?.cloth.settle(1.2);
   host.dataset.preview='ready';host.dataset.character=kelly?'kelly-anatomy':'legacy';host.dataset.stance=stance;host.dataset.stanceMirror=String(selectionStanceSign(stance));render(0,false,false);
  }).catch(error=>{if(!disposed&&serial===request){host.dataset.preview='fallback';console.warn('Selection preview unavailable; retaining portrait.',error);}});
 }
 const ready=loadPreview();
 function render(dt:number,motion:boolean,locked:boolean){
  if(disposed)return;
  const width=host.clientWidth,height=host.clientHeight;if(!width||!height)return;
  if(width!==lastWidth||height!==lastHeight){
   lastWidth=width;lastHeight=height;renderer.setSize(width,height,false);camera.aspect=width/height;
   // A three-quarter front view: the whole board across the frame, his face and chest to camera.
   const distance=camera.aspect<.65?6.1:5.3;camera.position.set(-distance*.42,1.2,distance*.91);camera.lookAt(0,.8,0);camera.updateProjectionMatrix();
  }
  if(motion)time+=Math.min(dt,.05);lockAge=locked?lockAge+Math.min(dt,.05):0;
  // Restore the neutral solver frame for every sample, then mirror the fully
  // posed hierarchy (rider and board) across the board for display: a goofy
  // surfer's right foot leads, the nose pointing the other way.
  if(displayRoot){
   displayRoot.scale.x=1;
   pose?.sample(motion?time:0,SURFERS.findIndex(s=>s.id===id),motion?lockAge/.55:0);
   kit?.cloth.update(motion?dt:0);
   displayRoot.scale.x=selectionStanceSign(surferProfile(id).stance);
  }
  renderer.render(scene,camera);
 }
 return {ready,select(next:SurferId){id=next;time=0;lockAge=0;void loadPreview();},render,
  dispose(){disposed=true;for(const asset of loadedAssets){asset.root.removeFromParent();release(asset.root);}loadedAssets.clear();release(scene);weave.dispose();environment.dispose();void kitSource?.then(source=>release(source));renderer.dispose();canvas.remove();},
 };
}
