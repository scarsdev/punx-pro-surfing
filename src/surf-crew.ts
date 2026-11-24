import * as T from 'three';
import {loadPropModel,propInstance,type Forward} from './prop-models';
import {createJetSkiWake,type JetSkiPose} from './jet-ski-wake';
import {applyPropPose,propPose,type CrewFrame} from './prop-replay';

/**
 * The crew on the water (the user, Oct 16 2026: "put the jet ski and drone in the game"), the user's Tripo models
 * (public/assets/props): a filming drone that flies the rider down the line out in front of the face, looking back at
 * him, and the water-safety jet ski idling out the back up the line from him, which comes in to pick him up when he
 * goes down and heads back out once the next wave starts. In the wave's own frame (a child of the wave world).
 */
export const CREW={
 drone:{file:'/assets/props/drone.glb',length:.9,forward:'+z' as Forward,
  /** Ahead down the line, up, and in front of the face toward the shore (m); how slowly it catches up (s). */ahead:7,height:11,shoreward:17,lag:1.2},
 /** The safety ski, its lifeguard aboard (the user, Oct 24 2026: "a lone runaway jetski go[es] flying past me when im
  * paddling in and theres nobody driving it? at least put the lifegaurd on it"). Its nose is -x in the file, as
  * models.json lists it (taken as +x, the empty ski ran stern first); its hull sits as the empty one's did. */
 ski:{file:'/assets/props/jet-ski-rescue.glb',length:3.3,forward:'-x' as Forward,draft:.18,
  /** It shadows him out the back, `behind` m up the line of him and `out` m out to sea of him, with a lag of `lag` s, so
   * it's there for him the moment he goes down (the user, Nov 14 2026: "make them ride along somehow so the user gets
   * the full audio experience"; it used to sit 24 m up the line and 16 m past the back of the wave, its 2.4 s lag
   * trailing it another 30-40 m: 90 m off, the wave over before it got in); in to this far off a rider who's down (m),
   * that fast; and no faster than a real ski runs (m/s), so it never flies across the lineup. */
  behind:12,out:18,lag:.7,pickup:4,rescueLag:1.1,top:20,
  /** While the lifeguard's line plays on with him back up (the next wave started under it), the ski rides along with
   * him: this far up the line of him and out to sea of him (m), not off out the back, till he's said his piece. */
  along:{behind:6,out:7}},
 /** The lifeguard yelling out to a rider who's down (sfx:lifeguard-yell; the user: "add an audio event of him yelling
  * out"): once the ski's come in within `near` m of him (`delay` s after he falls at the soonest, `late` s at the
  * latest), then, once each line has played to its end, `gap` s on, `most` times a wipeout. He used to yell `delay` s
  * after the fall from wherever the ski trailed (85 m out, barely heard) and every 3.5-5 s on the voice the rider's own
  * yells shared, so each line was cut short (the user, Nov 14 2026: "sometimes we hear a second or two of him talking
  * but never the complete audio ... Make them ride along somehow"). */
 yell:{delay:.6,near:14,late:1.8,gap:[1.2,2.4] as const,most:3},
 /** The lifeguard's heckle (his lines are a beach bully's: "I run this beach", "was that you surfing in my flags"; the
  * user, Nov 15 2026: "ive surfed a bunch of waves at snapper and still not seen or heard lifegaurd ... riding along
  * being cheeky can you increase the odds"; he used to call out only once the rider was down): on `chance` of waves
  * (`at` a break: Snapper, the flagged beach, more), `after` s into the ride on his feet, the ski runs in alongside him
  * on the back of the wave just over the crest (`lip` u, the loose ski's, plus `over`), level with him (`behind` m up
  * the line of him; the girls' chasing ski sits 5 m back, RIDE_ALONG), leading where it's headed by how fast that moves
  * so it keeps up on a curving line (led along the line alone, it trailed 20 m off at Snapper); he heckles once it's within `near` m (`late` s at the latest), then
  * once more `again` of the time, `gap` s after his line's done, and drops back out the back once he's said his piece.
  * Never a line over the girl's (`hush`) or begun in the tube. */
 heckle:{chance:.35,at:{snapper:.6} as Readonly<Record<string,number>>,after:[2.5,6] as const,lip:.245,over:.025,behind:1,near:13,late:4,again:.45,gap:[1.5,3] as const},
} as const;
type Surface=(x:number,u:number)=>readonly [number,number,number];
export interface CrewView {
 dt:number;
 /** A ride is on (the crew shows); the safety ski too (not the wave pool). */riding:boolean;ski:boolean;
 riderX:number;riderU:number;
 /** He's gone down: the ski comes in for him. */down:boolean;
 /** The lifeguard's line is still playing (main.ts: his voice): the ski stays with him till it's done, and he never
  * starts another over it. */talking?:boolean;
 /** Where he's drawn (the wave's frame): paddling for the next wave, he isn't where riderX and riderU put him on it. */
 riderAt?:{readonly x:number;readonly y:number;readonly z:number};
 /** He's up on his feet riding the face (not paddling, popping up or down): the lifeguard's heckle rides along. */up?:boolean;
 /** He's in the tube: no heckle begun, the ski kept back. */tube?:boolean;
 /** Someone else is talking to him (the girl): the lifeguard holds his heckle till she's done. */hush?:boolean;
}
/** Where on the water `metres` out to sea of the face at `x`, `u` lies (up the face and over the back, no further than
 * the back of the wave). */
