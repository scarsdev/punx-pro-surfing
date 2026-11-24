import * as T from 'three';
import {aerialSurface} from './surf-aerial';
import type {WaveSettings} from './wave';

const ramp=(t:number,a:number,b:number)=>T.MathUtils.smoothstep(t,a,b);
const Y=new T.Vector3(0,1,0),X=new T.Vector3(1,0,0);
/** The ride's reason when the shorebreak throws the rider up onto the sand (main.ts). */
export const SAND_SLAM_REASON='Shorebreak — it threw you up onto the dry sand';
export const CLOSEOUT_SWALLOWED_REASON='Closed out — the wave shut down with you in the tube.';
/** Desert Point's last closeout caught a rider who had not straightened toward the beach (break-profile.ts STRAIGHTEN). */
export const CLOSEOUT_CAUGHT_REASON='Closed out — straighten toward the beach before it shuts down.';
const SAND_SLAM=/onto the (dry )?sand/i;
/** Thrown up the beach: launch (m/s up, and shoreward beyond the wave's own travel), how
 * quickly the sand stops a sliding body or board (1/s), seconds sprawled there, and the
 * longest the whitewater carries him toward it (s) if he lands short. */
export const SAND_THROW={up:3.4,shoreward:5.5,friction:3.5,settle:2.4,carry:9};
/** Metres before the sand within which the shorebreak's dump throws the rider up it (main.ts). */
export const SAND_SLAM_ZONE=46;
/** Ground this far above a body (or the water it is in) is a face it cannot be carried up (the Rock):
 * it stops against it (m). A beach's step up out of the water is less. */
export const WALL_STEP=1.2;
/** Deterministic visual fall. Existing ride failure rules remain authoritative.
 * The rider and board travel separately; the first body/water crossing is latched. */
