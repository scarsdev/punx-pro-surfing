/** Original, art-directed plunging-wave surface. Metres; X along crest, +Z shoreward.
 * A folded cross-section, not a heightfield or a fluid simulation.
 * The same evaluator drives geometry and any future surface queries.
 */
export interface WaveSettings { height: number; steepness: number; incomingSteepness:number; throw: number; thickness: number; speed: number; hollow:number; waveSpeed:number }
export const defaults: WaveSettings = { height: 4.2, steepness: 0.75, incomingSteepness:.75, throw: 2.8, thickness: 0.35, speed: 1.6, hollow:.75, waveSpeed:18 };
export function barrelDimensions(s:WaveSettings){
 const hollow=Math.max(0,Math.min(1,s.hollow));
 const depth=Math.max(3,s.height*(1.25+2.25*hollow));
 return {depth,projection:s.throw*(s.height/4.2)*(.8+.4*hollow),contact:4,closure:4+depth,closureLength:Math.max(4,depth*.9)};
}
// Smooth, bounded agitation envelope; independent from filling the cavity.
export function barrelTurbulence(distance:number,s:WaveSettings){
 const b=barrelDimensions(s);
 return smooth(b.contact,b.closure+b.closureLength,distance);
}
/** Authored visual intensity: impact maximum, descending over the first 20 m. */
export function whitewaterEnergy(metresBehindImpact:number){
 const impact=smooth(0,20,metresBehindImpact),settling=smooth(20,80,metresBehindImpact);
 return {spray:1.65-.65*impact-.8*settling,roller:1.3-.3*impact-.3*settling};
}
type P = [number, number];
const mix = (a:number,b:number,t:number) => a+(b-a)*t;
export function smooth(a:number,b:number,v:number) { const t=Math.max(0,Math.min(1,(v-a)/(b-a))); return t*t*(3-2*t); }
export function peelPosition(time:number, settings:WaveSettings) { return 4 + time * settings.speed; }
function bezier(a:P,b:P,c:P,d:P,t:number):P { const q=1-t; return [q*q*q*a[0]+3*q*q*t*b[0]+3*q*t*t*c[0]+t*t*t*d[0],q*q*q*a[1]+3*q*q*t*b[1]+3*q*t*t*c[1]+t*t*t*d[1]]; }
function quintic(a:P,b:P,c:P,d:P,e:P,f:P,t:number):P {
 const q=1-t,weights=[q**5,5*q**4*t,10*q**3*t*t,10*q*q*t**3,5*q*t**4,t**5];
 const points=[a,b,c,d,e,f];
 return [points.reduce((v,p,i)=>v+p[0]*weights[i],0),points.reduce((v,p,i)=>v+p[1]*weights[i],0)];
}
/** Accelerating free fall, with a short smooth landing blend at the end. */
export function lipFall(progress:number){
 const t=Math.max(0,Math.min(1,progress));
 if(t<=.92)return t*t;
 const q=(t-.92)/.08;
 // Hermite joins accelerating descent with matching slope, then settles at contact.
 return (2*q*q*q-3*q*q+1)*.8464+(q*q*q-2*q*q+q)*.1472+(-2*q*q*q+3*q*q);
}
export function oceanSwell(x:number,z:number,time:number){
 return .09*Math.sin(x*.18+z*.29-time*.8)+.045*Math.sin(x*.43-z*.22-time*.63);
}
export function sampleWave(x:number,u:number,time:number,s:WaveSettings,breaking=1):[number,number,number] {
  const distance=peelPosition(time,s)-x;
  const barrel=barrelDimensions(s);
  // Stand up and project first; descend only after the lip has reached out.
  // One progress value for both motions produced a drooping inward hook.
  const curl=smooth(-16,0,distance)*breaking;
  const flight=lipFall(Math.max(0,Math.min(1,(distance+5.5)/9.5))*breaking);
  // First lip contact begins a sustained hollow corridor. The foam ball closes
  // it several metres farther behind, not immediately across the entrance.
  const collapse=smooth(barrel.closure,barrel.closure+barrel.closureLength,distance)*smooth(.96,1,breaking);
  // No two-ended mound: the broken side continues at full height. Only the
  // unbroken shoulder eases into a lower, still continuous offshore swell.
  const endFade=mix(1,.3+.7*smooth(-130,-20,distance),breaking);
  // Breaking folds the lip down; it must not erase the height of the bore
  // behind it. Retain the crown throughout closure, with only gentle taper.
  const h=s.height*endFade*(1-0.025*collapse);
  // Compress the incoming face horizontally for a steeper wall, without
  // moving its crest or changing height. Fade out as barrel controls take over.
  // A broad incoming face must narrow gradually, before the lip folds. Using
  // the short curl interval for both made a lateral bulge beside the barrel.
  const softness=1-smooth(.25,.75,Math.min(s.incomingSteepness,s.steepness));
  const faceBlend=smooth(-16-30*softness,0,distance)*breaking;
  const incomingScale=mix(Math.exp((.75-s.incomingSteepness)*1.8),1,faceBlend);
  const barrelWall=-mix(3.8,0.6,s.steepness)*mix(.18,1,smooth(.25,.75,s.steepness));
  const wall=mix(.5*incomingScale,barrelWall,faceBlend);
  // Away from the pocket, widen the crest's front radius into a rounded
  // swell shoulder. Keep the throwing pocket and barrel face untouched.
  const shoulderRound=1-smooth(-70,-12,distance);
  const upperWall=mix(wall,3*incomingScale,shoulderRound*(1-faceBlend*softness));
  const deep=smooth(barrel.contact,barrel.closure,distance);
  // Bow the curtain in plan instead of extruding a ruler-straight contact edge.
  // Zero end slopes keep its junctions continuous with the throwing pocket.
  const bow=Math.sin(Math.PI*deep);
  const reach=barrel.projection*curl*(1+.28*bow);
  // The thrown sheet falls nearly to the trough before the bore replaces it.
  // Previously it stopped at 44% height, leaving a hanging swollen lip.
  const tipY=h*(1-0.84*flight)*(1-0.5*collapse)-h*.025*bow;
  // An unbroken crest has no exposed sheet edge. Applying full thickness here
  // created a vertical fascia all the way along the offshore swell.
  const th=s.thickness*endFade*smooth(0,.8,curl)*(1+.65*curl*Math.sqrt(s.height/4.2));
  // Inner face -> roof -> rounded free lip -> outer roof -> offshore shoulder.
  const crownY=h;
  const trough:P=[7*incomingScale,0], crown:P=[0,crownY], tip:P=[reach,tipY];
  const outerTip:P=[reach+th*.45*curl,tipY+th*(1-curl)], outerCrown:P=[0,crownY+th];
  // Matched inner/outer control polygons form a thinning sheet, rather than
  // giving the outside an independent inflated dome. Carry the rising face
  // tangent into the roof before turning down toward the falling lip.
  const roofA:P=[reach*.5523,h*(1+.12*curl)],roofB:P=[reach,tipY+(h-tipY)*.5523];
  const segments:[P,P,P,P][]=[
    [[26,0],[18,0],[trough[0]+4,-0.18*endFade],trough],
    [trough,[wall,0],[upperWall,h],crown],
    [crown,roofA,roofB,tip],
    [tip,[reach,tipY-th*.225*curl],[outerTip[0],outerTip[1]-th*.225*curl],outerTip],
    [outerTip,[roofB[0]+th*.45*curl,roofB[1]+th*mix(1,.3,curl)],[roofA[0],roofA[1]+th],outerCrown],
    [outerCrown,[-5,h+th],[-6,0],[-15,0]],
    [[-15,0],[-20,0],[-24,0],[-30,0]],
  ];
  const v=Math.max(0,Math.min(1,u))*segments.length;
  const i=Math.min(segments.length-1,Math.floor(v));
  const p=bezier(...segments[i],v-i);
  if(i===1&&curl>0){
   // Continue the roof's first AND second derivatives into the upper face.
   // Separate cubic handles previously made a tight shoulder corner beside
   // the flatter roof. A quintic retains the lower-face slope while providing
   // two extra handles for a continuous bend through the crown.
   const endHandle:P=[-.6*roofA[0],crownY-.6*(roofA[1]-crownY)];
   const bendHandle:P=[.3*(roofB[0]-2*roofA[0])+2*endHandle[0],.3*(roofB[1]-2*roofA[1]+crownY)+2*endHandle[1]-crownY];
   const rounded=quintic(trough,
    [mix(trough[0],wall,.6),0],
    [.3*trough[0]+.6*wall+.1*upperWall,.1*h],
    bendHandle,endHandle,crown,v-i);
   const rounding=smooth(0,.2,curl);
   p[0]=mix(p[0],rounded[0],rounding);p[1]=mix(p[1],rounded[1],rounding);
  }
  // The same surface opens out from its crest; do not interpolate a second
  // offshore shoulder through the thrown sheet (that created self-intersections).
  // Once the curtain lands, replace the hollow fold with a broad, full-height
  // bore. The broken region must not remain a continuous artificial tunnel.
  const bore:[P,P,P,P][]=[
    [[26,0],[19,0],[12,0],[7,0.08*h]],
    [[7,.08*h],[5,.2*h],[4,.96*h],[3,.99*h]],
    [[3,.99*h],[2.5,1.005*h],[1.7,1.01*h],[1,1.01*h]],
    [[1,1.01*h],[.3,1.01*h],[-.3,1.01*h],[-1,1.005*h]],
    [[-1,1.005*h],[-1.7,1*h],[-2.5,1.005*h],[-3,.99*h]],
    [[-3,.99*h],[-6,.9*h],[-10,0],[-15,0]],
    [[-15,0],[-20,0],[-25,0],[-30,0]],
  ];
  const b=bezier(...bore[i],v-i);
  p[0]=mix(p[0],b[0],collapse);p[1]=mix(p[1],b[1],collapse);
  // Raise the former cavity into the roller without pulling either roof
  // attachment downward. Matched high anchors prevent a saddle in the crown.
  const turbulence=barrelTurbulence(distance,s)*breaking;
  const roofProtection=1-.9*smooth(.22,2/7,u)*(1-smooth(5/7,.8,u));
  const floorBand=Math.exp(-(((u-.19)/.12)**2))*roofProtection;
  const agitation=endFade*Math.sin(Math.PI*u)**2*(collapse*.4+turbulence*floorBand*2);
  p[1]+=roofProtection*agitation*s.height*(.035*Math.sin(x*1.3+u*24-time*2)+.018*Math.sin(x*2.7-u*39+time*2.2));
  // Rolling front continues to churn after airborne spray starts settling.
  const roller=whitewaterEnergy(distance-barrel.contact).roller*collapse;
  const frontBand=Math.exp(-(((u-.22)/.12)**2));
  p[0]+=roller*frontBand*s.height*.15*Math.sin(x*1.1+u*24-time*2.6);
  p[1]+=roofProtection*roller*frontBand*s.height*.045*Math.sin(x*.8-u*30+time*2.6);
  const bodyBand=smooth(.15,.3,u)*(1-smooth(.72,.85,u));
  p[1]+=collapse*bodyBand*s.height*.008*Math.sin(x*1.7+u*45-time*3.4);
  const ripple=0.025*Math.sin(x*0.9+p[0]*1.8-time*1.1)*Math.sin(Math.PI*u);
  const z=p[0]+0.65*Math.sin(x*0.09)+0.16*Math.sin(x*.31-time*.35);
  return [x,p[1]+ripple+oceanSwell(x,z,time)*.5,z];
}

