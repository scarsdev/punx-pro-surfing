import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {breakDistance,oceanSwell,peelPosition,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,type TravellingWaveColumn,type WaveSettings} from './wave';
import {breakPosition} from './break-profile';
import {pocketArrivalTime} from './ride-geography';

/**
 * The pack on a big wall (user, Oct 2026: "add ... other surfers on the wall", after Waimea's crowded set
 * photos). Before the set, surfers sit in the lineup down the line from the peak. As the wall reaches them some
 * scratch up its face and over the top; the catchers among them take off once it stands ahead of the curl
 * and ride down the line, high and low on the face, until the curl runs them down or they pull out over the
 * back. Visual only, on the ridden wave: they never touch the player and keep clear of them.
 *
 * Wave-local metres (x along the crest, +z shoreward), drawn in the mirrored wave group. One wave column
 * per surfer per frame (~20 µs each), six draws (five instanced, one for the riders' wakes).
 */
export const WAVE_CROWD:Readonly<Partial<Record<string,{surfers:number;catchers:number;from:number;to:number}>>>={
 // From just down the line of the peak to the bay's middle (m along the line from the takeoff).
 waimea:{surfers:22,catchers:12,from:-30,to:250},
};
/** Up the face for a takeoff (u: a standing wall's upper face, ~4 m up a 7.7 m wall; its crest u .28-.48 is one
 * point, so the takeoff is caught as the surfer crosses it between frames), how far ahead of the curl (m) the
 * wall stands to be caught, how long a ride lasts (s), and the clear space kept around the player (m). */
export const CROWD_RIDE={takeoff:.22,ahead:[-110,-6] as const,rideFor:[9,18] as const,clear:14};

type Mode='wait'|'ride'|'gone';
interface Surfer {
 x:number;z0:number;catcher:boolean;phase:number;skin:number;suit:number;board:number;
 mode:Mode;a:number;u:number;start:number;rideFor:number;from:number;
 px:number;py:number;pz:number;seen:boolean;
 /** The board's wake on the face: (x, y, z, normal xyz, time, the wave's travel then) per point, newest last. */
 wake:number[][];
}
/** A rider's wake: points this often (s), kept this long (s), this wide (m). It rides the face with the wave
 * (moved shoreward as far as the wave has travelled since), so it stays drawn on the wall. */
export const CROWD_WAKE={every:.07,life:1.3,width:.3};
const SKIN=[0x8a5a3c,0xc79a76,0x5b3a26,0xe0b294,0x7a4a2e,0xa8724f];
const SUIT=[0x141414,0x1b1d22,0xffd21f,0xd93a6a,0x2b6fd6,0xf2f2f2,0x1f9d55,0xff7a1a,0x101820];
const BOARD=[0xf3efe6,0xffd23a,0x37c45b,0xe8e2d0,0xff5a3a,0xffe9a8,0xf7f7f2,0x3aa0ff];

