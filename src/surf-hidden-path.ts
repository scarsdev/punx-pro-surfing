import {reefThrowLead} from './reef-draw';
import {Matrix4,Quaternion,Vector3} from 'three';
import {breakPosition,breakPeelTime,crestHug,sampleBreak} from './break-profile';
import {sampleTravellingWave,peelPosition,waveLifecycle,smooth,type WaveSettings} from './wave';
import {faceContact} from './surf-contact';
import {AIR_GRAVITY,createAerialState,wavePointVelocity} from './surf-aerial';
import {createBarrelState} from './surf-barrel';
import type {DynamicRide} from './surf-dynamics';

export const HIDDEN_RIDE_SECONDS=30;
export const HIDDEN_WAVE_HEIGHT=12;
export const HIDDEN_MULTIPLIER=3;
export const HIDDEN_TRANSFER_SECONDS=1.6;
export const HIDDEN_RETURN_SECONDS=1.65;
export const HIDDEN_ENTRY_RADIUS=12;
/** Keep the secondary bottom-turn apron beyond the main wave's offshore
 * shoulder, including larger faces. Both rendering and contact use this offset. */
export const hiddenWaveOffset=(height:number)=>-Math.max(32,height*4.8,HIDDEN_WAVE_HEIGHT*4.8);
/** Open a trough behind the main crest while the side wave is present. Its
 * offshore backing otherwise passes through and hides the secondary face.
 * This never changes the main rideable face/roof or either contact surface. */
export function hiddenBackwashCut(x:number,u:number,focus:number,visibility:number){
 return smooth(5/7,.78,u)*smooth(focus-55,focus-35,x)*(1-smooth(focus+75,focus+100,x))*smooth(0,1,visibility);
}
export type HiddenPhase='dormant'|'forming'|'open'|'transfer'|'riding'|'returning'|'complete'|'missed'|'failed';
export function hiddenEntrance(s:WaveSettings){return s.profile?breakPosition(s.profile,.22+(s.profile.seed%5)*.008):null;}
/** Seconds of approach before the parent roof reaches the launch line; a faster
 * peeling section (Teahupoo's super-fast opening barrel) arrives sooner. */
const practiceLead=(s:WaveSettings)=>!s.profile?3:Math.max(1.8,Math.min(3,3-(sampleBreak(s.profile,.2).pace-1.12)*4.2));
export function hiddenPracticeSetup(s:WaveSettings){
 const x=hiddenEntrance(s);if(x===null||!s.profile)return null;
 const heading=.10,speed=12;
 // Stage the scripted approach before the parent roof reaches the launch
 // line. The secondary lip still forms during the approach and transfer;
 // normal player-controlled entrances retain their own timing.
 return {time:40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-31,s.speed)+practiceLead(s),
  x:x-25,u:.185,heading,course:heading,speed,velocityAlong:speed*Math.cos(heading),velocityAcross:speed*Math.sin(heading)};
}
/** Separate, immutable branch settings preserve the main wave clock and ridden
 * face. Transfer flight uses the existing swept landing and angle checks. */
/** The secret wave (a side wave forming behind the main lip, reached by a split-lip transfer) is out of
 * the game: the user didn't like it and it was resource heavy (Oct 2026). It never forms unless a caller
 * turns it on (the tests still exercise its mechanics with `enabled: true`). */
