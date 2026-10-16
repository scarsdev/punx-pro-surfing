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
 teahupoo:[
  {...RIB,dx:8,v:-26,heading:.4},
  {...MOTOR_YACHT,dx:22,v:-34,heading:.9},
  {...MOTOR_YACHT,dx:46,v:-52,heading:-.4},
  {...RIB,dx:34,v:-70,heading:1.8},
  {...MOTOR_YACHT,dx:78,v:-40,heading:2.3},
  {...SPORTS_BOAT,dx:110,v:-120,heading:.2},
  {...SUPERYACHT_DARK,dx:170,v:-190,heading:-.7},
  {...SUPERYACHT,dx:330,v:-300,heading:.5},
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
 return {
  group,
  /** The boats out now (prop-audio.ts hears their engines): the group's own children. */
  get boats():readonly T.Object3D[]{return group.children;},
  /** The break being surfed (none: the pool): its boats, built when it changes. */
  sync(profile:BreakProfile|undefined){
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
  },
  update(time:number){
   for(const b of boats){
    b.object.position.y=b.float+.12*Math.sin(time*.6+b.phase);
    b.object.rotation.set(.02*Math.sin(time*.5+b.phase),b.heading+.08*Math.sin(time*.05+b.phase),.025*Math.sin(time*.45+b.phase*1.3));
   }
  },
  dispose(){group.removeFromParent();},
 };
}
