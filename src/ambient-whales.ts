import * as T from 'three';
import type {BreakId} from './break-profile';
import {hasLoadedModel,modelFor} from './wildlife-view';
import {followLight} from './effect-light';

/**
 * Humpbacks breaching out to sea (Angourie, the user, Oct 2026: "add whales jumping"; they pass the point on their
 * migration, June to November). Scenery, nothing to ride with (the encounter in wildlife.ts is the bonus): each whale
 * comes up and blows a few times, then launches nose first most of its length out of the water, twists, and crashes
 * back on its side in a burst of white water, and sounds, to come up again somewhere else a while later. Drawn in the
 * wave's frame (x along the break, z shoreward), out past the lineup.
 * With `close`, the first is the arcade's (the user, Oct 23: "remember this is an arcade game not a real life simulator
 * make it launch 30m away and cause a huge splash that puts drops [on] the camera view"): while you ride it launches
 * straight up out of the water `ahead` m down the line, `behind` m out the back of the wave (~30 m from you, over the
 * shoulder where the cameras look), side on, and lands in a huge splash (onSplash: the drops on the lens, main.ts).
 */
export const AMBIENT_WHALES:Partial<Record<BreakId,{count:number;seaward:readonly [number,number];along:readonly [number,number];rest:readonly [number,number];
 close?:{ahead:number;behind:number;rest:readonly [number,number]}}>>={
 // (Out the back of the lineup, within 200 m of the break (the user, Oct 23: "make the whales far more impactful by
 // bringing them within 200m of the break"): 70-200 m seaward of the breaking line, from up the point to the bay
 // wall; down every 10-28 s. One of them right beside you every 12-24 s.)
 angourie:{count:3,seaward:[70,200],along:[-120,320],rest:[10,28],close:{ahead:30,behind:7,rest:[12,24]}}};
/** A cycle (s): its blows, `every` s apart, the breach's rise, turn and fall (shares of `breach` s), its white water. */
export const WHALE_CYCLE={blows:3,every:3.4,blowSeconds:1.8,breach:4.6,splash:3.6,ring:5} as const;

const rng=(seed:number)=>()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
const ease=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Its centre's height (m), nose-up pitch and roll (rad) through the breach (s, 0-1): out of the water nose first, over at
 * the top, and down on its side. */
export function breachPose(s:number){
 const rise=ease(0,.32,s),fall=ease(.34,.74,s),sink=ease(.74,1,s);
 return {y:-7+10.5*rise-4.5*fall-5*sink,pitch:(.96+.35*rise)*(1-fall)+.08*fall,roll:1.75*ease(.28,.72,s)};
}

