import * as T from 'three';
import type {BreakId} from './break-profile';
import {hasLoadedModel,modelFor} from './wildlife-view';
import {followLight} from './effect-light';
import {createWhaleSplash,whaleSplashSeconds} from './whale-splash';

/**
 * Humpbacks breaching out to sea (Angourie, the user, Oct 2026: "add whales jumping"; they pass the point on their
 * migration, June to November). Scenery, nothing to ride with (the encounter in wildlife.ts is the bonus): each whale
 * comes up and blows a few times, then launches nose first most of its length out of the water, twists, and crashes
 * back on its side in a burst of white water, and sounds, to come up again somewhere else a while later. Drawn in the
 * wave's frame (x along the break, z shoreward), out past the lineup.
 * With `close`, the first is the arcade's (the user, Oct 23: "remember this is an arcade game not a real life simulator
 * make it launch 30m away and cause a huge splash that puts drops [on] the camera view"): while you ride it launches
 * straight up out of the water down the line, `behind` m out the back of the wave (over the shoulder where the cameras
 * look), side on, and lands in a huge splash (onSplash: the drops on the lens, main.ts) `lands` m ahead of you. (It
 * launched 30 m ahead, and by the time it came down you'd ridden past it: its splash fell beside the camera, out of
 * sight (the user, Oct 24: "Fix whale splash animation"). So it goes up as far ahead as you'll ride while it's in the
 * air, and comes down in front of you.)
 */
export const AMBIENT_WHALES:Partial<Record<BreakId,{count:number;seaward:readonly [number,number];along:readonly [number,number];rest:readonly [number,number];
 close?:{lands:number;behind:number;rest:readonly [number,number]}}>>={
 // (Out the back of the lineup, within 200 m of the break (the user, Oct 23: "make the whales far more impactful by
 // bringing them within 200m of the break"): 70-200 m seaward of the breaking line, from up the point to the bay
 // wall; down every 10-28 s. One of them right beside you every 12-24 s.)
 angourie:{count:3,seaward:[70,200],along:[-120,320],rest:[10,28],close:{lands:40,behind:7,rest:[12,24]}}};
/** A cycle (s): its blows, `every` s apart, the breach's rise, turn and fall (shares of `breach` s; it bursts out at
 * `out` and lands at `land`), then its white water (whale-splash.ts) till it's gone. Its song `sing` s before it bursts
 * out (the user, Oct 24 2026: "whale singing 5 seconds pre-launch"). */
export const WHALE_CYCLE={blows:3,every:3.4,blowSeconds:1.8,breach:4.6,out:.12,land:.7,sing:5} as const;

const rng=(seed:number)=>()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
const ease=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Its centre's height (m), nose-up pitch and roll (rad) through the breach (s, 0-1): out of the water nose first, over at
 * the top, and down on its side. */
export function breachPose(s:number){
 const rise=ease(0,.32,s),fall=ease(.34,.74,s),sink=ease(.74,1,s);
 return {y:-7+10.5*rise-4.5*fall-5*sink,pitch:(.96+.35*rise)*(1-fall)+.08*fall,roll:1.75*ease(.28,.72,s)};
}

/** Puffs per whale: its blow. */
const BLOW_PUFFS=7;
/** The blows: soft white discs in one point cloud, lit as the crest spray is. (Sprites over this sea drew black squares
 * behind them.) */
