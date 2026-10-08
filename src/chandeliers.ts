import * as THREE from 'three';
import {followLight} from './effect-light';
import {CALM,windDrift,type WindVector} from './wind';
import {lipTooth,peelPosition,raggedLip,sampleTravellingWaveAt,smooth,travellingWaveColumn,waveLifecycle,waveLineSections,type WaveSettings} from './wave';

/**
 * Chandeliers (Beran Island, user Oct 2026: "broken/messy parts of the lip separating and falling away from the lip
 * independently, opposite to a nice smooth clean singular lip"; then "they should be sections of the lip falling
 * down across the wave face"): pieces of the throwing lip that tear off its edge and fall on their own down across
 * the face and the barrel's mouth, white and streaked (wave.ts RAGGED_LIP breaks only). Each piece pours off one
 * stretch of the lip's edge: it hangs from the lip while it pours, then lets go and falls free, faster than the lip
 * and a little behind it. A piece is a few strands torn apart side by side, each a ribbon turned to face the camera,
 * so it reads as falling water from down the line (the rider's view) as well as from the shoulder.
 * - `from`: metres behind the curl (breakDistance) a piece tears from: from where the lip throws, ahead of the curl,
 *   to just before it lands. `sections`: the share that tear off a section pitching down the line instead.
 * - `pour`/`fall`: seconds hanging from the lip, then falling free.
 * - `width`: metres of lip a piece tears from. `lag`: share of the lip's own shoreward speed it keeps.
 */
export const CHANDELIER={count:72,strands:3,rows:8,from:[-13,3] as const,sections:.3,pour:[.35,.8] as const,fall:[.45,.75] as const,width:[1,3.2] as const,lag:.9};
const GRAVITY=9.81,EDGE_U=.5,FLOOR_U=1/7,SAMPLES=7;

const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};

/** 0-1: how strongly the lip at x sheds chandeliers at this time: where it throws (curling over, reaching out, not
 * yet landed) and tears (lipTooth), not on whitewater stretches or before the wave has broken. */
export function chandelierStrength(x:number,time:number,s:WaveSettings){
 if(!raggedLip(s)||time<0)return 0;
 const state=waveLifecycle(time,s),c=travellingWaveColumn(x,time,s,state).column;
 return smooth(.96,1,state.breaking)*smooth(.3,.7,c.curl)*smooth(.5,1.5,c.reach)*(1-smooth(c.barrel.contact-1,c.barrel.contact+1,c.distance))*(.35+.65*lipTooth(x,state.peelTime));
}

interface Piece {cycle:number;width:number;strength:number;seed:number;
 /** The lip's edge at SAMPLES times over the pour (one before and one after, for its velocity), and the water below. */
 edge:Float32Array;floor:number;}

