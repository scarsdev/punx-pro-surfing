import * as T from 'three';
import {createArcadeStageFauna} from './arcade-stage-fauna';
import {createLicensedFinishCrowd} from './finish-licensed-crowd';
import type {Guest} from './finish-crowd';
import {createBeachStageMonkey} from './beach-stage-monkey';

/**
 * Small, authored foreground life pass for the illustrated arcade plates.
 *
 * The plate remains the source of truth for the geography.  These actors sit
 * on the shallow foreground/sky depth bands and are deliberately kept out of
 * the wave face, boats, houses, ridges and baked crowd.  One clock drives all
 * actors so Pause is a real freeze rather than a second animation system.
 */
export type ArcadeLifeScene='cloudbreak'|'jbay'|'snapper'|'hts'|'teahupoo';
export type ArcadeStageLifeOptions={
 scene:ArcadeLifeScene;
 width:number;
 height:number;
 depthAt:(u:number,v:number)=>number;
 preview?:boolean;
};

type Point={u:number;v:number;depth?:number};
type BirdState={root:T.Group;left:T.Group;right:T.Group;u:number;v:number;dir:number;phase:number;wing:number};
type CrabState={root:T.Group;u:number;v:number;phase:number;size:number;legs:T.Group[];claws:T.Group[]};
type PalmState={root:T.Group;fronds:T.Group[];baseAngles:number[];u:number;v:number;phase:number};
type CloudState={root:T.Group;u:number;v:number;phase:number;depth:number};
type LifeCreature={root:T.Group;kind:string;u:number;v:number;phase:number;update:(time:number)=>void};

const UP=new T.Vector3(0,1,0);
const clamp=(value:number,min=0.02,max=.98)=>Math.max(min,Math.min(max,value));
const sceneOrder:ArcadeLifeScene[]=['cloudbreak','jbay','snapper','hts','teahupoo'];
const colors={
 skin:[0xd2a178,0xb27b59,0xf1c298],
 shirt:[0xe77362,0xf1c35b,0xc6335d,0x2d8794,0x487cbd]
};

function stageGuests(scene:ArcadeLifeScene,anchor:(u:number,v:number,depth?:number)=>T.Vector3):Guest[]{
 const layouts:Record<ArcadeLifeScene,Point[]>= {
  // These are dry sand/rock edges, never the illustrated wave face.
  cloudbreak:[{u:.10,v:.80,depth:.68},{u:.18,v:.82,depth:.70},{u:.76,v:.79,depth:.72}],
  jbay:[{u:.80,v:.78,depth:.70},{u:.91,v:.85,depth:.72}],
  snapper:[{u:.07,v:.90,depth:.92},{u:.92,v:.91,depth:.92},{u:.90,v:.65,depth:.84}],
  hts:[{u:.065,v:.94,depth:.95}],
  teahupoo:[{u:.055,v:.94,depth:.95},{u:.95,v:.94,depth:.95}],
 };
 return layouts[scene].map((point,index)=>{
  const a=anchor(point.u,point.v,point.depth);
  return {x:a.x,y:a.y,z:a.z,role:scene==='cloudbreak'&&index===2?'crew':index%3===1?'pro':'bikini',seed:scene==='snapper'&&index===2?96:31+index*7+sceneOrder.indexOf(scene)*11,
   skin:colors.skin[(index+sceneOrder.indexOf(scene))%colors.skin.length],
   shirt:colors.shirt[(index+2*sceneOrder.indexOf(scene))%colors.shirt.length],
   activity:scene==='cloudbreak'&&index===2?'fishing':undefined,
   appearance:undefined};
 });
}

export const STAGE_LIFE_FAUNA:Record<ArcadeLifeScene,readonly string[]>= {
 cloudbreak:['reef-shark','local-fisherman-cast','articulated-tropical-bird','grounded-monkey','shoreline-crab'],
 jbay:['reef-shark','articulated-tropical-bird','grounded-monkey','shoreline-crab'],
 snapper:['kangaroo','articulated-tropical-bird','shoreline-crab'],
 hts:['warung-smoke','sumatran-tiger','articulated-tropical-bird','grounded-monkey','shoreline-crab'],
 teahupoo:['spinner-dolphin','spinner-dolphin','articulated-tropical-bird','grounded-monkey','shoreline-crab']
};
export function stageLifeFauna(scene:ArcadeLifeScene){return [...STAGE_LIFE_FAUNA[scene]];}

