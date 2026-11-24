import * as THREE from 'three';
import {followLight} from './effect-light';
import {createExteriorImpact} from './barrel-exterior-impact';
import {CALM,windDrift,type WindVector} from './wind';
import {foamRadianceGLSL} from './foam';
import {barrelDimensions,localWavePitch,peelPosition,waveLifecycle,whitewaterEnergy,sampleTravellingWave,travellingWaveColumn,sampleTravellingWaveAt,smooth,waveLeft,type WaveSettings} from './wave';
import {upThePoint,wavePerformance} from './break-profile';

export const splashLead=(s:WaveSettings)=>Math.max(1,Math.min(3,s.height*.5));

// Begin aerating the fold before it turns into the filled roller. A shared,
// overlapping band avoids exposing the smooth sheet's edge at that handoff.
export function closureBlend(behind:number,s:WaveSettings){
 const b=barrelDimensions(s);
 return smooth(b.depth*.45,b.depth+b.closureLength,behind);
}

/** Keep the lip's impact fan explosive, then carry a lower plume farther
 * through the tube so it trails into bubbles instead of ending abruptly. */
export function impactFanProfile(behind:number,depth:number){
 const along=Math.max(0,behind/Math.max(.001,depth));
 // Keep the hard outward kick near the lip. The foam itself continues much
 // farther down the tube, but collapses toward the waterline as it travels.
 const strength=1-smooth(.7,1.85,along);
 const height=Math.max(.025,Math.exp(-.72*along));
 const trail=1-smooth(7,8.5,along);
 return {strength,height,trail};
}

/** Where a whitewater pool's foam lands from (wave-local x), which way its broken water lies (1: up the
 * line, behind the curl; -1: down the line, behind a section's arm thrown back toward the curl), seconds
 * since that water first landed, and how far back it reaches (m). Default: the curl's landing edge. */
export interface WhitewaterSource {edge:number;dir:1|-1;since:number;reach:number}
// Follow the rendered landing edge, not a fixed Z plane or the rear closure.
export function impactAnchor(behind:number,time:number,s:WaveSettings,source?:WhitewaterSource){
 const state=waveLifecycle(time,s);
 const x=source?source.edge-source.dir*behind:peelPosition(state.peelTime,s)-barrelDimensions(s).contact-behind;
 const column=travellingWaveColumn(x,time,s,state);
 return anchorOn(column,sampleTravellingWaveAt(column,.19),behind,barrelDimensions(s,x));
}
/** impactAnchor from its column, its face sample at u .19 and the local barrel (the pool shares them with its body bands). */
function anchorOn(column:ReturnType<typeof travellingWaveColumn>,front:readonly number[],behind:number,b:ReturnType<typeof barrelDimensions>){
 const tip=sampleTravellingWaveAt(column,3/7);
 const collapsed=smooth(b.depth,b.depth+b.closureLength,behind);
 return [column.x,tip[1]+(front[1]-tip[1])*collapsed,tip[2]+(front[2]-tip[2])*collapsed] as const;
}

/** How the billows look (user, Oct 2026: the barrel's trough "looks a little too much like cotton wool balls or
 * cauliflower puffs", against concept frames of a heavy barrel's churning whitewater). Each billow was a lit ball with
 * a lumpy outline and a speckled fill, and the ones thrown up into the tube floated there as separate puffs. Now each
 * is torn, fibrous water streaming round the tube as its water turns over (round a centre `swirlHeight` wave heights up,
 * between the face and the lip's landing; droplets along their arcs), its strands `fibre` times
 * finer across the motion than along it, with a ragged outline; the dense heart stays white, the thin water at its
 * edges a little cooler and clearer (`cool`). Water thrown off the roll (`airborne`: from `rise[0]` to `rise[1]`
 * wave heights over where it was launched) is drawn out along its flight (`stretch`: across-motion squash, rolling ->
 * airborne), torn into strands (`torn`) and thinner (`airAlpha`): spray and mist, not floating puffs. */
export const WHITEWATER_LOOK={fibre:7,stretch:[1.9,2.5] as const,torn:[.35,.8] as const,airAlpha:.55,rise:[.12,.45] as const,cool:[.8,.9,.97] as const,swirlHeight:.45};

