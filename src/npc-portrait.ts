import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {applySurferAppearance} from './surfer-appearance';
import {createSelectPose} from './player-select-pose';
import {fitBoardshorts,printBoardshortPanel} from './select-boardshorts';
import {createLookHair,createLookMullet,createLookStubble,loadLookHair,tintLookHair} from './surfer-looks';
import type {Npc} from './npc';

/**
 * An NPC's portrait for the versus screen (the user, Nov 25 2026: NPCs are seen first on the versus screen). Nobody
 * painted him: he is a seed (npc.ts), so his picture is taken when he is first needed. The game's own roster body,
 * dressed in his look the way the select screen dresses the eight (player-select-preview.ts), stood in the select
 * stance under a studio light and photographed from the waist up on a clear background, at the portraits' 3:4. One
 * small renderer of its own, thrown away after the shot; the picture is kept for the rest of the visit.
 */
const SIZE={width:720,height:960} as const;
const shots=new Map<string,Promise<string>>();
/** Where the camera stands (m): in front of his face (he stands in the select stance, knees bent: his eyes near 1.45 m), the eyes about two fifths of the way down the picture (as the
 * roster's portraits sit on the versus screen), room above for a mohawk. */
export const NPC_SHOT={from:[.15,1.44,1.42],at:[-.03,1.395,0],lens:24} as const;

async function shoot(npc:Npc){
 const [gltf,hairSource]=await Promise.all([new GLTFLoader().loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),loadLookHair()]);
 const canvas=document.createElement('canvas');canvas.width=SIZE.width;canvas.height=SIZE.height;
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
 try{
  renderer.setPixelRatio(1);renderer.setSize(SIZE.width,SIZE.height,false);renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(NPC_SHOT.lens,SIZE.width/SIZE.height,.05,30);
  const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;pmrem.dispose();scene.environmentIntensity=.35;
  scene.add(new T.HemisphereLight(0xdfe9ff,0x6a5a4a,.6));
  const key=new T.DirectionalLight(0xfff4ea,2.4);key.position.set(1.4,3.6,3);scene.add(key);
  const fill=new T.DirectionalLight(0x8fdcea,.6);fill.position.set(-3,1.6,2.4);scene.add(fill);
  const rim=new T.DirectionalLight(0xffc48a,1.8);rim.position.set(-2.4,2,-2.4);scene.add(rim);
  // The body, as the select screen builds it: its painted-on shorts and shirt off, loose boardshorts and the hair on.
  const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model);model.scale.multiplyScalar(1.78/(bounds.max.y-bounds.min.y));model.updateMatrixWorld(true);
  const raw=model.getObjectByName('SuperHero_Male') as T.SkinnedMesh|undefined,fullSkin=raw?.geometry.index?.clone();
  const appearance=applySurferAppearance(model);if(!appearance||!fullSkin)throw new Error('NPC body unavailable');
  appearance.body.geometry.setIndex(fullSkin);
  for(const garment of [appearance.shorts,appearance.shirt] as (T.Object3D|undefined)[])garment?.removeFromParent();
  for(const material of [appearance.body.material].flat() as T.MeshStandardMaterial[]){material.normalScale.set(1,1);material.roughness=.74;material.envMapIntensity=.45;}
  const shorts=new T.MeshPhysicalMaterial({color:0x141518,roughness:.93,sheen:.45,sheenRoughness:.8,envMapIntensity:.5,vertexColors:true,side:T.DoubleSide});
  const print=printBoardshortPanel(shorts),cloth=fitBoardshorts(appearance.body,shorts);
  const hair=createLookHair(hairSource);(model.getObjectByName('Head') as T.Bone).add(hair);createLookMullet(hair,appearance.body);createLookStubble(hair,appearance.body);
  print.set(npc.look.panel);tintLookHair(hair,npc.look,model.getObjectByName('Eyebrows') as T.Mesh|undefined);
  model.traverse(o=>{if(o instanceof T.Mesh)o.frustumCulled=false;});
  const root=new T.Group();root.add(model);scene.add(root);
  root.updateMatrixWorld(true);createSelectPose(model).sample(0,npc.seed%8,0,0);cloth.settle(1.2);
  // (A goofy-footer stands the other way round, as on the select screen.)
  root.scale.x=npc.stance==='goofy'?-1:1;
  camera.position.set(...NPC_SHOT.from);camera.lookAt(...NPC_SHOT.at);
  renderer.render(scene,camera);
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('NPC portrait not drawn');
  // (Nothing here is disposed by hand: the hair's shapes are shared with the game. The renderer's own end frees its side.)
  return URL.createObjectURL(blob);
 }finally{renderer.dispose();renderer.forceContextLoss();}
}
/** His picture's address (taken once, then kept). Rejects where it cannot be taken: the caller shows his initials. */
export function npcPortrait(npc:Npc){
 let shot=shots.get(npc.id);
 if(!shot){shot=shoot(npc);shots.set(npc.id,shot);shot.catch(()=>shots.delete(npc.id));}
 return shot;
}
