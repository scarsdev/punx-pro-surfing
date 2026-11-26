import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {applySurferAppearance} from './surfer-appearance';
import {createSelectPose,selectIdle,setSelectIdleEnergy,SELECT_DECK_HEIGHT} from './player-select-pose';
import {createAnatomySelectPose} from './anatomy-select-pose';
import {SECRET_SURFERS,SURFERS,riderProfile,type RiderId} from './surf-roster';
import {nativeJoint} from './surf-native-retarget';
import {selectionStanceSign} from './surfer-stance';
import {fitBoardshorts,printBoardshortPanel} from './select-boardshorts';
import {playerShorts} from './shorts-colour';
import {ANATOMY_HEAD,createLookHair,createLookMullet,createLookStubble,fitLookHair,loadLookHair,surferLook,tintLookHair} from './surfer-looks';
import {SELECT_SHOW,closeUp,landing,lockDrop,selectCamera,spoutFall,spoutRise,spoutSqueeze,SELECT_CAMERA_AZIMUTH} from './select-show';
import {createSelectStage,SELECT_PEDESTAL_RADIUS} from './select-stage';
import {createSelectBackdrop} from './select-backdrop';
import {createSelectBoards} from './select-boards';
import {createSelectPost} from './select-post';

/** Black boardshorts for everyone (the first surfer keeps his own hair); each surfer's hair and side panel: surfer-looks.ts. */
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

