import * as THREE from 'three';
import {followLight} from './effect-light';
import {lipTooth,peelPosition,raggedLip,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';

/**
 * Chandeliers (Beran Island, wave.ts RAGGED_LIP breaks only). The user, Oct 2026: "broken/messy parts of the lip
 * seperating and falling away from the lip independently"; "portions of the lip falling down into the barrel ... the
 * surfer in the barrel would go through them"; "from the lip not the roof of the barrel ... right before the lip on the
 * peak of the wave face meeting the lip ... heavy chunks of water like a disintegration of the lip"; then "less cloudy
 * and round more like stalagmites falling from the roof of a cave and less frequent just every 1-4 seconds a clump
 * should fall ... big enough and strong enough that they can knock the surfer off his board".
 * One clump every 1-4 s tears out of the throwing lip where the face turns over into it, above the line a rider takes
 * through the tube (the lip's edge is metres out in front of them). It sags out of it like a stalactite, hangs for a
 * moment, then drops straight down through the tube as the wave carries it, stretching, onto the face below. Full on,
 * it knocks a rider off their board (chandelierHit, main.ts); a glancing one costs them speed.
 * - `every`/`jitter`: one clump per `every` s, starting up to `jitter` s into it: 1-4 s apart.
 * - `from`: metres behind the curl it tears out at: the throat to just before the lip lands.
 * - `drop`: where across the sheet (u): from where the face turns over into the lip, a little out along the lip.
 * - `hang`: seconds it sags out of the lip before it lets go. `width`/`length`: its size as it lets go (m).
 */
export const CHANDELIER={every:2.5,jitter:1.5,from:[-6,3] as const,drop:[.29,.36] as const,hang:[.18,.4] as const,width:[1.4,2.6] as const,length:[1.6,3] as const};
/** The ride ends this way when one comes down full on the rider. */
export const CHANDELIER_WIPEOUT='Knocked off by a chandelier — the lip came down on you. Pick your line around them.';
const GRAVITY=9.81;

const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};

/** 0-1: how strongly the lip at x sheds a chandelier at this time: where it throws (curling over, not yet landed),
 * more where it tears (lipTooth); not on whitewater stretches or before the wave has broken. */
export function chandelierStrength(x:number,time:number,s:WaveSettings){
 if(!raggedLip(s)||time<0)return 0;
 const state=waveLifecycle(time,s),c=travellingWaveColumn(x,time,s,state).column;
 return smooth(.96,1,state.breaking)*smooth(.35,.7,c.curl)*(1-smooth(c.barrel.contact-1,c.barrel.contact,c.distance))*(.6+.4*lipTooth(x,state.peelTime));
}

/** A clump tearing out of the lip at x at this time (`share` 0-1 across CHANDELIER.drop): where it hangs from, the
 * shoreward speed it keeps (the face's: it falls straight down through the tube), and the face's height below it.
 * Undefined once the lip has landed, or with no open drop under it. */
export function chandelierDrop(x:number,time:number,s:WaveSettings,share:number){
 const column=travellingWaveColumn(x,time,s),c=column.column;
 if(c.distance>=c.barrel.contact-.5)return undefined;
 const top=sampleTravellingWaveAt(column,CHANDELIER.drop[0]+share*(CHANDELIER.drop[1]-CHANDELIER.drop[0]));
 const face=sampleTravellingWaveAt(column,.2),later=sampleTravellingWaveAt(travellingWaveColumn(x,time+.04,s),.2);
 // The face below it: of the face (u 1/7 to 2/7) under its height, the point straight below.
 let floor=-Infinity,best=Infinity;
 for(let k=0;k<=40;k++){const p=sampleTravellingWaveAt(column,1/7+k/40/7),gap=Math.abs(p[2]-top[2]);if(p[1]<top[1]-.5&&gap<best){best=gap;floor=p[1];}}
 if(best>1.2||top[1]-floor<1.5)return undefined;
 return {x:top[0],y:top[1],z:top[2],vz:(later[2]-face[2])/.04,floor};
}

interface Clump {id:number;birth:number;hang:number;life:number;width:number;length:number;strength:number;seed:number;x:number;y:number;z:number;vz:number;floor:number}
/** A clump as it is at one moment: where it hangs or falls (wave-local), its top and its foot. */
export interface ChandelierState {id:number;x:number;z:number;top:number;foot:number;width:number;age:number;falling:number;seed:number;alpha:number}

