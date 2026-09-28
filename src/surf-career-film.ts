import {CAREER_STAGES,type CultureCareer,type CareerStage} from './surf-career-progress';
import type {StoredClip,EditProject} from './clip-store';
/** Recorded with the live frame. Replay seeking never supplies scoring evidence. */
export interface CareerFrameEvidence {runId:string;stage:CareerStage;eligible:boolean;moveId:number;moveTime:number;movePoints:number}
export interface SponsorFilmReview {valid:boolean;projectId:string;stage:CareerStage;seconds:number;rides:number;message:string}
/** Repeated trims/angles of the same source time only count once. Slow motion
 * may contribute at most 2x source duration, even if export plays at 1/4 speed. */
function uniqueDuration(intervals:{a:number;b:number;weight:number}[]){const edges=[...new Set(intervals.flatMap(x=>[x.a,x.b]))].sort((a,b)=>a-b);let total=0;for(let i=1;i<edges.length;i++){const a=edges[i-1],b=edges[i],mid=(a+b)/2;total+=(b-a)*Math.max(0,...intervals.filter(x=>x.a<=mid&&x.b>=mid).map(x=>x.weight));}return total;}
export function reviewSponsorFilm(c:CultureCareer,project:EditProject|undefined,clips:readonly StoredClip[]):SponsorFilmReview {
 const stage=c.stage,contract=c.contracts[stage],result: SponsorFilmReview={valid:false,projectId:project?.id??'',stage,seconds:0,rides:0,message:''};
 const missing=(message:string)=>({...result,message});
 if(!contract)return missing('Accept your sponsor brief in Career & Kit first.');
 if(contract.delivered)return missing('This tier’s sponsor part is already delivered.');
 if(c.careerWaves>contract.dueWave)return missing('The deadline passed. Renew the brief in Career & Kit; your clips and goals are kept.');
 if(!project?.shots.length)return missing('Create an edit and add your career clips.');
 const sourceClips=new Map<string,{runId:string;events:Map<number,number>;intervals:{a:number;b:number;weight:number}[]}>();
 for(const shot of project.shots){
  const clip=clips.find(c=>c.id===shot.clipId);if(!clip||!Number.isFinite(shot.speed)||shot.speed<.25||shot.speed>2||!Number.isFinite(shot.in)||!Number.isFinite(shot.out)||shot.out<=shot.in)continue;
  // Split on eligibility/run boundaries; footage of takeoff, inspectors or other tiers adds no credit.
  for(let i=1;i<clip.frames.length;i++){
   const a=clip.frames[i-1],b=clip.frames[i],proof=a.career,next=b.career;
   if(!proof?.eligible||!next?.eligible||proof.stage!==stage||next.stage!==stage||proof.runId!==next.runId||!proof.runId||b.time-a.time>.2||b.time<=a.time)continue;
   const from=Math.max(a.time,shot.in),to=Math.min(b.time,shot.out);if(to<=from)continue;
   const key=JSON.stringify([proof.runId,clip.id]);let run=sourceClips.get(key);if(!run){run={runId:proof.runId,events:new Map(),intervals:[]};sourceClips.set(key,run);}run.intervals.push({a:from,b:to,weight:Math.min(2,1/shot.speed)});
   for(const f of [a,b]){const e=f.career!;if(e.moveId>0&&Number.isFinite(e.movePoints)&&e.movePoints>0&&Number.isFinite(e.moveTime)&&e.moveTime>=shot.in&&e.moveTime<=shot.out&&e.moveTime>=clip.frames[0].time&&e.moveTime<=clip.frames.at(-1)!.time)run.events.set(e.moveId,e.movePoints);}
  }
 }
 const runs=new Map<string,{a:number;b:number;weight:number}[]>();
 for(const clip of sourceClips.values())if([...clip.events.values()].reduce((sum,n)=>sum+n,0)>=CAREER_STAGES[stage].filmPoints)runs.set(clip.runId,[...(runs.get(clip.runId)??[]),...clip.intervals]);
 for(const intervals of runs.values()){result.rides++;result.seconds+=uniqueDuration(intervals);}
 result.seconds=Math.round(result.seconds*100)/100;result.valid=result.rides>=3&&result.seconds>=60;
 result.message=result.valid?`Ready to deliver: ${result.seconds.toFixed(1)}s from ${result.rides} scoring rides.`:`${result.seconds.toFixed(1)} / 60s usable footage · ${result.rides} / 3 rides with ${CAREER_STAGES[stage].filmPoints}+ points. Keep the scoring moment inside each trim; repeated footage counts once.`;
 return result;
}
