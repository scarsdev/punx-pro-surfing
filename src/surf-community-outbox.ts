import type {HeatWaveSubmission,TubeSubmission} from './surf-community-types';
export type CommunityPending={id:string;kind:'tube';payload:TubeSubmission}|{id:string;kind:'heat';heatId:string;payload:HeatWaveSubmission};
type HeatAttempt=Extract<CommunityPending,{kind:'heat'}>;
const KEY='breakwater-community-outbox-v1',ATTEMPT_KEY='breakwater-community-attempt-v1';
/** Stable identities survive retries. An interrupted attempt is a zero, even
 * when the player reloads, leaves a heat, or changes the current forecast. */
export function createCommunityOutbox(store?:Pick<Storage,'getItem'|'setItem'>){
 let items:CommunityPending[]=[],attempt:HeatAttempt|undefined;
 const valid=(x:any)=>x&&typeof x.id==='string'&&(x.kind==='tube'||x.kind==='heat'&&typeof x.heatId==='string')&&x.payload&&x.payload.submissionId===x.id;
 try{const raw=JSON.parse(store?.getItem(KEY)??'[]');if(Array.isArray(raw))items=raw.filter(valid).slice(-100);const active=JSON.parse(store?.getItem(ATTEMPT_KEY)??'null');if(valid(active)&&active.kind==='heat')attempt=active;}catch{}
 let busy=false;const save=()=>{try{store?.setItem(KEY,JSON.stringify(items));store?.setItem(ATTEMPT_KEY,JSON.stringify(attempt??null));}catch{/* Retain the in-memory outbox. */}};
 function add(item:CommunityPending){if(items.some(x=>x.id===item.id))return false;if(items.length>=100)throw Error('Community outbox is full; reconnect before submitting more scores.');items.push(structuredClone(item));save();return true;}
 function settleAttempt(score=0,tubeSeconds=0){if(!attempt)return;const result={...attempt,payload:{...attempt.payload,score,tubeSeconds}};add(result);attempt=undefined;save();}
 // A closed tab cannot leave an uncounted attempt available for another try.
 if(attempt){try{settleAttempt();}catch{/* Keep the reservation until space becomes available. */}}
 return {get items(){return items as readonly CommunityPending[];},get attempt(){return attempt;},add,settleAttempt,
  beginAttempt(item:HeatAttempt){settleAttempt();if(items.length>=100)throw Error('Community outbox is full; reconnect before starting another heat wave.');attempt=structuredClone(item);save();},
  async flush(send:(item:CommunityPending)=>Promise<void>){if(busy)return;busy=true;try{let failure:unknown;for(const item of [...items]){try{await send(item);items=items.filter(x=>x.id!==item.id);save();}catch(error){failure??=error;}}if(failure)throw failure;}finally{busy=false;}}
 };
}