// Smooth seeded variation: repeatable when scrubbing, irregular in playback.
export function barrelFoamPulse(distance:number,time:number){
 const noise=(v:number,seed:number)=>{
  const i=Math.floor(v),f=smooth(0,1,v-i);
  const hash=(n:number)=>{const h=Math.sin(n*127.1+seed)*43758.5453;return h-Math.floor(h);};
  return mix(hash(i),hash(i+1),f);
 };
 const flow=time*.9-distance*.08;
 return {
  strength:smooth(.28,.72,noise(flow,19.7)),
  width:mix(.018,.057,noise(flow*.79+7,43.1)),
  centre:.19+.014*(noise(flow*1.27,71.3)-.5),
 };
}

export function surfaceFoam(x:number,u:number,time:number,s:WaveSettings){
 const d=peelPosition(time,s)-x;
 const barrel=barrelDimensions(s);
 const broken=smooth(barrel.closure,barrel.closure+barrel.closureLength,d);
 const crest=smooth(-4,4,d)*Math.exp(-(((u-3/7)/.035)**2));
 const bore=smooth(.10,.23,u)*(1-smooth(.70,.88,u))*broken;
 const pulse=barrelFoamPulse(d,time);
 const floorFoam=barrelTurbulence(d,s)*.95*pulse.strength*Math.exp(-(((u-pulse.centre)/pulse.width)**2));
 // Coat both sides of the rounded landing edge. The old crest Gaussian
 // covered only the inner tip (3/7), leaving the outer tip (4/7) dark under spray.
 const landing=smooth(barrel.contact-2,barrel.contact,d);
 const lipSkirt=smooth(.35,3/7,u)*(1-smooth(4/7,.65,u))*landing;
 // A continuous aerated footprint under the billows, feathering shoreward
 // instead of ending in a hard dark water/particle intersection.
 const wash=smooth(.165,.185,u)*(1-smooth(.21,.245,u))*landing*mix(pulse.strength,1,broken);
 return Math.max(crest,bore,floorFoam,lipSkirt,wash);
}

