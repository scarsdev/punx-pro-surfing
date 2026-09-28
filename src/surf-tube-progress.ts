import type {BarrelExit} from './surf-barrel';

export const TUBE_PROGRESS_KEY='breakwater-tube-progress-v1';
export type TubeAbility='tube-drive'|'foamball-burst';
export interface TubeProgress {
 version:1;bestTime:number;totalTime:number;cleanExits:number;maxDepth:number;
 precisionStallTime:number;pumpCycles:number;abilities:TubeAbility[];
 recentExitIds:string[];byBreak:Record<string,{bestTime:number;totalTime:number;cleanExits:number}>;
}
export const newTubeProgress=():TubeProgress=>({version:1,bestTime:0,totalTime:0,cleanExits:0,maxDepth:0,precisionStallTime:0,pumpCycles:0,abilities:[],recentExitIds:[],byBreak:{}});
const finite=(n:unknown,min=0,max=Number.MAX_SAFE_INTEGER):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const identifier=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=160&&/^[\w:.-]+$/.test(value)&&!['__proto__','constructor','prototype'].includes(value);
export function barrelSkillLevel(progress:TubeProgress){return progress.abilities.includes('foamball-burst')?2:progress.abilities.includes('tube-drive')?1:0;}
/** Invalid or unavailable storage starts a playable in-memory profile. No
 * browser access occurs here or at module import. */
export function parseTubeProgress(raw:string|null|undefined):TubeProgress{
 if(!raw)return newTubeProgress();
 try{
  const p=JSON.parse(raw) as TubeProgress;
  if(p.version!==1||![p.bestTime,p.totalTime,p.cleanExits,p.precisionStallTime,p.pumpCycles].every(n=>finite(n))||!finite(p.maxDepth,0,1)||!Number.isInteger(p.cleanExits)||!Number.isInteger(p.pumpCycles)||p.bestTime>p.totalTime||!Array.isArray(p.abilities)||p.abilities.some(a=>a!=='tube-drive'&&a!=='foamball-burst')||!Array.isArray(p.recentExitIds)||p.recentExitIds.length>256||!p.recentExitIds.every(identifier)||!p.byBreak||Array.isArray(p.byBreak)||typeof p.byBreak!=='object')return newTubeProgress();
  const byBreak:TubeProgress['byBreak']={};
  for(const [id,value] of Object.entries(p.byBreak)){
   if(!identifier(id)||!value||![value.bestTime,value.totalTime,value.cleanExits].every(n=>finite(n))||!Number.isInteger(value.cleanExits)||value.bestTime>value.totalTime)return newTubeProgress();
   byBreak[id]={...value};
  }
  const abilities=[...new Set(p.abilities)];
  if(abilities.includes('foamball-burst')&&!abilities.includes('tube-drive'))return newTubeProgress();
  return {...p,abilities,recentExitIds:[...new Set(p.recentExitIds)],byBreak};
 }catch{return newTubeProgress();}
}
export function tubeAbilityUnlocks(exit:Pick<BarrelExit,'time'|'depth'|'stallTime'|'pumpCycles'>):TubeAbility[]{
 const earned:TubeAbility[]=[];
 if(exit.time>=3&&exit.pumpCycles>=1)earned.push('tube-drive');
 if(exit.time>=5&&exit.depth>=.65&&exit.stallTime>=.6&&exit.pumpCycles>=1)earned.push('foamball-burst');
 return earned;
}
/** A completed, clean exit is the commit boundary for records and abilities.
 * Wipeouts/previews never call this. Unique run IDs prevent a fresh ride's
 * encounter counter from colliding with the previous ride. */
export function recordTubeExit(current:TubeProgress,runId:string,exit:BarrelExit,breakId='free-surf'){
 const noChange=()=>({progress:current,recorded:false,newBest:false,unlocked:[] as TubeAbility[]});
 if(!identifier(runId)||!identifier(breakId)||!Number.isInteger(exit.id)||exit.id<1||!finite(exit.time,1.2,3600)||!finite(exit.depth,0,1)||!finite(exit.stallTime,0,exit.time)||!finite(exit.pumpCycles,0,Math.ceil(exit.time*4))||!Number.isInteger(exit.pumpCycles)||!finite(exit.points)||!finite(exit.exitQuality,.35,1))return noChange();
 const identity=`${runId}:${exit.id}`;if(current.recentExitIds.includes(identity))return noChange();
 const unlocked=tubeAbilityUnlocks(exit).filter(ability=>!current.abilities.includes(ability));
 const prior=current.byBreak[breakId]??{bestTime:0,totalTime:0,cleanExits:0};
 const progress:TubeProgress={...current,bestTime:Math.max(current.bestTime,exit.time),totalTime:current.totalTime+exit.time,cleanExits:current.cleanExits+1,maxDepth:Math.max(current.maxDepth,exit.depth),precisionStallTime:current.precisionStallTime+exit.stallTime,pumpCycles:current.pumpCycles+exit.pumpCycles,abilities:[...current.abilities,...unlocked],recentExitIds:[...current.recentExitIds,identity].slice(-256),byBreak:{...current.byBreak,[breakId]:{bestTime:Math.max(prior.bestTime,exit.time),totalTime:prior.totalTime+exit.time,cleanExits:prior.cleanExits+1}}};
 return {progress,recorded:true,newBest:exit.time>current.bestTime,unlocked};
}
export function readTubeProgress(storage?:Pick<Storage,'getItem'>){try{return parseTubeProgress(storage?.getItem(TUBE_PROGRESS_KEY));}catch{return newTubeProgress();}}
export function saveTubeProgress(progress:TubeProgress,storage?:Pick<Storage,'setItem'>){if(!storage)return false;try{storage.setItem(TUBE_PROGRESS_KEY,JSON.stringify(progress));return true;}catch{return false;}}
