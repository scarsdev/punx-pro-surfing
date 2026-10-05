import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Nature mode: now and then a gull or two (sometimes three) flies past
 * overhead. Herring-gull build at life size (1.4 m span): white body, silver
 * mantle, black wingtips with white mirrors, and a pale underwing, since a bird
 * overhead is mostly seen from below. Wings bend at the wrist; birds flap in
 * bursts and glide between them. World space, independent of the wave. */

export const GULL_SPAN=1.42,GULL_CRUISE=10.5;
const WHITE=new T.Color(0xf2f2ee),TRAILING=new T.Color(0xc9d0d3),PALE_TIP=new T.Color(0x6d7275),MANTLE=new T.Color(0x9ea8ae),UNDER=new T.Color(0xdfe3e4),BLACK=new T.Color(0x1a1a1c),BILL=new T.Color(0xe2bd3c);

/** Next flyover, seconds: rarely back-to-back, sometimes a long quiet stretch. */
export function gullFlyoverGap(random:()=>number=Math.random){
 const r=random();return r<.5?14+random()*14:r<.85?28+random()*22:50+random()*30;
}
/** Wing pose for a flight cycle: [shoulder, wrist] angles (radians, + raises the wing). */
export function gullWingPose(phase:number,flapping:number,glide:number){
 const s=Math.sin(phase),rising=Math.max(0,Math.cos(phase));
 // Downstroke straight-winged; on the upstroke the hand folds at the wrist.
 // Gliding gulls hold a shallow M: inner wing raised, hand drooping.
 const shoulder=flapping*(.55*s+.08)+(1-flapping)*(.13+.03*glide);
 const wrist=flapping*(-.42*rising-.03)+(1-flapping)*(-.2);
 return [shoulder,wrist] as const;
}

function colorize(g:T.BufferGeometry,shade:(x:number,y:number,z:number)=>T.Color){
 const p=g.getAttribute('position'),c=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const k=shade(p.getX(i),p.getY(i),p.getZ(i));c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b;}
 g.setAttribute('color',new T.BufferAttribute(c,3));return g;
}
/** One wing panel as two skins (upper grey, lower pale), from root to tip.
 * Panel axes: +x out along the span, +z forward (leading edge), +y up. */
function wingPanel(side:1|-1,span:number,rootChord:number,tipChord:number,sweep:number,outer:boolean){
 const n=9,top:number[]=[],bottom:number[]=[];
 const edge=(u:number,front:boolean)=>{
  const chord=rootChord+(tipChord-rootChord)*(outer?Math.pow(u,1.4):u),lead=-sweep*u*u;
  // The hand narrows to a rounded, swept point.
  const z=front?lead+.04*(1-u):lead-chord;
  return [side*u*span,(front?.012:0)*(1-u)+(outer?-.03*u*u:0),z];
 };
 for(let i=0;i<n;i++){
  const u0=i/n,u1=(i+1)/n,a=edge(u0,true),b=edge(u0,false),c=edge(u1,true),d=edge(u1,false);
  const quad=(out:number[],flip:boolean,dy:number)=>{const s=(v:number[])=>[v[0],v[1]+dy,v[2]];const tri=flip?[a,c,b,b,c,d]:[a,b,c,b,d,c];for(const v of tri)out.push(...s(v));};
  // Winding so the upper skin faces up and the lower faces down on either side.
  quad(top,side>0,.004);quad(bottom,side<0,-.004);
 }
 const shade=(upper:boolean)=>(x:number,_y:number,z:number)=>{
  const u=Math.abs(x)/span;
  if(outer){
   // Black primaries over the outer third of the hand, pale beneath it.
   if(u>.45)return upper||u>.62?BLACK:PALE_TIP;
   return upper?MANTLE:UNDER;
  }
  // Inner wing: silver above, paling to the trailing edge; white beneath.
  return upper?(z<-rootChord*.6?TRAILING:MANTLE):UNDER;
 };
 const geo=(arr:number[],upper:boolean)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();return colorize(g,shade(upper));};
 const merged=mergeGeometries([geo(top,true),geo(bottom,false)])!;return merged;
}
function bodyGeometry(){
 const parts:T.BufferGeometry[]=[];
 const add=(g:T.BufferGeometry,color:T.Color)=>{const flat=g.index?g.toNonIndexed():g;flat.deleteAttribute('uv');parts.push(colorize(flat,()=>color));};
 const ell=(at:[number,number,number],size:[number,number,number],color:T.Color)=>{const g=new T.SphereGeometry(1,14,10);g.scale(...size);g.translate(...at);add(g,color);};
 ell([0,0,0],[.075,.072,.26],WHITE);                   // body
 ell([0,.035,.2],[.055,.055,.075],WHITE);              // head
 ell([0,.045,-.02],[.06,.03,.16],MANTLE);              // back between the wings
 const bill=new T.ConeGeometry(.013,.065,8);bill.rotateX(Math.PI/2);bill.translate(0,.03,.3);add(bill,BILL);
 for(const s of [-1,1])ell([s*.04,.05,.235],[.008,.008,.008],BLACK);
 // Short square tail.
 const tail=new T.BufferGeometry();
 tail.setAttribute('position',new T.Float32BufferAttribute([-.05,.01,-.2,.05,.01,-.2,-.055,.008,-.36, .05,.01,-.2,.055,.008,-.36,-.055,.008,-.36,
  -.05,.006,-.2,-.055,.004,-.36,.05,.006,-.2, .05,.006,-.2,-.055,.004,-.36,.055,.004,-.36],3));tail.computeVertexNormals();add(tail,WHITE);
 const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());return g;
}

