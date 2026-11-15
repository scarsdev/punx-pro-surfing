import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createFaceProfile,SPRAY_LANDING,type FaceProfile} from './surf-spray-landing';
import {createCarveSpray} from './surf-carve-spray';
import {createSprayCurtain} from './surf-spray-curtain';
import {peelPosition,ridingDefaults,sampleTravellingWave,waveLifecycle} from './wave';
import {faceContact} from './surf-contact';

// Out on the shoulder of a formed face, 20 m ahead of the curl.
const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,dt=1/60;
const x=peelPosition(waveLifecycle(t,s).peelTime,s)+20;
/** On the face: just under it is water and a little over it is air. */
const onFace=(face:FaceProfile,p:Vector3)=>face.landing(p.x,p.y-SPRAY_LANDING.above-.05,p.z)>=0&&face.landing(p.x,p.y+.25,p.z)<0;
const throwFrom=(u:number)=>{const c=faceContact(x,u,t,s);return {point:c.position.clone(),tangent:c.along.clone(),normal:c.normal.clone(),side:1,speed:10,load:1,land:true};};

test('the face profile finds where a point comes down onto the face, and nothing above it',()=>{
 const face=createFaceProfile();face.update(x,t,s);
 for(const u of [.08,.15,.2,.25]){
  const p=new Vector3(...sampleTravellingWave(x,u,t,s));
  const hit=face.landing(p.x,p.y-.02,p.z);
  assert(Math.abs(hit-u)<.02,`u ${u}: met the face at u ${hit.toFixed(3)}`);
  assert.equal(face.landing(p.x,p.y+.5,p.z),-1,`u ${u}: half a metre over the water is still in the air`);
  assert(face.at(u,x,new Vector3()).distanceTo(p)<SPRAY_LANDING.above+.05,`u ${u}: held on the face where it landed`);
 }
});

test('landing droplets come back down onto the face, ride it as the wave travels on, and fade out',()=>{
 const face=createFaceProfile(),spray=createCarveSpray(face),emit=throwFrom(.2);
 let time=t;const step=(e?:typeof emit)=>{face.update(x,time,s);spray.update(dt,e);time+=dt;};
 for(let f=0;f<20;f++)step(emit);
 const landed=()=>{
  const g=spray.mesh.geometry.attributes,p=new Vector3();let n=0;
  for(let i=0;i<g.position.count;i++){
   if(g.strength.getX(i)<=0||g.velocity.getX(i)!==0||g.velocity.getY(i)!==0||g.velocity.getZ(i)!==0)continue;
   p.set(g.position.getX(i),g.position.getY(i),g.position.getZ(i));assert(onFace(face,p),`landed droplet off the face at ${p.toArray().map(v=>v.toFixed(2))}`);n++;
  }
  return n;
 };
 for(let f=0;f<45;f++)step();
 assert(landed()>50,'a good share of the throw has come down onto the face');
 for(let f=0;f<15;f++)step();
 landed(); // a quarter second on, still lying on the face as it travels
 for(let f=0;f<Math.ceil((2+SPRAY_LANDING.dropletFade)/dt);f++)step();
 assert.equal(spray.live,0,'faded out');
});

test('a landing curtain comes down onto the face and fades there',()=>{
 // (Thrown from low on the face: from u .2 it goes up over the crest and falls away behind the wave, which used to be
 // laid along the crest as the lip's white line.)
 const face=createFaceProfile(),curtain=createSprayCurtain(face),emit=throwFrom(.12);
 let time=t;const step=(e?:typeof emit)=>{face.update(x,time,s);curtain.update(dt,e);time+=dt;};
 for(let f=0;f<30;f++)step(emit);
 const visible=()=>{
  const g=curtain.mesh.geometry.attributes,p=new Vector3(),all:Vector3[]=[];
  for(let i=0;i<g.position.count;i++)if(g.aAlpha.getX(i)>.01)all.push(p.set(g.position.getX(i),g.position.getY(i),g.position.getZ(i)).clone());
  return all;
 };
 // Past every strip's time in the air: only what landed is left, lying on the face.
 for(let f=0;f<Math.ceil(1.45/dt);f++)step();
 const left=visible();
 assert(left.length>20,'what came down is still showing');
 for(const p of left)assert(onFace(face,p),`left off the face at ${p.toArray().map(v=>v.toFixed(2))}`);
 for(let f=0;f<Math.ceil(SPRAY_LANDING.fade/dt)+5;f++)step();
 assert.equal(visible().length,0,'faded out');
});

test('spray thrown over the crest never lands on it: no white line left lying along the lip (user, Oct 2026)',()=>{
 const face=createFaceProfile();face.update(x,t,s);
 const crest=new Vector3(...sampleTravellingWave(x,.3,t,s)),toe=new Vector3(...sampleTravellingWave(x,.04,t,s)),back=crest.clone().addScaledVector(crest.clone().sub(toe).setY(0).normalize(),3);
 for(const up of [3,1,0,-.5])assert.equal(face.landing(back.x,back.y+up,back.z),-1,`over the back of the wave ${up} m above the crest height: still falling`);
 // Landing droplets thrown hard up and over: none are left lying on the crest.
 const spray=createCarveSpray(face),c=faceContact(x,.27,t,s),emit={point:c.position.clone(),tangent:c.along.clone(),normal:c.normal.clone().add(new Vector3(0,1,0)).normalize(),side:1,speed:14,load:1,land:true};
 let time=t;for(let f=0;f<90;f++){face.update(x,time,s);spray.update(dt,f<20?emit:undefined);time+=dt;}
 const g=spray.mesh.geometry.attributes,p=new Vector3();let onCrest=0;
 for(let i=0;i<g.position.count;i++){
  if(g.strength.getX(i)<=0||g.velocity.getX(i)!==0||g.velocity.getY(i)!==0||g.velocity.getZ(i)!==0)continue;
  p.set(g.position.getX(i),g.position.getY(i),g.position.getZ(i));if(p.distanceTo(new Vector3(...sampleTravellingWave(x,.3,time,s)))<1.2)onCrest++;
 }
 assert.ok(onCrest<5,`${onCrest} landed droplets lying on the crest`);
});
