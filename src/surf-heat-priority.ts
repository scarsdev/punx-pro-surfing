/** Local heat priority. Returning riders rejoin in recovery order; exhausted
 * surfers leave the queue so another surfer always gets the next choice. */
export interface HeatPriority {queue:string[];riding:Record<string,{waveId:string;returnAt:number;recorded?:boolean}>;claims:Record<string,string>;missed:string[];attempts:Record<string,number>;limit:number}
export const createHeatPriority=(ids:readonly string[],limit=10):HeatPriority=>({queue:[...new Set(ids)],riding:{},claims:{},missed:[],attempts:{},limit});
const exhausted=(p:HeatPriority,id:string)=>(p.attempts[id]??0)>=p.limit;
export function advancePriority(p:HeatPriority,time:number){
 if(!Number.isFinite(time))return;
 p.queue=p.queue.filter(id=>!exhausted(p,id));
 const returned=Object.entries(p.riding).filter(([,ride])=>time>=ride.returnAt).sort((a,b)=>a[1].returnAt-b[1].returnAt||a[0].localeCompare(b[0]));
 for(const [id] of returned){delete p.riding[id];if(!exhausted(p,id)&&!p.queue.includes(id))p.queue.push(id);}
}
/** The one reason that still lets a surfer go: someone else has priority. Going anyway is a drop-in (interferePriority). */
export const NO_PRIORITY='Higher-priority surfer has first choice';
export function priorityReason(p:HeatPriority,id:string){if(exhausted(p,id))return 'Wave limit reached';if(p.riding[id])return 'Return to the lineup first';if(p.queue[0]!==id)return NO_PRIORITY;return '';}
export function claimPriority(p:HeatPriority,id:string,waveId:string,returnAt:number){
 if(!waveId||['__proto__','constructor','prototype'].includes(waveId)||!Number.isFinite(returnAt)||returnAt<0)return false;
 if(Object.hasOwn(p.claims,waveId))return p.claims[waveId]===id;
 if(priorityReason(p,id))return false;
 p.claims[waveId]=id;p.queue=p.queue.filter(x=>x!==id);p.riding[id]={waveId,returnAt};p.attempts[id]=(p.attempts[id]??0)+1;return true;
}
/** Going without priority (user's v1 scope: "drop-ins follow priority rules"): the wave is still his to ride and record,
 * and he goes to the back, but it is an interference (surf-heat.ts addInterference). Never past the wave limit, nor
 * before he is back in the lineup. */
export function interferePriority(p:HeatPriority,id:string,waveId:string,returnAt:number){
 if(!waveId||['__proto__','constructor','prototype'].includes(waveId)||!Number.isFinite(returnAt)||returnAt<0)return false;
 if(Object.hasOwn(p.claims,waveId))return p.claims[waveId]===id;
 const reason=priorityReason(p,id);if(reason&&reason!==NO_PRIORITY)return false;
 p.claims[waveId]=id;p.queue=p.queue.filter(x=>x!==id);p.riding[id]={waveId,returnAt};p.attempts[id]=(p.attempts[id]??0)+1;return true;
}
export function releasePriority(p:HeatPriority,id:string,time:number){if(p.riding[id]&&Number.isFinite(time))p.riding[id].returnAt=time+3;}
export function passPriority(p:HeatPriority,id:string){if(p.queue[0]!==id||p.queue.length<2)return false;p.queue.push(p.queue.shift()!);return true;}
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const validWaveId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=160&&!['__proto__','constructor','prototype'].includes(id);
export function restorePriority(raw:unknown,ids:readonly string[]):HeatPriority|undefined{
 try{
  if(!record(raw))return;const p=raw as unknown as HeatPriority;
  if(!Array.isArray(p.queue)||new Set(p.queue).size!==p.queue.length||p.queue.some(id=>!ids.includes(id))||!record(p.riding)||!record(p.claims)||!record(p.attempts)||!Array.isArray(p.missed)||p.limit!==10)return;
  if(Object.entries(p.attempts).some(([id,n])=>!ids.includes(id)||!Number.isInteger(n)||n<0||n>10))return;
  if(Object.entries(p.claims).some(([wave,id])=>!validWaveId(wave)||typeof id!=='string'||!ids.includes(id)))return;
  if(p.missed.some(id=>!validWaveId(id)||Object.hasOwn(p.claims,id))||new Set(p.missed).size!==p.missed.length)return;
  if(ids.some(id=>Object.values(p.claims).filter(owner=>owner===id).length!==(p.attempts[id]??0)))return;
  if(Object.entries(p.riding).some(([id,r])=>!ids.includes(id)||p.queue.includes(id)||!record(r)||!Number.isFinite(r.returnAt)||r.returnAt<0||!validWaveId(r.waveId)||p.claims[r.waveId]!==id||r.recorded!==undefined&&typeof r.recorded!=='boolean'))return;
  if(p.queue.some(id=>exhausted(p,id)))return;
  if(ids.some(id=>!p.queue.includes(id)&&!Object.hasOwn(p.riding,id)&&!exhausted(p,id)))return;
  return JSON.parse(JSON.stringify(p));
 }catch{return;}
}