type Gull={root:T.Group;shoulders:[T.Group,T.Group];wrists:[T.Group,T.Group];velocity:T.Vector3;turn:number;climb:number;phase:number;flapRate:number;
 flapping:number;flapUntil:number;glideUntil:number;age:number;life:number;called:boolean;active:boolean};

export function createNatureGulls(options:{random?:()=>number;count?:number}={}){
 const random=options.random??Math.random,count=options.count??3;
 const root=new T.Group();root.name='Nature mode gulls';root.visible=false;
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:0,side:T.FrontSide});
 const geometries=[bodyGeometry(),...([1,-1] as const).flatMap(side=>[wingPanel(side,.3,.21,.17,.03,false),wingPanel(side,.38,.17,.035,.2,true)])];
 const gulls:Gull[]=[];
 for(let i=0;i<count;i++){
  const g=new T.Group();g.name='Gull';g.visible=false;root.add(g);
  g.add(new T.Mesh(geometries[0],material));
  const shoulders:T.Group[]=[],wrists:T.Group[]=[];
  ([1,-1] as const).forEach((side,k)=>{
   const shoulder=new T.Group();shoulder.position.set(side*.05,.04,.04);g.add(shoulder);
   shoulder.add(new T.Mesh(geometries[1+k*2],material));
   const wrist=new T.Group();wrist.position.set(side*.3,0,-.015);shoulder.add(wrist);
   wrist.add(new T.Mesh(geometries[2+k*2],material));
   shoulders.push(shoulder);wrists.push(wrist);
  });
  g.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=false;o.receiveShadow=false;}});
  gulls.push({root:g,shoulders:shoulders as [T.Group,T.Group],wrists:wrists as [T.Group,T.Group],velocity:new T.Vector3(),turn:0,climb:0,phase:0,flapRate:3,flapping:1,flapUntil:0,glideUntil:0,age:0,life:0,called:false,active:false});
 }
 let clock=0,nextFlyover=6+random()*5,flyovers=0,enabled=false;
 const camPrev=new T.Vector3(),camVel=new T.Vector3(),aim=new T.Vector3(),drift=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3(),start=new T.Vector3(),heading=new T.Vector3(),rel=new T.Vector3(),look=new T.Vector3();
 let camReady=false;
 const calls:{pan:number;distance:number}[]=[];
 const up=new T.Vector3(0,1,0),origin=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4();

 function launch(camera:T.Camera){
  camera.getWorldDirection(forward);forward.y=0;if(forward.lengthSq()<1e-6)forward.set(0,0,-1);forward.normalize();
  right.crossVectors(forward,up).normalize();
  const flock=random()<.55?1:random()<.67?2:3,pattern=random();
  // Aim through a point in the upper part of what this camera sees, so the
  // flyover reads from the surfer's eyes and from a chase or drone view alike.
  aim.set(random()*1.2-.6,.3+random()*.5,.5).unproject(camera).sub(camera.position).normalize();
  // (Gulls skim low over the water as often as they fly high.)
  aim.multiplyScalar(10+random()*14).add(camera.position);aim.y=Math.max(2.5,Math.min(30,aim.y));
  const side=random()<.5?-1:1;let lead:number;
  if(pattern<.55){
   // Crossing the sky ahead.
   heading.copy(right).multiplyScalar(side).addScaledVector(forward,random()*.7-.35).normalize();lead=2.2+random()*1.4;
   start.copy(aim).addScaledVector(heading,-GULL_CRUISE*lead);
  }else if(pattern<.8){
   // From behind, low over your head, flying away into view.
   start.copy(camera.position).addScaledVector(forward,-10).addScaledVector(right,side*(1+random()*4));start.y=Math.max(camera.position.y+5,6)+random()*3;
   heading.subVectors(aim,start).setY(0).normalize();lead=0;
  }else{
   // Flying straight at you, passing overhead.
   start.copy(aim).addScaledVector(forward,25).addScaledVector(right,side*4);start.y=Math.max(aim.y,camera.position.y+6);
   heading.subVectors(camera.position,start).setY(0).normalize();lead=0;
  }
  const camSpeed=camVel.dot(heading);
  let launched=0;
  for(const g of gulls){
   if(g.active||launched>=flock)continue;
   const k=launched++;
   g.active=true;g.age=0;g.called=false;g.root.visible=true;
   g.root.position.copy(start).addScaledVector(right,(k?(k%2?1:-1):0)*(2+random()*2.5)).addScaledVector(heading,-k*(1.5+random()*2));g.root.position.y+=(random()-.5)*1.5;
   // Keep pace with a moving camera so the bird crosses the frame rather than falling out of it.
   g.velocity.copy(heading).multiplyScalar(GULL_CRUISE*(.85+.3*random())+Math.max(0,camSpeed));
   g.velocity.addScaledVector(drift.copy(camVel).setY(0).addScaledVector(heading,-camVel.dot(heading)),.85);
   // Climb or glide down so the flight passes through the aim point.
   const reach=Math.max(1,Math.hypot(aim.x-g.root.position.x,aim.z-g.root.position.z)/Math.max(1,Math.hypot(g.velocity.x,g.velocity.z)));
   g.turn=(random()-.5)*.1;g.climb=Math.max(-2.5,Math.min(1.5,(aim.y-g.root.position.y)/reach));g.phase=random()*Math.PI*2;g.flapRate=2.6+random()*.8;
   g.flapping=1;g.flapUntil=.8+random()*1.4;g.glideUntil=0;g.life=lead+8;
  }
  flyovers++;
 }
 function retire(g:Gull){g.active=false;g.root.visible=false;}

 return {root,calls,
  set enabled(value:boolean){if(value===enabled)return;enabled=value;root.visible=value;if(!value){gulls.forEach(retire);}else nextFlyover=clock+4+random()*5;},
  get enabled(){return enabled;},
  /** Advance flight; `calls` lists this frame's gull calls (pan -1..1, distance 0..1). */
  update(dt:number,camera:T.PerspectiveCamera,options:{sheltered?:boolean}={}){
   calls.length=0;
   if(!camReady){camPrev.copy(camera.position);camReady=true;}
   if(dt>0){rel.subVectors(camera.position,camPrev).divideScalar(dt);if(rel.lengthSq()<40*40)camVel.lerp(rel,1-Math.exp(-dt*2));}
   camPrev.copy(camera.position);
   if(!enabled||dt<=0)return;
   clock+=dt;
   if(clock>=nextFlyover&&!options.sheltered&&!gulls.some(g=>g.active)){launch(camera);nextFlyover=clock+gullFlyoverGap(random);}
   camera.getWorldDirection(look);right.crossVectors(look,up).normalize();
   for(const g of gulls){
    if(!g.active)continue;
    g.age+=dt;
    // Flap in bursts, glide in between; a gull losing height flaps sooner.
    if(g.flapping>.5&&g.age>g.flapUntil){g.flapping=0;g.glideUntil=g.age+1.8+random()*2.8;}
    else if(g.flapping<.5&&g.age>g.glideUntil){g.flapping=1;g.flapUntil=g.age+.7+random()*1.3;}
    const flap=g.flapping>.5?1:0;g.phase+=dt*g.flapRate*Math.PI*2*(flap?1:.15);
    g.velocity.applyAxisAngle(up,g.turn*dt);g.velocity.y=g.climb+(flap?.2:-.25);
    g.root.position.addScaledVector(g.velocity,dt);
    // Bank into the turn, nose along the flight path, a little pitch from the wingbeat.
    look.copy(g.velocity).normalize();
    m.lookAt(look,origin,up);q.setFromRotationMatrix(m);g.root.quaternion.copy(q);
    g.root.rotateZ(-g.turn*2.2+.04*Math.sin(g.phase*.5));g.root.rotateX(-.05*flap*Math.sin(g.phase));
    const [shoulder,wrist]=gullWingPose(g.phase,flap,Math.sin(g.age*.7));
    g.shoulders[0].rotation.z=shoulder;g.shoulders[1].rotation.z=-shoulder;g.wrists[0].rotation.z=wrist;g.wrists[1].rotation.z=-wrist;
    rel.subVectors(g.root.position,camera.position);const d=rel.length();
    if(!g.called&&d<32&&g.age>.5){g.called=true;if(random()<.7)calls.push({pan:Math.max(-1,Math.min(1,rel.dot(right)/Math.max(1,d))),distance:Math.min(1,d/60)});}
    if(g.age>g.life||(g.age>3&&d>140))retire(g);
   }
  },
  get status(){return {flyovers,active:gulls.filter(g=>g.active).length,nextIn:Math.max(0,nextFlyover-clock),positions:gulls.filter(g=>g.active).map(g=>g.root.position.toArray().map(v=>+v.toFixed(1)))};},
  /** Dev: start a flyover now. */
  flyover(camera:T.Camera){gulls.forEach(retire);launch(camera);nextFlyover=clock+gullFlyoverGap(random);},
  dispose(){geometries.forEach(g=>g.dispose());material.dispose();root.removeFromParent();},
 };
}
