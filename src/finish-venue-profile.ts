import {isInitialBreak,initialBreakRecord,type InitialBreakId} from './initial-breaks';
import {Vector3} from 'three';
import {BREAK_CONFIG,type BreakId} from './break-profile';
import {reefLine,sampleReef,coastalShoreOffset} from './reef-topography';
import {snapperMapToWorld} from './snapper-map';
export type NewFinishId=InitialBreakId|'teahupoo'|'hts'|'desert-point'|'snapper';
export const isNewFinish=(id:BreakId):id is NewFinishId=>isInitialBreak(id)||['teahupoo','hts','desert-point','snapper'].includes(id);
export const FINISH_VENUES:Record<BreakId,{title:string;subtitle:string;kind:'island'|'beach'|'boat'|'shop';deck:number;camera:[number,number,number]}>={
 ...initialBreakRecord<{title:string;subtitle:string;kind:'beach';deck:number;camera:[number,number,number]}>((_,d)=>({title:`${d.name.toUpperCase()} · ${d.region.toUpperCase()}`,subtitle:'Beachside judging · '+d.name,kind:'beach',deck:0,camera:[14,5.5,11]})),
 cloudbreak:{title:'TAVARUA · FIJI INVITATIONAL',subtitle:'Restaurants peeling beyond the reef lagoon',kind:'island',deck:0,camera:[3,6.8,16]},
 jbay:{title:'JEFFREYS BAY OPEN',subtitle:'Rock shelves and the South African coast',kind:'beach',deck:0,camera:[3,6.8,-17]},
 teahupoo:{title:'TEAHUPO’O · TAHITI',subtitle:'Longboat judging · the channel comes alive',kind:'boat',deck:1.05,camera:[8,5.2,20]},
 hts:{title:'HT’S · MENTAWAI',subtitle:'The cruiser at the end of the reef',kind:'boat',deck:1.8,camera:[12,6,21]},
 'desert-point':{title:'DESERT POINT · LOMBOK',subtitle:'The warung beneath the Bangko-Bangko headland',kind:'shop',deck:0,camera:[.5,3.4,16]},
 snapper:{title:'SNAPPER ROCKS OPEN',subtitle:'Beachside judging · back toward the rock',kind:'beach',deck:0,camera:[14,5.5,11]},
};
export function newFinishDestination(id:NewFinishId,start:Vector3,length=BREAK_CONFIG[id].length){
 if(isInitialBreak(id)){const x=length*.55,z=reefLine(id,x)+coastalShoreOffset(id,x,length)+18;return new Vector3(x,sampleReef(id,x,z,length).height,z);}
 if(id==='desert-point'){
  const x=length*.38,z=reefLine(id,x)+coastalShoreOffset(id,x,length)+30;
  return new Vector3(x,sampleReef(id,x,z,length).height,z);
 }
 if(id==='snapper'){
  const p=snapperMapToWorld(1600,366,length);
  return new Vector3(p.x,sampleReef(id,p.x,p.z,length).height,p.z);
 }
 const x=start.x+35,z=reefLine(id,x)+35;
 return new Vector3(x,FINISH_VENUES[id].deck,z);
}

/** Rotate the ceremony toward its real inland geography, not the reef itself. */
export function finishVenueYaw(id:BreakId){
 return id==='desert-point'?2.4:id==='hts'||id==='teahupoo'?Math.PI:0;
}
export function finishVenueWorldPoint(id:BreakId,target:Vector3,x:number,z:number){
 const yaw=finishVenueYaw(id),c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:target.x+x*c+z*s,z:target.z-x*s+z*c};
}
export function finishVenueShot(id:BreakId,target:Vector3){
 const axis=new Vector3(0,1,0),yaw=finishVenueYaw(id);
 return {position:new Vector3(...FINISH_VENUES[id].camera).applyAxisAngle(axis,yaw).add(target),
  focus:new Vector3(id==='desert-point'?-1.2:0,id==='desert-point'?2.8:1.7,id==='desert-point'?-4:-2).applyAxisAngle(axis,yaw).add(target)};
}
