import {heatWinner,nextPlayerMatch,readCareer,saveFinishedCareerHeat,writeCareer,type CareerCircuit,type CareerStorage} from './tour-career';
import {restoreSurfHeat,type HeatState} from './surf-heat';
import type {SurferId} from './surf-roster';

/**
 * A lost PRO TOUR heat while its continue is being answered (hueys.ts). The loss is not written into the draw until
 * the player gives up; a HUEY re-surfs the heat instead. So the answer can't be dodged by leaving the page, the lost
 * heat waits here, and whichever page loads next (the stage or the tour's menus) settles it as given up.
 */
export const PENDING_HEAT_KEY='punx-huey-pending-heat';
export interface PendingHeat {heat:HeatState;eventId:string;matchId:string;circuit:CareerCircuit;surferId:SurferId}
type Store=CareerStorage&Partial<Pick<Storage,'removeItem'>>;

/** A finished heat the player lost outright (a tie is replayed by the draw's own rule, and costs nothing). */
export function heatLost(heat:HeatState,player:SurferId){const winner=heat.finished?heatWinner(heat):undefined;return !!winner&&winner!==player;}
export function holdLostHeat(storage:Store|undefined,p:PendingHeat){try{storage?.setItem(PENDING_HEAT_KEY,JSON.stringify(p));return !!storage;}catch{return false;}}
export function pendingHeat(storage:Pick<Storage,'getItem'>|undefined):PendingHeat|undefined{
 try{
  const raw=JSON.parse(storage?.getItem(PENDING_HEAT_KEY)??'null') as PendingHeat|null,heat=raw&&restoreSurfHeat(JSON.stringify(raw.heat));
  return raw&&heat&&typeof raw.eventId==='string'&&typeof raw.matchId==='string'?{...raw,heat}:undefined;
 }catch{return undefined;}
}
const clear=(storage:Store|undefined)=>{try{if(storage?.removeItem)storage.removeItem(PENDING_HEAT_KEY);else storage?.setItem(PENDING_HEAT_KEY,'null');}catch{/* nothing held */}};
/** Given up (or left unanswered): the loss goes into the draw as any lost heat does. */
export function settleLostHeat(storage:Store|undefined){
 const p=pendingHeat(storage);clear(storage);
 return p?saveFinishedCareerHeat(storage,p.heat,p.eventId,p.matchId,p.circuit):'ignored' as const;
}
/** A HUEY spent: the lost heat is dropped and the match is surfed again, as a new heat (its own seed, like a tied
 * heat's replay). False when the match is no longer the player's next. */
export function resurfLostHeat(storage:Store|undefined){
 const p=pendingHeat(storage);if(!p)return false;
 const {career,status}=readCareer(storage,p.surferId,p.circuit),event=career.events.find(e=>e.id===p.eventId),match=event&&nextPlayerMatch(event,p.surferId);
 if(status!=='ready'||!match||match.id!==p.matchId)return false;
 match.attempt++;if(!writeCareer(storage,career))return false;
 clear(storage);return true;
}
