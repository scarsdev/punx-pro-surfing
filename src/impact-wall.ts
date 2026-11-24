import * as THREE from 'three';
import {followLight} from './effect-light';
import {CALM,windDrift,type WindVector} from './wind';
import {barrelDimensions,localWaveSettings,peelPosition,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {hardShoreClip,upThePoint} from './break-profile';

/**
 * Explosion B: the big white wall behind the curl (the user, Oct 2026, of Beran's clips: "fix the explosion so it
 * looks like their big white wall with explosive detail ... match via video clips not just photo"; option A, the
 * whitewater pool's spray and billows, kept). In the clips the lip lands and the water bursts straight up into a
 * dense, bright white wall, cauliflower billows at every scale, that stands 1.2-1.6 wave heights tall just behind the
 * barrel and runs back down the broken section; each strike's burst rises and swells for about a second, then the
 * wall holds while the wave carries it in, its top smoking off into mist on the wind; white jets shoot up at the front.
 * Billows are born on the landing line as the curl passes, so they make a continuous wall that travels with it.
 * - `billows`: how many; `life`: seconds each stands; `behind`: metres behind the landing edge it is born (the strike).
 * - `layers`: each billow's height (wave heights) by layer, low body to crown; `burst`: seconds to rise (time constant).
 * - `jets`: white jets at the strike; `jetLife`: seconds each flies; `jetRise`: their height (wave heights).
 */
export const IMPACT_WALL={billows:440,life:[5,8] as const,behind:[-1,10] as const,
 layers:[[.2,.55],[.5,.95],[.85,1.3],[1.15,1.75]] as const,burst:[.3,.55] as const,
 jets:110,jetLife:[.8,1.4] as const,jetRise:[1.1,1.9] as const};

const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};

/** 0-1: how hard the lip strikes at x at this time: a lip that actually threw and has landed (not a whitewater stretch,
 * not before the wave has broken, not up the point behind the takeoff). */
export function wallStrike(x:number,time:number,s:WaveSettings){
 if(time<0)return 0;
 const state=waveLifecycle(time,s),col=travellingWaveColumn(x,time,s,state),c=col.column;
 // (Not where the lip lands on a hard shore, a point's rock edge: HARD_SHORE.)
 const ashore=s.secret?1:1-hardShoreClip(s.profile,x,sampleTravellingWaveAt(col,5/7)[2]);
 return smooth(.96,1,state.breaking)*smooth(.55,.95,c.curl)*smooth(1,2.6,c.reach)*upThePoint(s.secret?undefined:s.profile?.id,x)*ashore;
}

interface Puff {cycle:number;x:number;y:number;z:number;h:number;travel:number;strength:number;layer:number;rise:number;burst:number;push:number;size:number;spin:number}

