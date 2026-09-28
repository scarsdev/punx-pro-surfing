import * as T from 'three';
import {faceContact,projectToFace} from './surf-contact';
import {BOARD,boardBottom,boardWidth} from './surf-board';
import type {WaveSettings} from './wave';
import type {SurfMotion} from './surf-motion';
import {CALM,windDrift,type WindVector} from './wind';
import {createSurfSprayMaterial,sizeSurfSpray} from './surf-spray-material';
import {createRailSprayCurls} from './surf-rail-curls';
const CAPACITY=128,DROPS=144,JETS=576;
const WAKE_INTENSITY=.5;
// In the board frame +bank loads -Z (the rider leans into -side).
// The displaced water exits toward +Z: opposite the loading force. This is
// board-relative, so toe/heel and left/right break reflections need no flip.
const sprayExitSide=(bank:number)=>Math.abs(bank)>.035?Math.sign(bank):0;
export type WakeBoard={position:T.Vector3;quaternion:T.Quaternion;grounded:boolean;lipSlide?:number;surface?:(p:T.Vector3,hint:number)=>{position:T.Vector3;normal:T.Vector3}|undefined};
const clamp=T.MathUtils.clamp,seed=(n:number)=>{const x=Math.sin(n*127.1+19.7)*43758.5453;return x-Math.floor(x);};
/** Foam follows the moving face; spray leaves it with gravity and wind.
 * Analytic simulation-age evaluation keeps pause/replay deterministic. */
