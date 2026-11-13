import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {applySurferAppearance} from './surfer-appearance';
import {createSelectPose,setSelectIdleEnergy,SELECT_DECK_HEIGHT} from './player-select-pose';
import {createKellySelectPose} from './kelly-select-pose';
import {SURFERS,riderProfile,type RiderId} from './surf-roster';
import {selectionStanceSign} from './surfer-stance';
import {fitBoardshorts,printBoardshortPanel} from './select-boardshorts';
import {createLookHair,loadLookHair,surferLook,tintLookHair} from './surfer-looks';
import {SELECT_SHOW,closeUp,landing,lockDrop,selectCamera,spoutFall,spoutRise,spoutSqueeze,SELECT_CAMERA_AZIMUTH} from './select-show';
import {createSelectStage,SELECT_PEDESTAL_RADIUS} from './select-stage';
import {createSelectBackdrop} from './select-backdrop';
import {createSelectBoards} from './select-boards';
import {createSelectPost} from './select-post';

/** Black boardshorts for everyone (Kelly keeps his own hair); each surfer's hair and side panel: surfer-looks.ts. */
const SHORTS=0x141518;
/** Seconds per turn of the select screen's turntable. */
export const SELECT_SPIN_SECONDS=60;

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
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.05,30);
 // Studio light: soft image-based light off a room (skin and fabric get real
 // reflections; flat ambient left them plastic), a warm key casting soft
 // shadows, a cool fill and a near-white rim (a fully coloured rim flooded the
 // whole body with the surfer's accent colour).
 const pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;pmrem.dispose();
 scene.environment=environment;scene.environmentIntensity=.3;
 // (Night on the stage: indigo from the sky, the pool's light from below, the spot from above, the fire's orange
 // behind one shoulder and the house's amber behind the other.)
 const hemisphere=new T.HemisphereLight(0x6d7fd0,0x18aab6,.7);scene.add(hemisphere);
 const key=new T.DirectionalLight(0xfff4ea,2.6);key.position.set(.9,5.2,1.5);key.target.position.set(0,.8,0);scene.add(key,key.target);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-1.4,right:1.4,top:1.4,bottom:-1.4,near:.5,far:12});key.shadow.bias=-.0003;key.shadow.normalBias=.02;key.shadow.radius=4;
 const fill=new T.DirectionalLight(0x8fdcea,.7);fill.position.set(3,1.6,2.4);scene.add(fill);
 const rim=new T.DirectionalLight(0xff8a4a,2.2);rim.position.set(2.6,1.7,-2.2);scene.add(rim);
 // (The stage's night: a warm lamp behind his other shoulder, the pool's light from below in the hemisphere's ground.)
 const lamp=new T.DirectionalLight(0xffb878,1.1);lamp.position.set(-3,1.9,-2.2);scene.add(lamp);
 const ring=new T.Mesh(new T.TorusGeometry(.57,.008,8,96),new T.MeshBasicMaterial({color:0xf4eee6,transparent:true,opacity:.32}));ring.rotation.x=-Math.PI/2;ring.position.y=.013;ring.scale.set(1.75,1,1);ring.visible=false;
 // A very slow turntable (user, Oct 2026): the surfer, his board, the ring and the contact shadow turn together.
 const turntable=new T.Group();turntable.name='Selection turntable';scene.add(turntable);turntable.add(ring);
 // Real shadows on the pedestal, with the soft contact pool kept underneath.
 // (Cut to the pedestal: select-stage.ts.)
 const floor=new T.Mesh(new T.CircleGeometry(SELECT_PEDESTAL_RADIUS,72),new T.ShadowMaterial({opacity:.42}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const ctx=shadowCanvas.getContext('2d')!;
 const gradient=ctx.createRadialGradient(64,64,5,64,64,64);gradient.addColorStop(0,'#0008');gradient.addColorStop(1,'#0000');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
 const shadow=new T.Mesh(new T.PlaneGeometry(2.3,.8),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.004;turntable.add(shadow);
 const weave=fabricNormal(),post=createSelectPost(renderer);
 /** Skin for the night stage (the look pass): a little rougher and with less of the room in it (glossy, it read as
  * plastic), and lit like flesh: where the light falls off it runs to a warm red, not to grey, and its edges take a
  * soft glow from the lamps behind. Laid over whatever the body's material already does. */
 function skin(material:T.MeshStandardMaterial,roughness:number){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.roughness=roughness;material.envMapIntensity=.45;
  material.onBeforeCompile=(shader,renderer)=>{
   before.call(material,shader,renderer);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`{float skinLight=dot(outgoingLight,vec3(.3,.59,.11)),skinEdge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight+=diffuseColor.rgb*vec3(1.,.26,.12)*(1.-smoothstep(0.,.3,skinLight))*.04+diffuseColor.rgb*vec3(1.,.5,.3)*skinEdge*.06;}
    #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>key+'|select-night-skin';material.needsUpdate=true;
 }
 // The show (select-show.ts): the pedestal and spot, the spout each surfer arrives in, the lock-in on the pedestal.
 const stage=createSelectStage(getComputedStyle(host).getPropertyValue('--sm-mark').trim()||'sans-serif');stage.face(SELECT_CAMERA_AZIMUTH);scene.add(stage.root);
 // The night beach behind it (not on a phone's small stage, where the canvas is a window in the page).
 const backdrop=createSelectBackdrop(),narrow=matchMedia('(max-width:900px)');scene.add(backdrop.root);
 /** The spout under way: `age` s since it began, `since` s since the swap behind it (-1 before). */
 let spout:{age:number;since:number}|undefined,pending:Asset|undefined,landAge=9,idleAge=0,motionNow=true,loading=0,clock=0;
 /** The board stage (select-boards.ts), built when first called for: the chosen board's place, the boards the player has. */
 let quiver:ReturnType<typeof createSelectBoards>|undefined,rack:{place:number;owned:readonly boolean[]}|undefined,rackK=0,rackAge=0,rackPlace=0,rackLock=-1,rackOwned:readonly boolean[]=[],vacant=false,sunk=0;
 let disposed=false,model:T.Group|undefined,displayRoot:T.Group|undefined,pose:Asset['pose']|undefined,kit:Kit|undefined,id:RiderId='kelly-slater',time=0,lockAge=0,lastWidth=0,lastHeight=0,spin=0;
 function release(object:T.Object3D){
  const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>(),ss=new Set<T.Skeleton>();
  object.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const value of Object.values(m))if(value instanceof T.Texture&&value!==weave&&value!==environment)ts.add(value);}}if(o instanceof T.SkinnedMesh)ss.add(o.skeleton);});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());ss.forEach(s=>s.dispose());
 }
 function wardrobe(){
  if(!model||!pose)return;
  const profile=riderProfile(id);
  // Only a hint of the surfer's colour, in the rim light (the ring stays the menus' cream).
  rim.color.set(0xff8a4a).lerp(new T.Color(profile.accent),.15);
  const look=surferLook(id);kit?.print.set(look.panel);
  if(id==='kelly-slater'||profile.model){key.intensity=1.7;hemisphere.intensity=.34;rim.intensity=2.2;fill.intensity=.3;scene.environmentIntensity=.12;return;}
  key.intensity=1.8;hemisphere.intensity=.34;rim.intensity=2.8;fill.intensity=.28;scene.environmentIntensity=.14;
  if(kit?.hairMesh)tintLookHair(kit.hairMesh,look,model.getObjectByName('Eyebrows') as T.Mesh|undefined);
 }
 type Kit={shorts:T.MeshPhysicalMaterial;print:ReturnType<typeof printBoardshortPanel>;cloth:ReturnType<typeof fitBoardshorts>;hairMesh?:T.Mesh};
 type Asset={root:T.Group;model:T.Group;sunk?:number;pose:{sample(time:number,index:number,lock:number,land:number):void};kit?:Kit};
 /** A secret surfer's own model (surf-roster.ts), unrigged until her rigged file comes: standing on the turntable,
  * breathing, a little lift and a turn to you as she's locked in. */
 function figurePose(model:T.Group){
  const base=model.position.y;
  return {sample(time:number,_index:number,lock:number,land:number){const breath=Math.sin(time*1.6);model.position.y=base+.006*breath+.05*Math.sin(Math.min(1,lock)*Math.PI);model.scale.y=model.scale.x*(1+.004*breath)*(1-.14*land);}};
 }
 /** Loose boardshorts in a woven fabric, cut to the body and bound to its skeleton. */
 function boardshorts(body:T.SkinnedMesh,under:T.SkinnedMesh[]=[]){
  // Matte polyester: little sky in it (glossier, it read as plastic).
  const material=new T.MeshPhysicalMaterial({color:SHORTS,sheenColor:new T.Color(SHORTS).lerp(new T.Color(0xffffff),.35),roughness:.93,sheen:.45,sheenRoughness:.8,envMapIntensity:.5,normalMap:weave,normalScale:new T.Vector2(.35,.35),vertexColors:true,side:T.DoubleSide});
  return {shorts:material,print:printBoardshortPanel(material),cloth:fitBoardshorts(body,material,under)};
 }
 /** Dress a roster body in loose boardshorts and the beach crowd's hair (shared with the game: surfer-looks.ts). */
 function dress(model:T.Group,body:T.SkinnedMesh,source:Awaited<ReturnType<typeof loadLookHair>>):Kit{
  const garment=boardshorts(body),hairMesh=createLookHair(source);
  // Same head bone rest in both files: the kit's own placement fits.
  (model.getObjectByName('Head') as T.Bone).add(hairMesh);
  return {...garment,hairMesh};
 }
 const assets=new Map<string,Promise<Asset>>(),loadedAssets=new Set<Asset>();let request=0;
 function loadPreview(){
  const serial=++request,kelly=id==='kelly-slater',profile=riderProfile(id),stance=profile.stance,figure=profile.model,assetKey=figure?`figure-${figure}`:kelly?'kelly':`legacy-${stance}`;
  // (Mid-show the surfer on the pedestal stays till the spout covers him.)
  if(!spout||!displayRoot){if(model)model.visible=false;host.dataset.preview='loading';}
  loading++;
  if(figure&&!assets.has(assetKey))assets.set(assetKey,new GLTFLoader().loadAsync(figure).then(gltf=>{
   const model=gltf.scene;model.updateMatrixWorld(true);let bounds=new T.Box3().setFromObject(model);
   // Her crown included: a touch taller than the roster's 1.78 m.
   model.scale.multiplyScalar(1.9/(bounds.max.y-bounds.min.y));model.updateMatrixWorld(true);bounds=new T.Box3().setFromObject(model);
   const centre=bounds.getCenter(new T.Vector3());model.position.set(-centre.x,-bounds.min.y,-centre.z);
   model.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;}});
   const root=new T.Group();root.name=`Selection ${profile.name}`;root.add(model);
   const asset:Asset={root,model,pose:figurePose(model)};
   if(disposed)release(root);else loadedAssets.add(asset);return asset;
  }).catch(error=>{assets.delete(assetKey);throw error;}));
  if(!assets.has(assetKey))assets.set(assetKey,Promise.all([new GLTFLoader().loadAsync(kelly?'/assets/characters/kelly-slater/kelly-anatomy.glb':'/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),kelly?undefined:loadLookHair()]).then(([gltf,kitScene])=>{
   const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model);model.scale.multiplyScalar((kelly?1.75:1.78)/(bounds.max.y-bounds.min.y));model.updateMatrixWorld(true);
   let localKit:Kit|undefined;
   if(kelly){
    // His own graphite boardshorts were cut tight to the skin: loose ones in their place.
    // (The skin is cut away under them: they set where the new pair must cover.)
    const own=model.getObjectByName('Surfer_Black_Boardshorts') as T.SkinnedMesh|undefined;
    localKit=boardshorts(model.getObjectByName('SuperHero_Male') as T.SkinnedMesh,own?[own]:[]);
    if(own){own.removeFromParent();release(own);}
    for(const material of [(model.getObjectByName('SuperHero_Male') as T.SkinnedMesh).material].flat() as T.MeshStandardMaterial[])skin(material,.7);
   }else{
    const raw=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh|undefined,fullSkin=raw?.geometry.index?.clone();
    const appearance=applySurferAppearance(model);if(!appearance||!fullSkin)throw new Error('Selection athlete mesh unavailable');
    // The game's shrink-wrapped shorts and shirt (and the skin cut away under
    // them) give way to loose boardshorts.
    appearance.body.geometry.setIndex(fullSkin);
    for(const garment of [appearance.shorts,appearance.shirt] as (T.Object3D|undefined)[]){if(!garment)continue;garment.removeFromParent();release(garment);}
    for(const material of (Array.isArray(appearance.body.material)?appearance.body.material:[appearance.body.material]) as T.MeshStandardMaterial[]){
     // Full skin detail under studio light (the game softens it for distance).
     material.normalScale.set(1,1);skin(material,.74);
    }
    localKit=dress(model,appearance.body,kitScene!);
   }
   model.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;}});
   // Build and sample the pose under a neutral parent. The selection solvers
   // cache world-space rest frames and solve IK in that frame; a negative
   // parent here would bake the mirror into those frames and twist the rig.
   const root=new T.Group();root.name=`Selection ${stance} mirror`;root.add(model);
   // (No board under him: the quiver stands round the pedestal once he is locked. select-boards.ts)
   const kellyPose=kelly?createKellySelectPose(model):undefined;
   const asset:Asset={root,model,sunk:SELECT_DECK_HEIGHT,pose:kellyPose?{sample:(time,index,lock,land)=>kellyPose.sample(time,index,lock,0,land)}:createSelectPose(model),kit:localKit};
   if(disposed)release(root);else loadedAssets.add(asset);return asset;
  }).catch(error=>{assets.delete(assetKey);throw error;}));
  return assets.get(assetKey)!.then(asset=>{
   if(disposed||serial!==request)return;
   // The first surfer, with the show on: he arrives in the spout too. Mid-spout: the swap waits for its top (render).
   if(!displayRoot&&motionNow&&!spout)spout={age:0,since:-1};
   host.dataset.preview='ready';
   if(spout&&spout.since<0){pending=asset;return;}
   present(asset);
  }).catch(error=>{if(!disposed&&serial===request){spout=undefined;pending=undefined;host.dataset.preview='fallback';console.warn('Selection preview unavailable; retaining portrait.',error);}}).finally(()=>{loading--;});
 }
 /** Stand a loaded surfer on the pedestal (behind the spout's top, when the show is on). */
 function present(asset:Asset){
  {
   const profile=riderProfile(id),figure=profile.model,kelly=id==='kelly-slater',stance=profile.stance;
   displayRoot?.removeFromParent();displayRoot=asset.root;displayRoot.visible=true;sunk=asset.sunk??0;model=asset.model;pose=asset.pose;kit=asset.kit;model.visible=true;turntable.add(displayRoot);wardrobe();
   // Hang the shorts on this surfer's opening pose before the first frame.
   displayRoot.scale.x=1;displayRoot.position.y=0;displayRoot.updateMatrixWorld(true);pose.sample(0,SURFERS.findIndex(s=>s.id===id),0,spout?1:0);kit?.cloth.settle(1.2);
   host.dataset.preview='ready';host.dataset.character=figure?'figure':kelly?'kelly-anatomy':'legacy';host.dataset.stance=stance;host.dataset.stanceMirror=String(selectionStanceSign(stance));time=0;idleAge=0;landAge=spout?0:9;
  }
 }
 const ready=loadPreview();
 function render(dt:number,motion:boolean,locked:boolean){
  if(disposed)return;
  const width=host.clientWidth,height=host.clientHeight;if(!width||!height)return;
  if(width!==lastWidth||height!==lastHeight){lastWidth=width;lastHeight=height;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}
  // (Always breathing; MOTION OFF stills the bounce and the spin: player-select-pose.ts setSelectIdleEnergy.)
  const step=Math.min(dt,.05);
  time+=step;lockAge=locked?lockAge+step:0;setSelectIdleEnergy(motion?1:0);motionNow=motion;
  // The show: the spout climbs over whoever stands there, the next surfer is stood in behind its top (as soon as he
  // has loaded), and it bursts and falls as he rises out of his landing. MOTION OFF: a plain swap.
  if(!motion)spout=undefined;
  if(spout){
   spout.age+=step;
   if(spout.since>=0)spout.since+=step;
   else if(spout.age>=SELECT_SHOW.rise&&(pending||!loading)){if(pending)present(pending);pending=undefined;spout.since=0;}
   if(spout.since>=SELECT_SHOW.settle)spout=undefined;
  }else if(pending){present(pending);pending=undefined;}
  landAge+=step;idleAge=locked||spout?0:idleAge+step;
  const land=motion?landing(landAge):0,close=motion&&!locked?closeUp(idleAge):0;
  // The board stage: the camera backs off the pedestal's words to the quiver as it is whipped in round him.
  rackK=motion?rackK+((rack?1:0)-rackK)*(1-Math.exp(-step/.2)):rack?1:0;
  if(rack){rackAge=motion?rackAge+step:9;rackPlace=motion?rackPlace+(rack.place-rackPlace)*(1-Math.exp(-step/.085)):rack.place;rackOwned=rack.owned;if(rackLock>=0)rackLock+=step;}
  quiver?.update({presence:rackK,age:rackAge,place:rackPlace,owned:rackOwned,lock:rackLock,time:clock});
  const drop=(motion?lockDrop(lockAge):0)*(1-rackK);
  // One turn a minute; locked in, he swings back round to face you for the salute, and (slower) for each close-up.
  if(locked||close>.001){const front=Math.round(spin/(Math.PI*2))*Math.PI*2;spin+=(front-spin)*(1-Math.exp(-step/(locked?.12:.5)));}
  else if(motion)spin+=step*Math.PI*2/SELECT_SPIN_SECONDS;
  // Wide on the whole board; in on his face when he's left alone; down to his feet as he's locked in.
  const facing=riderProfile(id).model?1:selectionStanceSign(riderProfile(id).stance),shot=selectCamera({aspect:camera.aspect,time,close,drop,facing,board:rackK*rackK*(3-2*rackK)});
  camera.position.set(...shot.position);camera.lookAt(...shot.target);
  if(motion)clock+=step;host.dataset.shot=close>.4?'close':'wide';
  backdrop.root.visible=backdrop.ready&&!narrow.matches;backdrop.update(clock);
  stage.update({open:backdrop.root.visible,clock,age:spout?.age??0,since:spout?.since??-1,rise:spout?spoutRise(spout.age):0,fall:spout?spoutFall(spout.since):0,drop,pixels:renderer.domElement.height,fov:camera.fov*Math.PI/180});
  turntable.rotation.y=spin;
  // Restore the neutral solver frame for every sample, then mirror the fully
  // posed hierarchy (rider and board) across the board for display: a goofy
  // surfer's right foot leads, the nose pointing the other way.
  if(displayRoot){
   displayRoot.scale.set(1,1,1);displayRoot.position.y=0;
   // (His salute, then back to his stance as the boards come in.)
   pose?.sample(time,SURFERS.findIndex(s=>s.id===id),motion?lockAge/.55*(1-rackK):0,land);
   kit?.cloth.update(motion?dt:0);
   // (Inside the spout he is drawn into its core, and swells back out of it: select-show.ts.)
   const squeeze=spout?spoutSqueeze(spoutRise(spout.age),spout.since):1;
   displayRoot.scale.set((riderProfile(id).model?1:selectionStanceSign(riderProfile(id).stance))*squeeze,1,squeeze);displayRoot.position.y=-sunk;
  }
  renderer.setRenderTarget(null);renderer.render(scene,camera);
  // (The night stage's lens: glow, grade, vignette. select-post.ts)
  if(backdrop.root.visible)post.render(clock);
 }
 return {ready,
  /** Show a surfer. With the show on he arrives in the spout (again, if he is already the one standing there: the
   * screen reopening); asked twice while he is still on his way, the second is ignored. */
  select(next:RiderId){
   if(next===id&&!vacant&&(loading||spout&&spout.since<0))return;
   id=next;lockAge=0;
   if(motionNow&&displayRoot&&(model?.visible||vacant)&&!(spout&&spout.since<0))spout={age:0,since:-1};
   vacant=false;shadow.visible=true;
   void loadPreview();
  },render,
  /** A place with no surfer in it yet (a locked slot): the stage stands empty. */
  vacate(){vacant=true;spout=undefined;pending=undefined;request++;if(displayRoot)displayRoot.visible=false;shadow.visible=false;},
  /** The board stage: `place` the chosen board's place in the quiver, `owned` the boards the player has; undefined: away. */
  boards(state?:{place:number;owned:readonly boolean[]}){
   if(state&&!quiver){quiver=createSelectBoards();scene.add(quiver.root);}
   if(state&&!rack){rackAge=0;rackPlace=state.place;}
   rack=state;rackLock=-1;
  },
  /** The chosen board is locked in: it flares. */
  boardLock(){rackLock=0;},
  dispose(){disposed=true;for(const asset of loadedAssets){asset.root.removeFromParent();release(asset.root);}loadedAssets.clear();stage.dispose();backdrop.dispose();quiver?.dispose();post.dispose();release(scene);weave.dispose();environment.dispose();renderer.dispose();canvas.remove();},
 };
}