export function createImpactWall(){
 const {billows,jets}=IMPACT_WALL,count=billows+jets,vertices=count*4;
 const positions=new Float32Array(vertices*3),corners=new Float32Array(vertices*2),data=new Float32Array(vertices*4),indices:number[]=[];
 for(let i=0;i<count;i++){const k=i*4;corners.set([-1,-1,1,-1,-1,1,1,1],k*2);indices.push(k,k+1,k+2,k+1,k+3,k+2);}
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('wallCorner',new THREE.BufferAttribute(corners,2));
 // x: half width (m), y: half height (m), z: alpha, w: a seed in its fraction, +5 for the crown's mist, +10 for a jet.
 geometry.setAttribute('wallData',new THREE.BufferAttribute(data,4).setUsage(THREE.DynamicDrawUsage));
 geometry.setIndex(indices);
 // Each billow a lit cauliflower: a lumpy round mass built of smaller rounded lumps, bright where the sun reaches
 // it, soft grey-blue in its folds and underside, a crisp but ragged edge; mist (the crown, as it ages) softens to a
 // haze. Each jet a streaked column of white water. Turned to face the camera.
 // (Both sides: the wave world is mirrored for a right, which flips which winding three culls.)
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{spraySun:{value:new THREE.Vector3(0,1,0)},wallTint:{value:new THREE.Color(1,1,1)}},
  vertexShader:`attribute vec2 wallCorner;attribute vec4 wallData;varying vec2 vCorner;varying vec4 vData;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);view.xy+=wallCorner*wallData.xy;
    vCorner=wallCorner;vData=wallData;
    gl_Position=projectionMatrix*view;}`,
  fragmentShader:`varying vec2 vCorner;varying vec4 vData;uniform vec3 spraySun,wallTint;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(.8,.6,-.6,.8)*p*2.03+1.7;a*=.5;}return v;}
   void main(){
    float jet=step(10.,vData.w),mist=step(5.,mod(vData.w,10.)),s=fract(vData.w)*61.;
    vec2 p=vCorner;
    float a,shade;
    if(jet>.5){
     // A column of white water shooting up: streaked along its length, frayed at its top and sides.
     float streak=fbm(vec2(p.x*3.+s,p.y*.8-s));
     float body=1.-smoothstep(.35,1.,abs(p.x)+(noise(vec2(p.y*2.+s,s))-.5)*.5);
     float ends=smoothstep(-1.,-.6,p.y)*(1.-smoothstep(.2,1.,p.y+(noise(vec2(p.x*4.+s,s))-.5)*.6));
     a=body*ends*smoothstep(.3,.6,streak);
     shade=.8+.25*streak;
    }else{
     // Lumps: the round mass's edge pushed in and out by rounded lumps at three scales (cauliflower), crisp; lit
     // from the sun, the creases between lumps and its underside in shadow; streaked low down where water pours.
     float r=length(p),ang=atan(p.y,p.x);
     float rim=.7+.14*noise(vec2(ang*2.4+s,s))+.1*noise(vec2(ang*6.3-s,s*1.3))+.06*noise(vec2(ang*13.+s*2.,s));
     float lumps=fbm(p*2.8+s);
     float field=rim-r+(lumps-.5)*.36;
     // Explosive detail: a fine fringe of flung spray at its edge, not a smooth cloud's outline.
     field+=(noise(p*17.+s*3.)-.5)*.09*smoothstep(.45,.95,r);
     float edge=fwidth(field)+.012;
     a=smoothstep(-edge,edge+.12*mist,field);
     vec2 bump=vec2(fbm(p*3.6+s+5.),fbm(p*3.6+s+9.))-.5;
     vec3 n=normalize(vec3(p*1.2+bump*1.3,sqrt(max(.05,1.-r*r))));
     vec3 nw=normalize(transpose(mat3(viewMatrix))*n);
     float sun=max(dot(nw,normalize(spraySun)),0.);
     float crease=smoothstep(.5,.25,fbm(p*5.2-s*1.7));
     shade=.72+.32*sun-.12*crease-.07*smoothstep(.1,-.8,p.y);
     // Streaked up and down its face where water is flung and pours.
     shade*=.9+.1*noise(vec2(p.x*9.+s,p.y*1.2-s));
     shade=mix(shade,.95,mist*.6);
     a*=mix(1.,.55*(.4+.6*lumps)*smoothstep(1.,.2,r),mist);
    }
    a*=vData.z;
    if(a<.004)discard;
    // Bright white in the sun, cool blue-grey in its shadows (as in the clips), never cream.
    vec3 colour=mix(vec3(.62,.73,.86),vec3(1.),smoothstep(.5,.92,shade))*min(1.,shade*1.16)*mix(vec3(1.),wallTint,.4);
    gl_FragColor=vec4(colour,min(a,.97));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
 const puffs:(Puff|undefined)[]=new Array(count);
 let key='';
 function birth(i:number,cycle:number,at:number,s:WaveSettings,jet:boolean):Puff{
  const state=waveLifecycle(Math.max(0,at),s),pocket=peelPosition(state.peelTime,s),b=barrelDimensions(s,pocket);
  const r=random(i*7.31+cycle*.917),behind=jet?r*3:IMPACT_WALL.behind[0]+r*(IMPACT_WALL.behind[1]-IMPACT_WALL.behind[0]);
  const x=pocket-b.contact-behind;
  // The landing line: where the lip lands (u 3/7), the water in front of it carrying everything shoreward.
  const column=travellingWaveColumn(x,Math.max(0,at),s,state),land=sampleTravellingWaveAt(column,3/7);
  const later=sampleTravellingWaveAt(travellingWaveColumn(x,Math.max(0,at)+.05,s),.19),now=sampleTravellingWaveAt(column,.19);
  const h=localWaveSettings(s,x).height,layer=jet?0:i%IMPACT_WALL.layers.length,[lo,hi]=IMPACT_WALL.layers[layer];
  const q=random(i*3.7+cycle*1.31);
  return {cycle,x:x+(random(i*5.3+cycle*.71)-.5)*2,y:Math.max(0,land[1]*.4),z:land[2],h,travel:(later[2]-now[2])/.05,
   strength:wallStrike(x,Math.max(0,at),s),layer,rise:jet?IMPACT_WALL.jetRise[0]+q*(IMPACT_WALL.jetRise[1]-IMPACT_WALL.jetRise[0]):lo+q*(hi-lo),
   burst:IMPACT_WALL.burst[0]+random(i*2.9+cycle*.37)*(IMPACT_WALL.burst[1]-IMPACT_WALL.burst[0]),push:1.5+3.5*random(i*4.1+cycle*.53),
   size:.22+.2*random(i*6.7+cycle*.29)+.06*layer,spin:random(i*.13+cycle*.77)};
 }
 function update(time:number,s:WaveSettings,wind:WindVector=CALM){
  if(s.secret){mesh.visible=false;return;}
  const k=JSON.stringify(s);if(k!==key){puffs.fill(undefined);key=k;}
  let any=false;
  for(let i=0;i<count;i++){
   const jet=i>=billows,range=jet?IMPACT_WALL.jetLife:IMPACT_WALL.life,life=range[0]+random(i+5)*(range[1]-range[0]);
   const cycle=Math.floor(time/life+random(i+11)),at=(cycle-random(i+11))*life,age=time-at;
   let p=puffs[i];if(!p||p.cycle!==cycle){p=birth(i,cycle,at,s,jet);puffs[i]=p;}
   const t=age/life,o=i*4;
   let x=p.x,y:number,z:number,hw:number,hh:number,alpha:number;
   if(jet){
    // Shot straight up out of the strike, slowing as it climbs, then thinning out.
    const up=p.rise*p.h*(1-Math.exp(-age/.22));
    y=p.y+up*.55;z=p.z+p.travel*age+.6*age;
    hw=p.h*(.09+.07*p.spin);hh=Math.max(.3,up*.55+p.h*.1);
    alpha=p.strength*smooth(0,.06,age)*(1-smooth(.45,1,t))*.9;
   }else{
    // Burst up out of the strike over about a second, swelling; then the wall holds as the wave carries it in, and
    // fades; the crown drifts off downwind as mist.
    const rise=1-Math.exp(-age/p.burst),swell=1+.9*(1-Math.exp(-age/.9));
    const crown=p.layer===IMPACT_WALL.layers.length-1?1:0;
    // (The crown keeps boiling upward slowly as the wall stands.)
    y=p.y+p.rise*p.h*rise*(1-.08*smooth(.6,1,t))+.04*p.h*age*crown;
    z=p.z+p.travel*age+p.push*(1-Math.exp(-age/.7))*(1-.4*p.layer/IMPACT_WALL.layers.length);
    const drift=windDrift(age,.12+.25*crown);x+=wind[0]*drift;z+=wind[1]*drift;
    x+=(p.spin-.5)*p.h*.25*rise;
    hw=hh=p.h*p.size*swell*(1+.4*crown*t);
    alpha=p.strength*smooth(0,.05,age)*(1-smooth(.62+.18*(1-crown),1,t))*(crown?.85:1);
   }
   for(let v=0;v<4;v++){
    positions.set([x,y,z],(o+v)*3);
    data.set([hw,hh,alpha,(jet?10:0)+(!jet&&p.layer===IMPACT_WALL.layers.length-1?5:0)+p.spin*.999],(o+v)*4);
   }
   if(alpha>.01)any=true;
  }
  mesh.visible=any;
  geometry.attributes.position.needsUpdate=true;geometry.attributes.wallData.needsUpdate=true;
 }
 return {mesh,material,update,dispose(){geometry.dispose();material.dispose();}};
}
