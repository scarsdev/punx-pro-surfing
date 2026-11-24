import * as THREE from 'three';
import {followLight} from './effect-light';
import {createBarrelImpactClouds} from './barrel-impact-clouds';
import {sprayLayers} from './water-v5';
import {CALM,TEN_KNOTS,windDrift,type WindVector} from './wind';
import {barrelDimensions,bayWall,breakDistance,localWaveSettings,naturalCrest,localWavePitch,peelPosition,waveLineSections,sampleTravellingWave,travellingWaveColumn,sampleTravellingWaveAt,smooth,waveLifecycle,type WaveSettings} from './wave';
import {crestAt,hardShoreClip,upThePoint} from './break-profile';
import {performanceWave} from './initial-breaks';

// Wind strips the falling leading edge, independently of landing whitewater.
export function crestEmission(x:number,time:number,s:WaveSettings){
 if(time<0)return 0;
 const state=waveLifecycle(time,s),d=breakDistance(x,state.peelTime,s),b=barrelDimensions(s,x);
 const settled=smooth(.96,1,state.breaking)*smooth(b.contact,b.closure,d);
 // The first 30 m ahead of the pocket feathers gently from its leading edge.
 // Behind the pocket retain launch spray, then hand over to impact whitewater.
 const envelope=d<0?smooth(-30,0,d):1,breaking=smooth(.08,.65,state.breaking);
 // (None here at all: the same zero without sampling the lip's shape.)
 if(breaking===0||envelope===0||settled===1)return 0;
 const column=travellingWaveColumn(x,time,s,state),tip=sampleTravellingWaveAt(column,4/7),roof=sampleTravellingWaveAt(column,5/7);
 const drop=(roof[1]-tip[1])/localWaveSettings(s,x).height;
 const launch=2.2*smooth(.10,.30,drop)*(1-.55*smooth(.55,.85,drop));
 return breaking*envelope*(1-settled)*(d<0?1.3:Math.max(.8,launch));
}

/** A bay's standing wall (wave.ts BAY_WALL) feathers along its whole crest ahead of the curl: spray torn off
 * the top and blown back over it, as Waimea's walls show across the bay on a big day (user, Oct 2026). In
 * bursts along the wall, strongest where it stands tallest, none before the wave has stood up. */
export const WALL_FEATHER={share:.3,ahead:[6,320] as const,life:[1.4,2.6] as const,blowBack:[3,7] as const,rise:[1.2,3.4] as const};
/** How much of V6 · Reef's wall feathering a wind draws out (the player, Nov 24 2026: "less feathered crests unless
 * its windy"): `calm` of it in still air, all of it from a 10 kn wind (smoothly, from 2 kn). A bay's own wall is not
 * touched. */
export function reefFeatherWind(wind:WindVector,calm:number){
 return calm+(1-calm)*smooth(.2,1,Math.hypot(wind[0],wind[1])/TEN_KNOTS);
}
/** `reach`: a standing wall's own (V6 · Reef at every break, reef-look.ts), in place of a bay's. */
export function wallFeatherEmission(x:number,time:number,s:WaveSettings,reach=0){
 const bay=bayWall(s)??(reach>0&&!s.secret?{reach}:undefined);if(!bay||time<0)return 0;
 const state=waveLifecycle(time,s),d=breakDistance(x,state.peelTime,s);
 if(d>-WALL_FEATHER.ahead[0])return 0;
 const bursts=.55+.45*Math.sin(x*.07+time*.9)*Math.sin(x*.023-time*.4);
 return smooth(.55,.9,state.breaking)*smooth(-Math.min(bay.reach,WALL_FEATHER.ahead[1]),-bay.reach*.5,d)*Math.max(0,bursts);
}

/** NATURAL CREST's feathering (wave.ts naturalCrest; the user, Nov 15 2026: the lip "should have variations of
 * crumbling degrees moving out into no crumbling at all on the shoulder as on the shoulder the lip is not about to break
 * there"): spray torn off the crest's top ahead of the curl and blown back over it, in patches along the line (some
 * stretches feathering, some clean, different on every wave); none past `ahead[1]` m ahead (the far shoulder is still a swell),
 * growing to all of it `full` m ahead and on to `ahead[0]` m from the curl (crestEmission's own spray from there). Full
 * in a 10 kn offshore, `calm` of it in no wind, none in a 10 kn onshore (which crumbles a crest rather than tearing it
 * back). Born `behind` m seaward of the crest's top and `lift` m up, never over the face (the user wants no white patches
 * on a lip: lip-streaks). Its own `extra` particles past the crest spray's, so the barrel's spray keeps all of its. */
