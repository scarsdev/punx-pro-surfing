/**
 * Bake captured motion onto the driver rig.
 *   node --import tsx tools/mocap/bake.ts <capture.json> <out-dir> <segments.json>
 * segments.json: [{"name":"Trim","start":0,"end":90,"mirror":false,"loop":true}]
 * ("levelFeet":true removes board pitch — use for carves on a steep face)
 * (start/end are capture frame indices). Writes <out-dir>/clips.json (three.js
 * AnimationClip JSON) and <out-dir>/report.json.
 * A capture may carry "openHands": [[left,right],...] per frame (0-1): the hand
 * and fingers ease from the reference pose toward the rig's open bind pose
 * (straight wrist, flat open palm), e.g. a palm laid on the water.
 * "palms": [{r:{w,dir,normal}},...] per frame sets a hand's world frame (fingers
 * direction, palm normal; feet frame), e.g. a palm flat on the water.
 * "look": [[joint,w],...] per frame turns the face toward that SMPL joint (weight
 * 0-1), e.g. the foot a rider watches through a turn (not on mirrored segments).
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import * as T from 'three';
import {loadDriver} from './driver';
import {createRetargeter,loadCapture,smoothJoints,toFeetFrame,mirrorFrames,captureLegLength,samplePose,posesToClip,type Pose} from './retarget';

const [capturePath,outDir,segmentsPath]=process.argv.slice(2);
const capture=JSON.parse(readFileSync(capturePath,'utf8'));
const segments:{name:string;start:number;end:number;mirror?:boolean;loop?:boolean;levelFeet?:boolean;reference?:string}[]=JSON.parse(readFileSync(segmentsPath,'utf8'));
const {model,clips}=await loadDriver();
const clip=(n:string)=>clips.find(c=>c.name===n)!;
const smoothed=smoothJoints(loadCapture(capture),1.2),gravityFeet=toFeetFrame(smoothed),levelFeet=toFeetFrame(smoothed,4,true);
mkdirSync(outDir,{recursive:true});
const out:T.AnimationClip[]=[],report:any[]=[];
for(const seg of segments){
 const reference=samplePose(model,clip(seg.reference??'Trim'),0);
 const r=createRetargeter(model,reference);
 let frames=(seg.levelFeet?levelFeet:gravityFeet).slice(seg.start,seg.end+1);if(seg.mirror)frames=mirrorFrames(frames);
 const leg=frames.map(captureLegLength).sort((a,b)=>a-b)[Math.floor(frames.length/2)];
 const palmFrames:any[]|undefined=capture.palms?.slice(seg.start,seg.end+1);
 const V=(a:number[])=>new T.Vector3(...a);
 const lookFrames:[number,number][]|undefined=capture.look?.slice(seg.start,seg.end+1);
 let poses:Pose[]=frames.map((j,i)=>{const p=palmFrames?.[i],l=lookFrames?.[i],look=l&&!seg.mirror?{joint:l[0],w:l[1]}:undefined;
  if(!p||seg.mirror)return r.solve(j,leg,undefined,look);
  return r.solve(j,leg,Object.fromEntries(Object.entries(p).map(([k,v]:[string,any])=>[k,{w:v.w,dir:V(v.dir),normal:V(v.normal)}])),look);});
 const open:[number,number][]|undefined=capture.openHands?.slice(seg.start,seg.end+1);
 if(open)poses.forEach((pose,i)=>{
  const [l,rr]=seg.mirror?[open[i][1],open[i][0]]:open[i];
  for(const [name,v] of pose){const m=/^(hand|index|middle|ring|pinky|thumb)(_\d\d)?(_leaf)?_(l|r)$/.exec(name);if(!m)continue;
   const w=m[4]==='l'?l:rr;if(m[1]==='hand'&&palmFrames?.[i]?.[m[4]]&&!seg.mirror)continue; // a palm frame owns the wrist
   if(w>0)v.q.slerp(r.restLocal.get(name)!.q,w);}
 });
 if(seg.loop&&poses.length>8){
  // Cross-fade the last 0.25 s into the first frame so the clip loops without a pop.
  const n=Math.min(Math.round(capture.fps*.25),Math.floor(poses.length/3));
  for(let i=0;i<n;i++){const w=T.MathUtils.smoothstep((i+1)/n,0,1),dst=poses[poses.length-n+i],src=poses[0];
   for(const [k,v] of dst){const s=src.get(k)!;v.p.lerp(s.p,w);v.q.slerp(s.q,w);}}
 }
 const c=posesToClip(seg.name,poses,capture.fps);out.push(c);
 let maxStep=0,worst='';for(let i=1;i<poses.length;i++)for(const [k,v] of poses[i]){const a=v.q.angleTo(poses[i-1].get(k)!.q);if(a>maxStep){maxStep=a;worst=`${k} @${i}`;}}
 report.push({name:seg.name,frames:poses.length,duration:+c.duration.toFixed(3),captureLegMetres:+leg.toFixed(3),maxPerFrameRotationDeg:+(maxStep*180/Math.PI).toFixed(1),worstStep:worst,mirror:!!seg.mirror,levelFeet:!!seg.levelFeet});
}
writeFileSync(outDir+'/clips.json',JSON.stringify({clips:out.map(c=>T.AnimationClip.toJSON(c))}));
writeFileSync(outDir+'/report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
