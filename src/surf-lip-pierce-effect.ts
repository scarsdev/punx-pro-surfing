import * as T from 'three';
import type {AerialState} from './surf-aerial';
import {createSurfSprayMaterial,sizeSurfSpray} from './surf-spray-material';

const DROPS=420,FOAM=180,COUNT=DROPS+FOAM,MAX_LIFE=1.1;
export const LIP_WHITEWATER_DELAY=.24;
const smooth=(a:number,b:number,x:number)=>{const t=T.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const random=(i:number)=>{const n=Math.sin(i*127.1+81.3)*43758.5453;return n-Math.floor(n);};

type PierceFrame={lipPosition?:T.Vector3;bodyPosition?:T.Vector3;lipVelocity?:T.Vector3};
/** A delayed cavity-collapse splash from an actual board/lip intersection.
 * Entry draws water inward first; whitewater then jets out and falls back.
 * Reuse the regular water-spray material so the hit belongs to the wave. */
export function createLipPierceEffect(){
 const root=new T.Group();root.name='Board-through-lip water dispersion';root.visible=false;
 const geometry=new T.BufferGeometry(),positions=new Float32Array(COUNT*3),emission=new Float32Array(COUNT*3),initialVelocity=new Float32Array(COUNT*3),velocity=new Float32Array(COUNT*3),strength=new Float32Array(COUNT),radius=new Float32Array(COUNT),mist=new Float32Array(COUNT),life=new Float32Array(COUNT),drag=new Float32Array(COUNT),releaseDelay=new Float32Array(COUNT);
 for(const [name,array,size] of [['position',positions,3],['velocity',velocity,3],['strength',strength,1],['radius',radius,1],['mist',mist,1]] as const)geometry.setAttribute(name,new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage));
 for(let i=0;i<COUNT;i++){
  const r=random(i),r2=random(i+201),foam=i>=DROPS;
  mist[i]=foam||r2>.78?1:0;
  radius[i]=foam ? .035+r*r*.095 : .018+r*r*.048;
  releaseDelay[i]=random(i+733)*.18;
  life[i]=foam ? .4+r2*.35 : .45+r2*(MAX_LIFE-.45);
  drag[i]=foam ? .8 : mist[i] ? 1.1 : .6;
 }
 const sprayMaterial=createSurfSprayMaterial(),spray=new T.Points(geometry,sprayMaterial);spray.name='Lip-hit droplets and aerated foam';spray.frustumCulled=false;sizeSurfSpray(spray);root.add(spray);
 const up=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3(),origin=new T.Vector3(),gravity=new T.Vector3(),airVelocity=new T.Vector3(),flowVelocity=new T.Vector3(),basis=new T.Matrix4();
 let birth=-Infinity,lastTime=-Infinity,lastContact=false,eventCount=0,emitted=false;
 function clear(){root.visible=false;spray.visible=false;strength.fill(0);geometry.getAttribute('strength').needsUpdate=true;birth=-Infinity;lastTime=-Infinity;lastContact=false;emitted=false;}
 return {root,sprayMaterial,clear,get events(){return eventCount;},update(air:AerialState|undefined,time:number,normal?:T.Vector3,direction?:T.Vector3,frame?:PierceFrame){
  if(!air||!Number.isFinite(time)){clear();return;}
  if(time<lastTime)clear();
  lastTime=time;
  const contact=!!air.pierceContact;
  if(contact&&!lastContact){
   birth=time;eventCount++;emitted=false;origin.copy(frame?.lipPosition??airVelocity.fromArray(air.position));up.copy(normal??new T.Vector3(0,1,0));
   if(up.lengthSq()<1e-5)up.set(0,1,0);up.normalize();
   forward.copy(direction??new T.Vector3(1,0,0)).addScaledVector(up,-(direction??new T.Vector3(1,0,0)).dot(up));
   if(forward.lengthSq()<1e-5){forward.set(Math.abs(up.x)<.8?1:0,Math.abs(up.x)<.8?0:1,0);forward.addScaledVector(up,-forward.dot(up));}
   forward.normalize();side.crossVectors(forward,up).normalize();basis.makeBasis(forward,up,side);
   root.position.copy(origin).addScaledVector(up,.035);root.quaternion.setFromRotationMatrix(basis);
   // The local normal may be almost horizontal on a steep lip. Gravity must
   // still point down in the world, independently of this contact frame.
   gravity.set(-9.81*forward.y,-9.81*up.y,-9.81*side.y);
   airVelocity.fromArray(air.velocity);
   const boardSpeed=Math.max(0,airVelocity.dot(forward)),impact=T.MathUtils.clamp(air.impact||Math.abs(airVelocity.dot(up)),0,18),force=T.MathUtils.clamp(4.8+boardSpeed*.08+impact*.12,5.2,7.5);
   const bias=T.MathUtils.clamp(airVelocity.dot(side)*.08,-.4,.4)+.12;
   for(let i=0;i<COUNT;i++){
    const r=random(i),r2=random(i+201),r3=random(i+417),k=i*3,foam=i>=DROPS;
    // A narrow aerated core rebounds from the collapsing cavity; broken
    // drops peel outward, with more water thrown behind the rider.
    emission[k]=(r-.54)*(foam?.65:.95);
    emission[k+1]=.015+r2*.10;
    emission[k+2]=(r3-.5)*(foam?.4:.6);
    initialVelocity[k]=(r-.62)*force*.48;
    initialVelocity[k+1]=force*(foam?.12+r2*r2*.83:.22+r2*r2*.8);
    initialVelocity[k+2]=(bias+(r3-.45)*force*.52)*(foam?.7:1);
   }
  }
  lastContact=contact;
  const age=time-birth-LIP_WHITEWATER_DELAY,active=age>=0&&age<MAX_LIFE;root.visible=active;spray.visible=active;
  if(!active)return;
  if(!emitted){
   // Follow the moving cavity until release; airborne drops then keep their
   // own world-space trajectory instead of following the surfer or crest.
   root.position.copy(frame?.lipPosition??origin).addScaledVector(up,.035);emitted=true;
   // Preserve the water's shoreward momentum so the rebounding plume does
   // not get overtaken and swallowed by the travelling wave immediately.
   const flow=frame?.lipVelocity;
   flowVelocity.set(flow?flow.dot(forward):0,flow?flow.dot(up):0,flow?flow.dot(side):0);
  }
  for(let i=0;i<COUNT;i++){
   const k=i*3,particleAge=age-releaseDelay[i],t=Math.max(0,Math.min(particleAge,life[i])),resistance=drag[i],decay=Math.exp(-resistance*t),travel=(1-decay)/resistance,fall=(t-travel)/resistance,foam=i>=DROPS;
   for(let axis=0;axis<3;axis++){
    const acceleration=gravity.getComponent(axis);
    positions[k+axis]=emission[k+axis]+initialVelocity[k+axis]*travel+acceleration*fall+flowVelocity.getComponent(axis)*age;
    velocity[k+axis]=initialVelocity[k+axis]*decay+acceleration*travel+flowVelocity.getComponent(axis);
   }
   const fade=1-smooth(life[i]*.25,life[i],particleAge);
   // Stagger the collapsing cavity into a tapered jet rather than releasing
   // every aerated cluster at once as a single opaque floating puff.
   strength[i]=(foam?.46:mist[i]?.28:.78)*smooth(0,.035,particleAge)*fade;
  }
  for(const name of ['position','velocity','strength'])geometry.getAttribute(name).needsUpdate=true;
 },dispose(){clear();root.removeFromParent();geometry.dispose();sprayMaterial.dispose();}};
}