// Pooled, deterministic impact billows and ballistic spray, not a fluid solver.
// (`count` and `exterior` let a section down the line run its own smaller pool, without the curl's exterior burst.)
export function createWhitewater(options:{count?:number;exterior?:boolean}={}){
 const count=options.count??24000,positions=new Float32Array(count*3),sizes=new Float32Array(count),alphas=new Float32Array(count);
 const seeds=Float32Array.from({length:count},(_,i)=>(i*.61803398875)%1);
 const kinds=Float32Array.from({length:count},(_,i)=>i>=count*.65?(i%4===0?1:0):(i%3===0?0:1));
 const directions=new Float32Array(count*3),airborne=new Float32Array(count);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('foamSize',new THREE.BufferAttribute(sizes,1));
 geometry.setAttribute('foamAlpha',new THREE.BufferAttribute(alphas,1));
 geometry.setAttribute('foamSeed',new THREE.BufferAttribute(seeds,1));
 geometry.setAttribute('foamKind',new THREE.BufferAttribute(kinds,1));
 geometry.setAttribute('foamDirection',new THREE.BufferAttribute(directions,3));
 geometry.setAttribute('foamAir',new THREE.BufferAttribute(airborne,1));
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{mistStyle:{value:0},insideMist:{value:0},enhanced:{value:0},pixelScale:{value:700},foamTime:{value:0},foamTint:{value:new THREE.Color(0xffffff)},
  foamCool:{value:new THREE.Color(WHITEWATER_LOOK.cool[0],WHITEWATER_LOOK.cool[1],WHITEWATER_LOOK.cool[2])}},
 vertexShader:`attribute float foamSize;attribute float foamAlpha;attribute float foamSeed;attribute float foamKind;attribute float foamAir;
 attribute vec3 foamDirection;uniform float pixelScale,insideMist;varying float opacity;varying float seed;varying float kind;varying float air;varying vec2 jetAxis;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(foamSize*(1.+1.3*insideMist*(1.-foamKind))*pixelScale/max(.5,-p.z),1.,180.);opacity=foamAlpha;seed=foamSeed;kind=foamKind;air=foamAir;
 vec3 velocity=mat3(modelViewMatrix)*foamDirection;
 vec2 projected=velocity.xy-p.xy*velocity.z/min(-.01,p.z);
 jetAxis=length(projected)>.001?normalize(projected)*vec2(1.,-1.):vec2(1.,0.);}`,
 fragmentShader:`varying float opacity;varying float seed;varying float kind;varying float air;varying vec2 jetAxis;uniform float foamTime,mistStyle,insideMist,enhanced;uniform vec3 foamTint,foamCool;
 ${foamRadianceGLSL}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){vec2 screen=gl_PointCoord*2.-1.;
 // Along (x) and across (y) its own motion on screen (WHITEWATER_LOOK): churning water streams the way it goes, it
 // isn't a lit ball. Droplets and airborne water are drawn out along their flight.
 vec2 p=vec2(dot(screen,jetAxis),dot(screen,vec2(-jetAxis.y,jetAxis.x)));
 p.y*=mix(mix(${WHITEWATER_LOOK.stretch[0].toFixed(2)},${WHITEWATER_LOOK.stretch[1].toFixed(2)},air),mix(1.7,2.2,enhanced),kind);
 float r=length(p);if(r>1.)discard;
 float t=foamTime*(.6+.5*seed);
 // Torn, fibrous water: strands along the motion (fine across it), torn by a slow warp, scrolling the way it flows.
 float lump=noise(p*2.6+seed*91.+vec2(-t,0.));
 vec2 w=p+(lump-.5)*vec2(.6,-.45);
 float strands=noise(w*vec2(2.5,${WHITEWATER_LOOK.fibre.toFixed(1)})+seed*53.+vec2(-1.7*t,0.));
 float detail=noise(w*vec2(6.,${(WHITEWATER_LOOK.fibre*2.3).toFixed(1)})+seed*17.+vec2(-2.6*t,0.));
 float fibre=1.-abs(2.*strands-1.);
 float grain=.6*fibre+.4*detail;
 // A soft, frayed body (no ball's round outline): alone it is a wisp, crowded with others it builds solid foam. Its
 // strands carry the water; between them it thins, and where it flies it tears apart into spray.
 float body=exp(-2.4*r*r)*(.6+.55*lump);
 float density=body*mix(.45,1.,smoothstep(.2,.8,grain))*mix(1.,smoothstep(.45,.85,grain),mix(${WHITEWATER_LOOK.torn[0].toFixed(2)},${WHITEWATER_LOOK.torn[1].toFixed(2)},air));
 // Bright along its strands, cooler and a little clearer between them and on its underside (foamCool): the light
 // picks out the churn, it doesn't round it into a ball. The dense heart, where many crowd, stays white.
 float shade=clamp(.42+.55*grain-.1*screen.y,0.,1.);
 vec3 foam=foamRadiance(shade,detail,foamTint);
 foam=mix(foam*foamCool,foam,smoothstep(.35,.85,shade));
 float droplet=1.-smoothstep(.3,1.,length(p*vec2(1.,1.7)));
 vec3 color=mix(foam,foamRadiance(.85,1.,foamTint),kind);
 float alpha=mix(smoothstep(.04,.7,density)*mix(1.,${WHITEWATER_LOOK.airAlpha.toFixed(2)},air),droplet,kind)*opacity;
 // Gaussian-like falloff removes the hard cloudy outline of fine mist.
 float haze=(exp(-4.*r*r)-exp(-4.))/(1.-exp(-4.));
 alpha=mix(alpha,haze*(.5+.5*body)*opacity,mistStyle*(1.-kind)*step(mix(.76,.90,enhanced),seed));
 // From inside the tube (insideMist, main.ts), fine mist: the user, Nov 1 2026, with the spit filling the tube in their
 // Teahupoʻo clip, "can we swap the round puff balls or cauliflowers to a fine mist like the reference here". No strands
 // or outline there, a larger soft veil with a fine grain, crowding into haze; the drops stay drops.
 float fine=.85+.3*noise(gl_PointCoord*38.+seed*29.+vec2(0.,-t*2.));
 color=mix(color,foamRadiance(.72,.5,foamTint)*vec3(.94,.97,.99),insideMist*(1.-kind));
 alpha=mix(alpha,haze*(.17+.1*body)*opacity*fine,insideMist*(1.-kind));
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});followLight(material);
 const mesh=new THREE.Points(geometry,material);mesh.frustumCulled=false;
 const exterior=options.exterior===false?undefined:createExteriorImpact(material.uniforms.foamTint);if(exterior)mesh.add(exterior.mesh);
 const random=(n:number)=>{const v=Math.sin(n*127.1+17.7)*43758.5453;return v-Math.floor(v);};
 // Per-particle seeds never change; hashing four sines per particle per frame was a third of
 // this update's CPU time. Float64 storage keeps the values bit-identical.
 const hashes=new Float64Array(count*4);
 for(let i=0;i<count;i++){hashes[i*4]=random(i+1);hashes[i*4+1]=random(i+7001);hashes[i*4+2]=random(i+14001);hashes[i*4+3]=random(i+21001);}
 // The particle kinds change only with `enhanced`, and the jet directions are all zero without it: each is uploaded
 // when it changes. (Created as the plain kinds.)
 let kindsEnhanced=false,directionsLive=false,drawn=false;
 /** `quiet` (0-1): the explosion behind the curl drawn by the impact wall instead (impact-wall.ts, option B): this pool's
  * spray and billows fade out there, and its exterior strikes, leaving its wake farther back. */
 function update(time:number,s:WaveSettings,pixelScale:number,wind:WindVector=CALM,mistStyle=0,enhanced=false,source?:WhitewaterSource,quiet=0){
  material.uniforms.mistStyle.value=mistStyle;
  material.uniforms.enhanced.value=enhanced?1:0;
  // The secret set's impact must scale with its full face, not a 7 m cap.
  const effectHeight=s.height;
  // A performance wave's short lip (initial-breaks.ts: Lowers) lands softly: its spray and jet rise lower (the billows and their cover unchanged).
  const plume=s.secret?1:wavePerformance(s.profile)?.plume??1;
  exterior?.update(time,s,wind);if(exterior&&quiet>=1)exterior.mesh.visible=false;
  const dir=source?.dir??1,reach=source?.reach??Infinity;
  const state=waveLifecycle(time,s),lead=splashLead(s),b=barrelDimensions(s);
  const landed=smooth(.96,1,state.breaking);
  mesh.visible=landed>0;material.uniforms.pixelScale.value=pixelScale;
  material.uniforms.foamTime.value=time;
  // Nothing has landed yet: the pool isn't drawn (and every alpha would be zero), so none of it is worked out.
  if(!mesh.visible){if(drawn){alphas.fill(0);geometry.attributes.foamAlpha.needsUpdate=true;drawn=false;}return;}
  drawn=true;
  if(enhanced!==kindsEnhanced){
   kindsEnhanced=enhanced;geometry.attributes.foamKind.needsUpdate=true;
   for(let i=0;i<count;i++)kinds[i]=enhanced?(i<count*.08?1:i%4===0?1:0):(i>=count*.65?(i%4===0?1:0):(i%3===0?0:1));
  }
  // Shared anchor samples avoid evaluating the folded surface per droplet.
  // (A section's pool reaches only back to its peak: no anchors past it.)
  const span=Math.min(680,reach+12),nearSteps=Math.ceil((Math.min(80,span)+lead)*2),nearEnd=nearSteps*.5-lead;
  const anchorCount=nearSteps+Math.ceil(Math.max(0,span-nearEnd)/4)+2;
  const behindAt=(j:number)=>j<=nearSteps?j*.5-lead:nearEnd+(j-nearSteps)*4;
  // One wave column per anchor, shared by its landing anchor and the seven body bands (bit-identical to sampling
  // each: impactAnchor's column is at the same x, and its face sample is band 0's).
  const edge=source?source.edge:peelPosition(state.peelTime,s)-b.contact;
  const bodyColumns=Array.from({length:anchorCount},(_,j)=>travellingWaveColumn(edge-dir*behindAt(j),time,s,state));
  const bodyAnchors=Array.from({length:7},(_,band)=>bodyColumns.map(column=>sampleTravellingWaveAt(column,.19+band*.075)));
  const localBarrels=bodyColumns.map(column=>barrelDimensions(s,column.x));
  const anchors=bodyColumns.map((column,j)=>anchorOn(column,bodyAnchors[0][j],behindAt(j),localBarrels[j]));
  // An open turning wall is not a landed curtain. Keep distant collapsed
  // whitewater, but don't explode billows from its still-elevated lip.
  // (None up the point behind the takeoff, where the wave has given way to the sea: upThePoint.)
  const aeration=anchors.map((a,j)=>{
   if(!s.profile)return upThePoint(undefined,a[0]);
   const pitch=smooth(.64,.94,localWavePitch(s,a[0])),d=localBarrels[j].depth;
   // (None where the wave has died on the sand, wave.ts waveLandfall: its billows went on rolling up the beach.)
   return (pitch>=1?pitch:Math.max(pitch,smooth(d,d+8,behindAt(j))))*upThePoint(s.secret?undefined:s.profile?.id,a[0])*waveLeft(bodyColumns[j]);
  });
  // The initial long section lands together: its age is not its distance
  // from the peeling pocket. Retain its rebound before gradual settling.
  const sinceLanding=Math.max(0,source?source.since:time-43/(s.waveSpeed/3.6));
  const travelledSinceLanding=sinceLanding*s.waveSpeed/3.6;
  for(let i=0;i<count;i++){
   const a=hashes[i*4],r=hashes[i*4+1],q=hashes[i*4+2],v=hashes[i*4+3];
   const spray=kinds[i]===1,age=(time*(spray?1.15:1.05)+a)%1;
   // Peak at landing, a strong declining 20 m zone, then a long rolling wake.
   // Give the long interior fan a little more foam while preserving the
   // broad, low-density wake farther behind it.
   let behind=enhanced?(i<count*.08?-lead+r*(lead+3):i<count*.33?r*b.depth*1.35:i<count*.76?b.depth*1.35+r*b.depth*6.8:80+r*600):
    (i<count*.25?-lead+r*(lead+3):i<count*.65?r*80:80+r*600);
   if(behind>reach)behind=reach*r;
   const sample=behind<=nearEnd?(behind+lead)*2:nearSteps+(behind-nearEnd)/4;
   const index=Math.min(anchorCount-2,Math.floor(sample)),blend=sample-index;
   // (Fully transparent in the end, its alpha scaled to zero below: parked far below the sea, out of every view, so it
   // costs no fill.)
   const aerated=aeration[index]+(aeration[index+1]-aeration[index])*blend;
   if(aerated===0||quiet>0&&1-quiet*(1-smooth(45,70,behind))===0){
    positions[i*3]=positions[i*3+2]=0;positions[i*3+1]=-1e9;sizes[i]=alphas[i]=airborne[i]=0;directions[i*3]=directions[i*3+1]=directions[i*3+2]=0;continue;
   }
   const impact=enhanced&&behind<80?impactFanProfile(Math.max(0,behind),b.depth):null;
   const energy=whitewaterEnergy(Math.min(Math.max(0,behind),travelledSinceLanding));
   // Dense aerated water rises with the landing jet; fine droplets alone
   // cannot convey its mass. Keep the jet on the shoreward side of the lip.
   const core=!spray&&i%6===0&&behind>=0;
   const coreEnergy=1-smooth(12,28,Math.min(Math.max(0,behind),travelledSinceLanding));
   const anchor=anchors[index],next=anchors[index+1];
   const onset=.2+.8*smooth(-lead,0,behind);
   const burst=.75+.25*Math.sin(Math.floor(behind*1.3)*2.7-time*4.1);
   const swell=(.65+.35*r)*burst*(spray?energy.spray:energy.roller);
   const x=anchor[0]+(next[0]-anchor[0])*blend-dir*age*effectHeight*.13;
   // (closureBlend, with this frame's barrel.)
   const closing=s.secret||!enhanced?smooth(b.depth*.45,b.depth+b.closureLength,behind):smooth(1,Math.min(12,b.depth),behind);
   const coating=closing*(i%4===0?0:1);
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
   const radius=effectHeight*(.08+.22*v)*depthGrowth*Math.sqrt(energy.roller)*(1-.15*coating);
   const plumeHeight=impact?.height??1;
   const y=baseY+(spray?plume*effectHeight*5.8*age*(1-age)*Math.sqrt(swell)*onset*(1-.25*coating):core?plume*effectHeight*3.5*age*(1-age)*Math.sqrt(energy.spray)*coreEnergy+radius*.3:radius*(1+Math.sin(roll))+.2*effectHeight*age*(1-coating))*plumeHeight;
   const z=baseZ+.08+(spray?plume*effectHeight*age*(.35+.75*v)*(1-.7*coating):radius*(1+Math.cos(roll))+effectHeight*age*.55*(1-coating))*plumeHeight;
   positions[i*3]=x;positions[i*3+1]=y;positions[i*3+2]=z;
   const plumeScale=impact?(.08+.92*plumeHeight)*impact.trail:1;
   sizes[i]=effectHeight*(spray?.006+.017*q:core?.16+.15*v:.09+.15*v)*(spray?1:(.65+.5*age)*(1+.65*coating))*plumeScale;
   // Large round billows begin at contact, never along an airborne lip.
   const contact= spray?onset:smooth(-.25,.25,behind);
   alphas[i]=Math.min(1,landed*contact*(spray?.85*energy.spray:.72*energy.roller)*Math.pow(Math.sin(Math.PI*age),.65)*plumeScale);
   // Reuse some billows as a ragged, animated envelope around the actual fold.
   // Straddle its underside as well as its top: raising every particle above
   // the surface leaves a razor-clean dark silhouette underneath the foam.
   const seam=closing*plumeHeight*(1-smooth(b.depth+b.closureLength,b.depth+b.closureLength+8,behind));
   if(!spray&&i%3===0&&seam>0){
    const extent=effectHeight*(.12+.15*v)*seam;
    positions[i*3+1]=bodyY+Math.sin(roll)*extent*.55;
    positions[i*3+2]=bodyZ+extent*(.35+.6*Math.cos(roll));
    sizes[i]=Math.max(sizes[i],extent*2.8);
    alphas[i]=Math.max(alphas[i],landed*seam*(.48+.2*Math.sin(roll)));
   }
   const wrapped=!spray&&i%3===0&&seam>0;
   directions[i*3]=directions[i*3+1]=directions[i*3+2]=0;
   if(enhanced&&behind>=0){
    // Impact fans shoreward 3–7 m at normal face height, not a vertical
    // mist fence. Dense water leads; small droplets trail the same jets.
     const fan=impact??impactFanProfile(behind,b.depth),fury=fan.strength;
    const eject=spray||i%3!==0; // A third stays wrapped over the broken roller.
    if(eject&&fury>0){
     const speed=Math.sqrt(effectHeight/4.2),out=(4+3*v)*speed;
     const up=(3.2+2*q)*speed*fan.height*(s.secret?1.5:1),gravity=5.4*speed;
     const fall=Math.max(0,up*age-gravity*.5*age*age);
     const launchY=landingY+effectHeight*.08;
     positions[i*3]-=dir*fury*age*(.6+1.6*q)*speed;
     positions[i*3+1]+=(launchY+fall-y)*fury;
     positions[i*3+2]+=(landingZ+.12+out*age-z)*fury;
     directions[i*3]=-dir*(.6+1.6*q)*speed;
     directions[i*3+1]=up-gravity*age;
     directions[i*3+2]=out;
     sizes[i]*=1+fury*(spray?.4:.65);
     alphas[i]=Math.min(.96,alphas[i]*(1+fury*.35));
    }
   }
   if(s.secret&&!spray&&behind>=0&&behind<80&&seam<.12){
    // Rolling aerated water supports the textured impact above it. A tall
    // spherical core would obscure that detail and resemble a smoke column.
    positions[i*3+1]=Math.min(positions[i*3+1],landingY+(1.4+.7*v)*Math.sqrt(effectHeight/12));
    alphas[i]*=.7;
   }
   alphas[i]*=aerated;
   // (How far it has been thrown off the roll, WHITEWATER_LOOK: before the mist below lifts it, which draws its own haze.)
   airborne[i]=wrapped?0:smooth(WHITEWATER_LOOK.rise[0],WHITEWATER_LOOK.rise[1],(positions[i*3+1]-baseY)/effectHeight);
   // Which way its water goes (the shader streams it that way; a jet keeps its own flight). A billow streams round the
   // tube the way its water turns over (up the face, over the roof, down the curtain and back along the floor): round a
   // centre midway between the face and where the lip lands, at under half height. A droplet along its arc.
   if(directions[i*3]===0&&directions[i*3+1]===0&&directions[i*3+2]===0){
    if(spray){
     directions[i*3]=-dir*.13*effectHeight;
     directions[i*3+1]=plume*effectHeight*5.8*(1-2*age)*Math.sqrt(swell)*onset*(1-.25*coating)*plumeHeight;
     directions[i*3+2]=plume*effectHeight*(.35+.75*v)*(1-.7*coating)*plumeHeight;
    }else{
     const faceZ=bodyAnchors[0][index][2]+(bodyAnchors[0][index+1][2]-bodyAnchors[0][index][2])*blend;
     directions[i*3]=-dir*.15*effectHeight;directions[i*3+1]=(faceZ+landingZ)*.5-positions[i*3+2];directions[i*3+2]=positions[i*3+1]-effectHeight*WHITEWATER_LOOK.swirlHeight;
    }
   }
   // (A section's pool reaches only back to its peak.)
   if(behind>reach)alphas[i]*=1-smooth(reach,reach+6,behind);
   // (The impact wall stands there instead: option B.)
   if(quiet>0)alphas[i]*=1-quiet*(1-smooth(45,70,behind));
   // A minority of existing billows become entrained mist, expanding and
   // losing density as they leave impact; retain the dense rolling body.
   if(!spray&&seeds[i]>=(enhanced?.90:.76)&&mistStyle>0){
    positions[i*3]+=mistStyle*(q-.5)*effectHeight*age*1.1;
    positions[i*3+1]+=mistStyle*effectHeight*age*(.12+.25*v);
    positions[i*3+2]+=mistStyle*effectHeight*age*(.3+.5*v);
    sizes[i]*=1+mistStyle*(.8+2.3*age);
    alphas[i]*=1-mistStyle*(1-(.24*(1-age)+.035));
   }
  }
  // Fine airborne droplets entrain more readily than dense rolling foam.
  if(wind[0]!==0||wind[1]!==0)for(let i=0;i<count;i++){
   const spray=kinds[i]===1,age=(time*(spray?1.15:1.05)+hashes[i*4])%1;
   const travel=windDrift(age,spray?.65:.08);
   positions[i*3]+=wind[0]*travel;positions[i*3+2]+=wind[1]*travel;
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.foamSize.needsUpdate=true;geometry.attributes.foamAlpha.needsUpdate=true;
  geometry.attributes.foamDirection.needsUpdate=true;geometry.attributes.foamAir.needsUpdate=true;
 }
 return {mesh,update,material,exteriorMaterial:exterior?.material,dispose(){exterior?.dispose();geometry.dispose();material.dispose();mesh.removeFromParent();}};
}
