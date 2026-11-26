import * as T from 'three';
import {createSurferLab} from './surfer-lab';
import {startDynamicRide} from './surf-dynamics';
import {beginPaddleEntry,stepPaddleEntry,autoPopNow} from './surf-takeoff';
import {contestAction} from './contest-action';
import {poseContestRider} from './contest-scene';
import {smooth,type WaveSettings} from './wave';
import type {ContestRide} from './contest-plan';
import type {RiderId} from './surf-roster';

/**
 * The heat's rival in the lineup (the user, Nov 26 2026: with a surfer who has priority "i cant see anyone else surfing
 * at all"; "have the CPU NPC there in the line trying to paddle for a wave and using their priority"; "more realistic
 * for a contest"). As the player paddles for a wave the rival lies on his board beside him, on the inside. Holding
 * priority he may take that wave: he paddles for it, gets to his feet and rides it away down the line (his next
 * scheduled ride, begun now: surf-heat.ts rivalTakesWave), or lets it go.
 * Drawn with the player's own paddle-in (surf-takeoff.ts, paddled flat out and up as soon as the wave allows), then his
 * authored ride (contest-action.ts) eased in from where he stood up.
 */
export const LINEUP_RIVAL={
 /** Where he lies from the player: metres toward the peak (the inside), and toward the beach. */inside:7,shore:1.2,
 /** How often, holding priority, he takes the wave the player is on. */goes:.65,
 /** Seconds his authored ride takes to ease in from where he got to his feet: up the face, and (slowly, so the pocket
  * comes to him and he is never drawn back along the wave) along it. */blend:1.4,settle:7,
 /** Seconds he is still drawn after the wave has passed him by (waiting) or after his ride's last move. */linger:6,
} as const;
/** Whether the rival, holding priority, takes this wave: seeded by the heat and how many waves he has had. */
export function rivalGoes(seed:number,attempt:number){
 let h=(seed^Math.imul(attempt+1,2654435761))>>>0;h=Math.imul(h^h>>>15,2246822507)>>>0;h^=h>>>13;h=Math.imul(h,3266489909)>>>0;h^=h>>>16;
 return (h>>>0)/4294967296<LINEUP_RIVAL.goes;
}
export type LineupRivalState='away'|'waiting'|'paddling'|'riding';

export function createLineupRival(){
 const root=new T.Group();root.name='Lineup rival';
 const lab=createSurferLab();lab.visual='authored';lab.enabled=false;root.add(lab.root);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
 const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthTest:true,transparent:true}));label.scale.set(3.6,.68,1);label.visible=false;root.add(label);
 let m:ReturnType<typeof startDynamicRide>|undefined,ride:ContestRide|undefined,state:LineupRivalState='away',dressed='',named='';
 let rideFrom=NaN,dx=0,du=0,passed=0,called='';
 function name(text:string,priority:boolean){
  const key=`${text}|${priority}`;if(key===named)return;named=key;
  const map=label.material.map!,ctx=canvas.getContext('2d')!;
  ctx.clearRect(0,0,512,96);ctx.fillStyle='#081a3de6';ctx.fillRect(0,0,512,96);ctx.fillStyle=priority?'#ffe23d':'#2bb6e6';ctx.fillRect(0,0,12,96);
  ctx.font='bold 36px system-ui';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(text.toUpperCase(),priority?226:262,61,priority?380:470);
  if(priority){ctx.fillStyle='#ffe23d';ctx.fillRect(432,14,68,68);ctx.fillStyle='#081a3d';ctx.font='bold 52px system-ui';ctx.fillText('P',466,67);}
  map.needsUpdate=true;
 }
 return {root,
  get state(){return state;},
  /** Where he is (the wave world's own frame), while drawn. */
  get position(){return state==='away'?undefined:lab.position;},
  set enhancedLighting(on:boolean){lab.enhancedLighting=on;},
  /** A new wave for the player: the rival beside him as it comes. `ride`: he takes it (his scheduled ride, begun now). */
  begin(o:{time:number;s:WaveSettings;x:number;worldZ:number;u:number;surferId:RiderId;name:string;scale:number;priority:boolean;ride?:ContestRide}){
   m=startDynamicRide(o.time,o.s);m.x=o.x-LINEUP_RIVAL.inside;beginPaddleEntry(m,undefined,o.worldZ+LINEUP_RIVAL.shore);m.u=m.takeoff!.startU=o.u;
   ride=o.ride;state=ride?'paddling':'waiting';rideFrom=NaN;dx=du=0;passed=0;
   if(dressed!==o.surferId){dressed=o.surferId;lab.setSurfer(o.surferId,true);}
   lab.bodyScale=o.scale;lab.resetAnimation(true);lab.enabled=true;called=o.name;name(o.name,o.priority);label.visible=true;
  },
  clear(){m=undefined;ride=undefined;state='away';lab.enabled=false;label.visible=false;},
  /** `elapsed`: the heat's clock (his ride's moves run on it). */
  update(dt:number,time:number,s:WaveSettings,elapsed:number){
   if(!m||state==='away')return;
   const e=m.takeoff;
   if(e&&e.phase!=='riding'&&e.phase!=='missed'){
    const go=state==='paddling';
    if(dt>0){stepPaddleEntry(m,dt,time,s,{effort:go?1:0,rail:0,pop:go&&autoPopNow(m,time,s)});m.age+=dt;}
   }
   if(e?.phase==='missed'){passed+=dt;if(passed>LINEUP_RIVAL.linger){this.clear();return;}}
   if(ride&&e?.phase==='riding'){
    // On his feet: his authored ride from here, eased in from where he stood up.
    if(state!=='riding'){state='riding';rideFrom=elapsed;const first=contestAction({...ride,start:rideFrom},elapsed,time,s);dx=m.x-first.x;du=m.u-first.u;e.plantedAge=0;name(called,false);}
    const mine={...ride,start:rideFrom},pose=contestAction(mine,elapsed,time,s);
    // (His airs were authored for a 4.2 m wave: on a smaller one, as much smaller.)
    pose.height*=Math.max(.35,Math.min(1,s.height/4.2));
    poseContestRider(m,mine,pose,time,s,dx*(1-smooth(0,LINEUP_RIVAL.settle,pose.age)),du*(1-smooth(0,LINEUP_RIVAL.blend,pose.age)));
    if(pose.age>ride.end-ride.start+LINEUP_RIVAL.linger){this.clear();return;}
   }
   lab.update(time,s,0,m.u,m.heading,false,m);
   label.position.copy(lab.position).add(new T.Vector3(0,1.5,0));
  },
  dispose(){lab.dispose();label.material.map?.dispose();label.material.dispose();root.removeFromParent();},
 };
}