export const NATURAL_FEATHER={extra:2400,ahead:[4,140] as const,full:30,calm:.35,life:[1.1,2.2] as const,blowBack:[2,5] as const,
 rise:[.8,2.6] as const,size:[1.2,.14] as const,alpha:[.55,.9] as const,behind:.9,lift:.1};
/** How much a wind feathers a crest (NATURAL_FEATHER): `calm` in none, 1 in a 10 kn offshore (up to 1.4 stronger), 0 in a
 * 10 kn onshore. */
export function featherWind(wind:WindVector){
 const off=-wind[1]/TEN_KNOTS,N=NATURAL_FEATHER;
 return off>=0?N.calm+(1-N.calm)*Math.min(1.4,off):N.calm*Math.max(0,1+off);
}
/** 0-1: where along the line NATURAL_FEATHER's crest is breaking up: stretches 15-40 m long, fixed in the water,
 * reshaping slowly and different on every wave, with a quicker flicker over them. */
export function featherPatches(x:number,time:number,s:WaveSettings){
 const p=((s.profile?.seed??1)*.1+(s.waveVariant??0)*.618)*2.399963;
 const stretch=.5*Math.sin(x*.153+p-time*.05)+.32*Math.sin(x*.273-p*1.7+time*.08)+.18*Math.sin(x*.449+p*2.9-time*.11);
 const flicker=.55+.45*Math.sin(x*.37+time*1.3)*Math.sin(x*.13-time*.55);
 return smooth(-.4,.8,stretch)*flicker;
}
export function naturalFeatherEmission(x:number,time:number,s:WaveSettings,wind:WindVector=CALM){
 if(time<0||!naturalCrest(s))return 0;
 const N=NATURAL_FEATHER,state=waveLifecycle(time,s),d=breakDistance(x,state.peelTime,s);
 if(d>-N.ahead[0]||d<-N.ahead[1])return 0;
 return smooth(.55,.9,state.breaking)*smooth(-N.ahead[1],-N.full,d)*(1-smooth(-N.ahead[0]-6,-N.ahead[0],d))*featherPatches(x,time,s)*featherWind(wind);
}

/** A performance wave's crumbling lip (initial-breaks.ts: Lowers; the user's Trestles clips): spray tossed up off its
 * edge as it tips over, from `window[0]` m before the curl (where the edge starts whitening) to just past where it
 * lands, in bursts along the line: thrown up (`rise`, m/s) and forward (`forward`), falling back onto the face, the
 * fine mist blown off the top by the wind. A share of the crest spray's particles. */
export const LIP_CRUMBLE_SPRAY={share:.3,window:[-9,6] as const,life:[.7,1.5] as const,rise:[1.6,4] as const,forward:[.2,1.6] as const};
export function lipCrumbleEmission(x:number,time:number,s:WaveSettings){
 if(time<0||s.secret||!performanceWave(s.profile?.id))return 0;
 const state=waveLifecycle(time,s),d=breakDistance(x,state.peelTime,s),[a,b]=LIP_CRUMBLE_SPRAY.window;
 if(d<a||d>b)return 0;
 const bursts=.5+.5*Math.sin(x*.9+time*2.3)*Math.sin(x*.31-time*1.1);
 return smooth(.9,1,state.breaking)*smooth(a,a+4,d)*(1-smooth(b-3,b,d))*(.35+.65*Math.max(0,bursts));
}

export function lipSprayAnchor(x:number,time:number,s:WaveSettings){
 // 4/7 is the outside end of the rounded lip tip, not the roof at 5/7.
 const p=sampleTravellingWave(x,4/7,Math.max(0,time),s);
 return [p[0],p[1],p[2]] as const;
}

/** Round droplets/mist belong to breaking water only. The unbroken lead-in
 * uses feather ribbons, ragged mist veils and fine elongated spray instead. */
export function lipDropletEmission(x:number,time:number,s:WaveSettings){
 const d=breakDistance(x,waveLifecycle(time,s).peelTime,s),broken=smooth(0,2,d);
 return broken===0?0:crestEmission(x,time,s)*broken;
}