const clumps=new Map<number,Clump|null>();let clumpKey='';
function clump(k:number,s:WaveSettings):Clump|null{
 if(clumps.has(k))return clumps.get(k)!;
 const birth=k*CHANDELIER.every+random(k*1.37+.11)*CHANDELIER.jitter;let made:Clump|null=null;
 if(birth>=0){
  const state=waveLifecycle(birth,s),pocket=peelPosition(state.peelTime,s);
  const x=pocket-(CHANDELIER.from[0]+random(k*7.3+.5)*(CHANDELIER.from[1]-CHANDELIER.from[0]));
  const drop=chandelierDrop(x,birth,s,random(k*5.1+.7)),strength=drop?chandelierStrength(x,birth,s):0;
  if(drop&&strength>.05){
   const hang=CHANDELIER.hang[0]+random(k*4.7+.3)*(CHANDELIER.hang[1]-CHANDELIER.hang[0]);
   made={id:k,birth,hang,life:hang+Math.sqrt(2*(drop.y-drop.floor+.6)/GRAVITY)+.05,width:CHANDELIER.width[0]+random(k*3.1+.9)*(CHANDELIER.width[1]-CHANDELIER.width[0]),
    length:CHANDELIER.length[0]+random(k*2.3+.2)*(CHANDELIER.length[1]-CHANDELIER.length[0]),strength,seed:random(k*.31+.4),...drop};
  }
 }
 clumps.set(k,made);return made;
}
/** The clumps hanging or falling at this time (deterministic: drawing and the ride see the same ones). */
export function chandeliersAt(time:number,s:WaveSettings):ChandelierState[]{
 if(!raggedLip(s)||s.secret||time<0)return [];
 const key=JSON.stringify(s);if(key!==clumpKey){clumps.clear();clumpKey=key;}
 const out:ChandelierState[]=[],last=Math.floor(time/CHANDELIER.every);
 for(let k=last-2;k<=last;k++){
  const c=clump(k,s);if(!c)continue;const age=time-c.birth;if(age<0||age>=c.life)continue;
  // It sags out of the lip, then lets go and falls, stretching, until it goes into the face.
  const free=Math.max(0,age-c.hang),top=c.y-.5*GRAVITY*free*free;
  const foot=Math.min(top,Math.max(c.floor-.3,age<c.hang?c.y-c.length*(.35+.65*smooth(0,c.hang,age)):top-c.length*(1+.5*free)));
  out.push({id:c.id,x:c.x,z:c.z+c.vz*age,top,foot,width:c.width*(1+.15*free),age,falling:free,seed:c.seed,alpha:c.strength*smooth(0,.08,age)*smooth(c.floor-.3,c.floor+.6,top)});
 }
 return out;
}
/** A clump coming down on a rider whose board is at p (wave-local) at this time: `full` when it hits them square,
 * which knocks them off; otherwise a glancing blow. */
export function chandelierHit(time:number,s:WaveSettings,p:readonly number[]){
 for(const c of chandeliersAt(time,s)){
  if(c.alpha<.4)continue;
  const across=Math.abs(p[0]-c.x),along=Math.abs(p[2]-c.z);
  if(along<.9&&across<c.width*.5+.25&&c.foot<p[1]+1.5&&c.top>p[1]+.2)return {id:c.id,full:across<c.width*.32};
 }
 return undefined;
}

