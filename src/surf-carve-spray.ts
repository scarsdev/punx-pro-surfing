import * as T from 'three';
import {createSurfSprayMaterial} from './surf-spray-material';
import {SPRAY_LANDING,type FaceProfile} from './surf-spray-landing';

/** A real particle stream for turn spray. Water leaves the tail rail every
 * frame, sub-frame interpolated along the board's path, then flies, falls and
 * drags in world space on its own. The old spray was re-derived from path
 * stations each frame, so every station drew its own fan: a comb of separate
 * spokes instead of one continuous sheet of water energy. */
/** Droplets alive at once. A lip move's thick wall throws ~7000 in its burst;
 * 4096 recycled them after a fraction of a second, thinning it. */
export const CARVE_SPRAY_CAPACITY=10240;
const fract=(n:number)=>n-Math.floor(n);
const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
export interface CarveSprayEmit {
 /** Tail contact point and board frame, world space. */
 point:T.Vector3;tangent:T.Vector3;normal:T.Vector3;
 /** +1/-1: which side of the board the water is thrown (the outside of the turn); 0 = both. */
 side:number;speed:number;
 /** 0-1 how hard the rail is loaded; 1+ for a blast. */
 load:number;
 /** 0-1: a lip slide's tail throw (a tall fan of spray up and back off the lip). */
 fan?:number;
 /** Share of droplets that are fine mist (default .25). Lip moves that barely
  * move the board use less: hanging mist piled into a cotton-wool cloud. */
 mist?:number;
 /** Emission rate multiplier (default 1). A board that barely moves stacks every
  * droplet on one spot, so the lip moves throw fewer, faster ones. */
 density?:number;
 /** Where the lip fan is thrown (unit vector, same frame as the board; default
  * straight up). A snap's tail throws its wall back toward the pocket and up. */
 fanAim?:T.Vector3;
 /** 0-1: droplets drawn whiter and softer (toward the mist's look) while still
  * flying as droplets, and the mist more opaque: a snap's thick white wall. */
 whiten?:number;
 /** Lifetime multiplier (default 1): the wall hangs in the air. */
 linger?:number;
 /** Droplet size multiplier (default 1): over a lip move's continuous wall
  * they are a fine texture, not soft white clumps. */
 dropletSize?:number;
 /** Lift multiplier (default 1): a cutback's droplets rise well clear of the face. */
 lift?:number;
 /** Fan width (rad, default 0): the throw swung either side of square to the rail toward nose and
  * tail, so the spray leaves as a broad fan rather than a single column. */
 spread?:number;
 /** World velocity every throw carries on top (m/s): the face's own travel toward the beach. The throw
  * is relative to the face, so without it the face ran on through the spray and left it behind the wave. */
 carry?:T.Vector3;
 /** Droplets that come back down onto the face land on it and fade there (surf-spray-landing.ts; needs
  * the face passed to update). */
 land?:boolean;
}
/** The lip slide's spray fan: how much higher and wider it throws than a carve,
 * and how far back (against the travel) the sheet is flung. */
export const LIP_FAN={lift:1.6,throw:.55,back:.55,density:3.2,life:.8,opacity:1.3,
 /** Droplet speed (m/s) and the arc width (rad) of the fan; droplet size gain. */speed:15,spread:1.5,size:2.2};