function makeCrab(parent:T.Group,geometry:T.SphereGeometry,shell:T.Material,highlight:T.Material,eye:T.Material,anchor:(u:number,v:number,depth?:number)=>T.Vector3,u:number,v:number,phase:number,size:number):CrabState{
 const root=new T.Group();root.name='Articulated shoreline crab';root.scale.setScalar(size);root.rotation.x=.35;parent.add(root);
 const part=(at:[number,number,number],scale:[number,number,number],material:T.Material=shell)=>{const mesh=new T.Mesh(geometry,material);mesh.position.set(...at);mesh.scale.set(...scale);mesh.castShadow=true;root.add(mesh);return mesh;};
 part([0,.06,0],[.105,.046,.066]);part([0,.088,.013],[.08,.022,.052],highlight);
 const legs:T.Group[]=[],claws:T.Group[]=[];
 for(const side of [-1,1]){
  for(let i=0;i<4;i++){
   const joint=new T.Group();joint.position.set(side*.074,.05,(i-1.5)*.033);root.add(joint);legs.push(joint);
   const upper=partLocal(joint,[side*.054,-.008,0],[.062,.01,.01],shell);upper.rotation.z=-side*.23;
   const lower=partLocal(joint,[side*.105,-.031,0],[.044,.008,.009],shell);lower.rotation.z=side*.65;
  }
  const claw=new T.Group();claw.position.set(side*.1,.065,.068);root.add(claw);claws.push(claw);
  partLocal(claw,[side*.025,.015,.009],[.047,.023,.026],shell);partLocal(claw,[side*.058,.033,.021],[.029,.009,.012],highlight);partLocal(claw,[side*.058,.009,.021],[.027,.009,.012],highlight);
  part([side*.044,.118,.052],[.009,.027,.009],highlight);part([side*.044,.14,.054],[.012,.012,.012],eye);
 }
 return{root,u,v,phase,size,legs,claws};
 function partLocal(parent:T.Object3D,at:[number,number,number],scale:[number,number,number],material:T.Material){const mesh=new T.Mesh(geometry,material);mesh.position.set(...at);mesh.scale.set(...scale);mesh.castShadow=true;parent.add(mesh);return mesh;}
}