/** A big-wave gun about 2.9 m long, deck up (+y), nose forward (+z). */
function boardGeometry(){
 const N=16,pos:number[]=[],idx:number[]=[];
 for(let k=0;k<=N;k++){const f=k/N,z=-1.45+2.9*f,w=Math.max(.05,.27*Math.pow(Math.sin(Math.PI*Math.pow(f,.82)),.75));
  pos.push(0,.045,z,-w,0,z,w,0,z,0,-.035,z);}
 for(let k=0;k<N;k++){const a=k*4,b=a+4;idx.push(a,b,a+1,a+1,b,b+1,a,a+2,b,a+2,b+2,b,a+3,a+1,b+3,a+1,b+1,b+3,a+3,b+3,a+2,a+2,b+3,b+2);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
/** A limb or torso between two points, coloured (white = takes the instance's colour, dark = shorts). */
function capsule(from:number[],to:number[],r:number,shade=1){
 const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),d=b.clone().sub(a),g=new THREE.CapsuleGeometry(r,Math.max(.01,d.length()),3,8);
 g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
 const n=g.attributes.position.count,c=new Float32Array(n*3).fill(shade);g.setAttribute('color',new THREE.BufferAttribute(c,3));
 g.deleteAttribute('uv');return g;
}
function sphere(at:number[],r:number,shade=1){const g=new THREE.SphereGeometry(r,10,8);g.translate(at[0],at[1],at[2]);const n=g.attributes.position.count;g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3).fill(shade),3));g.deleteAttribute('uv');return g;}
/** A pose on the board's deck: `skin` (limbs, head, dark shorts) and `suit` (the vest), facing +x (the rail). */
function pose(kind:'ride'|'paddle'){
 const shorts=.07;
 if(kind==='ride'){
  // A big-wave crouch: knees bent toward the face, the front arm leading down the line, the back arm out.
  const hip=[.06,.82,-.14],chest=[.2,1.26,-.06];
  return {skin:mergeGeometries([
   capsule([0,.06,-.48],[.2,.46,-.42],.08),capsule([.2,.46,-.42],hip,.1,shorts),
   capsule([0,.06,.2],[.24,.48,.18],.08),capsule([.24,.48,.18],[.1,.8,-.04],.1,shorts),
   sphere([.27,1.48,-.03],.11),
   capsule([.18,1.2,.1],[.24,1.04,.42],.058),capsule([.24,1.04,.42],[.22,.96,.72],.05),
   capsule([.16,1.2,-.24],[.32,1.04,-.44],.058),capsule([.32,1.04,-.44],[.46,.9,-.58],.05),
  ])!,suit:mergeGeometries([capsule(hip,chest,.17)])!};
 }
 // Prone, head up, arms reaching into the water either side.
 const hip=[0,.17,-.42],chest=[0,.22,.26];
 return {skin:mergeGeometries([
  capsule(hip,[.1,.12,-1.15],.085,shorts),capsule([-.02,.15,-.48],[-.12,.12,-1.17],.085,shorts),
  sphere([0,.4,.58],.11),
  capsule([.2,.24,.36],[.34,-.05,.62],.058),capsule([-.2,.24,.36],[-.3,-.02,.1],.058),
 ])!,suit:mergeGeometries([capsule(hip,chest,.15)])!};
}