/** Puffs per whale: its blow, and the white water it throws up. */
const BLOW_PUFFS=7,SPRAY_PUFFS=56,PUFFS=BLOW_PUFFS+SPRAY_PUFFS;
/** The blows and white water: soft white discs in one point cloud, lit as the crest spray is. (Sprites over this sea
 * drew black squares behind them.) */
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
 const ringGeo=new T.RingGeometry(.82,1,48).rotateX(-Math.PI/2);
 let cloud=puffCloud(1);group.add(cloud.points);
 interface Whale {object:T.Object3D;swim(t:number):void;v:T.Vector3[];big:boolean;ring:T.Mesh;x:number;z:number;yaw:number;t:number;rest:number;close:boolean;spot:boolean;burst:boolean;splashed:boolean}
 let whales:Whale[]=[],at:BreakId|undefined,random=rng(1),standIns=false;
 function place(w:Whale,id:BreakId){const c=AMBIENT_WHALES[id]!;w.x=c.along[0]+random()*(c.along[1]-c.along[0]);w.z=-(c.seaward[0]+random()*(c.seaward[1]-c.seaward[0]));
  w.yaw=random()*Math.PI*2;const r=w.close&&c.close?c.close.rest:c.rest;w.rest=r[0]+random()*(r[1]-r[0]);w.t=0;w.spot=!w.close;w.burst=w.splashed=false;}
 function build(id:BreakId|undefined){
  for(const w of whales){group.remove(w.object);group.remove(w.ring);(w.ring.material as T.Material).dispose();}
  group.remove(cloud.points);cloud.points.geometry.dispose();(cloud.points.material as T.Material).dispose();
  whales=[];at=id;const c=id?AMBIENT_WHALES[id]:undefined;group.visible=!!c;cloud=puffCloud(Math.max(1,(c?.count??0)*PUFFS));group.add(cloud.points);
  if(!c||!id)return;random=rng(id.length*7919+11);standIns=!hasLoadedModel('whale');
  for(let i=0;i<c.count;i++){const m=modelFor('whale');group.add(m.object);
   const ring=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xf4f7f6,transparent:true,depthWrite:false,opacity:0}));ring.renderOrder=2;group.add(ring);
   const w:Whale={object:m.object,swim:m.swim,v:Array.from({length:SPRAY_PUFFS},()=>new T.Vector3()),big:false,ring,x:0,z:0,yaw:0,t:0,rest:0,close:i===0&&!!c.close,spot:false,burst:false,splashed:false};
   place(w,id);w.t=-i*9-random()*6;whales.push(w);}
 }
 const C=WHALE_CYCLE,splashAt=new T.Vector3();
 return {group,
  /** Advance by dt (s, 0 while paused) at this break. `rider` while riding: their x along the break and the wave's
   * z just behind its crest at an x (for the close whale); `onSplash`, a whale's white water (world point; `size` .6 as
   * it bursts out, 1 as it lands). */
  update(dt:number,id:BreakId|undefined,rider?:{x:number;back:(x:number)=>number},onSplash?:(at:T.Vector3,close:boolean,size:number)=>void){
   if(id!==at)build(id);if(!whales.length)return;
   // (Built before the whale's own model had loaded: swapped in when it has. The stand-in's flat fluke read as a dark
   // square out at sea.)
   if(standIns&&hasLoadedModel('whale')){standIns=false;for(const w of whales){const m=modelFor('whale');group.remove(w.object);group.add(m.object);w.object=m.object;w.swim=m.swim;}}
   const {position:P,size:Z,alpha:A}=cloud;
   whales.forEach((w,wi)=>{
    w.t+=dt;const c=w.object,o=wi*PUFFS,blowEnd=w.close?0:C.blows*C.every;
    // (The close one: no blows, launched beside the rider the moment its rest is up; it waits while no one rides.)
    if(w.close&&!w.spot&&w.t>=w.rest){const cl=AMBIENT_WHALES[at!]!.close!;
     if(!rider)w.rest=w.t+1;else{w.x=rider.x+cl.ahead;w.z=rider.back(w.x)-cl.behind;w.yaw=Math.PI/2+(random()-.5)*.7;w.spot=true;}}
    const t=w.t-w.rest;
    if(t>blowEnd+C.breach*.74+C.ring)place(w,at!);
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
    // The white water: thrown up as it bursts out (s .12) and a huge splash as it lands (s .7): a column shot ~25 m
    // up, a skirt thrown out round it, then a ring of foam.
    const burst=(from:number)=>C.breach*(s-from);
    const landed=burst(.7),out=burst(.12),since=landed>=0?landed:out,big=landed>=0,life=C.splash*(big?1:.6);
    if(big!==w.big||since<.05){w.big=big;w.v.forEach((v,j)=>{const a=j*2.39996+w.yaw,column=big&&j%4===0,r=column?1+(j%3):(big?4:1.5)+(j%5)*(big?1.7:1.1);
     v.set(Math.cos(a)*r,column?17+(j%5)*1.6:(big?9:5)+(j%7)*(big?1.9:1.6),Math.sin(a)*r);});}
    const cx=w.x+Math.cos(w.yaw)*(big?4:-2),cz=w.z-Math.sin(w.yaw)*(big?4:-2),q=since/life;
    for(let j=0;j<SPRAY_PUFFS;j++){const i=o+BLOW_PUFFS+j,on=since>=0&&since<life&&(big||j<16);A[i]=on?.9*(1-ease(.4,1,q))*ease(0,.05,q):0;if(!on)continue;
     const v=w.v[j];P.set([cx+v.x*since,Math.max(0,v.y*since-4.9*since*since),cz+v.z*since],i*3);Z[i]=(big?4:1.8)*(1+q*2.6);}
    if(!big&&!w.burst&&since>=0&&since<.5){w.burst=true;if(onSplash)onSplash(group.localToWorld(splashAt.set(cx,1,cz)),w.close,.6);}
    if(big&&!w.splashed&&since<.5){w.splashed=true;if(onSplash)onSplash(group.localToWorld(splashAt.set(cx,1,cz)),w.close,1);}
    const rq=landed/C.ring,rm=w.ring.material as T.MeshBasicMaterial;w.ring.visible=rq>=0&&rq<=1;
    if(w.ring.visible){w.ring.position.set(w.x,.05,w.z);w.ring.scale.setScalar(6+rq*30);rm.opacity=.75*(1-rq);}
   });
   cloud.update();
  }};
}