/** Create the shared stage-life layer.  The renderer owns the returned root. */
export function createArcadeStageLife(options:ArcadeStageLifeOptions){
 const {scene,width,height,depthAt,preview=false}=options;let disposed=false,lifeEnabled=true,peopleEnabled=true;
 const root=new T.Group();root.name=`${scene} authored stage life`;root.renderOrder=3;
 root.add(new T.HemisphereLight(0xffefd5,0x253e54,1.35));const sun=new T.DirectionalLight(0xffe0b6,2.2);sun.position.set(-4,8,7);root.add(sun);
 const ownedGeometries:T.BufferGeometry[]=[];const ownedMaterials:T.Material[]=[];
 const makeMaterial=(color:number,opacity=1)=>{const m=new T.MeshStandardMaterial({color,roughness:.78,transparent:opacity<1,opacity});ownedMaterials.push(m);return m;};
 const anchor=(u:number,v:number,depthOffset=0)=>{const x=clamp(u),y=clamp(v),z=depthAt(x,y)+depthOffset,distance=height/2/Math.tan(T.MathUtils.degToRad(20)),scale=(distance-z)/distance;return new T.Vector3((x-.5)*width*scale,(.5-y)*height*scale,z);};
 const lifeRoot=new T.Group();lifeRoot.name='Animated actors and local wildlife';root.add(lifeRoot);

 if(scene==='hts'||scene==='teahupoo'){
  const timber=makeMaterial(0x6c4b30),rail=makeMaterial(0x9c7950);
  for(const u of [.065,.94]){
   const deck=new T.Group();deck.name='Foreground timber lookout';deck.position.copy(anchor(u,.945,.84));lifeRoot.add(deck);
   for(let i=0;i<9;i++){const plank=new T.Mesh(new T.BoxGeometry(2.35,.075,.16),i%2?timber:rail);plank.position.set(0,-.10+i*.018,i*.16-.5);deck.add(plank);}
   for(const side of [-1,1]){const post=new T.Mesh(new T.CylinderGeometry(.035,.05,.85,7),timber);post.position.set(side*1.10,.26,-.4);deck.add(post);}
  }
 }
 const guests=stageGuests(scene,anchor);const crowd=createLicensedFinishCrowd(guests,{movement:'ceremony'});lifeRoot.add(crowd.root);
 const peopleShadows=new T.Group();peopleShadows.name='Actor contact shadows';lifeRoot.add(peopleShadows);
 const shadowMat=makeMaterial(0x1d2330,.22);const shadowGeo=new T.CircleGeometry(.34,24);ownedGeometries.push(shadowGeo);
 guests.forEach(g=>{const shadow=new T.Mesh(shadowGeo,shadowMat);shadow.scale.set(1.55,.34,1);shadow.position.set(g.x,g.y+.025,g.z+.02);peopleShadows.add(shadow);});

 const monkey=scene==='snapper'?null:createBeachStageMonkey();
 if(monkey){monkey.root.name=`${scene} grounded CC0 monkey`;monkey.root.scale.setScalar(.32);const monkeyPoint=scene==='hts'?anchor(.975,.94,.86):scene==='teahupoo'?anchor(.10,.94,.88):scene==='jbay'?anchor(.95,.80,.86):anchor(.30,.79,.86);monkey.root.position.copy(monkeyPoint);lifeRoot.add(monkey.root);}

 const crabGeo=new T.SphereGeometry(1,12,8);ownedGeometries.push(crabGeo);const crabShell=makeMaterial(scene==='jbay'?0xaa4f38:0xb94e27),crabHighlight=makeMaterial(0xe4ac69),crabEye=makeMaterial(0x201b26);
 const crabLayout:Record<ArcadeLifeScene,Array<[number,number,number,number]>>={cloudbreak:[[.13,.86,0,1],[.90,.84,1.9,.8]],jbay:[[.88,.86,1,.8],[.98,.88,2.7,.7]],snapper:[[.10,.89,0,.65],[.90,.90,2,.65]],hts:[[.12,.94,.6,.65],[.96,.94,2.8,.65]],teahupoo:[[.03,.94,.3,.65],[.92,.94,2.5,.65]]};
 const crabs=crabLayout[scene].map(([u,v,phase,size])=>makeCrab(lifeRoot,crabGeo,crabShell,crabHighlight,crabEye,anchor,u,v,phase,size));

 const fauna=createArcadeStageFauna({scene,parent:lifeRoot,anchor});
 const lifeButton=document.createElement('button');lifeButton.id='life';lifeButton.type='button';lifeButton.textContent='Life on';lifeButton.setAttribute('aria-pressed','true');lifeButton.title='Toggle stage life';document.querySelector('nav')?.append(lifeButton);
 const peopleButton=document.querySelector<HTMLButtonElement>('#people');if(peopleButton){peopleButton.hidden=false;peopleButton.textContent='People on';peopleButton.setAttribute('aria-pressed','true');}
 lifeButton.onclick=()=>{lifeEnabled=!lifeEnabled;lifeRoot.visible=lifeEnabled;lifeButton.textContent=lifeEnabled?'Life on':'Life off';lifeButton.setAttribute('aria-pressed',String(lifeEnabled));};
 const handlePeople=()=>{peopleEnabled=!peopleEnabled;crowd.root.visible=peopleEnabled;peopleShadows.visible=peopleEnabled;peopleButton!.textContent=peopleEnabled?'People on':'People off';peopleButton!.setAttribute('aria-pressed',String(peopleEnabled));};
 peopleButton?.addEventListener('click',handlePeople);

 const snapperFacingYaws=guests.map((_,index)=>Math.PI+[-.06,0,.06][index%3]);
 function applySnapperBackFacing(){
  if(scene!=='snapper'||!crowd.ready)return;
  // The licensed rig's face marker is +Z and the Snapper camera is on +Z.
  // A π heading therefore puts every actor's back toward the camera and their
  // face toward the background waves.  The small deterministic offsets keep
  // the three silhouettes natural without turning any actor into profile.
  const actors=crowd.root.children.filter(child=>child instanceof T.Group).slice(0,guests.length);
  if(actors.length!==guests.length)return;
  actors.forEach((actor,index)=>{actor.quaternion.setFromAxisAngle(UP,snapperFacingYaws[index]);});
 }
 let appliedTime=Number.NaN,appliedPeopleReady=false,appliedMonkeyReady=scene==='snapper',snapperGirlScaled=false;
 function update(time:number,playing:boolean){if(disposed)return;lifeRoot.visible=lifeEnabled;crowd.root.visible=peopleEnabled;peopleShadows.visible=peopleEnabled;const monkeyReady=monkey?monkey.ready:true;const readinessChanged=crowd.ready!==appliedPeopleReady||monkeyReady!==appliedMonkeyReady;if(!lifeEnabled)return;if(Object.is(appliedTime,time)&&!readinessChanged)return;appliedTime=time;appliedPeopleReady=crowd.ready;appliedMonkeyReady=monkeyReady;applySnapperBackFacing();crowd.update(time,1);applySnapperBackFacing();if(monkey)monkey.update(time);if(scene==='snapper'&&crowd.ready&&!snapperGirlScaled){const girl=crowd.root.children[2];if(girl){girl.scale.multiplyScalar(.60);snapperGirlScaled=true;}}crabs.forEach(c=>{const walk=Math.max(0,Math.sin(time*.75+c.phase));const at=anchor(c.u+Math.sin(time*.62+c.phase)*.022,c.v+Math.sin(time*.8+c.phase)*.003,.84);c.root.position.copy(at);c.legs.forEach((leg,index)=>{leg.rotation.y=Math.sin(time*10+c.phase+index*Math.PI*.7)*.36*walk;leg.rotation.z=Math.cos(time*9+index)*.14*walk;});c.claws.forEach((claw,index)=>{claw.rotation.z=Math.sin(time*1.8+c.phase+index)*.26;});});fauna.update(time,true);if(scene==='cloudbreak'&&crowd.ready){const actor=crowd.root.children[2],hand=actor?.getObjectByName('hand_r'),rig=fauna.actors.find(a=>a.kind==='local-fisherman-cast');if(hand&&rig)rig.root.position.copy(rig.root.parent!.worldToLocal(hand.getWorldPosition(new T.Vector3())));}}
 function diagnostics(){
  const pos=(object:T.Object3D)=>{const p=object.getWorldPosition(new T.Vector3());return `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;};
  const bones:string[]=[];crowd.root.traverse(o=>{if(o instanceof T.Bone&&/hand|arm/i.test(o.name))bones.push(`${o.name}:${pos(o)}`);});
  const faunaPose:string[]=[];fauna.actors.forEach(a=>{a.root.traverse(o=>{if(o instanceof T.Mesh)faunaPose.push(`${a.kind}:${pos(o)}`);});});
  const monkeyReady=monkey?monkey.ready:true;
  const snapperActors=scene==='snapper'&&crowd.ready?crowd.root.children.filter(child=>child instanceof T.Group).slice(0,guests.length):[];
  return{ready:crowd.ready&&monkeyReady,counts:{people:guests.length,birds:fauna.actors.filter(a=>a.kind==='tropical-bird').length,crabs:crabs.length,monkeys:monkey?1:0,fauna:fauna.actors.length},peopleReady:crowd.ready,monkeyReady,snapperFacing:scene==='snapper'?'straight-back-to-camera':'n/a',snapperFacingPeople:scene==='snapper'?snapperActors.length:0,positions:{people:guests.map(g=>`${g.x},${g.y}`).join('|'),peoplePose:bones.join('|'),crabs:crabs.map(c=>pos(c.root)).join('|'),monkey:monkey?pos(monkey.root):'none',fauna:faunaPose.join('|')},clouds:`plate drift at ${appliedTime.toFixed(3)}`,foliage:`plate frond sway at ${appliedTime.toFixed(3)}`,lifeEnabled,peopleEnabled,preview};
 }
 function dispose(){if(disposed)return;disposed=true;lifeButton.remove();peopleButton?.removeEventListener('click',handlePeople);fauna.dispose();crowd.dispose();crowd.root.removeFromParent();if(monkey){monkey.dispose();monkey.root.removeFromParent();}lifeRoot.traverse(object=>{if(object instanceof T.Mesh&&object.geometry&&!ownedGeometries.includes(object.geometry))object.geometry.dispose();if(object instanceof T.Mesh){const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(material=>{if(!ownedMaterials.includes(material))material.dispose();});}});ownedGeometries.forEach(g=>g.dispose());ownedMaterials.forEach(m=>m.dispose());root.removeFromParent();}
 return{root,update,diagnostics,dispose,lifeButton};
}