export function createWaveCrowd(){
 const root=new THREE.Group();root.name='Wall crowd · the pack on a big wall';root.visible=false;
 const max=Math.max(...Object.values(WAVE_CROWD).map(c=>c!.surfers));
 const bodyMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62});
 const boardMaterial=new THREE.MeshStandardMaterial({roughness:.34});
 const make=(g:THREE.BufferGeometry,m:THREE.Material,name:string)=>{const mesh=new THREE.InstancedMesh(g,m,max);mesh.name=name;mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,new THREE.Color());root.add(mesh);return mesh;};
 const ride=pose('ride'),paddle=pose('paddle');
 const boards=make(boardGeometry(),boardMaterial,'Wall crowd boards');
 const rideSkin=make(ride.skin,bodyMaterial,'Wall crowd riders'),rideSuit=make(ride.suit,bodyMaterial,'Wall crowd riders · vests');
 const padSkin=make(paddle.skin,bodyMaterial,'Wall crowd paddlers'),padSuit=make(paddle.suit,bodyMaterial,'Wall crowd paddlers · vests');
 // Wakes: one ribbon per rider, white, fading along its length.
 const wakePoints=Math.ceil(CROWD_WAKE.life/CROWD_WAKE.every)+1,wakeGeometry=new THREE.BufferGeometry();
 const wakePos=new Float32Array(max*wakePoints*2*3),wakeColor=new Float32Array(max*wakePoints*2*4).fill(1),wakeIndex:number[]=[];
 for(let r=0;r<max;r++)for(let k=0;k<wakePoints-1;k++){const a=(r*wakePoints+k)*2;wakeIndex.push(a,a+2,a+1,a+1,a+2,a+3);}
 wakeGeometry.setAttribute('position',new THREE.BufferAttribute(wakePos,3).setUsage(THREE.DynamicDrawUsage));
 wakeGeometry.setAttribute('color',new THREE.BufferAttribute(wakeColor,4).setUsage(THREE.DynamicDrawUsage));
 wakeGeometry.setIndex(wakeIndex);
 const wakes=new THREE.Mesh(wakeGeometry,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,color:0xf4f7f8}));
 wakes.name='Wall crowd wakes';wakes.frustumCulled=false;wakes.renderOrder=2;root.add(wakes);
 const W=new THREE.Vector3(),D=new THREE.Vector3();
 let surfers:Surfer[]=[],key='',lastTime=-Infinity,waves=0;
 const m=new THREE.Matrix4(),R=new THREE.Vector3(),N=new THREE.Vector3(),F=new THREE.Vector3(),P=new THREE.Vector3(),U=new THREE.Vector3(0,1,0),B=new THREE.Vector3(),colour=new THREE.Color();
 const tx=new THREE.Vector3(),tu=new THREE.Vector3();

 function spawn(s:WaveSettings){
  const c=WAVE_CROWD[s.profile!.id]!,p=s.profile!,peak=breakPosition(p,p.start),travel=s.waveSpeed/3.6;
  let seed=(p.seed*7919+waves*104729)>>>0;const rng=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
  surfers=Array.from({length:c.surfers},(_,i)=>{
   const x=peak+c.from+(c.to-c.from)*(i+rng()*.8)/c.surfers;
   // Waiting seaward of where the wave breaks at x (the crest's z when the curl arrives there).
   const breakZ=-48+travel*pocketArrivalTime(p,x,s);
   return {x,z0:breakZ-6-rng()*38,catcher:false,phase:rng()*6.283,skin:SKIN[Math.floor(rng()*SKIN.length)],suit:SUIT[Math.floor(rng()*SUIT.length)],board:BOARD[Math.floor(rng()*BOARD.length)],
    mode:'wait' as Mode,a:0,u:0,start:0,rideFor:CROWD_RIDE.rideFor[0]+rng()*(CROWD_RIDE.rideFor[1]-CROWD_RIDE.rideFor[0]),from:0,px:0,py:0,pz:0,seen:false,wake:[]};
  });
  // The catchers: spread down the line, not all at the front of the pack, and sitting further out (deeper),
  // where the wall reaches them standing well ahead of the curl.
  for(let i=0;i<c.catchers;i++){const f=surfers[Math.floor((i+.5)/c.catchers*surfers.length)];f.catcher=true;f.z0-=22+rng()*14;}
 }
 /** Where a surfer sitting at (x, z) is on the wave now: u on the profile (0 front foot - 3/7 crest - 1 back foot)
  * and the column, or u -1 on the flat sea in front, 2 behind. */
 function locate(x:number,z:number,time:number,s:WaveSettings,state:ReturnType<typeof waveLifecycle>){
  const column=travellingWaveColumn(x,time,s,state),front=sampleTravellingWaveAt(column,0)[2],back=sampleTravellingWaveAt(column,1)[2];
  if(z>=front)return {u:-1,column};if(z<=back)return {u:2,column};
  let lo=0,hi=1;for(let k=0;k<14;k++){const mid=(lo+hi)/2;if(sampleTravellingWaveAt(column,mid)[2]>z)lo=mid;else hi=mid;}
  return {u:(lo+hi)/2,column};
 }
 /** The surface frame at u on a column: position P, outward normal N, along-the-line tangent and up-the-face tangent. */
 function frame(u:number,column:TravellingWaveColumn){
  const q=sampleTravellingWaveAt(column,u);P.set(q[0],q[1],q[2]);
  const a=sampleTravellingWaveAt(column,Math.max(0,u-.012)),b=sampleTravellingWaveAt(column,Math.min(1,u+.012));tu.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  // (Along the line: straight down the crest. A second column for its true bend cost as much again, for
  // figures a couple of metres long.)
  tx.set(1,0,0);
  N.crossVectors(tx,tu);if(N.lengthSq()<1e-8)N.set(0,1,0);N.normalize();
  return column;
 }
 function place(mesh:THREE.InstancedMesh,i:number,color:number){mesh.setMatrixAt(i,m);mesh.setColorAt(i,colour.setHex(color));}

 return {root,
  get surfers(){return surfers;},
  /** Each frame with the ridden wave's settings and clock; `player` is the rider's spot (wave-local x, u) while
   * riding. Hidden where the break has no crowd (WAVE_CROWD) or `show` is off. */
  update(s:WaveSettings,time:number,player:{x:number;u:number}|undefined,show:boolean){
   const c=s.profile&&!s.secret?WAVE_CROWD[s.profile.id]:undefined;
   root.visible=!!c&&show;if(!c||!show)return;
   const k=`${s.profile!.id}:${s.profile!.seed}:${s.height}:${s.speed}:${s.waveSpeed}`;
   if(k!==key||time<lastTime-1){if(time<lastTime-1)waves++;key=k;spawn(s);}
   const dt=Math.min(.1,Math.max(0,time-lastTime));lastTime=time;
   const state=waveLifecycle(time,s),pocket=peelPosition(state.peelTime,s),travel=s.waveSpeed/3.6;
   let nb=0,nr=0,np=0,nw=0;for(let i=3;i<wakeColor.length;i+=4)wakeColor[i]=0;
   for(const f of surfers){
    if(f.mode==='gone')continue;
    let column:TravellingWaveColumn,x=f.x,u:number;
    if(f.mode==='wait'){
     // Scratching for the horizon as the set comes: seaward, faster as the wall nears.
     const arrive=(f.z0+48)/travel,z=f.z0-1.3*smooth(-14,0,time-arrive)*Math.max(0,Math.min(14,time-arrive+14));
     const at=locate(x,z,time,s,state);column=at.column;u=at.u;
     const d=breakDistance(x,state.peelTime,s),near=player&&Math.abs(player.x-x)<CROWD_RIDE.clear;
     // Caught by the wall standing ahead of the curl, high on the face: away down the line.
     const crossed=f.u>=0&&f.u<CROWD_RIDE.takeoff&&u>=CROWD_RIDE.takeoff&&u<=1;f.u=u;
     if(f.catcher&&!near&&crossed&&d>=CROWD_RIDE.ahead[0]&&d<=CROWD_RIDE.ahead[1]&&state.breaking>.95){
      f.mode='ride';f.a=x-pocket;f.u=Math.min(u,.27);f.from=f.u;f.start=time;
     }else{
      // Under the whitewater (the curl went past with them on its face, or the bore is on them): duck-dived.
      const broken=d>-2&&u>=0&&u<.62;
      if(broken)continue;
      if(u<0||u>1){const y=oceanSwell(x,z,time)*.5;P.set(x,y,z);N.set(0,1,0);F.set(0,0,-1);}
      else{frame(u,column);F.copy(tu).normalize();
       // (Where the wall stands near vertical they're through it or under it, not stood up on it.)
       if(N.y<.3)continue;}
      if(player&&Math.hypot(player.x-x,(player.u-Math.max(0,Math.min(1,u)))*30)<4)continue;
      R.crossVectors(N,F).normalize();F.crossVectors(R,N).normalize();
      m.makeBasis(R,N,F).setPosition(P.x,P.y-.02,P.z);place(boards,nb++,f.board);
      place(padSkin,np,f.skin);place(padSuit,np++,f.suit);
      continue;
     }
    }
    // Riding: down the line ahead of the curl; the drop, then turns high and low on the face.
    const age=time-f.start,out=smooth(f.rideFor-1.2,f.rideFor,age);
    const a=f.a+6*Math.sin(age*.35+f.phase)*smooth(0,3,age)-.9*age;
    if(a<5||age>f.rideFor){f.mode='gone';continue;}
    x=pocket+a;if(player&&Math.abs(player.x-x)<6&&Math.abs(player.u-f.u)<.06){f.mode='gone';continue;}
    const drop=smooth(0,1.8,age),turns=.045*Math.sin(Math.max(0,age-1.8)*.95+f.phase)*smooth(1.6,2.6,age);
    u=Math.min(.6,f.from+(.22-f.from)*drop+turns+(.6-.22)*out);f.u=u;
    if(out>=1&&u>.55){f.mode='gone';continue;}
    column=travellingWaveColumn(x,time,s,state);frame(u,column);
    // Heading: where the board is going (last frame's spot to this one), or down the line at first.
    if(f.seen&&dt>0){F.set(P.x-f.px,P.y-f.py,P.z-f.pz);if(F.lengthSq()<1e-6)F.copy(tx);}else F.copy(tx);
    f.px=P.x;f.py=P.y;f.pz=P.z;f.seen=true;
    if(!f.wake.length||time-f.wake[f.wake.length-1][6]>=CROWD_WAKE.every){f.wake.push([P.x,P.y,P.z,N.x,N.y,N.z,time,state.z]);if(f.wake.length>wakePoints-1)f.wake.shift();}
    // The wake: from the board back along its recorded points, each carried shoreward with the wave since.
    {const base=nw++*wakePoints*2,pts=[...f.wake.map(w=>[w[0],w[1],w[2]+state.z-w[7],w[3],w[4],w[5],w[6]]),[P.x,P.y,P.z,N.x,N.y,N.z,time]];
     for(let k=0;k<pts.length;k++){const q=pts[k],o=pts[Math.max(0,k-1)],n2=pts[Math.min(pts.length-1,k+1)];
      D.set(n2[0]-o[0],n2[1]-o[1],n2[2]-o[2]);W.set(q[3],q[4],q[5]).cross(D);if(W.lengthSq()<1e-8)W.set(0,1,0);W.normalize().multiplyScalar(CROWD_WAKE.width/2);
      const lift=.05,fade=Math.max(0,1-(time-q[6])/CROWD_WAKE.life),alpha=.6*fade*fade*smooth(0,.4,age),v=base+k*2;
      for(const [j,sg] of [[0,1],[1,-1]] as const){const i3=(v+j)*3,i4=(v+j)*4;wakePos[i3]=q[0]+q[3]*lift+W.x*sg*fade;wakePos[i3+1]=q[1]+q[4]*lift+W.y*sg*fade;wakePos[i3+2]=q[2]+q[5]*lift+W.z*sg*fade;wakeColor[i4+3]=alpha;}}
     for(let k=pts.length;k<wakePoints;k++){const v=base+k*2,last=base+(pts.length-1)*2;for(const j of [0,1]){wakePos.copyWithin((v+j)*3,(last+j)*3,(last+j)*3+3);}}}
    F.addScaledVector(N,-F.dot(N)).normalize();R.crossVectors(N,F).normalize();
    m.makeBasis(R,N,F).setPosition(P.x+N.x*.03,P.y+N.y*.03,P.z+N.z*.03);place(boards,nb++,f.board);
    // The rider stands between the face's normal and upright, leaning into the wave.
    B.copy(N).add(U).normalize();R.crossVectors(B,F).normalize();const fwd=new THREE.Vector3().crossVectors(R,B);
    m.makeBasis(R,B,fwd).setPosition(P.x+N.x*.08,P.y+N.y*.08,P.z+N.z*.08);place(rideSkin,nr,f.skin);place(rideSuit,nr++,f.suit);
   }
   for(const [mesh,n] of [[boards,nb],[rideSkin,nr],[rideSuit,nr],[padSkin,np],[padSuit,np]] as const){mesh.count=n;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
   wakeGeometry.setDrawRange(0,nw*(wakePoints-1)*6);wakeGeometry.attributes.position.needsUpdate=true;wakeGeometry.attributes.color.needsUpdate=true;
  },
  dispose(){root.traverse(o=>{if((o as THREE.Mesh).isMesh){(o as THREE.Mesh).geometry.dispose();}});bodyMaterial.dispose();boardMaterial.dispose();root.removeFromParent();},
 };
}