/** Lazy menu scene with a dedicated anatomical pilot for the first surfer and the existing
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
 let disposed=false,model:T.Group|undefined,displayRoot:T.Group|undefined,pose:Asset['pose']|undefined,kit:Kit|undefined,id:RiderId='cletus-rawlins',time=0,lockAge=0,lastWidth=0,lastHeight=0,spin=0,shadowed=false;
 // A secret surfer still locked stands as a flat dark silhouette: her own materials kept aside until she's unlocked.
 const shade=new T.MeshBasicMaterial({color:0x040a16}),lit=new Map<T.Mesh,T.Material|T.Material[]>();
 function silhouette(object:T.Object3D,on:boolean){
  object.traverse(o=>{if(!(o instanceof T.Mesh))return;if(on&&!lit.has(o)){lit.set(o,o.material);o.material=shade;}else if(!on&&lit.has(o)){o.material=lit.get(o)!;lit.delete(o);}});
 }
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
  const look=surferLook(id);kit?.print.set(shadowed?look.panel:playerShorts(look.panel));
  if(kit?.hairMesh)tintLookHair(kit.hairMesh,look,model.getObjectByName('Eyebrows') as T.Mesh|undefined);
  if(id==='cletus-rawlins'||profile.model||profile.nativeModel){key.intensity=1.7;hemisphere.intensity=.34;rim.intensity=2.2;fill.intensity=.3;scene.environmentIntensity=.12;return;}
  key.intensity=1.8;hemisphere.intensity=.34;rim.intensity=2.8;fill.intensity=.28;scene.environmentIntensity=.14;
 }
 type Kit={shorts:T.MeshPhysicalMaterial;print:ReturnType<typeof printBoardshortPanel>;cloth:ReturnType<typeof fitBoardshorts>;hairMesh?:T.Mesh};
 type Asset={root:T.Group;model:T.Group;sunk?:number;pose:{sample(time:number,index:number,lock:number,land:number):void};kit?:Kit};
 /** A secret surfer's own model (surf-roster.ts), her static figure or her rigged body: standing tall on the turntable
  * (user, Oct 26 2026: "just standing tall not squatting"), breathing, a little lift and a turn to you as she's locked in. */
 function figurePose(model:T.Group){
  const base=model.position.y,alive=standingIdle(model);
  return {sample(time:number,index:number,lock:number,land:number){
   const breath=Math.sin(time*1.6),lift=.05*Math.sin(Math.min(1,lock)*Math.PI),squash=1-.14*land;
   // A rigged body breathes and shifts through its joints; her static figure only rises and falls.
   // (Out of the spout she lands low too: select-show.ts.)
   if(alive){model.position.y=base+lift-alive(time,index,lock);model.scale.y=model.scale.x*squash;}
   else{model.position.y=base+.006*breath+lift;model.scale.y=model.scale.x*(1+.004*breath)*squash;}
  }};
 }
 /** How much a standing secret surfer stirs: eased to 0 by MOTION OFF (breathing on), as the roster's bounce is. */
 let stir=1;
 const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1),turnAxis=new T.Vector3();
 const turnQ=new T.Quaternion(),parentQ=new T.Quaternion(),parentInverse=new T.Quaternion(),modelQ=new T.Quaternion();
 /** A rigged body standing at ease, alive as the roster surfers are at select (user, Oct 26 2026: "standing there but
  * slightly moving and breathing looking fluid like the surfers"; then "they're all barely moving, make them look alive"),
  * from its rest (arms let down), on the roster's fighter rhythm: a bounce in the knees, feet planted; the weight rocking
  * from foot to foot, the loaded hip up and the free knee bent; the spine countering and rolling the shoulders; the
  * head looking about; arms swinging out of step, elbows flexing; breathing over it all. Each surfer at a pace of their
  * own (`index`); settling still for the lock-in. None without a rig. (Turns about the model's own axes: +x its left,
  * +z its front; a negative turn about x tips a hanging limb forward.) */
 function standingIdle(model:T.Group){
  const joint=(n:string)=>nativeJoint(model,n) as T.Bone|undefined;
  const pelvis=joint('Hip'),spine=[joint('Waist'),joint('Spine01'),joint('Spine02')],neck=joint('NeckTwist01'),head=joint('Head');
  const side=(s:'L'|'R')=>({clavicle:joint(s+'_Clavicle'),upper:joint(s+'_Upperarm'),fore:joint(s+'_Forearm'),thigh:joint(s+'_Thigh'),calf:joint(s+'_Calf'),foot:joint(s+'_Foot'),out:s==='L'?1:-1});
  const sides=[side('L'),side('R')];
  if(!pelvis||!head||spine.some(b=>!b)||sides.some(s=>!s.upper||!s.fore||!s.thigh||!s.calf||!s.foot))return undefined;
  const bones:T.Bone[]=[];model.traverse(o=>{if(o instanceof T.Bone)bones.push(o);});
  const rest=bones.map(b=>b.quaternion.clone());
  /** Turn a bone about an axis of the model's own frame (x its left, y up, z its front). */
  function turn(bone:T.Bone|undefined,axis:T.Vector3,angle:number){
   if(!bone?.parent||!angle)return;
   model.getWorldQuaternion(modelQ);turnQ.setFromAxisAngle(turnAxis.copy(axis).applyQuaternion(modelQ),angle);
   bone.parent.getWorldQuaternion(parentQ);parentInverse.copy(parentQ).invert();
   bone.quaternion.premultiply(parentInverse.multiply(turnQ).multiply(parentQ));bone.updateMatrixWorld(true);
  }
  // Leg lengths and the hips' half width, as the model now stands (scaled): knees bend without the feet leaving the floor.
  const at=(b:T.Object3D)=>b.getWorldPosition(new T.Vector3());
  const leg=at(sides[0].thigh!).distanceTo(at(sides[0].calf!))+at(sides[0].calf!).distanceTo(at(sides[0].foot!)),hips=at(sides[0].thigh!).distanceTo(at(sides[1].thigh!))/2;
  /** The knee bend that shortens the leg (hip to ankle) by `c`. */
  const bend=(c:number)=>Math.acos(Math.max(-1,Math.min(1,1-c/leg)));
  /** Poses the rig for this moment; returns how far the body sinks into its knees (the figure is lowered as much). */
  return (time:number,index:number,lock:number)=>{
   bones.forEach((b,i)=>b.quaternion.copy(rest[i]));
   const still=1-.8*Math.sin(Math.min(1,lock)*Math.PI*.5),e=stir*still,v=index*1.37,tau=Math.PI*2;
   // The roster's rhythm (player-select-pose.ts): a bounce in the knees about once a second, the weight rocking from
   // foot to foot over two, the chest and arms trailing; breathing on top, even with MOTION OFF.
   const idle=selectIdle(time,index,e),{dip,lagDip,shift,lagShift,roll,breath}=idle;
   const sway=e*Math.sin(tau*time/(7.4+(index%4)*.6)+v*.7);
   // Hips: the loaded one up, turning a little with the slow sway; sitting back into each bounce.
   const hipRoll=.07*shift;
   turn(pelvis,axisZ,hipRoll);turn(pelvis,axisY,.09*sway);turn(pelvis,axisX,.05*dip);
   // Spine: counters the hips, leans into the bounce, rolls the shoulders through it and opens with each breath.
   turn(spine[0],axisZ,-.04*lagShift);turn(spine[1],axisZ,-.03*lagShift);turn(spine[2],axisY,.08*roll-.05*sway);
   turn(spine[0],axisX,-.03*dip);turn(spine[1],axisX,.04*lagDip-.04*breath);turn(spine[2],axisX,.03*lagDip-.05*breath);
   // Head: looks about (now and then across, quick glances between), held level through the bounce.
   const look=e*(.32*Math.sin(tau*time/(8.3+(index%3)*.9)+v*1.9)+.1*Math.sin(tau*time/2.9+v)),nod=e*.06*Math.sin(tau*time/5.1+v*.4);
   turn(neck,axisY,.4*look);turn(head,axisY,.6*look);turn(neck,axisX,.03*breath-.05*lagDip+.4*nod);turn(head,axisX,-.03*lagDip+.6*nod);turn(head,axisZ,-.04*lagShift);
   // Knees: both bend with the bounce; the free leg (not loaded) more, as far as its hip drops, so both feet stay down.
   const base=leg*(1-Math.cos(.05+.22*dip)),lift=Math.sin(Math.abs(hipRoll))*hips,sink=base+lift;
   for(const s of sides){
    const loaded=s.out*Math.sign(hipRoll)>0,knee=bend(loaded?base:base+2*lift);
    turn(s.thigh,axisZ,-hipRoll);turn(s.thigh,axisX,-knee);turn(s.calf,axisX,2*knee);turn(s.foot,axisX,-knee);
    // Shoulders heave with the breath and lift into the bounce; arms swing out of step, elbows flexing with the knees.
    turn(s.clavicle,axisZ,s.out*(.09*breath+.05*lagDip));
    const swing=e*Math.sin(idle.beat*.5+v+(s.out>0?0:Math.PI*.8));
    turn(s.upper,axisX,.16*swing);turn(s.upper,axisZ,s.out*(.05+.06*lagDip+.03*breath));turn(s.fore,axisX,-.16-.14*lagDip-.06*swing);
   }
   return sink;
  };
 }
 /** The roster body's head joint above its soles (1.78 m tall): a rigged secret surfer's head is set there, whatever
  * crown, ears or spikes stand above it. */
 const HEAD_HEIGHT=1.57,ARMS_DOWN=1.2;
 /** A rigged body's arms let down to its sides, ARMS_DOWN below level (Tripo's T-pose has them straight out); arms
  * already down (an A-pose, a sword held on the shoulder) are left as they are. */
 function lowerArms(model:T.Group){
  model.updateMatrixWorld(true);
  for(const side of ['L','R']){
   const upper=nativeJoint(model,side+'_Upperarm'),lower=nativeJoint(model,side+'_Forearm');if(!upper?.parent||!lower)continue;
   const arm=lower.getWorldPosition(new T.Vector3()).sub(upper.getWorldPosition(new T.Vector3())).normalize(),down=Math.asin(-arm.y);
   if(down>.7)continue;
   const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(new T.Vector3(0,1,0),arm).normalize(),ARMS_DOWN-down);
   upper.quaternion.copy(upper.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(turn).multiply(upper.getWorldQuaternion(new T.Quaternion())));upper.updateMatrixWorld(true);
  }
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
  (model.getObjectByName('Head') as T.Bone).add(hairMesh);createLookMullet(hairMesh,body);createLookStubble(hairMesh,body);
  return {...garment,hairMesh};
 }
 const assets=new Map<string,Promise<Asset>>(),loadedAssets=new Set<Asset>();let request=0;
 /** Each rider's own idle rhythm: the roster's eight, then the secret surfers. */
 const idleVariant=(rider:RiderId)=>[...SURFERS,...SECRET_SURFERS].findIndex(s=>s.id===rider);
 function loadPreview(){
  // (A secret surfer with no static figure stands as her rigged body.)
  const serial=++request,anatomy=id==='cletus-rawlins',profile=riderProfile(id),stance=profile.stance,figure=profile.model??profile.nativeModel,assetKey=figure?`figure-${figure}`:anatomy?'anatomy':`legacy-${stance}`;
  // (Mid-show the surfer on the pedestal stays till the spout covers him.)
  if(!spout||!displayRoot){if(model)model.visible=false;host.dataset.preview='loading';}
  loading++;
  if(figure&&!assets.has(assetKey))assets.set(assetKey,new GLTFLoader().loadAsync(figure).then(gltf=>{
   const model=gltf.scene;lowerArms(model);let bounds=new T.Box3().setFromObject(model,true);
   // Her crown included: a touch taller than the roster's 1.78 m. A rigged body: its head where the roster's is, unless
   // its ears or spikes would then stand taller than her crown (out of the frame).
   const head=nativeJoint(model,'Head'),tallest=1.9/(bounds.max.y-bounds.min.y);
   model.scale.multiplyScalar(head?Math.min(tallest,HEAD_HEIGHT/(head.getWorldPosition(new T.Vector3()).y-bounds.min.y)):tallest);model.updateMatrixWorld(true);bounds=new T.Box3().setFromObject(model,true);
   const centre=bounds.getCenter(new T.Vector3());model.position.set(-centre.x,-bounds.min.y,-centre.z);
   model.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;}});
   const root=new T.Group();root.name=`Selection ${profile.name}`;root.add(model);
   const asset:Asset={root,model,pose:figurePose(model)};
   if(disposed)release(root);else loadedAssets.add(asset);return asset;
  }).catch(error=>{assets.delete(assetKey);throw error;}));
  if(!assets.has(assetKey))assets.set(assetKey,Promise.all([new GLTFLoader().loadAsync(anatomy?'/assets/characters/cletus-rawlins/anatomy.glb':'/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),loadLookHair()]).then(([gltf,kitScene])=>{
   const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model);model.scale.multiplyScalar((anatomy?1.75:1.78)/(bounds.max.y-bounds.min.y));model.updateMatrixWorld(true);
   let localKit:Kit|undefined;
   if(anatomy){
    // His own graphite boardshorts were cut tight to the skin: loose ones in their place.
    // (The skin is cut away under them: they set where the new pair must cover.)
    const own=model.getObjectByName('Surfer_Black_Boardshorts') as T.SkinnedMesh|undefined;
    localKit=boardshorts(model.getObjectByName('SuperHero_Male') as T.SkinnedMesh,own?[own]:[]);
    if(own){own.removeFromParent();release(own);}
    // His mullet (surfer-looks.ts): the roster's crop fitted to this body's own head, the long back draped on it.
    const anatomy=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh,hairMesh=createLookHair(kitScene);
    fitLookHair(hairMesh,model,ANATOMY_HEAD);createLookMullet(hairMesh,anatomy,ANATOMY_HEAD);createLookStubble(hairMesh,anatomy,ANATOMY_HEAD);localKit.hairMesh=hairMesh;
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
    localKit=dress(model,appearance.body,kitScene);
   }
   model.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;}});
   // Build and sample the pose under a neutral parent. The selection solvers
   // cache world-space rest frames and solve IK in that frame; a negative
   // parent here would bake the mirror into those frames and twist the rig.
   const root=new T.Group();root.name=`Selection ${stance} mirror`;root.add(model);
   // (No board under him: the quiver stands round the pedestal once he is locked. select-boards.ts)
   const anatomyPose=anatomy?createAnatomySelectPose(model):undefined;
   const asset:Asset={root,model,sunk:SELECT_DECK_HEIGHT,pose:anatomyPose?{sample:(time,index,lock,land)=>anatomyPose.sample(time,index,lock,0,land)}:createSelectPose(model),kit:localKit};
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
   const profile=riderProfile(id),figure=profile.model??profile.nativeModel,anatomy=id==='cletus-rawlins',stance=profile.stance;
   displayRoot?.removeFromParent();displayRoot=asset.root;displayRoot.visible=true;sunk=asset.sunk??0;model=asset.model;pose=asset.pose;kit=asset.kit;model.visible=true;turntable.add(displayRoot);wardrobe();silhouette(asset.root,shadowed);
   // Hang the shorts on this surfer's opening pose before the first frame.
   displayRoot.scale.x=1;displayRoot.position.y=0;displayRoot.updateMatrixWorld(true);pose.sample(0,idleVariant(id),0,spout?1:0);kit?.cloth.settle(1.2);
   host.dataset.preview='ready';host.dataset.character=profile.model?'figure':figure?'rigged':anatomy?'anatomy':'legacy';host.dataset.stance=stance;host.dataset.stanceMirror=String(selectionStanceSign(stance));time=0;idleAge=0;landAge=spout?0:9;
  }
 }
 const ready=loadPreview();
 function render(dt:number,motion:boolean,locked:boolean){
  if(disposed)return;
  const width=host.clientWidth,height=host.clientHeight;if(!width||!height)return;
  if(width!==lastWidth||height!==lastHeight){lastWidth=width;lastHeight=height;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();}
  // (Always breathing; MOTION OFF stills the bounce and the spin: player-select-pose.ts setSelectIdleEnergy.)
  const step=Math.min(dt,.05);
  time+=step;lockAge=locked?lockAge+step:0;setSelectIdleEnergy(motion?1:0);motionNow=motion;stir+=((motion?1:0)-stir)*Math.min(1,dt*2);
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
  const facing=riderProfile(id).model??riderProfile(id).nativeModel?1:selectionStanceSign(riderProfile(id).stance),shot=selectCamera({aspect:camera.aspect,time,close,drop,facing,board:rackK*rackK*(3-2*rackK)});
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
   pose?.sample(time,idleVariant(id),motion?lockAge/.55*(1-rackK):0,land);
   kit?.cloth.update(motion?dt:0);
   // (Inside the spout he is drawn into its core, and swells back out of it: select-show.ts.)
   const squeeze=spout?spoutSqueeze(spoutRise(spout.age),spout.since):1;
   displayRoot.scale.set((riderProfile(id).model??riderProfile(id).nativeModel?1:selectionStanceSign(riderProfile(id).stance))*squeeze,1,squeeze);displayRoot.position.y=-sunk;
  }
  renderer.setRenderTarget(null);renderer.render(scene,camera);
  // (The night stage's lens: glow, grade, vignette. select-post.ts)
  if(backdrop.root.visible)post.render(clock);
 }
 return {ready,
  /** The shorts again, after the player changes their colour. */
  redress(){wardrobe();},
  /** Show a surfer. With the show on he arrives in the spout (again, if he is already the one standing there: the
   * screen reopening); asked twice while he is still on his way, the second is ignored. `dark`: as a dark
   * silhouette (a secret surfer still locked). */
  select(next:RiderId,dark=false){
   if(next===id&&dark===shadowed&&!vacant&&(loading||spout&&spout.since<0))return;
   id=next;shadowed=dark;lockAge=0;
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
  dispose(){disposed=true;for(const asset of loadedAssets){asset.root.removeFromParent();silhouette(asset.root,false);release(asset.root);}loadedAssets.clear();stage.dispose();backdrop.dispose();quiver?.dispose();post.dispose();release(scene);shade.dispose();weave.dispose();environment.dispose();renderer.dispose();canvas.remove();},
 };
}
