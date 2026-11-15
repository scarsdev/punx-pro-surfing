/**
 * Bake STAB's own trick key poses onto the driver rig.
 *   python3 tools/stab-tricks/tricks.py && node --import tsx tools/stab-tricks/bake.ts
 * Reads tools/stab-tricks/_captures/*.json (pose.py) and writes public/assets/surfer-tricks/clips.json, three.js clips
 * named after the trick slots they fill (AirTrick_<id>, FaceTrick_<id>), which the game always loads (TRICK_CLIPS_URL).
 * The body is kept at 30 keys a second and a bone that holds still keeps two keys, so the pack stays small to load.
 *
 * A capture is SMPL-22 joint positions in the board frame (x toward the front foot, y up, z facing; the stance
 * ankles at (±0.38, 0.08, 0)), the board's tilt per frame (the root track, which the game turns into board tilt),
 * and, when the board flips or a foot leaves it, a board track (BOARD_SPIN_TRACK / BOARD_OFFSET_TRACK), which also
 * frees the feet from the deck.
 */
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import * as T from 'three';
import {loadDriver} from '../mocap/driver';
import {createRetargeter,captureLegLength,samplePose,posesToClip,smoothJoints,type Pose} from '../mocap/retarget';
import {BOARD_OFFSET_TRACK,BOARD_SPIN_TRACK} from '../../src/surf-v4-animation';

const ROOT=new URL('../../',import.meta.url).pathname;
const IN=ROOT+'tools/stab-tricks/_captures/',OUT=ROOT+'public/assets/surfer-tricks/';
type Capture={name:string;fps:number;duration:number;joints:number[][][];board:number[][];spin?:number[][];spinPos?:number[][]};

const {model,clips}=await loadDriver();
const reference=samplePose(model,clips.find(c=>c.name==='Trim')!,0);
const r=createRetargeter(model,reference);
const bindRoot=r.restLocal.get('root')!.q.clone();
model.updateMatrixWorld(true);
const wp=(n:string)=>model.getObjectByName(n)!.getWorldPosition(new T.Vector3());
const driverLeg=wp('thigh_l').distanceTo(wp('calf_l'))+wp('calf_l').distanceTo(wp('foot_l'));
// pose.py's stance: the ankles' midpoint with both feet on the deck.
const STANCE=new T.Vector3(0,.08,0);
const out:T.AnimationClip[]=[],report:unknown[]=[];
for(const file of readdirSync(IN).filter(f=>f.endsWith('.json')).sort()){
 const cap:Capture=JSON.parse(readFileSync(IN+file,'utf8'));
 // (A light temporal smoothing takes the last single-frame kinks out of the key-pose solve.)
 const frames=smoothJoints(cap.joints.map(f=>f.map(v=>new T.Vector3(v[0],v[1],v[2]))),1);
 const leg=frames.map(captureLegLength).sort((a,b)=>a-b)[Math.floor(frames.length/2)];
 const poses:Pose[]=frames.map(j=>r.solve(j,leg));
 // The retargeter places the pelvis from the ankles' midpoint as if they stood at the stance: a foot off the deck
 // (a nac nac's, a heelflip's) moves that midpoint, so carry its displacement into the pelvis.
 const scale=driverLeg/Math.max(.2,leg);
 poses.forEach((pose,i)=>{
  const j=frames[i],delta=j[7].clone().add(j[8]).multiplyScalar(.5).sub(STANCE).multiplyScalar(scale);
  if(delta.lengthSq()<1e-8)return;
  r.applyPose(pose);const pelvis=model.getObjectByName('pelvis')!,parent=pelvis.parent!;parent.updateMatrixWorld(true);
  const world=parent.localToWorld(pose.get('pelvis')!.p.clone()).add(delta);pose.get('pelvis')!.p.copy(parent.worldToLocal(world));
 });
 // The root track is the board's tilt (game: authoredBoardTilt(root, bind) = root · bind⁻¹, heading removed).
 poses.forEach((pose,i)=>{const root=pose.get('root');if(!root)return;const b=cap.board[i];root.q.copy(new T.Quaternion(b[0],b[1],b[2],b[3]).multiply(bindRoot)).normalize();});
 if(process.env.DEBUG_BONE&&cap.name===process.env.DEBUG_CLIP){const bn=process.env.DEBUG_BONE;console.log('raw',poses.map((p,i)=>i?(p.get(bn)!.q.angleTo(poses[i-1].get(bn)!.q)*180/Math.PI).toFixed(0):'0').join(' '));}
 // A bone turning more than 45 degrees in one 60 Hz frame is the retarget's basis flipping, not motion: bridge it
 // from the frames either side (as tools/ksps-anim/bake.ts does).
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
 if(process.env.DEBUG_BONE&&cap.name===process.env.DEBUG_CLIP){const bn=process.env.DEBUG_BONE;console.log(bn,poses.map((p,i)=>i?(p.get(bn)!.q.angleTo(poses[i-1].get(bn)!.q)*180/Math.PI).toFixed(0):'0').join(' '));}
 const c=posesToClip(cap.name,poses,cap.fps,30);
 // A bone that never moves (the fingers, every bone's length) needs only its two ends.
 c.tracks=c.tracks.map(track=>{const size=track.getValueSize(),v=track.values;let still=true;
  for(let i=size;i<v.length&&still;i++)if(Math.abs(v[i]-v[i%size])>2e-4)still=false;
  return still?new (track.constructor as typeof T.KeyframeTrack)(track.name,[0,c.duration],[...v.slice(0,size),...v.slice(0,size)]):track;});
 if(cap.spin){const times=cap.spin.map((_,i)=>i/cap.fps),values:number[]=[];let prev:T.Quaternion|undefined;
  for(const v of cap.spin){const q=new T.Quaternion(v[0],v[1],v[2],v[3]);if(prev&&prev.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w);values.push(q.x,q.y,q.z,q.w);prev=q;}
  c.tracks.push(new T.QuaternionKeyframeTrack(BOARD_SPIN_TRACK,times,values));
  if(cap.spinPos)c.tracks.push(new T.VectorKeyframeTrack(BOARD_OFFSET_TRACK,times,cap.spinPos.flat()));}
 out.push(c);
 let maxStep=0,worst='';for(let i=1;i<poses.length;i++)for(const [k,v] of poses[i]){const a=v.q.angleTo(poses[i-1].get(k)!.q);if(a>maxStep){maxStep=a;worst=`${k} @${i}`;}}
 report.push({name:cap.name,frames:poses.length,duration:+c.duration.toFixed(3),boardTrack:!!cap.spin,maxPerFrameRotationDeg:+(maxStep*180/Math.PI).toFixed(1),worstStep:worst});
}
mkdirSync(OUT,{recursive:true});
writeFileSync(OUT+'clips.json',JSON.stringify({clips:out.map(c=>T.AnimationClip.toJSON(c))},(_,v)=>typeof v==='number'?Math.round(v*1e5)/1e5:v));
writeFileSync(OUT+'report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