export function createCrestSpray(){
 // (NATURAL_FEATHER's particles follow the crest spray's own `count`, drawn only while it is on.)
 const count=7200,total=count+NATURAL_FEATHER.extra,positions=new Float32Array(total*3),alpha=new Float32Array(total),sizes=new Float32Array(total);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('sprayAlpha',new THREE.BufferAttribute(alpha,1));
 geometry.setAttribute('spraySize',new THREE.BufferAttribute(sizes,1));
 geometry.setDrawRange(0,count);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelScale:{value:700},night:{value:0},tint:{value:new THREE.Color(0xffffff)},v5:{value:0},pointLimit:{value:45},spraySun:{value:new THREE.Vector3(0,1,0)},billow:{value:0},tubeAerosol:{value:0}},
 vertexShader:`attribute float sprayAlpha,spraySize;uniform float pixelScale,pointLimit,billow,tubeAerosol;varying float opacity;varying vec3 sprayWorld;
 void main(){sprayWorld=(modelMatrix*vec4(position,1.)).xyz;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
 gl_PointSize=clamp(spraySize*pixelScale/max(.5,-p.z),1.,pointLimit);opacity=sprayAlpha*(billow>.5?smoothstep(.7,4.5,-p.z):1.)*mix(1.,smoothstep(3.,12.,-p.z),tubeAerosol);}`,
 fragmentShader:`varying float opacity;varying vec3 sprayWorld;uniform vec3 tint,spraySun;uniform float v5,billow,night;
 float mistHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float mistNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mistHash(i),mistHash(i+vec2(1,0)),f.x),mix(mistHash(i+vec2(0,1)),mistHash(i+vec2(1)),f.x),f.y);}
 void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;
 float edge=exp(-4.*r)*(1.-smoothstep(.55,1.,r));
 if(billow>.5)edge*=.35+.65*mistNoise(p*4.+sprayWorld.xz*.6);
 gl_FragColor=vec4(mix(vec3(1.),tint,.15),opacity*edge);
 if(v5>.5){
  float backlight=pow(max(dot(normalize(sprayWorld-cameraPosition),spraySun),0.),5.);
  vec3 light=mix(vec3(.83,.91,.96),tint,.38)+tint*backlight*.7;
  gl_FragColor=vec4(light,opacity*edge*(.85+backlight*.3));
 }
 // (By moonlight its mist mostly fades: lit, the plume down the line read as a beam over the glowing sea.)
 gl_FragColor.a*=1.-.7*night;
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});followLight(material);
 const mesh=new THREE.Points(geometry,material);mesh.frustumCulled=false;
 const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};
 // Per-particle seeds never change: hashed once (Float64, so bit-identical to hashing them every frame).
 const seeds=(k:number)=>Float64Array.from({length:total},(_,i)=>random(i+k));
 const r4=seeds(4),r11=seeds(11),r29=seeds(29),r51=seeds(51),r61=seeds(61),r83=seeds(83);
 // Birth anchors do not change during a particle lifetime. Cache the costly
 // wave queries, while evaluating motion/fade at each rendered frame.
 // (Most launches carry no spray, strength 0: they skip the lip's wave samples, and are parked fully transparent far
 // below the sea, out of every view, so they cost no fill and the buffers stay a function of time and settings alone.)
 const NOWHERE=[0,0,0] as const,PARKED=-1e9;
 const launches:({cycle:number;p:readonly number[];strength:number;fall:number}|undefined)[]=new Array(total);
 const hide=(i:number)=>{positions[i*3]=positions[i*3+2]=0;positions[i*3+1]=PARKED;sizes[i]=0;alpha[i]=0;};
 let launchKey='';
 /** `featherReach`: V6 · Reef's standing wall feathering at any break (m ahead of the curl; 0 none; a bay its own);
  * `featherGain`: how much of it there is (reefFeatherWind: fewer and fainter in still air). */
 function update(time:number,s:WaveSettings,pixels:number,wind:WindVector=CALM,enhanced=false,featherReach=0,featherGain=1){
  const key=JSON.stringify(s)+enhanced+featherReach;if(key!==launchKey){launches.fill(undefined);launchKey=key;}
  const currentPocket=peelPosition(waveLifecycle(time,s).peelTime,s),contact=barrelDimensions(s).contact,bayOwn=bayWall(s),bay=bayOwn??(featherReach>0&&!s.secret?{reach:featherReach}:undefined);
  const crumbles=!bayOwn&&!s.secret&&!!performanceWave(s.profile?.id);
  material.uniforms.pixelScale.value=pixels;
  material.uniforms.v5.value=enhanced?1:0;
  material.uniforms.pointLimit.value=s.secret?12:enhanced?96:45;
  material.uniforms.tubeAerosol.value=s.secret?1:0;
  for(let i=0;i<count;i++){
   const layer=sprayLayers[i%3];
   // (Off a bay's standing wall a share feathers along its crest ahead of the curl: WALL_FEATHER.)
   const feather=!!bay&&i%10<WALL_FEATHER.share*10;
   // (Off a performance wave's crumbling lip a share is tossed up off its edge: LIP_CRUMBLE_SPRAY.)
   const crumble=crumbles&&i%10>=10-LIP_CRUMBLE_SPRAY.share*10;
   if(crumble){
    const C=LIP_CRUMBLE_SPRAY,life=C.life[0]+r4[i]*(C.life[1]-C.life[0]),age=((time/life+r11[i])%1)*life,birth=time-age;
    const cycle=Math.floor(time/life+r11[i]);let launch=launches[i];
    if(!launch||launch.cycle!==cycle){
     const pocket=peelPosition(waveLifecycle(birth,s).peelTime,s),x=pocket-C.window[1]+r29[i]*(C.window[1]-C.window[0]);
     const emission=lipCrumbleEmission(x,birth,s)*upThePoint(s.profile?.id,x);
     if(emission===0)launch={cycle,p:NOWHERE,strength:0,fall:0};
     else{const p=sampleTravellingWave(x,3/7,Math.max(0,birth),s);launch={cycle,p:[p[0],p[1],p[2]],strength:emission*(1-hardShoreClip(s.profile,x,p[2])),fall:0};}
     launches[i]=launch;
    }
    const {p,strength}=launch,a=age/life,mist=i%3!==0;
    if(strength===0){hide(i);continue;}
    const rise=C.rise[0]+r61[i]*(C.rise[1]-C.rise[0]),forward=C.forward[0]+r83[i]*(C.forward[1]-C.forward[0]);
    positions[i*3]=p[0]+age*((r51[i]-.5)*1.4);
    // Droplets fall back onto the face; the mist hangs and drifts.
    positions[i*3+1]=p[1]+age*rise*(mist?.6:1)-(mist?1.2:4.9)*age*age;
    positions[i*3+2]=p[2]+age*(s.waveSpeed/3.6+forward);
    const drift=windDrift(age,mist?1:.35);positions[i*3]+=wind[0]*drift;positions[i*3+2]+=wind[1]*drift;
    sizes[i]=(mist?.55:.08)*(1+a*(mist?2.2:.6))*Math.sqrt(s.height/4.2);
    alpha[i]=Math.min(.8,strength*(mist?.42:.85))*smooth(0,.05,a)*(1-smooth(.5,1,a));
    continue;
   }
   const life=feather?WALL_FEATHER.life[0]+r4[i]*(WALL_FEATHER.life[1]-WALL_FEATHER.life[0]):enhanced?layer.life*(.8+r4[i]*.4):.45+r4[i]*.45,age=((time/life+r11[i])%1)*life,birth=time-age;
   const cycle=Math.floor(time/life+r11[i]);let launch=launches[i];
   if(feather&&(!launch||launch.cycle!==cycle)){
    const pocket=peelPosition(waveLifecycle(birth,s).peelTime,s),x=pocket+WALL_FEATHER.ahead[0]+r29[i]*(WALL_FEATHER.ahead[1]-WALL_FEATHER.ahead[0]);
    // (V6 · Reef's own wall in light air: fewer of them feather, and those fainter.)
    const gain=bayOwn?1:featherGain,emission=r51[i]>gain*1.15?0:wallFeatherEmission(x,birth,s,featherReach)*upThePoint(s.profile?.id,x)*gain;
    // (From the crest's top, just behind the roof: the wall hasn't thrown a lip yet.)
    if(emission===0)launch={cycle,p:NOWHERE,strength:0,fall:0};
    else{const p=sampleTravellingWave(x,3/7+.02,Math.max(0,birth),s);launch={cycle,p:[p[0],p[1],p[2]],strength:emission*(1-hardShoreClip(s.profile,x,p[2])),fall:0};}
    launches[i]=launch;
   }
   if(feather){
    const {p,strength}=launch!,a=age/life;
    if(strength===0){hide(i);continue;}
    const back=WALL_FEATHER.blowBack[0]+r83[i]*(WALL_FEATHER.blowBack[1]-WALL_FEATHER.blowBack[0]),rise=WALL_FEATHER.rise[0]+r61[i]*(WALL_FEATHER.rise[1]-WALL_FEATHER.rise[0]);
    // Torn off the top and blown back over it (seaward, against the wave's travel), rising as a veil.
    positions[i*3]=p[0]+age*((r51[i]-.5)*1.6);
    positions[i*3+1]=p[1]+age*rise-.35*age*age;
    positions[i*3+2]=p[2]+age*(s.waveSpeed/3.6-back);
    const drift=windDrift(age,1);positions[i*3]+=wind[0]*drift;positions[i*3+2]+=wind[1]*drift;
    // (A veil, not puffs: broad faint mist overlapping, with fine droplets in it.)
    sizes[i]=(i%3?2:.18)*(1+a*2.5)*Math.sqrt(s.height/4.2);
    alpha[i]=Math.min(.75,strength*(i%3?.38:.9))*smooth(0,.08,a)*(1-smooth(.4,1,a));
    continue;
   }
   if(!launch||launch.cycle!==cycle){
    const birthState=waveLifecycle(birth,s),pocket=peelPosition(birthState.peelTime,s);
    const pocketShare=birthState.breaking<.98?.30:.65;
    // A section down the line feathering and pitching ahead of the curl takes a share of the pocket's spray.
    const section=s.secret?undefined:waveLineSections(s).find(o=>birthState.peelTime>o.onset-4&&pocket<o.peak+40);
    const atSection=section&&i<count*pocketShare*.4;
    const x=atSection?section.peak-24+r29[i]*48:i<count*pocketShare?pocket-18+r29[i]*48:i<count*.9?-180+r29[i]*300:-600+r29[i]*1200;
    const emission=lipDropletEmission(x,birth,s)*upThePoint(s.secret?undefined:s.profile?.id,x);
    if(emission===0)launch={cycle,p:NOWHERE,strength:0,fall:0};
    else{
     const p=lipSprayAnchor(x,birth,s),previous=lipSprayAnchor(x,birth-.04,s);
     // (None off a lip that has met a hard shore, a point's rock edge: HARD_SHORE.)
     const strength=emission*(s.secret?1:1-hardShoreClip(s.profile,x,p[2]));
     launch={cycle,p,strength,fall:Math.max(-4,Math.min(0,(p[1]-previous[1])/.04))};
    }
    launches[i]=launch;
   }
   const {p,strength,fall}=launch,a=age/life;
   if(strength===0){hide(i);continue;}
   positions[i*3]=p[0]+age*((r51[i]-.5)*2.2);
   // Inherit descent; fine mist hangs briefly above the moving tip rather
   // than forming an upward fountain along the stationary crown.
   positions[i*3+1]=p[1]+fall*age*.3+age*(.3+r61[i]*1.2)-.9*age*age;
   positions[i*3+2]=p[2]+age*(s.waveSpeed/3.6+.7+r83[i]*1.6)-age*age*.5;
   const mist=i%3!==0;
   const drift=windDrift(age,enhanced?layer.coupling:mist?1:.45);
   positions[i*3]+=wind[0]*drift;
   positions[i*3+2]+=wind[1]*drift;
   sizes[i]=(mist?.78:.085)*(1+a*2.5)*Math.sqrt(s.height/4.2);
   alpha[i]=Math.min(.85,strength*(mist?.5:.8))*smooth(0,.025,a)*(1-smooth(.6,1,a));
   if(enhanced){
    positions[i*3+1]+=(.9-layer.gravity)*age*age;
    sizes[i]=layer.size*(1+a*layer.expansion)*Math.sqrt(s.height/4.2);
    alpha[i]=Math.min(.85,strength*layer.opacity)*smooth(0,.04,a)*(1-smooth(.5,1,a));
    // Fine falling drops remain, but a broad mist veil on the rideable sheet
    // defeats refraction. Dense aerosol belongs beyond landing.
    const d=currentPocket-positions[i*3];
    if(mist)alpha[i]*=.2+.8*smooth(contact,contact+4,d);
    if(s.secret){sizes[i]*=mist?.7:.5;alpha[i]*=.6;}
   }
  }
  // (NATURAL_FEATHER: off the shoulder's crest, in its own particles past the crest spray's.)
  const natural=naturalCrest(s);geometry.setDrawRange(0,natural?total:count);
  if(natural)for(let i=count;i<total;i++){
   const N=NATURAL_FEATHER,life=N.life[0]+r4[i]*(N.life[1]-N.life[0]),age=((time/life+r11[i])%1)*life,birth=time-age;
   const cycle=Math.floor(time/life+r11[i]);let launch=launches[i];
   if(!launch||launch.cycle!==cycle){
    const pocket=peelPosition(waveLifecycle(birth,s).peelTime,s),x=pocket+N.ahead[0]+r29[i]*(N.ahead[1]-N.ahead[0]);
    const emission=naturalFeatherEmission(x,birth,s,wind)*upThePoint(s.profile?.id,x);
    // (From just behind the crest's top (the outer crown, u 5/7, `behind` m seaward of it), so only what rises above the
    // crest line shows from in front: born on its top, the mist hung over the face as pale blotches.)
    if(emission===0)launch={cycle,p:NOWHERE,strength:0,fall:0};
    else{const p=sampleTravellingWave(x,5/7,Math.max(0,birth),s);launch={cycle,p:[p[0],p[1]+N.lift,p[2]-N.behind],strength:emission*(1-hardShoreClip(s.profile,x,p[2])),fall:0};}
    launches[i]=launch;
   }
   const {p,strength}=launch,a=age/life,mist=i%3!==0;
   if(strength===0){hide(i);continue;}
   const back=N.blowBack[0]+r83[i]*(N.blowBack[1]-N.blowBack[0]),rise=N.rise[0]+r61[i]*(N.rise[1]-N.rise[0]);
   // Torn off the top and blown back over it (seaward, against the wave's travel), a thin veil with drops in it.
   positions[i*3]=p[0]+age*((r51[i]-.5)*1.2);
   positions[i*3+1]=p[1]+age*rise*(mist?.7:1)-(mist?.3:2.2)*age*age;
   positions[i*3+2]=p[2]+age*(s.waveSpeed/3.6-back);
   const drift=windDrift(age,mist?1:.5);positions[i*3]+=wind[0]*drift;positions[i*3+2]+=wind[1]*drift;
   sizes[i]=(mist?N.size[0]:N.size[1])*(1+a*(mist?2.2:.5))*Math.sqrt(s.height/4.2);
   alpha[i]=Math.min(.7,strength*(mist?N.alpha[0]:N.alpha[1]))*smooth(0,.08,a)*(1-smooth(.4,1,a));
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.sprayAlpha.needsUpdate=true;geometry.attributes.spraySize.needsUpdate=true;
 }
 return {mesh,update};
}

// Seeded irregular events keep scrubbing reproducible without regular pulses.
export function barrelSpitEvent(time:number){
 const cycle=Math.floor(time/7);
 const rand=(n:number)=>{const h=Math.sin(n*91.37+8.12)*43758.5453;return h-Math.floor(h);};
 const start=cycle*7+.5+rand(cycle+31)*3.5;
 const duration=.8+rand(cycle+71)*1.3;
 const age=time-start;
 const strength=rand(cycle+11)<.25?0:.6+rand(cycle+91)*.8;
 return {age,duration,strength:age>=0&&age<duration?strength:0};
}

/** Pressure cycle of the giant tube: a longer draw-in followed by a short spit.
 * Visual airflow only; wave contact and rider forces stay in the shared sampler. */
export function giantBarrelBreath(time:number){
 const phase=((time%4.8)+4.8)%4.8/4.8;
 const exhale=smooth(.55,.66,phase)*(1-smooth(.84,1,phase));
 return {phase,exhale,velocity:-3.5+26*exhale};
}
function giantMistFrame(time:number,s:WaveSettings){
 const state=waveLifecycle(time,s),pocket=peelPosition(state.peelTime,s);
 const floor=sampleTravellingWave(pocket,1/7,time,s);
 return {pocket,height:localWaveSettings(s,pocket).height,centerZ:floor[2],depth:barrelDimensions(s,pocket).depth};
}
export function giantMistParticle(index:number,time:number,s:WaveSettings,frame=giantMistFrame(time,s)){
 const q=(index*.61803398875)%1,r=(index*.41421356237)%1,angle=index*2.39996;
 const layer=index%5===0?'drop':index%5===1?'floor':'mist';
 const life=layer==='drop'?.7+r*.5:1.6+r,a=((time/life+q)%1),age=a*life,launch=time-age;
 const jet=giantBarrelBreath(launch).exhale;
 const {pocket,height:h,centerZ,depth}=frame;
 const x=pocket+5-q*depth*.85+age*(-3.5+26*jet)*(layer==='drop'?.35:1);
 const radius=h*(.15+.16*r),fade=smooth(0,.09,a)*(1-smooth(.55,1,a));
 let y=h*.43+Math.sin(angle+age*.8)*radius,z=centerZ+Math.cos(angle+age*.8)*radius;
 let size=.018+.035*r,alpha=.08*fade/(1+a*a);
 // Falling roof spray and low aerated wisps give the cavity depth, leaving a
 // clear middle passage. These particles never enter the contact sampler.
 if(layer==='drop'){
  y=h*(.82+.10*r)-age*(1.8+2*r)-3.5*age*age;
  z=centerZ+h*(.05+.25*Math.cos(angle))+age*.6;
  size=.045+.075*r;alpha=.38*fade;
 }else if(layer==='floor'){
  y=.18+r*.7+age*.25;z=centerZ+(r-.5)*h*.95;
  size=.025+.05*r;alpha=.09*fade;
 }
 const drift=windDrift(age);
 return {x,y,z:z-.025*(x-pocket),size,alpha,drift,layer};
}

// Each impact particle has a fixed birth point on the falling curtain's
// waterline. Two opposed fans express the strike: beachward blast and rebound
// into the hollow. These are rendering particles, never collision geometry.
const impactRandom=(n:number)=>{const v=Math.sin(n*91.37+17.7)*43758.5453;return v-Math.floor(v);};
function giantImpactClock(index:number,time:number){
 const life=.85+impactRandom(index+9)*.85,phase=time/life+impactRandom(index+41);
 const cycle=Math.floor(phase),age=(phase-cycle)*life;
 return {life,age,cycle,launch:time-age};
}
export function giantImpactBirth(index:number,launch:number,s:WaveSettings){
 const pocket=peelPosition(waveLifecycle(launch,s).peelTime,s),b=barrelDimensions(s,pocket);
 const x=pocket-b.contact-impactRandom(index+27)*b.depth*(index%3!==0?.35:.8);
 const tip=sampleTravellingWave(x,3/7,launch,s);
 const pulse=.72+.28*Math.sin(launch*4.7+Math.floor(index/36)*1.91)**2;
 return {x,z:tip[2],pulse,height:localWaveSettings(s,x).height};
}
export function giantImpactParticle(index:number,time:number,s:WaveSettings,birth?:ReturnType<typeof giantImpactBirth>){
 const clock=giantImpactClock(index,time),{age,life}=clock,a=age/life;
 const origin=birth??giantImpactBirth(index,clock.launch,s),r=impactRandom(index+71),q=impactRandom(index+113);
 const inside=index%3!==0,layer=index%5<2?'jet':index%5<4?'plume':'wash';
 const scale=Math.sqrt(origin.height/12),strength=origin.pulse*scale;
 const speed=(inside?5+8*r:12+12*r)*strength;
 const lift=(layer==='jet'?8+7*q:layer==='plume'?5+5*q:1.2+2*q)*strength;
 const brake=layer==='jet'?6.5:layer==='plume'?3.5:2;
 const spread=age/(1+age*.55),travel=speed*spread;
 const y=.22+Math.max(0,lift*age-brake*age*age);
 // Rebound carries a pressure jet down the open tube, past the impact
 // section. Beachward debris stays with the rolling whitewater behind it.
 const along=inside?s.speed+12+14*q:s.speed*.42+(q-.5)*6;
 const x=origin.x+age*(along+giantBarrelBreath(clock.launch).exhale*14);
 const z=origin.z+s.waveSpeed/3.6*age+(inside?-1:1)*travel;
 const fade=smooth(0,.035,a)*(1-smooth(.48,1,a));
 // Restore the original beachward impact billows; the tube's fine inward
 // droplets keep their separate scale.
 const size=inside?(layer==='jet'?(.022+.035*r)*(1+a):layer==='plume'?(.035+.065*r)*(1+a):(.045+.08*r)*(1+a)):
  layer==='jet'?(.055+.15*r)*(1+a):layer==='plume'?(1.1+1.2*r)*(1+a*1.5):(.9+1.5*r)*(1+a*2.1);
 const alpha=(layer==='jet'?(inside?.52:.65):layer==='plume'?(inside?.32:.24):.22)*fade/(1+a*a*.8);
 return {x,y,z,size:size*scale,alpha,drift:windDrift(age,.45),inside,layer};
}

/** A spit called for (createBarrelSpit's `burst`): the rider spat out of Teahupoʻo's end bowl (surf-barrel.ts). */
export const SPIT_BURST={duration:1.4,strength:1.4} as const;
export function createBarrelSpit(){
 // Reuse the same soft mist shader; this is a separate small pooled draw.
 const template=createCrestSpray();template.mesh.geometry.dispose();
 const mistCount=3600,impactCount=5600,count=mistCount+impactCount,regularCount=1800,positions=new Float32Array(count*3),alpha=new Float32Array(count),sizes=new Float32Array(count);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('sprayAlpha',new THREE.BufferAttribute(alpha,1));
 geometry.setAttribute('spraySize',new THREE.BufferAttribute(sizes,1));
 const mesh=new THREE.Points(geometry,template.mesh.material);mesh.frustumCulled=false;
 const clouds=createBarrelImpactClouds(mesh.material.uniforms.tint);mesh.add(clouds.mesh);
 const births:({cycle:number;origin:ReturnType<typeof giantImpactBirth>}|undefined)[]=new Array(impactCount);
 let birthSettings='';
 /** `burst`: the time a spit was called for (SPIT_BURST), out of the tube whatever its own rhythm. */
 function update(time:number,s:WaveSettings,pixels:number,wind:WindVector=CALM,enhanced=false,burst=-Infinity){
  const called=time>=burst&&time<burst+SPIT_BURST.duration;
  const event=called?{age:time-burst,duration:SPIT_BURST.duration,strength:SPIT_BURST.strength}:barrelSpitEvent(time),state=waveLifecycle(time,s),b=barrelDimensions(s,peelPosition(state.peelTime,s));
  mesh.visible=called||state.breaking>.99&&localWavePitch(s,peelPosition(state.peelTime,s))>.7;
  mesh.material.uniforms.pixelScale.value=pixels;
  mesh.material.uniforms.v5.value=enhanced?1:0;
  mesh.material.uniforms.billow.value=s.secret?1:0;
  mesh.material.uniforms.pointLimit.value=s.secret?88:45;
  clouds.update(time,s,wind);
  // Spit remains intermittent; the child impact wash persists between spits.
  geometry.setDrawRange(0,s.secret?count:event.strength>0?regularCount:0);
  if(!mesh.visible||(!s.secret&&event.strength<=0))return;
  if(s.secret){
   const frame=giantMistFrame(time,s),key=JSON.stringify(s);
   if(key!==birthSettings){births.fill(undefined);birthSettings=key;}
   for(let i=0;i<mistCount;i++){
    const p=giantMistParticle(i,time,s,frame);
    positions[i*3]=p.x+wind[0]*p.drift;positions[i*3+1]=p.y;positions[i*3+2]=p.z+wind[1]*p.drift;
    sizes[i]=p.size;alpha[i]=p.alpha;
   }
   for(let i=0;i<impactCount;i++){
    const clock=giantImpactClock(i,time);let born=births[i];
    if(!born||born.cycle!==clock.cycle){born={cycle:clock.cycle,origin:giantImpactBirth(i,clock.launch,s)};births[i]=born;}
    const p=giantImpactParticle(i,time,s,born.origin),j=mistCount+i;
    positions[j*3]=p.x+wind[0]*p.drift;positions[j*3+1]=p.y;positions[j*3+2]=p.z+wind[1]*p.drift;
    // Detailed exterior sheets now carry the heavy water. Keep these older
    // outer billows as a thin veil so they do not hide the wet splash texture.
    const outerBillow=!p.inside&&p.layer!=='jet';
    sizes[j]=p.size*(outerBillow?.6:1);alpha[j]=p.alpha*(outerBillow?.20:1);
   }
   geometry.attributes.position.needsUpdate=true;geometry.attributes.sprayAlpha.needsUpdate=true;geometry.attributes.spraySize.needsUpdate=true;
   return;
  }
  const pocket=peelPosition(state.peelTime,s),progress=event.age/event.duration;
  // (Where the crest bends round, wave.ts CREST_BEND, the tube's mouth is on its bent line, not out to sea.)
  const here=travellingWaveColumn(pocket,time,s,state),bendSlope=travellingWaveColumn(pocket+1,time,s,state).bend-here.bend;
  for(let i=0;i<regularCount;i++){
   const q=(i*.61803398875)%1,r=(i*.41421356237)%1,angle=i*2.39996;
   const travel=progress*(b.depth+10);
   const expansion=1+3*progress;
   const radius=s.height*(.08+.55*progress)*Math.sqrt(q);
   positions[i*3]=pocket-b.contact-b.depth*.65+travel-r*s.height*(1.3+2*progress);
   positions[i*3+1]=s.height*.36+Math.sin(angle)*radius;
   positions[i*3+2]=crestAt(s.profile,pocket,state.z,state.travel)+here.bend+bendSlope*(positions[i*3]-pocket)+b.projection*.6*here.stretch+Math.cos(angle)*radius;
   const drift=windDrift(event.age);
   positions[i*3]+=wind[0]*drift;
   positions[i*3+2]+=wind[1]*drift;
   sizes[i]=s.height*(.06+.12*r)*(1+progress*1.4);
   // Dilute as the plume expands rather than preserving an opaque plug.
   alpha[i]=.085*event.strength*smooth(0,.12,progress)*(1-smooth(.3,1,progress))/(expansion*expansion);
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.sprayAlpha.needsUpdate=true;geometry.attributes.spraySize.needsUpdate=true;
 }
 return {mesh,update,cloudMaterial:clouds.material,dispose(){clouds.dispose();geometry.dispose();mesh.material.dispose();}};
}
