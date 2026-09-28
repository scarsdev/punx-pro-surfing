import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {beachBed} from './beach-stage-environment';
import {createGroundedFinishActor} from './finish-actor-placement';
/** Existing tomk CC0 rigged monkey, staged on a low rock beside the nearest palm. */
export function createBeachStageMonkey(){
 const root=new T.Group();root.name='Shoreline monkey';root.position.set(-5.3,beachBed(-5.3,0)+.03,0);
 const rockG=new T.SphereGeometry(1,32,20);const p=rockG.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+.11*Math.sin(x*9+z*6)*Math.cos(y*7);p.setXYZ(i,x*.85*n,y*.26*n,z*.52*n);}rockG.computeVertexNormals();
 const rockM=new T.MeshStandardMaterial({color:0x887d7b,roughness:1});const rock=new T.Mesh(rockG,rockM);rock.castShadow=true;rock.receiveShadow=true;root.add(rock);
 let mixer:T.AnimationMixer|undefined,disposed=false,ready=false,last=0,model:T.Group|undefined;const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>(),skeletons=new Set<T.Skeleton>();
 new GLTFLoader().loadAsync('/assets/tavarua-cc/monkey.glb').then(gltf=>{
  model=gltf.scene;
  model.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);o.castShadow=true;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);const material=m as T.MeshStandardMaterial;material.roughness=1;for(const value of Object.values(material))if(value instanceof T.Texture)textures.add(value);}if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);}});
  if(disposed){releaseModel();return;}
  const {actor}=createGroundedFinishActor(model,1.08);actor.position.y=.19;actor.rotation.y=-.12;root.add(actor);
  mixer=new T.AnimationMixer(model);if(gltf.animations[0]){const action=mixer.clipAction(gltf.animations[0]);action.setEffectiveTimeScale(.6);action.play();mixer.update(0);}ready=true;
 }).catch(error=>console.warn('Beach-stage monkey asset unavailable.',error));
 function releaseModel(){geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());skeletons.forEach(s=>s.dispose());}
 return{root,get ready(){return ready;},update(time:number){mixer?.update(Math.max(0,Math.min(.05,time-last)));last=time;},dispose(){disposed=true;mixer?.stopAllAction();if(model)mixer?.uncacheRoot(model);releaseModel();rockG.dispose();rockM.dispose();root.removeFromParent();}};
}
