import * as THREE from 'three';
import {CALM,windDrift,type WindVector} from './wind';
import {foamRadianceGLSL} from './foam';
import {barrelDimensions,peelPosition,waveLifecycle,whitewaterEnergy,sampleTravellingWave,smooth,type WaveSettings} from './wave';

export const splashLead=(s:WaveSettings)=>Math.max(1,Math.min(3,s.height*.5));

// Begin aerating the fold before it turns into the filled roller. A shared,
// overlapping band avoids exposing the smooth sheet's edge at that handoff.
export function closureBlend(behind:number,s:WaveSettings){
 const b=barrelDimensions(s);
 return smooth(b.depth*.45,b.depth+b.closureLength,behind);
}

// Follow the rendered landing edge, not a fixed Z plane or the rear closure.
export function impactAnchor(behind:number,time:number,s:WaveSettings){
 const state=waveLifecycle(time,s),b=barrelDimensions(s);
 const x=peelPosition(state.peelTime,s)-b.contact-behind;
 const tip=sampleTravellingWave(x,3/7,time,s);
 const front=sampleTravellingWave(x,.19,time,s);
 const collapsed=smooth(b.depth,b.depth+b.closureLength,behind);
 return [x,tip[1]+(front[1]-tip[1])*collapsed,tip[2]+(front[2]-tip[2])*collapsed] as const;
}