export const HIDDEN_WAVE={enabled:false};
export function createHiddenPath(options:{enabled?:boolean}={}){
 const enabled=options.enabled??HIDDEN_WAVE.enabled;
 let phase:HiddenPhase='dormant',branch:WaveSettings|undefined,entry=0,formation=0,remaining=HIDDEN_RIDE_SECONDS,fade=0;
 let failureOnBranch=false,crossing=false,discovered=false,entryCount=0,returnCount=0,returnX=0;
 const reset=()=>{phase='dormant';failureOnBranch=false;branch=undefined;formation=0;remaining=HIDDEN_RIDE_SECONDS;fade=0;crossing=discovered=false;entryCount=returnCount=returnX=0;};
 function createBranch(s:WaveSettings){
  const p=s.profile!;
  // Delay peeling enough to receive the transfer on open face ahead of the tall lip.
  // The longer pitching shoulder needs a clear entry farther ahead of
  // the tube. Delay the secondary peel; keep the real swept lip collision.
  const epoch=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(p,entry-8,s.speed)+6.4;
  const boardSpeedScale=Math.max(1.35,Math.min(1.65,Math.sqrt(HIDDEN_WAVE_HEIGHT/Math.max(1,s.height))));
  // Reuse this location's shape, seed and handedness, with big-wave pacing,
  // stronger board drive and enough down-line runout on the offshore surface.
  const sectionScale=Math.min(1,p.length*.5/(26*boardSpeedScale*HIDDEN_RIDE_SECONDS+100));
  branch={...s,height:HIDDEN_WAVE_HEIGHT,throw:s.throw*1.28,speed:Math.max(s.speed,16*boardSpeedScale*.65),
   // (Behind the main lip where a shore hug has bent it out to sea: Angourie's, break-profile.ts crestHug.)
   secret:{origin:entry,epoch,offset:hiddenWaveOffset(s.height)+crestHug(p,entry),seed:p.seed,sectionScale,boardSpeedScale}};
  // A late discovery still grows visibly instead of popping into existence.
  formation=0;fade=0;phase='forming';discovered=true;
 }
 function launchAcross(m:DynamicRide,t:number,source:WaveSettings,target:WaveSettings,returning:boolean){
  const old=m.aerial;
  // Both crossings are quick arcade airs. Distance changes the horizontal
  // projection, never the time the player spends waiting in mid-air.
  const flight=returning?HIDDEN_RETURN_SECONDS:HIDDEN_TRANSFER_SECONDS;
  if(returning){
   const c=faceContact(m.x,m.u,t,source),f=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
   const rotation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(f,c.normal,new Vector3().crossVectors(f,c.normal).normalize()));
   m.aerial={...createAerialState(),landings:old.landings,spentSuperWedges:old.spentSuperWedges,phase:'launch',position:c.position.clone().addScaledVector(c.normal,.04).toArray(),orientation:rotation.toArray(),launchOrientation:rotation.toArray()};
  }
  const a=m.aerial;
  // The transfer carries the rider onto the big face at least at its pace:
  // off a slow stretch (Sunset's, break-pacing.ts) they landed behind its curl.
  const vx=returning?Math.max(8,Math.min(15,m.velocityAlong)):Math.max(a.velocity[0],target.speed);
  // Land clear ahead of where the parent's lip starts to build (a long pitching
  // section at Teahupoʻo and Skeleton Bay, reef-draw.ts REEF_LIP_LEAD).
  const targetX=returning?peelPosition(waveLifecycle(t+flight,target).peelTime,target)+Math.max(18,reefThrowLead(target.profile)+2):a.position[0]+vx*flight;
  // The higher Cloudbreak receiving face gives the transfer arc enough clearance
  // over the throwing sheet, without bypassing the swept lip collision.
  const targetU=returning?.225:source.profile?.id==='cloudbreak'?.225:.205;
  const hit=faceContact(targetX,targetU,t+flight,target);
  if(!returning){
   const startZ=a.position[2],endZ=hit.position.z+.04*hit.normal.z;
   const arrivalZ=wavePointVelocity(targetX,targetU,t+flight,target).z+hit.along.z*vx;
   a.transferDrift={duration:flight,startTime:a.flightTime,points:[startZ,startZ+a.velocity[2]*flight/3,endZ-arrivalZ*flight/3,endZ]};
  }
  a.velocity=[vx,(hit.position.y+.04*hit.normal.y-a.position[1]+.5*AIR_GRAVITY*flight*flight)/flight,(hit.position.z+.04*hit.normal.z-a.position[2])/flight];
  a.launchVy=a.velocity[1]-wavePointVelocity(m.x,m.u,t,source).y;
  a.lipU=null;a.transfer=returning?'return':'hidden';a.superAir=null;
  if(returning){
   const end=hit.position.clone().addScaledVector(hit.normal,.04),start=new Vector3(...a.position);
   // Arrive along the moving face with a soft downward catch. Increasing the
   // channel-crossing speed must not multiply the landing impact as well.
   const catchSeconds=.6,crossSeconds=flight-catchSeconds;
   const water=wavePointVelocity(targetX,targetU,t+flight,target);
   const arrival=water.clone().addScaledVector(hit.along,14).addScaledVector(hit.normal,-6);
   const entryVelocity=water.clone().addScaledVector(hit.along,14).addScaledVector(hit.normal,-5);
   const approach=end.clone().addScaledVector(hit.along,-14*catchSeconds).addScaledVector(water,-catchSeconds).addScaledVector(hit.normal,5);
   const lift=wavePointVelocity(m.x,m.u,t,source).add(new Vector3(vx,24,4));
   a.returnArc={duration:flight,points:[a.position,start.clone().addScaledVector(lift,crossSeconds/3).toArray(),approach.clone().addScaledVector(entryVelocity,-crossSeconds/3).toArray(),approach.toArray()],
    catch:{start:crossSeconds,points:[approach.toArray(),approach.clone().addScaledVector(entryVelocity,catchSeconds/3).toArray(),end.clone().addScaledVector(arrival,-catchSeconds/3).toArray(),end.toArray()]}};
   a.velocity=lift.toArray();a.launchVy=24;
  }
  a.lastResult=returning?'Return air · catching the main face':'Secret transfer air · release spin to catch the big face';
  m.barrel={...createBarrelState(m.barrel.seed),completed:m.barrel.completed};m.path=[];
 }
 return {
  reset,get phase(){return phase;},get branch(){return branch;},get entrance(){return entry;},get remaining(){return remaining;},get visibility(){return Math.min(1,formation/1.2)*(1-fade);},get entries(){return entryCount;},get returns(){return returnCount;},get finishX(){return returnX+70;},
  get bonus(){return phase==='riding'?HIDDEN_MULTIPLIER:1;},get cinematic(){return phase==='returning';},
  settings(main:WaveSettings){return branch&&(phase==='transfer'||phase==='riding'||phase==='failed'&&failureOnBranch)?branch:main;},
  /** Called once per fixed physics step. The returned discovery edge owns audio. */
  before(m:DynamicRide,dt:number,t:number,s:WaveSettings){
   if(!enabled||dt<=0||!Number.isFinite(dt))return false;
   const wasDiscovered=discovered,location=hiddenEntrance(s);
   if(location===null)return false;
   entry=location;
   if(m.reason||m.aerial.phase==='wipeout'){
    if(phase==='transfer'||phase==='riding'||phase==='returning'){failureOnBranch=phase!=='returning';phase='failed';}
    return false;
   }
   if(phase==='dormant'&&m.x>=entry-42&&m.x<=entry+12)createBranch(s);
   if(phase==='forming'||phase==='open'){
    formation=Math.min(1.2,formation+dt);if(formation>=1.2)phase='open';
    if(m.x>entry+14){phase='missed';}
   }
   if(phase==='riding'){
    remaining=Math.max(0,remaining-dt);
    // Finish any player air first. No timer can pull a rider off an airborne trick.
    if(remaining===0&&m.aerial.phase==='grounded'&&branch){launchAcross(m,t,branch,s,true);phase='returning';}
   }
   if(phase==='complete'||phase==='missed')fade=Math.min(1,fade+dt/3);
   crossing=m.aerial.phase==='grounded';
   return discovered&&!wasDiscovered;
  },
  after(m:DynamicRide,t:number,s:WaveSettings,towardWedge:boolean){
   const a=m.aerial;
   if(phase==='open'&&crossing&&a.phase==='launch'&&towardWedge&&a.releaseCharge>=.25&&Math.abs(m.x-entry)<=HIDDEN_ENTRY_RADIUS&&m.u>=.235&&m.u<=.255&&m.speed>=9&&branch){
    launchAcross(m,t,s,branch,false);phase='transfer';
   }
   if(phase==='transfer'&&a.phase==='landing'){
    if(m.u>=.16&&m.u<=.255&&a.landingAngle<Math.PI/3){phase='riding';remaining=HIDDEN_RIDE_SECONDS;entryCount++;a.lastResult='Secret wave discovered · ×3 maneuvers';}
    else {failureOnBranch=true;phase='failed';m.reason='Missed the secret face — release at the split lip with more speed.';}
   }
   if(phase==='returning'&&a.phase==='landing'){phase='complete';returnCount++;returnX=m.x;a.lastResult='Back on the main wave';a.transfer=undefined;a.returnArc=undefined;}
   if((phase==='transfer'||phase==='riding'||phase==='returning')&&(a.phase==='wipeout'||m.reason)){failureOnBranch=phase!=='returning';phase='failed';}
  },
  target(t:number){return branch?sampleTravellingWave(phase==='riding'?peelPosition(waveLifecycle(t,branch).peelTime,branch)+9:entry+12,.24,t,branch):null;},
 };
}
export type HiddenPath=ReturnType<typeof createHiddenPath>;