export function createChandeliers(){
 const count=4,vertices=count*4;
 const positions=new Float32Array(vertices*3),corners=new Float32Array(vertices),halves=new Float32Array(vertices),opacity=new Float32Array(vertices),data=new Float32Array(vertices*3),uv=new Float32Array(vertices*2),indices:number[]=[];
 for(let i=0;i<count;i++){
  const k=i*4;uv.set([0,0,1,0,0,1,1,1],k*2);corners.set([-1,1,-1,1],k);
  indices.push(k,k+2,k+1,k+1,k+2,k+3);
 }
 const geometry=new THREE.BufferGeometry();
 const dynamic=(array:Float32Array,size:number)=>new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',dynamic(positions,3));
 geometry.setAttribute('chandelierHalf',dynamic(halves,1));
 geometry.setAttribute('chandelierAlpha',dynamic(opacity,1));
 geometry.setAttribute('chandelierData',dynamic(data,3));
 geometry.setAttribute('chandelierCorner',new THREE.BufferAttribute(corners,1));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 geometry.setIndex(indices);
 // A stalactite of heavy water: a thick tongue torn out of the lip, tapering to a point, with a couple of thinner
 // drips beside it, crisp-edged; streaked white over the lip's deep blue, rounded (lit down its middle), its top
 // ragged where it tore. It holes and comes apart a little as it falls. Turned to face the camera about the vertical,
 // and faded right at the camera.
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{spraySun:{value:new THREE.Vector3(0,1,0)}},
  vertexShader:`attribute float chandelierCorner,chandelierHalf,chandelierAlpha;attribute vec3 chandelierData;
   varying float vAlpha,vWidth;varying vec2 vUv;varying vec3 vData,vWorld;
   void main(){
    vec3 p=(modelMatrix*vec4(position,1.)).xyz,toEye=cameraPosition-p;toEye.y=0.;
    vec3 right=dot(toEye,toEye)>1e-8?normalize(vec3(-toEye.z,0.,toEye.x)):vec3(1.,0.,0.);
    p+=right*chandelierCorner*chandelierHalf;
    vAlpha=chandelierAlpha;vWidth=2.*chandelierHalf;vUv=uv;vData=chandelierData;vWorld=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying float vAlpha,vWidth;varying vec2 vUv;varying vec3 vData,vWorld;uniform vec3 spraySun;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(.8,.6,-.6,.8)*p*2.03+1.7;a*=.5;}return v;}
   /** Signed distance-like field of a tapering tongue (positive inside): half-width w at its top, length l. */
   float tongue(vec2 q,float centre,float w,float l,float s){
    float y=clamp(q.y/l,0.,1.),wobble=(noise(vec2(q.y*1.3+s,s))-.5)*.25*w;
    return w*pow(1.-y,.55)-abs(q.x-centre-wobble)-step(l,q.y)*9.;
   }
   void main(){
    float s=vData.x*61.,falling=vData.y,h=vData.z;
    vec2 q=vec2((vUv.x-.5)*vWidth,vUv.y*h);
    // A thick main tongue and drips beside it, each its own length.
    float w=vWidth*.27,side=(hash(vec2(s,1.))-.5)*.2*vWidth;
    float field=tongue(q,side,w,h*(.82+.18*hash(vec2(s,4.))),s);
    field=max(field,tongue(q,-.3*vWidth,w*.42,h*(.45+.35*hash(vec2(s,2.))),s+3.));
    field=max(field,tongue(q,.29*vWidth,w*.36,h*(.35+.4*hash(vec2(s,3.))),s+7.));
    field=max(field,tongue(q,side+.11*vWidth,w*.22,h*(.75+.25*hash(vec2(s,5.))),s+11.));
    // Torn across its top where it came away from the lip.
    field=min(field,q.y-min(h*.3,.15+.45*noise(vec2(q.x*1.7+s,s))));
    // Holing a little as it falls.
    field=min(field,(fbm(q*1.8-s)-.18-.25*clamp(falling,0.,1.))*1.2);
    float edge=fwidth(field)*.75+1e-4;
    // Growing out of the lip: its top fades into the water it tore from (raggedly), until it lets go.
    float root=mix(smoothstep(0.,.3+.25*noise(vec2(q.x*2.+s,s)),q.y),1.,smoothstep(.05,.3,falling));
    float a=vAlpha*root*smoothstep(-edge,edge,field)*smoothstep(.8,2.6,length(vWorld-cameraPosition));
    if(a<.004)discard;
    // Heavy water: the lip's deep blue, streaked white down its length and white along its torn edges, more
    // aerated toward its foot; rounded, darker at its sides, with a glossy line down its middle.
    float streak=fbm(vec2(q.x*2.8+s,q.y*.45-falling*3.));
    float white=max(smoothstep(.48,.7,streak)+.45*smoothstep(.45,1.,vUv.y),.7*(1.-smoothstep(0.,.035,field)));
    float girth=clamp(1.-abs(q.x-side)/max(w*pow(1.-clamp(q.y/h,0.,1.),.75),.05),0.,1.);
    float back=pow(max(dot(normalize(vWorld-cameraPosition),spraySun),0.),4.);
    vec3 water=vec3(.04,.29,.41)*(1.+.9*back);
    vec3 colour=mix(water,vec3(.93,.97,1.),clamp(white,0.,1.)*.85)*(.62+.48*sqrt(girth));
    colour+=vec3(.22,.26,.28)*pow(girth,10.)*(1.-clamp(white,0.,1.));
    gl_FragColor=vec4(colour,a*.96);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
 function update(time:number,s:WaveSettings){
  const now=chandeliersAt(time,s);
  for(let i=0;i<count;i++){
   const c=now[i];
   for(let v=0;v<4;v++){
    const k=i*4+v;
    if(!c){opacity[k]=0;continue;}
    positions[k*3]=c.x;positions[k*3+1]=v>=2?c.foot:c.top;positions[k*3+2]=c.z;
    halves[k]=c.width*.5;opacity[k]=c.alpha;data[k*3]=c.seed;data[k*3+1]=c.falling;data[k*3+2]=Math.max(.05,c.top-c.foot);
   }
  }
  mesh.visible=now.some(c=>c.alpha>.01);
  for(const name of ['position','chandelierHalf','chandelierAlpha','chandelierData'])geometry.attributes[name].needsUpdate=true;
 }
 return {mesh,material,update,dispose(){geometry.dispose();material.dispose();}};
}