function puffCloud(max:number){
 const position=new Float32Array(max*3),size=new Float32Array(max),alpha=new Float32Array(max),g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(position,3));g.setAttribute('puffSize',new T.BufferAttribute(size,1));g.setAttribute('puffAlpha',new T.BufferAttribute(alpha,1));
 const material=followLight(new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelScale:{value:700}},
  vertexShader:`attribute float puffSize,puffAlpha;uniform float pixelScale;varying float vAlpha;
  void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(puffSize*pixelScale/max(1.,-p.z),1.,320.);vAlpha=puffAlpha;}`,
  fragmentShader:`varying float vAlpha;
  void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.||vAlpha<=0.)discard;
   gl_FragColor=vec4(vec3(.95,.97,.98),vAlpha*exp(-3.2*r)*(1.-smoothstep(.6,1.,r)));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 const points=new T.Points(g,material);points.frustumCulled=false;
 // (Point sizes in pixels per metre at 1 m: the drawing buffer's height over the lens's.)
 points.onBeforeRender=(renderer,_s,camera)=>{const c=camera as T.PerspectiveCamera;if(c.isPerspectiveCamera)material.uniforms.pixelScale.value=renderer.getDrawingBufferSize(size2).y/(2*Math.tan(c.fov*Math.PI/360));};
 return {points,position,size,alpha,update(){for(const k of ['position','puffSize','puffAlpha'])(g.attributes[k] as T.BufferAttribute).needsUpdate=true;}};
}
const size2=new T.Vector2();

export function createAmbientWhales(parent:T.Object3D){
 const group=new T.Group();group.name='Whales out to sea';group.visible=false;parent.add(group);
 let cloud=puffCloud(1);group.add(cloud.points);
 const splash=createWhaleSplash(group);
 /** `cycle`: its breaches so far (each splash its own); `sang`: its song sung for this breach. */
 interface Whale {object:T.Object3D;swim(t:number):void;x:number;z:number;yaw:number;t:number;rest:number;close:boolean;spot:boolean;burst:boolean;splashed:boolean;sang:boolean;cycle:number}
 let whales:Whale[]=[],at:BreakId|undefined,random=rng(1),standIns=false;
 // The rider's pace down the line (m/s, smoothed): how far ahead the close whale goes up to come down in front of him.
 let riderX=NaN,pace=0;
 function place(w:Whale,id:BreakId){const c=AMBIENT_WHALES[id]!;w.x=c.along[0]+random()*(c.along[1]-c.along[0]);w.z=-(c.seaward[0]+random()*(c.seaward[1]-c.seaward[0]));
  w.yaw=random()*Math.PI*2;const r=w.close&&c.close?c.close.rest:c.rest;w.rest=r[0]+random()*(r[1]-r[0]);w.t=0;w.spot=!w.close;w.burst=w.splashed=w.sang=false;w.cycle++;}
 function build(id:BreakId|undefined){
  for(const w of whales)group.remove(w.object);
  group.remove(cloud.points);cloud.points.geometry.dispose();(cloud.points.material as T.Material).dispose();
  whales=[];at=id;const c=id?AMBIENT_WHALES[id]:undefined;group.visible=!!c;cloud=puffCloud(Math.max(1,(c?.count??0)*BLOW_PUFFS));group.add(cloud.points);
  if(!c||!id)return;random=rng(id.length*7919+11);standIns=!hasLoadedModel('whale');
  for(let i=0;i<c.count;i++){const m=modelFor('whale');group.add(m.object);
   const w:Whale={object:m.object,swim:m.swim,x:0,z:0,yaw:0,t:0,rest:0,close:i===0&&!!c.close,spot:false,burst:false,splashed:false,sang:false,cycle:i*1000};
   place(w,id);w.t=-i*9-random()*6;whales.push(w);}
 }
 // (Its song comes `singLead` s before the cycle's breach starts: C.sing before it bursts out.)
 const C=WHALE_CYCLE,splashAt=new T.Vector3(),singLead=C.sing-C.breach*C.out,gone=C.breach*C.land+whaleSplashSeconds('land');
 return {group,
  /** The close whale launches beside the rider in `seconds` (dev: __breakwaterDev.whale(), to see it; false: none here). */
  launchClose(seconds=0){const w=whales.find(v=>v.close);if(!w||!at)return false;place(w,at);w.t=w.rest-Math.max(0,seconds);w.sang=seconds<singLead;return true;},
  /** The close whale now (dev): its clock, where it is, whether it has burst out, landed and sung. */
  closeStatus(){const w=whales.find(v=>v.close);return w?{t:+(w.t-w.rest).toFixed(2),at:[+w.x.toFixed(1),+w.z.toFixed(1)],world:group.localToWorld(splashAt.set(w.x,1,w.z)).toArray().map(v=>+v.toFixed(1)),spot:w.spot,burst:w.burst,splashed:w.splashed,sang:w.sang,splash:splash.points.geometry.drawRange.count}:null;},
  /** Advance by dt (s, 0 while paused) at this break. `rider` while riding: their x along the break, the wave's z
   * just behind its crest at an x, and whether the camera has a world point in sight (for the close whale); `onSplash`, a whale's white water (world point; `size` .6 as
   * it bursts out, 1 as it lands); `onSound`, its song (WHALE_CYCLE.sing s before it bursts out), the burst and the
   * landing (world point; `close`: the one beside the rider). */
  update(dt:number,id:BreakId|undefined,rider?:{x:number;back:(x:number)=>number;sees?:(at:T.Vector3)=>boolean},onSplash?:(at:T.Vector3,close:boolean,size:number)=>void,
   onSound?:(sound:'sing'|'launch'|'splash',at:T.Vector3,close:boolean)=>void){
   if(id!==at)build(id);if(!whales.length)return;
   // (Built before the whale's own model had loaded: swapped in when it has. The stand-in's flat fluke read as a dark
   // square out at sea.)
   if(standIns&&hasLoadedModel('whale')){standIns=false;for(const w of whales){const m=modelFor('whale');group.remove(w.object);group.add(m.object);w.object=m.object;w.swim=m.swim;}}
   if(rider&&dt>0){if(Number.isFinite(riderX))pace+=((rider.x-riderX)/dt-pace)*(1-Math.exp(-dt/.6));riderX=rider.x;}else if(!rider)riderX=NaN;
   const {position:P,size:Z,alpha:A}=cloud;splash.begin();
   whales.forEach((w,wi)=>{
    w.t+=dt;const c=w.object,o=wi*BLOW_PUFFS,blowEnd=w.close?0:C.blows*C.every;
    // (The close one: no blows, launched beside the rider the moment its rest is up; it waits while no one rides. It
    // sings first: once someone rides, it launches no sooner than its song's lead after.)
    if(w.close&&!w.spot){const cl=AMBIENT_WHALES[at!]!.close!;
     if(!rider){if(w.t>=w.rest){w.rest=w.t+1;w.sang=false;}}
     else{
      // (Where it comes down: `lands` m ahead of him, or further down the line if that would still be out of the camera's
      // sight once he's ridden on to it while it's in the air; it goes up there.)
      const run=Math.max(0,pace)*C.breach*C.land,ahead=(a:number)=>rider.x+a+run;
      if(!w.sang&&w.t>=w.rest-singLead){w.sang=true;w.rest=Math.max(w.rest,w.t+singLead);const x=ahead(cl.lands);onSound?.('sing',group.localToWorld(splashAt.set(x,1,rider.back(x)-cl.behind)),true);}
      if(w.t>=w.rest){
       let x=ahead(cl.lands);
       if(rider.sees)for(let a=cl.lands;a<=cl.lands*4;a+=10){const at=ahead(a);if(rider.sees(group.localToWorld(splashAt.set(at-run,6,rider.back(at)-cl.behind)))){x=at;break;}}
       w.x=x;w.z=rider.back(w.x)-cl.behind;w.yaw=Math.PI/2+(random()-.5)*.7;w.spot=true;}
     }}
    const t=w.t-w.rest;
    if(t>blowEnd+gone)place(w,at!);
    if(!w.close&&!w.sang&&t>=blowEnd-singLead){w.sang=true;onSound?.('sing',group.localToWorld(splashAt.set(w.x,1,w.z)),false);}
    // Blowing at the surface: a low hump of back, and the blow.
    const k=t<0||t>=blowEnd?-1:(t%C.every)/C.blowSeconds;
    for(let j=0;j<BLOW_PUFFS;j++){const a=Math.min(1,k*1.4-j/BLOW_PUFFS*.4),q=o+j,on=k>=0&&k<=1&&a>0;
     A[q]=on?.6*Math.sin(Math.min(1,a)*Math.PI)*(1-k*.5):0;if(!on)continue;
     P.set([w.x,.5+a*6*(.45+.55*j/BLOW_PUFFS),w.z],q*3);Z[q]=.6+a*3.4;}
    const s=(t-blowEnd)/C.breach;
    if(t>=0&&t<blowEnd){const hump=Math.max(0,Math.sin(Math.min(1,(t%C.every)/2.4)*Math.PI));c.visible=hump>.02;
     c.position.set(w.x,-1.5+hump*1.1,w.z);c.rotation.set(0,w.yaw,0);c.rotateZ(-.06*hump);w.swim(w.t);}
    else if(s>=0&&s<=.9){const p=breachPose(s);c.visible=true;c.position.set(w.x,p.y,w.z);c.rotation.set(0,w.yaw,0);c.rotateZ(p.pitch);c.rotateX(p.roll);w.swim(w.t);}
    else c.visible=false;
    // The white water (whale-splash.ts): sheeting off it as it bursts out (s .12), and the huge splash as it lands on
    // its side (s .7), a little ahead of where it came up.
    const out=C.breach*(s-C.out),landed=C.breach*(s-C.land),seed=w.cycle*7919+wi*104729+1;
    const ux=w.x-Math.cos(w.yaw)*2,uz=w.z+Math.sin(w.yaw)*2,dx=w.x+Math.cos(w.yaw)*4,dz=w.z-Math.sin(w.yaw)*4;
    // (The one beside you bigger again: an arcade splash.)
    const big=w.close?1.35:1;
    if(out>=0)splash.add('launch',ux,0,uz,w.yaw,out,seed,big);
    if(landed>=0)splash.add('land',dx,0,dz,w.yaw,landed,seed+1,big);
    // (Its lens drops and its sounds the moment it happens, not caught up after a stall.)
    if(out>=0&&!w.burst){w.burst=true;if(out<.5){group.localToWorld(splashAt.set(ux,1,uz));onSplash?.(splashAt,w.close,.6);onSound?.('launch',splashAt,w.close);}}
    if(landed>=0&&!w.splashed){w.splashed=true;if(landed<.5){group.localToWorld(splashAt.set(dx,1,dz));onSplash?.(splashAt,w.close,1);onSound?.('splash',splashAt,w.close);}}
   });
   cloud.update();splash.end();
  }};
}