export function createSurfWipeout(){
 const boardPosition=new T.Vector3(),boardQuaternion=new T.Quaternion();
 const riderPosition=new T.Vector3(),riderQuaternion=new T.Quaternion();
 const center=new T.Vector3(),velocity=new T.Vector3(),boardVelocity=new T.Vector3();
 const initialQ=new T.Quaternion(),levelQ=new T.Quaternion(),impactPosition=new T.Vector3();
 const pivot=new T.Vector3(-.2,.76,0),tmp=new T.Vector3(),rotation=new T.Quaternion();
 let active=false,elapsed=0,impactAt:number|null=null,boardRoll=1,done=false,severity=0,hold=0,breath=0,breathing=false,autoSurface=true,reason='';
 let ground:((x:number,z:number)=>number|undefined)|undefined,thrown=false,onSand=false,sandSince=0;
 const water=(p:T.Vector3,time:number,s:WaveSettings)=>{const c=aerialSurface(p.x,p.z,time,s);return c?.position.y??0;};
 /** The water, or the beach where it stands above it: a wipeout thrown up onto the sand lands on it. */
 const surface=(p:T.Vector3,time:number,s:WaveSettings)=>{const w=water(p,time,s),g=ground?.(p.x,p.z);return g!==undefined&&g>w?g:w;};
 const sandAt=(p:T.Vector3,time:number,s:WaveSettings)=>{const g=ground?.(p.x,p.z);return g!==undefined&&g>water(p,time,s);};
 /** Moves a body across the ground by (dx, dz) unless a face too high to climb stands there; true when it stopped. */
 const across=(p:T.Vector3,dx:number,dz:number,time:number,s:WaveSettings)=>{const g=ground?.(p.x+dx,p.z+dz);
  if(g!==undefined&&g>Math.max(p.y,surface(p,time,s))+WALL_STEP)return true;p.x+=dx;p.z+=dz;return false;};
 function clear(){active=false;elapsed=0;impactAt=null;done=false;hold=0;breath=0;breathing=false;thrown=false;onSand=false;sandSince=0;}
 function start(p:T.Vector3,q:T.Quaternion,speed:number,side:number,s:WaveSettings,failure=''){
  clear();active=true;reason=failure;severity=T.MathUtils.clamp((s.height-2)/6+(speed-8)/28+(/lip|falls|inside|roof/i.test(failure)?.2:0),0,1);hold=severity>.55?.8+severity:0;initialQ.copy(q);boardPosition.copy(p);boardQuaternion.copy(q);
  riderPosition.copy(p);riderQuaternion.copy(q);center.copy(p).add(tmp.copy(pivot).applyQuaternion(q));
  tmp.copy(X).applyQuaternion(q);tmp.y=0;if(tmp.lengthSq()<.001)tmp.set(1,0,0);tmp.normalize();
  const forward=tmp.clone(),lateral=new T.Vector3().crossVectors(forward,Y);
  levelQ.setFromRotationMatrix(new T.Matrix4().makeBasis(forward,Y,lateral));boardRoll=side<0?-1:1;
  const carry=T.MathUtils.clamp(speed*.48,2,7);
  velocity.copy(forward).multiplyScalar(carry).addScaledVector(lateral,boardRoll*2.3);velocity.y=1.6+severity*.8;
  velocity.z=Math.max(s.waveSpeed/3.6+2,velocity.z+s.waveSpeed/3.6);
  boardVelocity.copy(forward).multiplyScalar(carry+2.2).addScaledVector(lateral,-boardRoll*1.2);boardVelocity.z=Math.max(s.waveSpeed/3.6+3.5,boardVelocity.z+s.waveSpeed/3.6);boardVelocity.y=.65;
  // The shorebreak throwing the rider up the beach (SAND_SLAM): higher and further shoreward.
  thrown=SAND_SLAM.test(failure);
  if(thrown){velocity.y=SAND_THROW.up+severity*.6;velocity.z=Math.max(velocity.z,s.waveSpeed/3.6+SAND_THROW.shoreward);boardVelocity.y=SAND_THROW.up*.7;boardVelocity.z=Math.max(boardVelocity.z,s.waveSpeed/3.6+SAND_THROW.shoreward+1);}
 }
 function step(dt:number,time:number,s:WaveSettings){
  if(!active||!Number.isFinite(dt)||dt<=0)return;
  // Back on his board, it floats on the water still moving under it (the clock runs on while a hold-down's lens comes up
  // with him, main.ts; otherwise it has stopped and this holds him where he is).
  if(done){if(!onSand&&!thrown){boardPosition.y=surface(boardPosition,time,s)+.045;riderPosition.copy(boardPosition);}return;}
  elapsed+=dt;
  const waterSpeed=s.waveSpeed/3.6;
  const boardOnSand=sandAt(boardPosition,time,s)&&boardPosition.y<=surface(boardPosition,time,s)+.1;
  // On the sand nothing carries it on: it skids to a stop.
  if(boardOnSand){const k=Math.exp(-dt*SAND_THROW.friction);boardVelocity.x*=k;boardVelocity.z*=k;}
  else {boardVelocity.x*=Math.exp(-dt*.75);boardVelocity.z=waterSpeed+3.5+(boardVelocity.z-waterSpeed-3.5)*Math.exp(-dt*.75);}
  boardVelocity.y-=9.81*dt;boardPosition.y+=boardVelocity.y*dt;
  if(across(boardPosition,boardVelocity.x*dt,boardVelocity.z*dt,time,s)){boardVelocity.x*=-.2;boardVelocity.z*=-.2;}
  const boardWater=surface(boardPosition,time,s)+.045;
  if(boardPosition.y<boardWater){boardPosition.y=boardWater;boardVelocity.y=0;}
  boardQuaternion.copy(initialQ).slerp(levelQ,ramp(elapsed,.12,1.6));
  boardQuaternion.multiply(rotation.setFromAxisAngle(X,boardRoll*.75*Math.sin(Math.min(1,elapsed/1.6)*Math.PI)));
  if(impactAt===null){
   const previous=center.clone();velocity.y-=9.81*dt;
   if(across(center,velocity.x*dt,velocity.z*dt,time,s)){velocity.x*=-.2;velocity.z*=-.2;}center.y+=velocity.y*dt;
   const water=surface(center,time,s);
   // Torso-sized contact proxy: splash fires on the first downward crossing.
   if(elapsed>.10&&center.y-.42<=water&&velocity.y<0){
    impactAt=elapsed;impactPosition.copy(center);impactPosition.y=water;onSand=sandAt(center,time,s);sandSince=elapsed;
    const gap=previous.y-.42-surface(previous,time-dt,s);
    const nextGap=center.y-.42-water;
    if(gap>0&&nextGap<0)impactPosition.lerpVectors(previous,center,gap/(gap-nextGap));
    impactPosition.y=water;
   }
  }
  const wet=impactAt===null?0:elapsed-impactAt;
  const pulse=.5+.5*Math.sin(wet*Math.PI*2);
  if(wet>1&&wet<1+hold&&!autoSurface){const correct=breathing===(pulse>.5);breath=T.MathUtils.clamp(breath+(correct?.7:-.15)*dt,0,1);}
  const extra=hold*(1-breath*.65);
  // Sprawled on the sand he stays there; thrown at the beach the whitewater carries him on to it;
  // otherwise he climbs back on in the water.
  const recover=impactAt===null||onSand||thrown?0:ramp(wet,1.15+extra,2.7+extra);
  riderQuaternion.copy(initialQ).slerp(levelQ,ramp(elapsed,0,.6));
  // Shoulder-first loss of balance, then one compact tumble under the surface.
  const turn=impactAt===null?ramp(elapsed,.05,.7)*1.2:1.2+(3.6+severity*3.3)*ramp(wet,0,1.3+hold*.25);
  riderQuaternion.multiply(rotation.setFromAxisAngle(X,boardRoll*turn));
  riderQuaternion.slerp(boardQuaternion,recover);
  // Washed in by the whitewater onto the sand: from there he skids to a stop on it.
  if(impactAt!==null&&!onSand&&sandAt(center,time,s)){onSand=true;sandSince=elapsed;velocity.x*=Math.exp(-wet*2);velocity.z=waterSpeed+2.5+(velocity.z-waterSpeed-2.5)*Math.exp(-wet*2);}
  if(impactAt!==null&&onSand){
   // Skidding up the sand to a stop, lying on it.
   const slide=Math.exp(-(elapsed-sandSince)*SAND_THROW.friction);
   if(across(center,velocity.x*dt*slide,velocity.z*dt*slide,time,s)){velocity.x=0;velocity.z=0;}center.y=surface(center,time,s)+.2;
  }else if(impactAt!==null){
   // Washed on by the whitewater, but not up a rock's face: he is pinned against it.
   if(across(center,velocity.x*dt*Math.exp(-wet*2),(waterSpeed+2.5)*dt+(velocity.z-waterSpeed-2.5)*dt*Math.exp(-wet*2),time,s)){velocity.x=0;velocity.z=Math.min(velocity.z,0);}
   center.y=surface(center,time,s)-.25-(.72+severity*.85)*Math.sin(Math.PI*Math.min(1,wet/(2.1+extra)));
  }
  // A tension-only leash impulse keeps board and rider connected without a teleport.
  const separation=tmp.copy(center).sub(boardPosition),distance=separation.length();
  if(distance>3.2){separation.multiplyScalar(1/distance);const force=Math.min(28,(distance-3.2)*18);velocity.addScaledVector(separation,-force*dt);boardVelocity.addScaledVector(separation,force*dt*.55);center.addScaledVector(separation,-Math.min(distance-3.2,force*dt*dt));}
  riderPosition.copy(center).sub(tmp.copy(pivot).applyQuaternion(riderQuaternion));
  riderPosition.lerp(boardPosition,recover);
  if(impactAt!==null&&onSand&&elapsed-sandSince>=SAND_THROW.settle){done=true;}
  else if(thrown&&impactAt!==null){if(elapsed>=SAND_THROW.carry)done=true;}
  else if(wet>=2.7+extra&&impactAt!==null){done=true;riderPosition.copy(boardPosition);riderQuaternion.copy(boardQuaternion);}
 }
 return {start,step,clear,setBreathing(held:boolean){breathing=held;},
  /** Where dry land stands (wave-local, unmirrored; undefined in the water): wipeouts land on it. */
  setGround(next:((x:number,z:number)=>number|undefined)|undefined){ground=next;},
  /** Thrown up onto the sand (and landed there). */get onSand(){return onSand;},setAutoSurface(value:boolean){autoSurface=value;},get severity(){return severity;},get snapped(){return severity>.92&&impactAt!==null;},get holding(){return impactAt!==null&&hold>0&&elapsed-impactAt>1&&elapsed-impactAt<1+hold*(1-breath*.65);},get breathPhase(){return .5+.5*Math.sin(Math.max(0,elapsed-(impactAt??elapsed))*Math.PI*2);},get breathProgress(){return breath;},get recovery(){return impactAt===null?0:ramp(elapsed-impactAt,1.15+hold*(1-breath*.65),2.7+hold*(1-breath*.65));},boardPosition,boardQuaternion,riderPosition,riderQuaternion,impactPosition,
  get active(){return active;},get elapsed(){return elapsed;},get impact(){return impactAt!==null;},get impactAge(){return impactAt===null?-1:elapsed-impactAt;},get finished(){return done;},
  get clipTime(){return impactAt===null?Math.min(.5,elapsed):Math.min(3.2,.5+elapsed-impactAt);},
  get phase(){return !active?'':onSand?'Thrown up the beach':impactAt===null?'Losing balance':done?'Back on board':elapsed-impactAt<.45?'Water impact':this.holding?'Hold steady · surface coming':elapsed-impactAt<1.4?(severity>.55?'Over the falls':'Underwater tumble'):'Recovering';},
 };
}

