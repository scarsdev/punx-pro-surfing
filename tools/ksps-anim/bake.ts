/**
 * Bake KSPS-derived captures onto the driver rig (`?motion=ksps`, a local study: the data never ships).
 *   node --import tsx tools/ksps-anim/bake.ts
 * Reads public/ksps-local/ksps-captures/*.json (made from the user's own Kelly Slater's Pro Surfer disc by
 * BreakwaterOPUS/research/ksps-re/tools/ksps2capture.py) and writes public/ksps-local/surfer-ksps/clips.json,
 * three.js clips named after the V4 clips they replace (BottomTurn, TopCarve, FrontsideSnapRelease...).
 * public/ksps-local/ is git-excluded; nothing under it may be committed.
 *
 * A capture is SMPL-22 joint positions in the feet frame (x toward the front foot, y up, z facing), measured in the
 * KSPS board's frame so the body leans with the board, plus either the board's tilt per frame (`rootFrom: 'board'`,
 * written to the root track, which the game turns into board tilt) or `rootFrom: 'authored'` (the V4 clip of the
 * same name keeps its own root track: STAB's board roll, KSPS's body).
 */
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import * as T from 'three';
import {loadDriver} from '../mocap/driver';
import {createRetargeter,captureLegLength,samplePose,posesToClip,type Pose} from '../mocap/retarget';
import {BOARD_OFFSET_TRACK,BOARD_SPIN_TRACK} from '../../src/surf-v4-animation';

const ROOT=new URL('../../',import.meta.url).pathname;
const IN=ROOT+'public/ksps-local/ksps-captures/',OUT=ROOT+'public/ksps-local/surfer-ksps/';
type KspsCapture={name:string;fps:number;duration:number;rootFrom:'board'|'authored';joints:number[][][];board:number[][]|null;
 /** A board flip under the rider per frame (x,y,z,w; board frame): written to BOARD_SPIN_TRACK. */
 spin?:number[][]|null;
 /** Where the flip carries the board per frame (m, board frame): written to BOARD_OFFSET_TRACK. */
 spinPos?:number[][]|null;
 /** 'authored' root: borrow this V4 clip's root track (default: the clip's own name), re-timed by [clip time, its time]. */
 rootClip?:string|null;rootWarp?:[number,number][]|null};
const warp=(points:[number,number][]|null|undefined,t:number)=>{
 if(!points?.length)return t;if(t<=points[0][0])return points[0][1];
 for(let i=1;i<points.length;i++){const [a,sa]=points[i-1],[b,sb]=points[i];if(t<=b)return sa+(sb-sa)*(t-a)/Math.max(1e-9,b-a);}
 return points[points.length-1][1];
};