export function createSurfWake(){
 const geometry=new T.BufferGeometry(),positions=new Float32Array(CAPACITY*6),coords=new Float32Array(CAPACITY*4),alphas=new Float32Array(CAPACITY*2);
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.BufferAttribute(coords,2).setUsage(T.DynamicDrawUsage));geometry.setAttribute('strength',new T.BufferAttribute(alphas,1).setUsage(T.DynamicDrawUsage));
 const indices=[];for(let i=0;i<CAPACITY-1;i++){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}geometry.setIndex(indices);geometry.setDrawRange(0,0);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{wakeTime:{value:0}},
 vertexShader:'attribute float strength;varying vec2 vUv;varying float vStrength;void main(){vUv=uv;vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float wakeTime;varying vec2 vUv;varying float vStrength;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float foamCells(vec2 p){vec2 cell=floor(p),f=fract(p);float first=8.,second=8.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 offset=vec2(float(x),float(y)),key=cell+offset;
 vec2 jitter=vec2(hash(key),hash(key+vec2(31.,17.)));vec2 d=offset+jitter-f;float v=dot(d,d);
 if(v<first){second=first;first=v;}else second=min(second,v);}
 return 1.-smoothstep(.025,.11,second-first);}
 void main(){vec2 p=vUv*vec2(12.,46.);float crossStream=abs(vUv.x*2.-1.);
 float broad=noise(p*.38+vec2(wakeTime*.13,-wakeTime*.055));
 float rolling=noise(p*1.7+vec2(-wakeTime*.23,wakeTime*.11));
 float lace=noise(p*6.2+vec2(wakeTime*.31,-wakeTime*.19));
 float grain=noise(p*16.+vec2(-wakeTime*.48,wakeTime*.27));
 // Preserve the boat-wake silhouette: two broken foam shoulders frame a
 // translucent blue-green aerated track that still shows the water below.
 float core=1.-smoothstep(.49,.88,crossStream);
 float ridgeAt=mix(.62,.79,broad)+.09*(rolling-.5);
 float ridgeWidth=.035+.045*rolling;
 float ridge=1.-smoothstep(ridgeWidth,ridgeWidth+.075,abs(crossStream-ridgeAt));
 float edgeLace=smoothstep(.30,.72,.55*rolling+.31*lace+.14*grain);
 float brokenRidge=ridge*(.26+.74*edgeLace);
 float bubbles=smoothstep(.54,.75,.52*grain+.31*lace+.17*rolling)*core;
 float streaks=smoothstep(.51,.72,.38*lace+.34*grain+.28*rolling)*core;
 float web=foamCells(p*vec2(1.35,.75)+vec2(rolling,broad)*2.5)*(1.-smoothstep(.88,1.,crossStream))*(.24+.76*lace);
 float outerFade=1.-smoothstep(.95,1.,crossStream);
 float blueBody=core*(.20+.16*broad+.12*rolling);
 float foamBody=brokenRidge*(.55+.42*edgeLace)+bubbles*.64+streaks*.22+web*.72;
 float alpha=clamp((blueBody+foamBody)*outerFade*vStrength,0.,1.);if(alpha<.012)discard;
 vec3 sea=mix(vec3(.025,.24,.39),vec3(.08,.48,.62),clamp(.58*broad+.42*rolling,0.,1.));
 vec3 white=mix(vec3(.43,.76,.85),vec3(.97,.99,1.),clamp(.50*lace+.32*grain+.18*rolling,0.,1.));
 vec3 color=mix(sea,white,clamp(brokenRidge*.92+bubbles*.88+streaks*.50+web*.86,0.,1.));
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});material.allowOverride=false;
 const plumeMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{wakeTime:{value:0}},
 vertexShader:'attribute float strength;varying vec2 vUv;varying float vStrength;void main(){vUv=uv;vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform float wakeTime;varying vec2 vUv;varying float vStrength;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){float age=max(0.,wakeTime-vUv.y),reach=clamp((vUv.x-.10)/.80,0.,1.);
 vec2 p=vec2(reach*5.2,vUv.y*19.);
 float swell=noise(p*.68+vec2(age*.8,-age*.4));
 float roll=noise(p*2.35+vec2(-age*1.8,age*.9));
 float lace=noise(p*7.4+vec2(age*2.5,-age*1.4));
 float grain=noise(p*23.+vec2(-age*4.,age*2.));
 // Blue-green sheets stretch into filaments, then perforate and disperse.
 // Noise is tied to each contact's birth time, never the camera or frame count.
 float crest=smoothstep(.08,.58,reach),dispersal=smoothstep(.12,1.05,age);
 float strands=noise(vec2(reach*10.-age*3.4,vUv.y*350.+roll*3.));
 float filaments=smoothstep(.48,.72,strands*.72+lace*.28);
 float pockets=smoothstep(.40,.66,roll*.68+lace*.32);
 float edge=.55+.24*swell+.16*lace;
 float outer=1.-smoothstep(edge-.05,edge,reach);
 float root=smoothstep(0.,.05,reach);
 // No full-sheet opacity floor: the bulk is separated water threads and
 // aerated clusters with actual clear holes between them, even close up.
 float micro=noise(p*62.+vec2(age*5.,-age*4.));
 float droplets=smoothstep(.57,.72,grain*.65+micro*.35);
 float waterThreads=filaments*(1.-crest*.68)*(1.-dispersal*.70);
 float foamClusters=(.14+.86*filaments)*droplets*(.52+.48*lace);
 float holes=1.-pockets*mix(.70,1.,dispersal);
 float body=waterThreads*.16+foamClusters*2.6;
 float alpha=clamp(root*outer*body*holes*vStrength*2.2,0.,.85);
 if(alpha<.012)discard;
 vec3 water=mix(vec3(.025,.24,.34),vec3(.12,.49,.58),swell*.55+roll*.45);
 vec3 foam=mix(water,vec3(.93,.98,1.),clamp(foamClusters*3.8+crest*.20,0.,1.));
 gl_FragColor=vec4(foam,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});plumeMaterial.allowOverride=false;
 const mesh=new T.Mesh(geometry,material);mesh.name='Surfer foam wake';mesh.frustumCulled=false;mesh.renderOrder=3;
 const PLUME_BANDS=12,plumeGeo=new T.BufferGeometry(),plumePos=new Float32Array(CAPACITY*PLUME_BANDS*3),plumeUv=new Float32Array(CAPACITY*PLUME_BANDS*2),plumeAlpha=new Float32Array(CAPACITY*PLUME_BANDS),plumeIndex:number[]=[];
 for(let i=0;i<CAPACITY-1;i++)for(let band=0;band<PLUME_BANDS-1;band++){const a=i*PLUME_BANDS+band;plumeIndex.push(a,a+1,a+PLUME_BANDS,a+1,a+PLUME_BANDS+1,a+PLUME_BANDS);}
 plumeGeo.setAttribute('position',new T.BufferAttribute(plumePos,3).setUsage(T.DynamicDrawUsage));plumeGeo.setAttribute('uv',new T.BufferAttribute(plumeUv,2).setUsage(T.DynamicDrawUsage));plumeGeo.setAttribute('strength',new T.BufferAttribute(plumeAlpha,1).setUsage(T.DynamicDrawUsage));plumeGeo.setIndex(plumeIndex);plumeGeo.setDrawRange(0,0);
 const plume=new T.Mesh(plumeGeo,plumeMaterial);plume.name='Loaded-turn foam sheet';plume.frustumCulled=false;plume.renderOrder=4;mesh.add(plume);
 const curls=createRailSprayCurls(CAPACITY);mesh.add(curls.mesh);
 const count=CAPACITY*DROPS+JETS,sprayGeometry=new T.BufferGeometry(),sprayPositions=new Float32Array(count*3),sprayAlpha=new Float32Array(count),radii=new Float32Array(count),mist=new Float32Array(count),velocities=new Float32Array(count*3);
 for(const [name,array,itemSize] of [['position',sprayPositions,3],['strength',sprayAlpha,1],['radius',radii,1],['mist',mist,1],['velocity',velocities,3]] as const)sprayGeometry.setAttribute(name,new T.BufferAttribute(array,itemSize).setUsage(T.DynamicDrawUsage));
 sprayGeometry.setDrawRange(0,0);const sprayMaterial=createSurfSprayMaterial(1),spray=new T.Points(sprayGeometry,sprayMaterial);spray.name='Rail droplets and mist';spray.frustumCulled=false;spray.renderOrder=4;sizeSurfSpray(spray);mesh.add(spray);
 const tangent=new T.Vector3(),side=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),velocity=new T.Vector3(),ejection=new T.Vector3();
 let visibleDrops=0;
 return {mesh,sprayMaterial,get metrics(){return {stations:geometry.drawRange.count?geometry.drawRange.count/6+1:0,visibleDrops,capacity:count,drawCalls:4};},update(m:SurfMotion|undefined,time:number,s:WaveSettings,wind:WindVector=CALM,board?:WakeBoard){
  mesh.visible=!!m;if(!m)return;material.uniforms.wakeTime.value=m.age;plumeMaterial.uniforms.wakeTime.value=m.age;visibleDrops=0;alphas.fill(0);plumeAlpha.fill(0);sprayAlpha.fill(0);
  curls.begin();const path=m.path.slice(-CAPACITY),contacts=path.map(h=>faceContact(h.x,h.u,time,s));
  path.forEach((h,i)=>{
   const c=contacts[i],next=path[Math.min(i+1,path.length-1)],prev=path[Math.max(0,i-1)],nextContact=contacts[Math.min(i+1,path.length-1)];
   tangent.copy(nextContact.position).sub(contacts[Math.max(0,i-1)].position);
   const length=tangent.length(),interval=next.age-prev.age;if(length<1e-6)tangent.copy(c.along);else tangent.multiplyScalar(1/length);
   side.crossVectors(tangent,c.normal).normalize();
   // Ordinary face turns already plane hard enough to throw a substantial
   // wake; reserve the upper end of the ramp for genuinely fast sections.
   // A believable wake should build at normal surfing speeds, not only during
   // a near-max-speed boost. Keep low-speed paddling quiet, then plane earlier.
   const speed=clamp(h.speed??(interval>0?length/interval:m.speed),0,24),planing=T.MathUtils.smoothstep(speed,.45,4.4);
   const rail=clamp(Math.abs(h.bank)/.6,0,1),carve=clamp(h.spray??rail*.42,0,1),load=clamp(Math.sqrt(rail)*.80+Math.sqrt(carve)*.45,0,1)*planing;
   const age=Math.max(0,m.age-h.age),gap=next.age-h.age,distance=age*speed;
   // The newest wash hugs the board, then broadens as projected water travels
   // away from the rail. Distance, rather than time alone, keeps faster rides
   // throwing a larger wake without making the near-board root oversized.
   const growth=.20+.80*T.MathUtils.smoothstep(distance,.25,8.5);
   const width=(.14+rail*.24+carve*.30+Math.min(distance,12)*.035)*1.55*growth*(.94+.06*seed(h.age*31));
   const turnSide=sprayExitSide(h.bank),outside=turnSide*(.13+rail*.16+carve*.12)*growth;
   a.copy(c.position).addScaledVector(tangent,BOARD.tail+.16).addScaledVector(c.normal,.045).addScaledVector(side,-width+outside);
   b.copy(c.position).addScaledVector(tangent,BOARD.tail+.16).addScaledVector(c.normal,.045).addScaledVector(side,width+outside);
   a.toArray(positions,i*6);b.toArray(positions,i*6+3);coords.set([0,h.age,1,h.age],i*4);
   // Fade BOTH ends, including the last water contact left behind at takeoff.
   // Bring the fresh water up to the tail; a 90 ms fade left a visible
   // board-length gap at speed before the wake became readable.
   const ends=T.MathUtils.smoothstep(h.age-path[0].age,0,.16)*T.MathUtils.smoothstep(age,0,.025);
   const fade=Math.max(0,1-age/5.2),foamStrength=clamp(ends*Math.pow(fade,1.30)*planing*(.88+load*.34)*WAKE_INTENSITY,0,1);alphas[i*2]=alphas[i*2+1]=foamStrength;
   // The rail roots a compact, curled sheet; the crest rolls outward and
   // slightly back instead of stretching into a triangular billboard.
   const plumeLoad=T.MathUtils.smoothstep(load,.10,.42),plumeFade=Math.pow(Math.max(0,1-age/1.25),1.1);
   // The lofted throw is a fresh burst, not a second long-lived wake ribbon.
   // Keeping it short prevents the widening fan from stretching into a flat
   // triangular panel over several seconds of path history.
   const sheet=ends*plumeFade*plumeLoad*planing*Math.abs(turnSide)*WAKE_INTENSITY,flutter=Math.sin(h.age*9.7+seed(Math.round(h.age*34)+7)*6.28318)*.18;
   const burst=.68+seed(Math.round(h.age*120)+17)*.50;
   const lateral=[-.025,.015+load*.045,.065+load*.12,.12+load*.22,.19+load*.35,.27+load*.50,.36+load*.67,.46+load*.84,.56+load*1.0,.65+load*1.12,.65+load*1.05,.48+load*.72];
   const lift=[.018,.045+load*.09,.10+load*.21,.18+load*.38,.29+load*.60,.41+load*.83,.51+load*1.05,.58+load*1.23,.61+load*1.35,.59+load*1.39,.38+load*1.08,.16+load*(.70+flutter+speed/24*.08)];
   const trail=[.22,.25,.29,.34,.39,.44,.49,.54,.58,.63,.66,.58],bandAlpha=[.94,.98,1,1,.99,.97,.94,.89,.82,.76,.61,.42];
   for(let band=0;band<PLUME_BANDS;band++){
    const vertex=i*PLUME_BANDS+band;
    const crossShift=outside+turnSide*lateral[band]*2.08*growth*burst;
    a.copy(c.position).addScaledVector(tangent,BOARD.tail+.16-trail[band]*.18).addScaledVector(c.normal,.025).addScaledVector(side,crossShift);
    // Lateral distance lies along the sloping face, but thrown water rises
    // into the air; cancel the face's vertical component before adding lift.
    const fall=4.905*Math.max(0,age-.40)**2*(band/(PLUME_BANDS-1));
    a.y+=Math.max(.015,lift[band]*2.02*growth*burst-fall)-side.y*crossShift;
    a.toArray(plumePos,vertex*3);
    // The shared foam shader feathers at u=0 and u=1. Keep this narrower
    // plume profile inside its soft region so the rail root and crest render.
    plumeUv[vertex*2]=.10+band/(PLUME_BANDS-1)*.80;plumeUv[vertex*2+1]=h.age;
    plumeAlpha[vertex]=sheet*bandAlpha[band];
   }
   if(gap>.2){alphas[i*2]=alphas[i*2+1]=0;for(let band=0;band<PLUME_BANDS;band++)plumeAlpha[i*PLUME_BANDS+band]=0;}
   if(age>1.9)return;
   const emissionTime=time-age,origin=faceContact(h.x,h.u,emissionTime,s),nextOrigin=gap>0&&gap<.2?faceContact(next.x,next.u,emissionTime+gap,s):origin;
   const before=faceContact(h.x,h.u,emissionTime-.02,s),after=faceContact(h.x,h.u,emissionTime+.02,s);
   const waterVelocity=after.position.sub(before.position).multiplyScalar(25);
   if(turnSide&&planing>.1){
    a.copy(origin.position).addScaledVector(tangent,BOARD.tail+.14).addScaledVector(side,turnSide*.16).addScaledVector(origin.normal,.035);
    curls.emit(a,waterVelocity,ejection.copy(side).multiplyScalar(turnSide),origin.normal,age,load,h.age,wind);
   }
   for(let j=0;j<DROPS;j++){
    const index=i*DROPS+j,r=seed(Math.round(h.age*120)*71+j),r2=seed(j*131+Math.round(h.age*120)*47),isMist=j<Math.floor(DROPS*(.84+.12*load));
    // No interval can bridge a flight or invent new water contacts.
    const between=gap>0&&gap<.2?(j+.5)/DROPS:0,particleAge=age-gap*between;
    const life=isMist?1.15+load*.72:.44+load*.68;
    if(particleAge<0||particleAge>life||planing<.01||r2>(.15+load*.85))continue;
    const sign=turnSide||(j%2?1:-1),fan=.25+r*.75;
    // Keep the spray mass near its source: the old 10+ m/s lateral throw made
    // bright, isolated beads that sailed away from the rail like confetti.
    // A slower, heavier arc lets the connected foam curtain read first, with
    // a fine salt mist lifting above it and falling back onto the face.
    const sideThrow=isMist?1.5+load*(6+r*2.4):1.2+load*(4.2+r*1.8),liftThrow=isMist?1.4+load*(3+r*1.7):1.2+load*(2+r*1.6);
    velocity.copy(waterVelocity).addScaledVector(tangent,speed*.10-.8).addScaledVector(side,sign*sideThrow*fan).addScaledVector(origin.normal,liftThrow);
    a.lerpVectors(origin.position,nextOrigin.position,between).addScaledVector(tangent,BOARD.tail+.14+(r2-.5)*.16).addScaledVector(side,sign*.18).addScaledVector(origin.normal,.035).addScaledVector(velocity,particleAge);
    a.y-=4.905*particleAge*particleAge;const drift=windDrift(particleAge,isMist?.8:.25);a.x+=wind[0]*drift;a.z+=wind[1]*drift;
    const clearance=b.copy(a).sub(c.position).dot(c.normal),settle=T.MathUtils.smoothstep(clearance,-.03,.10);
    const fadeIn=T.MathUtils.smoothstep(particleAge,0,.045),fadeOut=Math.pow(Math.max(0,1-particleAge/life),isMist?1.2:.65);
    sprayAlpha[index]=settle*fadeIn*fadeOut*planing*(isMist?.40+load*.20:.72)*(.5+load*.5)*WAKE_INTENSITY;if(sprayAlpha[index]>.001)visibleDrops++;
    a.toArray(sprayPositions,index*3);velocity.y-=9.81*particleAge;velocity.toArray(velocities,index*3);mist[index]=isMist?1:0;
    // Fine mist stays as airy grain; coarse drops remain readable but small.
    radii[index]=isMist?.055+Math.min(particleAge,1.1)*.055+r*.015:.009+r*.020;
   }
  });
  let jetCount=0;
  if(board?.grounded&&m.speed>1){
   const contact=faceContact(m.x,m.u,time,s),load=clamp(Math.max(Math.sqrt(Math.abs(m.bank)/.6),board.lipSlide??0),0,1),speed=T.MathUtils.smoothstep(m.speed,.45,4.4);
   tangent.set(1,0,0).applyQuaternion(board.quaternion);side.crossVectors(tangent,contact.normal).normalize();
   const wet=(local:T.Vector3)=>{const p=local.applyQuaternion(board.quaternion).add(board.position),water=board.surface?.(p,m.u)??projectToFace(p,m.u,time,s);return {water,gap:p.sub(water.position).dot(water.normal)};};
   // Keep live spray at the tail. A rail-long wash used to put a milky strip
   // directly beneath the board and made it look as if the board was dragging foam.
   const origins=[-1,1].map(sign=>{
    const x=BOARD.tail+.14,z=sign*boardWidth((x-BOARD.tail)/BOARD.length)*.9,tail=wet(new T.Vector3(x,boardBottom(x,z),z));
    // Lip-slides can lift the rear rail clear of the analytic face; keep their
    // displaced-water jet anchored to the projected tail contact.
    return (board.lipSlide??0)>.5?{water:tail.water,gap:0}:tail;
   });
   const exitSide=sprayExitSide(m.bank),tailWet=origins.some(origin=>origin.gap<=.09);
   for(let j=0;j<JETS;j++){
    // A carve displaces water under the hull and out of the opposite tail
    // edge. That exit may be above the face while the loaded rail is wet.
    // Never replace it with a jet on the clean/inside edge just because that
    // edge is lower. In trim both wet tail corners can leave a narrow trail.
    const edge=exitSide?(exitSide>0?1:0):j%2,{water,gap}=origins[edge];
    if(exitSide?!tailWet:gap>.09)continue;
    const r=seed(j*23),r2=seed(j*17+5),grain=seed(j*43+19),fine=j<Math.floor(JETS*(.94+.04*load)),life=(fine?.52:.34)+r2*(fine?.22:.11);
    // Irrational phase spacing avoids the dotted clockwork arc of a regular
    // emitter. A loaded carve uses only the outward tail exit; straight-line
    // spray still fans from both rails behind the tail.
    const phase=((m.age*(fine?2.15:2.65)+seed(j*7+31)*.61803398875)%1+1)%1,t=phase*life,index=path.length*DROPS+j;
    const sign=exitSide||(edge?1:-1),sideJitter=(r-.5)*(.10+load*.30),sideThrow=fine?1.1+load*(5.6+grain*2.4):1.0+load*(4.2+grain*2.0),liftThrow=fine?.9+load*(3+grain*1.8):.8+load*(2.2+grain*1.5);
    velocity.copy(tangent).multiplyScalar(-m.speed*(.58+r*.38)).addScaledVector(side,sign*sideThrow+sideJitter).addScaledVector(water.normal,liftThrow);
    a.copy(water.position).addScaledVector(water.normal,.025).addScaledVector(side,sideJitter*.45).addScaledVector(velocity,t);a.y-=4.905*t*t;const drift=windDrift(t,fine?.9:.42);a.x+=wind[0]*drift;a.z+=wind[1]*drift;a.toArray(sprayPositions,index*3);velocity.y-=9.81*t;velocity.toArray(velocities,index*3);
    mist[index]=fine?1:0;radii[index]=fine?.065+t*.10+grain*.025:.009+r2*.020;
    sprayAlpha[index]=speed*T.MathUtils.smoothstep(t,0,.012)*Math.pow(Math.max(0,1-t/life),fine?.72:.58)*(fine?.34+load*.15:.64)*WAKE_INTENSITY;if(sprayAlpha[index]>.001)visibleDrops++;
   }
   jetCount=JETS;
  }
  // A new landing begins a separate strip; never span the airborne interval.
  let indexCount=0,plumeIndexCount=0;const index=geometry.index!,plumeIndexAttribute=plumeGeo.index!;
  for(let i=0;i<path.length-1;i++)if(path[i+1].age-path[i].age<=.2){const a=i*2;for(const v of [a,a+1,a+2,a+1,a+3,a+2])index.setX(indexCount++,v);for(let band=0;band<PLUME_BANDS-1;band++){const n=i*PLUME_BANDS+band;for(const v of [n,n+1,n+PLUME_BANDS,n+1,n+PLUME_BANDS+1,n+PLUME_BANDS])plumeIndexAttribute.setX(plumeIndexCount++,v);}}
  index.needsUpdate=true;plumeIndexAttribute.needsUpdate=true;geometry.setDrawRange(0,indexCount);plumeGeo.setDrawRange(0,plumeIndexCount);for(const attribute of Object.values(geometry.attributes))attribute.needsUpdate=true;for(const attribute of Object.values(plumeGeo.attributes))attribute.needsUpdate=true;
  curls.commit();sprayGeometry.setDrawRange(0,path.length*DROPS+jetCount);for(const attribute of Object.values(sprayGeometry.attributes))attribute.needsUpdate=true;
 },dispose(){curls.dispose();mesh.removeFromParent();geometry.dispose();plumeGeo.dispose();material.dispose();plumeMaterial.dispose();sprayGeometry.dispose();sprayMaterial.dispose();}};
}