const fanDir=new T.Vector3(),fanAxis=new T.Vector3();
/** `face`: where landing droplets come down (surf-spray-landing.ts). */
export function createCarveSpray(face?:FaceProfile){
 const N=CARVE_SPRAY_CAPACITY;
 const pos=new Float32Array(N*3),vel=new Float32Array(N*3),age=new Float32Array(N).fill(1e9),life=new Float32Array(N),size=new Float32Array(N),mistA=new Float32Array(N),look=new Float32Array(N),seed=new Float32Array(N),peak=new Float32Array(N);
 const strength=new Float32Array(N),radius=new Float32Array(N);
 // Landed on the face: where (u up it, x along it), at what age, and how it looked as it hit.
 const landable=new Uint8Array(N),landU=new Float32Array(N).fill(-1),landX=new Float32Array(N),landAge=new Float32Array(N),landPeak=new Float32Array(N),landR=new Float32Array(N);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('velocity',new T.BufferAttribute(vel,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('strength',new T.BufferAttribute(strength,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('radius',new T.BufferAttribute(radius,1).setUsage(T.DynamicDrawUsage));
 // The shader's mist look (colour and softness) is separate from the flight:
 // a whitened droplet still flies, drags and falls as a droplet.
 geometry.setAttribute('mist',new T.BufferAttribute(look,1).setUsage(T.DynamicDrawUsage));
 const material=createSurfSprayMaterial(0,1);
 const mesh=new T.Points(geometry,material);mesh.name='Carve spray stream';mesh.frustumCulled=false;mesh.renderOrder=5;
 let next=0,carry=0,rng=1,live=0,hasLast=false;
 const lastPoint=new T.Vector3(),p=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(0,1,0);
 const rand=()=>{rng=fract(Math.sin(rng*91.3458+17.13)*47453.5453)||.37;return rng;};
 function emitOne(e:CarveSprayEmit,from:T.Vector3,fraction:number,dt:number){
  const i=next;next=(next+1)%N;
  const r1=rand(),r2=rand(),r3=rand(),r4=rand(),load=Math.min(1.8,e.load);
  const s=e.side||(r4<.5?-1:1);
  side.crossVectors(e.tangent,e.normal).normalize().multiplyScalar(s);
  if(e.spread){const a=(rand()-.5)*e.spread;side.multiplyScalar(Math.cos(a)).addScaledVector(e.tangent,Math.sin(a));}
  // Spread the release along the rear third of the rail and back along this
  // frame's path, so emission is continuous in space as well as time.
  p.copy(from).lerp(e.point,fraction).addScaledVector(e.tangent,-(r1*.55))
   .addScaledVector(side,.12+r2*.1).addScaledVector(e.normal,.03);
  // Mostly bright droplets that streak and fall; only a little fine mist.
  // (70% soft mist swelling 4x and hanging for 1.5 s read as diesel smoke.)
  const mist=r3<(e.mist??.25)?1:0;
  const fan=Math.min(1,e.fan??0);
  const throwOut=(1.8+load*(5.5+r2*3.5))*(mist?1:.8)*(1+LIP_FAN.throw*fan),lift=(1.4+load*(3.4+r3*2.6))*(mist?1.05:.85)*(1+LIP_FAN.lift*fan*(.6+.8*r2))*(e.lift??1);
  const v=new T.Vector3().copy(e.tangent).multiplyScalar(e.speed*(.25+.45*r1))
   .addScaledVector(side,throwOut).addScaledVector(e.normal,lift*.6).addScaledVector(up,lift*.5)
   .addScaledVector(e.tangent,(r4-.5)*1.4-LIP_FAN.back*fan*e.speed*(.3+.5*r1));
  if(e.carry)v.add(e.carry);
  if(fan>0){
   // The lip fan (photo reference): flung up and back over the lip, out to
   // sea (wave-local -z), spread across a wide arc behind the tail.
   const spread=(r1-.5)*LIP_FAN.spread,speed=LIP_FAN.speed*(.55+.6*r3);
   // Centred on vertical, spread along the wave (wave-local x) like the photo's
   // arc, with a slight lean out to sea; never along the near-vertical board.
   // Aimed (a snap's wall): fanned between across the face and straight up, so
   // the sheet spreads over the face as well as into the sky.
   if(e.fanAim){fanAxis.copy(up).addScaledVector(e.fanAim,-e.fanAim.dot(up));if(fanAxis.lengthSq()<1e-6)fanAxis.set(0,1,0);fanAxis.normalize();fanDir.copy(e.fanAim).multiplyScalar(Math.cos(spread)).addScaledVector(fanAxis,Math.sin(spread)).normalize();}
   else fanDir.set(Math.sin(spread)*.8,Math.cos(spread)*1.3,.05).normalize();
   v.lerp(fanDir.multiplyScalar(speed),Math.min(1,fan*(mist?.7:1)));
  }
  pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;
  vel[i*3]=v.x;vel[i*3+1]=v.y;vel[i*3+2]=v.z;
  age[i]=(1-fraction)*dt;life[i]=((mist?.55:.5)+load*(mist?.25:.3)+r4*.25)*(1+LIP_FAN.life*fan);
  // Sized to read at camera distance (2-5 cm droplets were a pixel or two).
  size[i]=mist?.06+.04*r1:.03+.035*r1; // larger read as cotton balls once sprites stopped clipping
  size[i]*=(1+LIP_FAN.size*fan)*(e.dropletSize??1); // the lip fan must read from the beach, metres away
  const white=clamp01(e.whiten??0);
  life[i]*=e.linger??1;
  mistA[i]=mist;look[i]=mist?1:white*(.55+.35*r4);seed[i]=r2;peak[i]=(mist?.35+.4*white:1)*Math.min(1,.45+.55*load);
  landable[i]=e.land?1:0;landU[i]=-1;
 }
 function reset(){age.fill(1e9);strength.fill(0);landU.fill(-1);hasLast=false;carry=0;live=0;geometry.setDrawRange(0,0);mesh.visible=false;}
 return {mesh,material,reset,
  /** Advance by simulation dt (0 while paused holds everything still). */
  update(dt:number,emit:CarveSprayEmit|undefined){
   if(!(dt>0)||!Number.isFinite(dt)){return;}
   dt=Math.min(dt,.1);
   if(emit&&emit.load>.08&&emit.speed>2){
    const from=hasLast?lastPoint:emit.point;
    carry+=dt*(250+1300*Math.min(1.8,emit.load))*(1+LIP_FAN.density*Math.min(1,emit.fan??0))*(emit.density??1); // droplets accent the curtain (surf-spray-curtain.ts)
    const n=Math.floor(carry);carry-=n;
    for(let k=0;k<n;k++)emitOne(emit,from,(k+rand())/Math.max(1,n),dt);
    lastPoint.copy(emit.point);hasLast=true;
   }else hasLast=false;
   live=0;
   for(let i=0;i<N;i++){
    if(age[i]>=life[i]){strength[i]=0;continue;}
    age[i]+=dt;
    if(landU[i]>=0){
     // Landed: held on the face (it rides it like the wake), spreading a little as it fades.
     const k=(age[i]-landAge[i])/SPRAY_LANDING.dropletFade;
     if(k>=1||!face?.ready){age[i]=life[i];strength[i]=0;continue;}
     face.at(landU[i],landX[i],p);pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;
     live++;radius[i]=landR[i]*(1+.6*k);strength[i]=landPeak[i]*(1-k);continue;
    }
    const a=age[i]/life[i];
    if(a>=1){strength[i]=0;continue;}
    live++;
    const drag=Math.exp(-(mistA[i]?1.1:.35)*dt);
    vel[i*3]*=drag;vel[i*3+2]*=drag;vel[i*3+1]=vel[i*3+1]*drag-9.81*dt*(mistA[i]?.85:1);
    pos[i*3]+=vel[i*3]*dt;pos[i*3+1]+=vel[i*3+1]*dt;pos[i*3+2]+=vel[i*3+2]*dt;
    radius[i]=size[i]*(1+a*(mistA[i]?1.3:.35));
    strength[i]=peak[i]*Math.min(1,a*14)*Math.pow(1-a,mistA[i]?1.3:.8);
    // Falling back onto the face: it lands there (still, so it draws as a dot, not a streak).
    if(landable[i]&&face?.ready&&age[i]>SPRAY_LANDING.minFlight&&vel[i*3+1]<0){
     const u=face.landing(pos[i*3],pos[i*3+1],pos[i*3+2]);
     if(u>=0){landU[i]=u;landX[i]=pos[i*3];landAge[i]=age[i];landPeak[i]=strength[i];landR[i]=radius[i];life[i]=age[i]+SPRAY_LANDING.dropletFade;vel[i*3]=vel[i*3+1]=vel[i*3+2]=0;}
    }
   }
   for(const k of ['position','velocity','strength','radius','mist'])geometry.attributes[k].needsUpdate=true;
   geometry.setDrawRange(0,N);mesh.visible=live>0;
  },
  get live(){return live;},
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