function seawardOf(surface:Surface,x:number,u:number,metres:number){
 const from=surface(x,Math.max(0,Math.min(.98,u)));let at=from;
 for(let k=1;k<=12;k++){at=surface(x,u+(.98-u)*k/12);if(Math.hypot(at[0]-from[0],at[2]-from[2])>=metres)break;}
 return at;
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
 let placed=false,time=0,skiHeading=0,yells=0,downFor=0,quietFor=0,gap:number=CREW.yell.gap[0];
 // This wave's heckle: whether he will, how far into the ride, how many lines; how long he's been up, how long the ski's
 // been coming in, the lines said, the quiet since the last.
 let heckles=false,heckleIn=0,heckleLines=0,upFor=0,comingFor=0,heckled=0,heckleQuiet=0;
 // How fast where the ski's headed moves (eased, m/s), so it leads it and keeps up with him on a curving line; where
 // that was last frame; where he is on the water (the dev readout's).
 const aimV=new T.Vector3(),lastAim=new T.Vector3(),moved=new T.Vector3(),riderAt=new T.Vector3();
 // The ski's wake and spray as it runs (jet-ski-wake.ts): its speed through the water, eased (its steps come uneven),
 // and how far it has run.
 const skiWake=createJetSkiWake(group),skiPose:JetSkiPose={at:new T.Vector3(),forward:new T.Vector3(),up:new T.Vector3(0,1,0),speed:0,travelled:0};
 const ease=(from:T.Vector3,to:T.Vector3,dt:number,lag:number)=>from.lerp(to,1-Math.exp(-dt/Math.max(.05,lag)));
 return {
  group,
  /** The drone and the ski themselves (prop-audio.ts hears them where they are). */drone,ski,
  /** A new wave: the crew starts in place (the ski out the back behind him, the drone up ahead; beside him while the
   * lifeguard's still talking), not racing over from wherever the last wave left it. */
  reset(breakId?:string,random:()=>number=Math.random){
   placed=false;yells=0;downFor=0;quietFor=0;
   const H=CREW.heckle;heckles=random()<(breakId!==undefined&&breakId in H.at?H.at[breakId]:H.chance);
   heckleIn=H.after[0]+random()*(H.after[1]-H.after[0]);heckleLines=random()<H.again?2:1;
   upFor=0;comingFor=0;heckled=0;heckleQuiet=0;
  },
  /** This wave's heckle, as rolled (dev readout): whether he will, s into the ride, lines; said so far; how far the ski
   * is from where he rides on the water (m). */
  get heckle(){return {will:heckles,after:+heckleIn.toFixed(2),lines:heckleLines,said:heckled,off:+skiAt.distanceTo(riderAt).toFixed(1)};},
  /** He heckles this wave, as soon as the ski can get in (dev). */
  heckleNow(){heckles=true;heckleIn=Math.min(heckleIn,upFor);},
  /** Each frame of a ride; true when the lifeguard yells out to him this frame (main.ts plays sfx:lifeguard-yell). */
  update(v:CrewView,surface:Surface):boolean{
   group.visible=v.riding;if(!v.riding){placed=false;return false;}
   let yell=false;
   const dt=Math.max(0,Math.min(.1,v.dt));time+=dt;
   const rider=surface(v.riderX,v.riderU),front=surface(v.riderX,.2),back=surface(v.riderX,.98),sea=Math.sign(back[2]-front[2])||-1;
   // The drone: in front of the face, ahead of him, looking back at him.
   target.set(rider[0]+CREW.drone.ahead,Math.max(rider[1],0)+CREW.drone.height,rider[2]-sea*CREW.drone.shoreward);
   if(!placed)droneAt.copy(target);else ease(droneAt,target,dt,CREW.drone.lag);
   drone.position.set(droneAt.x,droneAt.y+Math.sin(time*1.7)*.15,droneAt.z);
   look.set(rider[0],rider[1]+1,rider[2]);drone.lookAt(look);drone.rotateX(Math.sin(time*2.3)*.03);
   // The ski: shadowing him out the back, in to him when he's down, and alongside him while the lifeguard's still talking.
   ski.visible=v.ski;if(!v.ski)skiWake.hide();
   if(v.ski){
    const S=CREW.ski,H=CREW.heckle,up=!!v.up&&!v.down;
    riderAt.set(rider[0],rider[1],rider[2]);
    if(up&&dt>0)upFor+=dt;
    // The heckle's on from `after` s into his ride till his last line's done (back out the back while he's in the tube).
    const heckling=heckles&&up&&!v.tube&&upFor>=heckleIn&&(heckled<heckleLines||!!v.talking);
    const close=v.down||!!v.talking||heckling;
    if(v.down){const water=surface(v.riderX,.08);target.set(v.riderX,water[1]+skiFloat,rider[2]+sea*S.pickup);}
    else if(heckling||v.talking&&up&&!v.tube){
     const lip=surface(v.riderX-H.behind,H.lip+H.over);target.set(lip[0],lip[1]+skiFloat,lip[2]);}
    else if(close&&!up){
     if(v.riderAt)target.set(v.riderAt.x-S.along.behind,v.riderAt.y+skiFloat,v.riderAt.z+sea*S.along.out);
     else{const water=seawardOf(surface,v.riderX-S.along.behind,v.riderU,S.along.out);target.set(water[0],water[1]+skiFloat,water[2]);}
    }
    else{const water=seawardOf(surface,v.riderX-S.behind,v.riderU,S.out);target.set(water[0],water[1]+skiFloat,water[2]);}
    // Where it's headed, led by how fast that moves, so the ease never trails it (none on a jump: a new wave, or a new
    // place to be).
    if(placed&&dt>0){moved.subVectors(target,lastAim).divideScalar(dt);if(moved.length()<40)aimV.lerp(moved,1-Math.exp(-dt/.3));else aimV.set(0,0,0);}
    else aimV.set(0,0,0);
    lastAim.copy(target);
    const lag=v.down||close&&!up?S.rescueLag:S.lag;target.addScaledVector(aimV,lag);
    before.copy(skiAt);
    if(!placed)skiAt.copy(lastAim);
    else{ease(skiAt,target,dt,lag);const step=skiAt.distanceTo(before),most=CREW.ski.top*dt;if(step>most)skiAt.lerpVectors(before,skiAt,most/step);}
    const dx=skiAt.x-before.x,dz=skiAt.z-before.z;
    if(Math.hypot(dx,dz)>.004)skiHeading=Math.atan2(-dz,dx);
    ski.position.set(skiAt.x,skiAt.y+Math.sin(time*1.3)*.08,skiAt.z);
    ski.rotation.set(Math.sin(time*1.1)*.04,skiHeading,Math.sin(time*.9)*.03);
    // Its wake and spray, as fast as it ran this frame (none on the frame it's put in place).
    const ran=placed?Math.hypot(dx,dz):0;skiPose.travelled=(skiPose.travelled??0)+ran;
    if(!placed)skiPose.speed=0;else if(dt>0)skiPose.speed+=(ran/dt-skiPose.speed)*(1-Math.exp(-dt/.3));
    skiPose.at.set(skiAt.x,skiAt.y-skiFloat,skiAt.z);skiPose.forward.set(Math.cos(skiHeading),0,-Math.sin(skiHeading));
    skiWake.update(time,skiPose);
    // Heckling him as he rides: once the ski's in near him, then (some waves) again a little after his line's done.
    if(heckling&&dt>0&&!v.talking){
     heckleQuiet+=dt;
     if(!v.hush&&heckled<heckleLines){
      if(!heckled){comingFor+=dt;if(Math.hypot(skiAt.x-rider[0],skiAt.z-rider[2])<=H.near||comingFor>=H.late){yell=true;heckled++;heckleQuiet=0;gap=H.gap[0]+Math.random()*(H.gap[1]-H.gap[0]);}}
      else if(heckleQuiet>=gap){yell=true;heckled++;heckleQuiet=0;}
     }
    }else if(v.talking)heckleQuiet=0;
    // He's down: the lifeguard yells out to him once he's in near him, then again a little after each line's done.
    const Y=CREW.yell;
    if(!v.down){yells=0;downFor=0;quietFor=0;}
    else if(dt>0){
     downFor+=dt;quietFor=v.talking?0:quietFor+dt;
     const near=Math.hypot(skiAt.x-rider[0],skiAt.z-rider[2])<=Y.near;
     if(yells<Y.most&&!v.talking&&(yells?quietFor>=gap:downFor>=Y.delay&&(near||downFor>=Y.late))){yell=true;yells++;quietFor=0;gap=Y.gap[0]+Math.random()*(Y.gap[1]-Y.gap[0]);}
    }
   }
   placed=true;return yell;
  },
  /** The drone and the ski as drawn this frame, for the replay studio to draw again (prop-replay.ts; none: no ride). */
  frame():CrewFrame|undefined{if(!group.visible)return;return ski.visible?{drone:propPose(drone),ski:propPose(ski)}:{drone:propPose(drone)};},
  /** A replay's crew (a crew of its own, never the live one): as recorded in frame `a`, eased toward the next, `b`, by
   * `mix`; the ski's wake and spray as fast as it went from one to the next, `gap` s later, on `clock` (s). None (no
   * ride then, or a clip saved before they were recorded): hidden. */
  replay(a:CrewFrame|undefined,b:CrewFrame|undefined,mix:number,clock=0,gap=0){
   group.visible=!!a;if(!a)return;
   applyPropPose(drone,a.drone,b?.drone,mix);ski.visible=!!a.ski;if(a.ski)applyPropPose(ski,a.ski,b?.ski,mix);
   if(!a.ski){skiWake.hide();return;}
   skiPose.speed=b?.ski&&gap>0?Math.hypot(b.ski[0]-a.ski[0],b.ski[2]-a.ski[2])/gap:0;skiPose.travelled=undefined;
   skiPose.at.set(ski.position.x,ski.position.y-skiFloat,ski.position.z);skiPose.forward.set(1,0,0).applyQuaternion(ski.quaternion).setY(0).normalize();
   skiWake.update(clock,skiPose);
  },
  dispose(){group.removeFromParent();},
 };
}