export function createChandeliers(){
 const {count,strands,rows}=CHANDELIER,ribbons=count*strands,vertices=ribbons*rows*2;
 const positions=new Float32Array(vertices*3),tangents=new Float32Array(vertices*3),widths=new Float32Array(vertices),opacity=new Float32Array(vertices),uv=new Float32Array(vertices*2),sides=new Float32Array(vertices),seeds=new Float32Array(vertices),indices:number[]=[];
 for(let r=0;r<ribbons;r++)for(let j=0;j<rows;j++){
  const k=(r*rows+j)*2;
  uv.set([0,j/(rows-1),1,j/(rows-1)],k*2);sides[k]=-1;sides[k+1]=1;
  if(j<rows-1)indices.push(k,k+1,k+2,k+1,k+3,k+2);
 }
 const geometry=new THREE.BufferGeometry();
 const dynamic=(array:Float32Array,size:number)=>new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage);
 geometry.setAttribute('position',dynamic(positions,3));
 geometry.setAttribute('chandelierTangent',dynamic(tangents,3));
 geometry.setAttribute('chandelierWidth',dynamic(widths,1));
 geometry.setAttribute('chandelierAlpha',dynamic(opacity,1));
 geometry.setAttribute('chandelierSeed',dynamic(seeds,1));
 geometry.setAttribute('chandelierSide',new THREE.BufferAttribute(sides,1));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 geometry.setIndex(indices);
 // Each strand is a ribbon down its fall line, turned about it to face the camera. Aerated water: white where it
 // is thick, streaked down its length, torn into fingers at its foot and along its sides, the thin parts the lip's
 // blue; brighter with the sun behind it.
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{spraySun:{value:new THREE.Vector3(0,1,0)}},
  vertexShader:`attribute float chandelierAlpha,chandelierSeed,chandelierSide,chandelierWidth;attribute vec3 chandelierTangent;
   varying float vAlpha,vSeed;varying vec2 vUv;varying vec3 vWorld;
   void main(){
    vec3 p=(modelMatrix*vec4(position,1.)).xyz,t=(modelMatrix*vec4(chandelierTangent,0.)).xyz,across=cross(t,cameraPosition-p);
    float l=length(across);across=l>1e-6?across/l:vec3(1.,0.,0.);
    p+=across*chandelierSide*chandelierWidth;
    vAlpha=chandelierAlpha;vSeed=chandelierSeed;vUv=uv;vWorld=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying float vAlpha,vSeed;varying vec2 vUv;varying vec3 vWorld;uniform vec3 spraySun;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   void main(){
    float s=vSeed*61.;
    float streak=noise(vec2(vUv.x*4.+s,vUv.y*1.4-s))*.6+noise(vec2(vUv.x*11.+s*.7,vUv.y*2.8+s))*.4;
    float sides=1.-smoothstep(.4,1.,abs(vUv.x*2.-1.)+(noise(vec2(vUv.y*4.+s,s))-.5)*.6);
    float foot=1.-smoothstep(.5,1.,vUv.y+(noise(vec2(vUv.x*7.+s,s*.3))-.5)*.8);
    float body=smoothstep(.3,.68,streak);
    float a=vAlpha*sides*foot*(.2+.8*body);
    if(a<.004)discard;
    float back=pow(max(dot(normalize(vWorld-cameraPosition),spraySun),0.),4.);
    vec3 colour=mix(vec3(.55,.78,.86),vec3(.97,.99,1.),smoothstep(.25,.7,streak))*(1.+.4*back);
    gl_FragColor=vec4(colour,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});followLight(material);
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
 const pieces:(Piece|undefined)[]=new Array(count);
 let pieceKey='';
 const edgeAt=(p:Piece,t:number,birth:number,pour:number,out:number[])=>{
  // The lip's edge at time t of the pour, and its velocity: piecewise linear through the cached samples.
  const q=Math.max(0,Math.min(1,(t-birth)/pour))*(SAMPLES-3)+1,k=Math.min(SAMPLES-3,Math.floor(q)),f=q-k,step=pour/(SAMPLES-3),e=p.edge;
  for(let a=0;a<3;a++){
   out[a]=e[k*3+a]+(e[(k+1)*3+a]-e[k*3+a])*f;
   out[3+a]=((e[(k+1)*3+a]-e[(k-1)*3+a])/(2*step))*(1-f)+((e[(k+2)*3+a]-e[k*3+a])/(2*step))*f;
  }
 };
 const at=[0,0,0,0,0,0],line=new Float32Array(rows*3);
 function update(time:number,s:WaveSettings,wind:WindVector=CALM){
  if(!raggedLip(s)||s.secret){mesh.visible=false;return;}
  const key=JSON.stringify(s);if(key!==pieceKey){pieces.fill(undefined);pieceKey=key;}
  let any=false,seedsChanged=false;
  for(let i=0;i<count;i++){
   const pour=CHANDELIER.pour[0]+random(i+3)*(CHANDELIER.pour[1]-CHANDELIER.pour[0]),fall=CHANDELIER.fall[0]+random(i+5)*(CHANDELIER.fall[1]-CHANDELIER.fall[0]);
   const life=pour+fall,cycle=Math.floor(time/life+random(i+11)),birth=(cycle-random(i+11))*life,age=time-birth;
   let p=pieces[i];
   if(!p||p.cycle!==cycle){
    const r=random(i*7.3+cycle*.917),state=waveLifecycle(Math.max(0,birth),s),pocket=peelPosition(state.peelTime,s);
    // A share tears off a section pitching down the line ahead of the curl (line-sections.ts), the rest off the curl's lip.
    const section=random(i*1.9+cycle*.37)<CHANDELIER.sections?waveLineSections(s).find(o=>state.peelTime>o.onset-4&&pocket<o.peak+40):undefined;
    const x=section?section.peak-12+r*24:pocket-(CHANDELIER.from[0]+r*(CHANDELIER.from[1]-CHANDELIER.from[0]));
    const edge=new Float32Array(SAMPLES*3),step=pour/(SAMPLES-3);
    for(let k=0;k<SAMPLES;k++)edge.set(sampleTravellingWaveAt(travellingWaveColumn(x,Math.max(0,birth+(k-1)*step),s),EDGE_U),k*3);
    const floor=sampleTravellingWaveAt(travellingWaveColumn(x,Math.max(0,birth+pour),s),FLOOR_U)[1];
    p={cycle,width:CHANDELIER.width[0]+random(i*3.1+cycle*1.37)*(CHANDELIER.width[1]-CHANDELIER.width[0]),strength:chandelierStrength(x,Math.max(0,birth),s),seed:random(i+cycle*.31),edge,floor};
    pieces[i]=p;seedsChanged=true;
   }
   const {width,strength,floor,seed}=p;
   for(let k=0;k<strands;k++){
    const ribbon=i*strands+k,rk=random(ribbon*2.3+seed*17);
    // Strands side by side along the lip, each letting go at its own moment and falling apart from the others.
    const along=(k-(strands-1)/2)*width/strands+(rk-.5)*.3,half=width/strands*.5*(.8+.4*random(ribbon+seed*5));
    const hang=pour*(.7+.3*rk),end=Math.min(age,hang),skew=(random(ribbon+seed*9)-.5)*.5;
    let alive=false;
    for(let j=0;j<rows;j++){
     // Row 0 is the water leaving the lip now (or as the strand let go); the last row the first poured.
     const share=j/(rows-1),left=birth+end*(1-share),tau=time-left;
     edgeAt(p,left,birth,pour,at);
     const drift=windDrift(tau,.25);
     line[j*3]=at[0]+along*(1+.4*tau)+wind[0]*drift;
     line[j*3+1]=at[1]+at[4]*tau-.5*GRAVITY*tau*tau+skew*tau*tau;
     // (Never above the water poured after it: where the lip drops faster than its pieces, they hang below it.)
     if(j>0)line[j*3+1]=Math.min(line[j*3+1],line[j*3-2]);
     line[j*3+2]=at[2]+at[5]*CHANDELIER.lag*tau+wind[1]*drift;
     const a=strength*smooth(0,.08,age)*(1-smooth(life-.25,life,age))*smooth(floor-.1,floor+.5,line[j*3+1]);
     for(let side=0;side<2;side++){const v=(ribbon*rows+j)*2+side;opacity[v]=a*.85;widths[v]=half*(1+.6*tau);seeds[v]=seed+k*.137;}
     if(a>.01)alive=true;
    }
    // One fall line for the whole strand, top to foot (straight down while it is still short), so the ribbon turns
    // to the camera as one piece instead of twisting where its rows bunch up at the lip.
    const e=(rows-1)*3,dx=line[e]-line[0],dy=line[e+1]-line[1],dz=line[e+2]-line[2],length=Math.hypot(dx,dy,dz),w=smooth(.05,.6,length)/Math.max(length,1e-6);
    const tx=dx*w,ty=dy*w-(1-smooth(.05,.6,length)),tz=dz*w;
    for(let j=0;j<rows;j++)for(let side=0;side<2;side++){const v=(ribbon*rows+j)*2+side;positions.set([line[j*3],line[j*3+1],line[j*3+2]],v*3);tangents.set([tx,ty,tz],v*3);}
    if(alive)any=true;
   }
  }
  mesh.visible=any;
  for(const name of ['position','chandelierTangent','chandelierWidth','chandelierAlpha'])geometry.attributes[name].needsUpdate=true;
  if(seedsChanged)geometry.attributes.chandelierSeed.needsUpdate=true;
 }
 return {mesh,material,update,dispose(){geometry.dispose();material.dispose();}};
}