// Pooled, deterministic impact billows and ballistic spray, not a fluid solver.
export function createWhitewater(){
 const count=24000,positions=new Float32Array(count*3),sizes=new Float32Array(count),alphas=new Float32Array(count);
 const seeds=Float32Array.from({length:count},(_,i)=>(i*.61803398875)%1);
 const kinds=Float32Array.from({length:count},(_,i)=>i>=count*.65?(i%4===0?1:0):(i%3===0?0:1));
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('foamSize',new THREE.BufferAttribute(sizes,1));
 geometry.setAttribute('foamAlpha',new THREE.BufferAttribute(alphas,1));
 geometry.setAttribute('foamSeed',new THREE.BufferAttribute(seeds,1));
 geometry.setAttribute('foamKind',new THREE.BufferAttribute(kinds,1));
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{mistStyle:{value:0},pixelScale:{value:700},foamTime:{value:0},foamTint:{value:new THREE.Color(0xffffff)}},
 vertexShader:`attribute float foamSize;attribute float foamAlpha;attribute float foamSeed;attribute float foamKind;
 uniform float pixelScale;varying float opacity;varying float seed;varying float kind;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(foamSize*pixelScale/max(.5,-p.z),1.,180.);opacity=foamAlpha;seed=foamSeed;kind=foamKind;}`,
 fragmentShader:`varying float opacity;varying float seed;varying float kind;uniform float foamTime,mistStyle;uniform vec3 foamTint;
 ${foamRadianceGLSL}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;
 float angle=seed*6.283+foamTime*(.5+seed);float c=cos(angle),s=sin(angle);
 vec2 uv=mat2(c,-s,s,c)*p;
 float lump=noise(uv*4.+seed*91.);
 float detail=noise(uv*13.+seed*53.);
 float contour=r+(lump-.5)*.32;
 float edge=1.-smoothstep(.65,.98,contour);
 vec3 n=normalize(vec3(p.x,-p.y,sqrt(max(.01,1.-r*r))));
 float light=clamp(dot(n,normalize(vec3(-.4,.65,.65))),0.,1.);
 float shade=clamp(.16+.62*light+.22*lump,0.,1.);
 vec3 foam=foamRadiance(shade,detail,foamTint);
 float droplet=1.-smoothstep(.3,1.,length(p*vec2(1.7,1.)));
 vec3 color=mix(foam,foamRadiance(.85,1.,foamTint),kind);
 float alpha=mix(edge*(.4+.6*smoothstep(.18,.7,detail)),droplet,kind)*opacity;
 // Gaussian-like falloff removes the hard cloudy outline of fine mist.
 float haze=(exp(-4.*r*r)-exp(-4.))/(1.-exp(-4.));
 alpha=mix(alpha,haze*(.65+.35*lump)*opacity,mistStyle*(1.-kind)*step(.76,seed));
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Points(geometry,material);mesh.frustumCulled=false;
 const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};
 function update(time:number,s:WaveSettings,pixelScale:number,wind:WindVector=CALM,mistStyle=0){
  material.uniforms.mistStyle.value=mistStyle;
  const state=waveLifecycle(time,s),lead=splashLead(s),b=barrelDimensions(s);
  // Shared anchor samples avoid evaluating the folded surface per droplet.
  const nearSteps=Math.ceil((80+lead)*2),nearEnd=nearSteps*.5-lead;
  const anchorCount=nearSteps+Math.ceil((680-nearEnd)/4)+2;
  const behindAt=(j:number)=>j<=nearSteps?j*.5-lead:nearEnd+(j-nearSteps)*4;
  const anchors=Array.from({length:anchorCount},(_,j)=>impactAnchor(behindAt(j),time,s));
  const bodyAnchors=Array.from({length:7},(_,band)=>Array.from({length:anchorCount},(_,j)=>{
   const x=peelPosition(state.peelTime,s)-b.contact-behindAt(j);
   return sampleTravellingWave(x,.19+band*.075,time,s);
  }));
  const landed=smooth(.96,1,state.breaking);
  mesh.visible=landed>0;material.uniforms.pixelScale.value=pixelScale;
  material.uniforms.foamTime.value=time;
  for(let i=0;i<count;i++){
   const a=random(i+1),r=random(i+7001),q=random(i+14001),v=random(i+21001);
   const spray=kinds[i]===1,age=(time*(spray?1.15:1.05)+a)%1;
   // Peak at landing, a strong declining 20 m zone, then a long rolling wake.
   const behind=i<count*.25?-lead+r*(lead+3):i<count*.65?r*80:80+r*600;
   // The initial long section lands together: its age is not its distance
   // from the peeling pocket. Retain its rebound before gradual settling.
   const sinceLanding=Math.max(0,time-43/(s.waveSpeed/3.6));
   const travelledSinceLanding=sinceLanding*s.waveSpeed/3.6;
   const energy=whitewaterEnergy(Math.min(Math.max(0,behind),travelledSinceLanding));
   // Dense aerated water rises with the landing jet; fine droplets alone
   // cannot convey its mass. Keep the jet on the shoreward side of the lip.
   const core=!spray&&i%6===0&&behind>=0;
   const coreEnergy=1-smooth(12,28,Math.min(Math.max(0,behind),travelledSinceLanding));
   const sample=behind<=nearEnd?(behind+lead)*2:nearSteps+(behind-nearEnd)/4;
   const index=Math.min(anchorCount-2,Math.floor(sample)),blend=sample-index;
   const anchor=anchors[index],next=anchors[index+1];
   const onset=.2+.8*smooth(-lead,0,behind);
   const burst=.75+.25*Math.sin(Math.floor(behind*1.3)*2.7-time*4.1);
   const swell=(.65+.35*r)*burst*(spray?energy.spray:energy.roller);
   const x=anchor[0]+(next[0]-anchor[0])*blend-age*s.height*.13;
   const coating=closureBlend(behind,s)*(i%4===0?0:1);
   const across=q*6,bandIndex=Math.min(5,Math.floor(across)),bandMix=across-bandIndex;
   const band=bodyAnchors[bandIndex],adjacent=bodyAnchors[bandIndex+1];
   const sampleBody=(axis:number)=>{
    const first=band[index][axis]+(band[index+1][axis]-band[index][axis])*blend;
    const second=adjacent[index][axis]+(adjacent[index+1][axis]-adjacent[index][axis])*blend;
    return first+(second-first)*bandMix;
   };
   const bodyY=sampleBody(1),bodyZ=sampleBody(2);
   const landingY=anchor[1]+(next[1]-anchor[1])*blend,landingZ=anchor[2]+(next[2]-anchor[2])*blend;
   const baseY=landingY+(bodyY-landingY)*coating;
   const baseZ=landingZ+(bodyZ-landingZ)*coating;
   // Launch at contact, accelerate outward/upward, then fall and roll away.
   // Keep billows low at the mouth so the rideable cavity remains open.
   const depthGrowth=.35+.65*smooth(-lead,8,behind);
   const roll=age*6.283+q*6.283;
   const radius=s.height*(.08+.22*v)*depthGrowth*Math.sqrt(energy.roller)*(1-.15*coating);
   const y=baseY+(spray?s.height*5.8*age*(1-age)*Math.sqrt(swell)*onset*(1-.25*coating):core?s.height*3.5*age*(1-age)*Math.sqrt(energy.spray)*coreEnergy+radius*.3:radius*(1+Math.sin(roll))+.2*s.height*age*(1-coating));
   const z=baseZ+.08+(spray?s.height*age*(.35+.75*v)*(1-.7*coating):radius*(1+Math.cos(roll))+s.height*age*.55*(1-coating));
   positions[i*3]=x;positions[i*3+1]=y;positions[i*3+2]=z;
   sizes[i]=s.height*(spray?.006+.017*q:core?.16+.15*v:.09+.15*v)*(spray?1:(.65+.5*age)*(1+.65*coating));
   // Large round billows begin at contact, never along an airborne lip.
   const contact= spray?onset:smooth(-.25,.25,behind);
   alphas[i]=Math.min(1,landed*contact*(spray?.85*energy.spray:.72*energy.roller)*Math.pow(Math.sin(Math.PI*age),.65));
   // Reuse some billows as a ragged, animated envelope around the actual fold.
   // Straddle its underside as well as its top: raising every particle above
   // the surface leaves a razor-clean dark silhouette underneath the foam.
   const seam=closureBlend(behind,s)*(1-smooth(b.depth+b.closureLength,b.depth+b.closureLength+8,behind));
   if(!spray&&i%3===0&&seam>0){
    const extent=s.height*(.12+.15*v)*seam;
    positions[i*3+1]=bodyY+Math.sin(roll)*extent*.55;
    positions[i*3+2]=bodyZ+extent*(.35+.6*Math.cos(roll));
    sizes[i]=Math.max(sizes[i],extent*2.8);
    alphas[i]=Math.max(alphas[i],landed*seam*(.48+.2*Math.sin(roll)));
   }
   // A minority of existing billows become entrained mist, expanding and
   // losing density as they leave impact; retain the dense rolling body.
   if(!spray&&seeds[i]>=.76&&mistStyle>0){
    positions[i*3]+=mistStyle*(q-.5)*s.height*age*1.1;
    positions[i*3+1]+=mistStyle*s.height*age*(.12+.25*v);
    positions[i*3+2]+=mistStyle*s.height*age*(.3+.5*v);
    sizes[i]*=1+mistStyle*(.8+2.3*age);
    alphas[i]*=1-mistStyle*(1-(.24*(1-age)+.035));
   }
  }
  // Fine airborne droplets entrain more readily than dense rolling foam.
  if(wind[0]!==0||wind[1]!==0)for(let i=0;i<count;i++){
   const spray=kinds[i]===1,age=(time*(spray?1.15:1.05)+random(i+1))%1;
   const travel=windDrift(age,spray?.65:.08);
   positions[i*3]+=wind[0]*travel;positions[i*3+2]+=wind[1]*travel;
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.foamSize.needsUpdate=true;geometry.attributes.foamAlpha.needsUpdate=true;
 }
 return {mesh,update};
}
