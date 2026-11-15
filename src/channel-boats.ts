import * as T from 'three';
import {loadPropModel,propInstance,type Forward} from './prop-models';
import {breakPosition,type BreakId,type BreakProfile} from './break-profile';
import {reefLine} from './reef-topography';

/**
 * Boats in the channel (the user, Oct 16 2026: "add some yachts and powerboats for background realism at teahupoo and
 * cloudbreak"), the user's Tripo models (public/assets/props). Teahupoʻo's channel is famous for the boats packed in
 * beside the end of the wave; Cloudbreak's sit off the end of the reef with the resort boats (break-environment.ts),
 * superyachts further out. Anchored in the wave's own frame: `dx` metres past the end of the ride, `v` metres seaward of
 * the reef line (negative: out to sea), swinging and bobbing at anchor.
 */
interface Boat {file:string;length:number;forward:Forward;yaw?:number;
 /** The share of its height under the water. */draft:number;dx:number;v:number;heading:number}
const MOTOR_YACHT={file:'/assets/props/yacht.glb',length:16,forward:'+z' as Forward,draft:.22};
const SUPERYACHT={file:'/assets/props/luxury-yacht.glb',length:46,forward:'+z' as Forward,draft:.18};
const SUPERYACHT_DARK={file:'/assets/props/luxury-yacht-2.glb',length:36,forward:'+z' as Forward,draft:.2};
const SPORTS_BOAT={file:'/assets/props/sailboat-2.glb',length:7,forward:'+x' as Forward,draft:.06};
const RIB={file:'/assets/props/inflatable-boat.glb',length:4.5,forward:'-z' as Forward,draft:.2};
export const CHANNEL_BOATS:Readonly<Partial<Record<BreakId,readonly Boat[]>>>={
 // (Packed in close by the end of the wave, the user, Oct 2026: "move the teahupoo boats so they're closer to the wave
 // lineup"; past its end, where the sets don't reach them.)
 teahupoo:[
  {...RIB,dx:6,v:-16,heading:.4},
  {...MOTOR_YACHT,dx:14,v:-24,heading:.9},
  {...RIB,dx:24,v:-18,heading:1.8},
  {...MOTOR_YACHT,dx:32,v:-40,heading:-.4},
  {...MOTOR_YACHT,dx:50,v:-18,heading:2.3},
  {...SPORTS_BOAT,dx:42,v:-62,heading:.2},
  {...SUPERYACHT_DARK,dx:84,v:-86,heading:-.7},
  {...SUPERYACHT,dx:140,v:-130,heading:.5},
 ],
 cloudbreak:[
  {...MOTOR_YACHT,dx:40,v:-140,heading:1.2},
  {...RIB,dx:20,v:-92,heading:-.6},
  {...SUPERYACHT,dx:220,v:-260,heading:-.3},
  {...SPORTS_BOAT,dx:300,v:-170,heading:1.9},
  {...SUPERYACHT_DARK,dx:120,v:-330,heading:.8},
 ],
};
export function createChannelBoats(parent:T.Object3D){
 const group=new T.Group();group.name='Boats in the channel';parent.add(group);
 let shown='',ticket=0,boats:{object:T.Object3D;phase:number;float:number;heading:number}[]=[];
 /** The break being surfed (none: the pool): its boats, built when it changes. */
 function sync(profile:BreakProfile|undefined){
  const key=profile?`${profile.id}:${profile.length}`:'';if(key===shown)return;shown=key;
  group.clear();boats=[];const mine=++ticket;
  const list=profile?CHANNEL_BOATS[profile.id]:undefined;if(!profile||!list)return;
  const end=breakPosition(profile,1);
  list.forEach((b,i)=>{
   void loadPropModel(b.file,{length:b.length,forward:b.forward,yaw:b.yaw}).then(model=>{
    if(!model||mine!==ticket)return;
    const object=propInstance(model,`Channel boat ${i+1}`),x=end+b.dx;
    object.position.set(x,0,reefLine(profile.id,x)+b.v);group.add(object);
    boats.push({object,phase:i*1.37,float:-model.bottom-b.draft*model.size.y,heading:b.heading});
   });
  });
 }
 function update(time:number){
  for(const b of boats){
   b.object.position.y=b.float+.12*Math.sin(time*.6+b.phase);
   b.object.rotation.set(.02*Math.sin(time*.5+b.phase),b.heading+.08*Math.sin(time*.05+b.phase),.025*Math.sin(time*.45+b.phase*1.3));
  }
 }
 return {
  group,
  /** The boats out now (prop-audio.ts hears their engines): the group's own children. */
  get boats():readonly T.Object3D[]{return group.children;},
  sync,update,
  /** The break whose boats are out, for the replay studio to draw them again (prop-replay.ts; none: no boats). */
  frame():string|undefined{return boats.length?shown:undefined;},
  /** A replay's boats (boats of their own, never the live ones): out when its frame had them, the replayed ride's
   * break's (`profile`), at anchor on the replay's clock. */
  replay(key:string|undefined,profile:BreakProfile|undefined,time:number){
   group.visible=!!key;if(!key)return;
   sync(profile);update(time);
  },
  dispose(){group.removeFromParent();},
 };
}