// A travelling packet, independent of the peel along X. The seabed/build zone
// stays in world space. These are art-direction values, not a fluid solver.
export function waveLifecycle(time:number,s:WaveSettings){
 const metresPerSecond=s.waveSpeed/3.6;
 const z=-48+time*metresPerSecond;
 const build=smooth(-42,-8,z);
 const breaking=smooth(-12,-5,z);
 // Start peeling at the same build-zone position; its lateral rate remains
 // independent of the shoreward travel velocity.
 const peelTime=time-40/metresPerSecond-29/s.speed;
 return {z,build,breaking,peelTime,stage:z<-30?'Offshore swell':z<-8?'Building face':peelPosition(peelTime,s)<32?'Peeling':'Whitewater'};
}
/** Age of this section's landing, including the initial bay-wide impact. */
export function impactAge(x:number,time:number,s:WaveSettings){
 const initial=43/(s.waveSpeed/3.6);
 const d=peelPosition(waveLifecycle(time,s).peelTime,s)-x;
 return Math.min(time-initial,(d-barrelDimensions(s).contact)/s.speed);
}
// Rebound trails the active landing edge: six metres into the broken section
// and a short delay after the initial crash, never beneath the barrel mouth.
export function reverberationAge(x:number,time:number,s:WaveSettings){
 return impactAge(x+6,time,s)-.45;
}
/** Low rebound ridges: spread shoreward, broaden, then disappear by 4 s. */
export function impactRidges(x:number,shoreDistance:number,age:number,height:number){
 if(age<=0||age>=4||shoreDistance<=0||shoreDistance>=22)return 0;
 const life=smooth(0,.2,age)*(1-smooth(2.3,4,age));
 const width=.65+age*.28;
 const curvedDistance=shoreDistance+.35*Math.sin(x*.55)+.16*Math.sin(x*1.1);
 let ridges=0;
 for(let i=0;i<4;i++){
  const centre=.8+i*3.2+age*1.4;
  const reached=smooth(centre-1.5,centre+.5,age*4.5+1);
  const q=(curvedDistance-centre)/width;
  // A rounded crest with shallow flanking troughs, not a raised carpet.
  ridges+=reached*(1-q*q)*Math.exp(-.5*q*q)*Math.exp(-i*.22);
 }
 return height*.075*life*ridges*smooth(0,1,shoreDistance)*(1-smooth(17,22,shoreDistance));
}
export function sampleTravellingWave(x:number,u:number,time:number,s:WaveSettings):[number,number,number]{
 const state=waveLifecycle(time,s);
 const p=sampleWave(x,u,state.peelTime,s,state.breaking);
 const localRipple=oceanSwell(x,p[2],state.peelTime)*.5;
 const z=state.z+p[2]*mix(1.65,1,state.build);
 // Rebound-ridge helpers remain available for a future rocky point break.
 // Do not apply them to the current open-water wave.
 return [x,(p[1]-localRipple)*mix(.24,1,state.build)+oceanSwell(x,z,time)*.5,z];
}
export function travellingFoam(x:number,u:number,time:number,s:WaveSettings){
 const state=waveLifecycle(time,s);
 return smooth(.96,1,state.breaking)*surfaceFoam(x,u,state.peelTime,s);
}