const {model,clips}=await loadDriver();
const authored=(n:string)=>clips.find(c=>c.name===n);
const reference=samplePose(model,authored('Trim')!,0);
const r=createRetargeter(model,reference);
const bindRoot=r.restLocal.get('root')!.q.clone();
// The driver's leg length (as the retargeter measures it), and KSPS's stance ankles' midpoint in the capture frame
// (both feet locked to the deck: ksps2capture.py prints them as L ~(0.37, 0.10, -0.07), R ~(-0.33, 0.11, -0.07)).
model.updateMatrixWorld(true);
const wp=(n:string)=>model.getObjectByName(n)!.getWorldPosition(new T.Vector3());
const driverLeg=wp('thigh_l').distanceTo(wp('calf_l'))+wp('calf_l').distanceTo(wp('foot_l'));
const KSPS_STANCE_ANKLES=new T.Vector3(.02,.10,-.07);
const out:T.AnimationClip[]=[],report:unknown[]=[];
for(const file of readdirSync(IN).filter(f=>f.endsWith('.json')).sort()){
 const cap:KspsCapture=JSON.parse(readFileSync(IN+file,'utf8'));
 const frames=cap.joints.map(f=>f.map(v=>new T.Vector3(v[0],v[1],v[2])));
 const leg=frames.map(captureLegLength).sort((a,b)=>a-b)[Math.floor(frames.length/2)];
 const poses:Pose[]=frames.map(j=>r.solve(j,leg));
 // The retargeter stands the solved pelvis over the reference stance's ankles. KSPS moves the feet off that spot (a
 // hang ten walks them to the nose, a head stand puts them in the air, a kickflip tucks them up off the deck): carry
 // the ankles' displacement from KSPS's stance (scaled to the driver's legs) into the pelvis.
 const scale=driverLeg/Math.max(.2,leg);
 poses.forEach((pose,i)=>{
  const j=frames[i],mid=j[7].clone().add(j[8]).multiplyScalar(.5),delta=mid.sub(KSPS_STANCE_ANKLES).multiplyScalar(scale);
  if(delta.lengthSq()<1e-8)return;
  r.applyPose(pose);const pelvis=model.getObjectByName('pelvis')!,parent=pelvis.parent!;parent.updateMatrixWorld(true);
  const world=parent.localToWorld(pose.get('pelvis')!.p.clone()).add(delta);pose.get('pelvis')!.p.copy(parent.worldToLocal(world));
 });
 // The root track is the board's tilt (game: authoredBoardTilt(root, bind) = root · bind⁻¹, heading removed).
 const source=authored(cap.name),rootSource=authored(cap.rootClip??cap.name);
 let rootTrack:T.QuaternionKeyframeTrack|undefined;
 if(cap.rootFrom==='authored'&&rootSource)rootTrack=rootSource.tracks.find(t=>/(^|\.)root\.quaternion$/.test(t.name)) as T.QuaternionKeyframeTrack|undefined;
 poses.forEach((pose,i)=>{
  const root=pose.get('root');if(!root)return;
  if(cap.rootFrom==='board'&&cap.board){const b=cap.board[i];root.q.copy(new T.Quaternion(b[0],b[1],b[2],b[3]).multiply(bindRoot)).normalize();}
  else if(rootTrack){const interp=new T.QuaternionLinearInterpolant(rootTrack.times,rootTrack.values,4,new Float32Array(4)),v=interp.evaluate(Math.min(warp(cap.rootWarp,i/cap.fps),rootSource!.duration));root.q.set(v[0],v[1],v[2],v[3]).normalize();}
 });
 // A bone turning more than 45 degrees in one 60 Hz frame is the retarget's basis flipping (a foot pointing along
 // the deck normal in a rodeo or a superman), not motion: bridge it from the frames either side.
 for(const name of poses[0].keys()){
  const q=(i:number)=>poses[i].get(name)!.q;
  for(let i=1;i<poses.length;i++){
   if(q(i).angleTo(q(i-1))<=Math.PI/4)continue;
   let j=i;while(j<poses.length&&q(j).angleTo(q(i-1))>Math.PI/4&&j-i<12)j++;
   const a=q(i-1).clone(),b=j<poses.length?q(j).clone():a.clone();
   for(let k=i;k<j;k++)q(k).copy(a).slerp(b,(k-i+1)/(j-i+1));
   i=j;
  }
 }
 const c=posesToClip(cap.name,poses,cap.fps);
 if(cap.spin){const times=cap.spin.map((_,i)=>i/cap.fps),values:number[]=[];let prev:T.Quaternion|undefined;
  for(const v of cap.spin){const q=new T.Quaternion(v[0],v[1],v[2],v[3]);if(prev&&prev.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w);values.push(q.x,q.y,q.z,q.w);prev=q;}
  c.tracks.push(new T.QuaternionKeyframeTrack(BOARD_SPIN_TRACK,times,values));
  if(cap.spinPos)c.tracks.push(new T.VectorKeyframeTrack(BOARD_OFFSET_TRACK,times,cap.spinPos.flat()));}
 out.push(c);
 let maxStep=0,worst='';for(let i=1;i<poses.length;i++)for(const [k,v] of poses[i]){const a=v.q.angleTo(poses[i-1].get(k)!.q);if(a>maxStep){maxStep=a;worst=`${k} @${i}`;}}
 const tilt=poses.map(p=>2*Math.acos(Math.min(1,Math.abs(p.get('root')!.q.clone().multiply(bindRoot.clone().invert()).w)))*180/Math.PI);
 report.push({name:cap.name,frames:poses.length,duration:+c.duration.toFixed(3),captureLegMetres:+leg.toFixed(3),rootFrom:cap.rootFrom,
  maxBoardTiltDeg:+Math.max(...tilt).toFixed(1),boardSpin:!!cap.spin,maxPerFrameRotationDeg:+(maxStep*180/Math.PI).toFixed(1),worstStep:worst,replaces:source?'V4 clip':'move clip'});
}
mkdirSync(OUT,{recursive:true});
// (Five decimals is well under a millimetre and a hundredth of a degree, and roughly halves the file to load.)
writeFileSync(OUT+'clips.json',JSON.stringify({clips:out.map(c=>T.AnimationClip.toJSON(c))},(_,v)=>typeof v==='number'?Math.round(v*1e5)/1e5:v));
writeFileSync(OUT+'report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
