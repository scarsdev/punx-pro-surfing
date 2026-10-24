import * as T from 'three';
import {loadPropModel,propInstance,type Forward} from './prop-models';
import {createJetSkiWake,type JetSkiPose} from './jet-ski-wake';

/**
 * The crew on the water (the user, Oct 16 2026: "put the jet ski and drone in the game"), the user's Tripo models
 * (public/assets/props): a filming drone that flies the rider down the line out in front of the face, looking back at
 * him, and the water-safety jet ski idling out the back up the line from him, which comes in to pick him up when he
 * goes down and heads back out once the next wave starts. In the wave's own frame (a child of the wave world).
 */
export const CREW={
 drone:{file:'/assets/props/drone.glb',length:.9,forward:'+z' as Forward,
  /** Ahead down the line, up, and in front of the face toward the shore (m); how slowly it catches up (s). */ahead:7,height:11,shoreward:17,lag:1.2},
 /** The safety ski, the bikini girls aboard (the user, Oct 24 2026: "do we still have a jetski driving around without
  * anyone on it - add the bikini girl/s onto it"): jet-ski-girls.glb. Its nose is -x in the file (taken as +x, the ski
  * ran stern first); its hull sits as the empty one's did, the girls making it taller. */
 ski:{file:'/assets/props/jet-ski-girls.glb',length:3.3,forward:'-x' as Forward,draft:.15,
  /** Up the line behind him and out the back (m); its lag (s); in to this far off a rider who's down (m), that fast. */
  behind:24,seaward:16,lag:2.4,pickup:4,rescueLag:1.1},
} as const;
type Surface=(x:number,u:number)=>readonly [number,number,number];
export interface CrewView {
 dt:number;
 /** A ride is on (the crew shows); the safety ski too (not the wave pool). */riding:boolean;ski:boolean;
 riderX:number;riderU:number;
 /** He's gone down: the ski comes in for him. */down:boolean;
}

function standInDrone(){
 const g=new T.Group(),dark=new T.MeshStandardMaterial({color:0x2b2f33,roughness:.5});
 g.add(new T.Mesh(new T.BoxGeometry(.32,.12,.22),dark));
 for(const [x,z] of [[.28,.28],[.28,-.28],[-.28,.28],[-.28,-.28]]){const arm=new T.Mesh(new T.BoxGeometry(.36,.03,.04),dark);arm.position.set(x/2,0,z/2);arm.rotation.y=Math.atan2(-z,x);g.add(arm);}
 return g;
}
function standInSki(){
 const g=new T.Group(),hull=new T.Mesh(new T.SphereGeometry(1,14,8),new T.MeshStandardMaterial({color:0xe9ecef,roughness:.4}));
 hull.scale.set(1.6,.35,.55);g.add(hull);return g;
}
export function createCrew(parent:T.Object3D){
 const group=new T.Group();group.name='Crew: filming drone and safety jet ski';parent.add(group);
 const drone=new T.Group(),ski=new T.Group();drone.name='Filming drone';ski.name='Safety jet ski';group.add(drone,ski);
 let droneBody:T.Object3D=standInDrone(),skiBody:T.Object3D=standInSki(),skiFloat=.2;
 drone.add(droneBody);ski.add(skiBody);
 void loadPropModel(CREW.drone.file,{length:CREW.drone.length,forward:CREW.drone.forward}).then(m=>{if(!m)return;drone.remove(droneBody);droneBody=propInstance(m,'drone');drone.add(droneBody);});
 void loadPropModel(CREW.ski.file,{length:CREW.ski.length,forward:CREW.ski.forward}).then(m=>{if(!m)return;ski.remove(skiBody);skiBody=propInstance(m,'ski');ski.add(skiBody);skiFloat=-m.bottom-CREW.ski.draft*m.size.y;});
 const droneAt=new T.Vector3(),skiAt=new T.Vector3(),before=new T.Vector3(),target=new T.Vector3(),look=new T.Vector3();
 let placed=false,time=0,skiHeading=0;
 // The ski's wake and spray as it runs (jet-ski-wake.ts): its speed through the water, eased (its steps come uneven),
 // and how far it has run.
 const skiWake=createJetSkiWake(group),skiPose:JetSkiPose={at:new T.Vector3(),forward:new T.Vector3(),up:new T.Vector3(0,1,0),speed:0,travelled:0};
 const ease=(from:T.Vector3,to:T.Vector3,dt:number,lag:number)=>from.lerp(to,1-Math.exp(-dt/Math.max(.05,lag)));
 return {
  group,
  /** The drone and the ski themselves (prop-audio.ts hears them where they are). */drone,ski,
  update(v:CrewView,surface:Surface){
   group.visible=v.riding;if(!v.riding){placed=false;return;}
   const dt=Math.max(0,Math.min(.1,v.dt));time+=dt;
   const rider=surface(v.riderX,v.riderU),front=surface(v.riderX,.2),back=surface(v.riderX,.98),sea=Math.sign(back[2]-front[2])||-1;
   // The drone: in front of the face, ahead of him, looking back at him.
   target.set(rider[0]+CREW.drone.ahead,Math.max(rider[1],0)+CREW.drone.height,rider[2]-sea*CREW.drone.shoreward);
   if(!placed)droneAt.copy(target);else ease(droneAt,target,dt,CREW.drone.lag);
   drone.position.set(droneAt.x,droneAt.y+Math.sin(time*1.7)*.15,droneAt.z);
   look.set(rider[0],rider[1]+1,rider[2]);drone.lookAt(look);drone.rotateX(Math.sin(time*2.3)*.03);
   // The ski: out the back behind him, or in to him when he's down.
   ski.visible=v.ski;if(!v.ski)skiWake.hide();
   if(v.ski){
    const x=v.down?v.riderX:v.riderX-CREW.ski.behind,water=v.down?surface(x,.08):surface(x,.98);
    target.set(x,water[1]+skiFloat,v.down?rider[2]+sea*CREW.ski.pickup:water[2]+sea*CREW.ski.seaward);
    before.copy(skiAt);
    if(!placed)skiAt.copy(target);else ease(skiAt,target,dt,v.down?CREW.ski.rescueLag:CREW.ski.lag);
    const dx=skiAt.x-before.x,dz=skiAt.z-before.z;
    if(Math.hypot(dx,dz)>.004)skiHeading=Math.atan2(-dz,dx);
    ski.position.set(skiAt.x,skiAt.y+Math.sin(time*1.3)*.08,skiAt.z);
    ski.rotation.set(Math.sin(time*1.1)*.04,skiHeading,Math.sin(time*.9)*.03);
    // Its wake and spray, as fast as it ran this frame (none on the frame it's put in place).
    const ran=placed?Math.hypot(dx,dz):0;skiPose.travelled=(skiPose.travelled??0)+ran;
    if(!placed)skiPose.speed=0;else if(dt>0)skiPose.speed+=(ran/dt-skiPose.speed)*(1-Math.exp(-dt/.3));
    skiPose.at.set(skiAt.x,skiAt.y-skiFloat,skiAt.z);skiPose.forward.set(Math.cos(skiHeading),0,-Math.sin(skiHeading));
    skiWake.update(time,skiPose);
   }
   placed=true;
  },
  dispose(){group.removeFromParent();},
 };
}