export function createWipeoutSplash(){
 const count=110,points=new Float32Array(count*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(points,3));
 const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
 const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(16,16,3,16,16,16);
 gradient.addColorStop(0,'#fff');gradient.addColorStop(.55,'#ffffffdc');gradient.addColorStop(1,'#ffffff00');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);const texture=new T.CanvasTexture(canvas);
 const m=new T.PointsMaterial({map:texture,color:0xe9ffff,size:.22,transparent:true,opacity:0,depthWrite:false});
 const mesh=new T.Points(g,m);mesh.visible=false;mesh.frustumCulled=false;
 return {mesh,update(w:ReturnType<typeof createSurfWipeout>,s:WaveSettings){
  const age=w.impactAge;mesh.visible=w.active&&age>=0&&age<.85;if(!mesh.visible)return;
  const p=w.impactPosition;
  for(let i=0;i<count;i++){const angle=i*2.399963,speed=.65+(i%11)*.14;
   points[i*3]=p.x+Math.cos(angle)*speed*age;points[i*3+1]=p.y+.1+(1.8+(i%7)*.28)*age-4.9*age*age;
   points[i*3+2]=p.z+Math.sin(angle)*speed*age+s.waveSpeed/3.6*age;
  }
  g.attributes.position.needsUpdate=true;m.opacity=.9*(1-age/.85);
 },dispose(){g.dispose();m.dispose();texture.dispose();mesh.removeFromParent();}};
}
