import {isInitialBreak} from './initial-breaks';
import {INITIAL_AERIAL_MASK_SIZE,INITIAL_AERIAL_NOTES,INITIAL_AERIAL_PLATE_URLS,INITIAL_AERIAL_ROUTES,initialAerialWater,initialAerialWaterData} from './atlas-initial-aerial';
import * as THREE from 'three';
import {BREAK_IDS,type BreakId} from './break-profile';
import {SNAPPER_AERIAL_WAVE_ROUTES} from './atlas-snapper-aerial';
import {getCloudbreakRefractionField} from './atlas-cloudbreak-refraction';
import {HTS_AERIAL_BANK,getHtsAerialField,htsImageWaterMask,htsAerialShader} from './atlas-hts-aerial';
import {JBAY_AERIAL_BANK,getJbayAerialField,jbayImageWaterMask,jbayAerialShader} from './atlas-jbay-aerial';
export {cloudbreakRefractedTravel as cloudbreakNorthwestSetTravel} from './atlas-cloudbreak-refraction';

/**
 * Approved square plates for the Atlas aerial view. The source images are
 * north-up, geography-first references; the Snapper candidate remains owned
 * by atlas-snapper-aerial.ts and keeps its explicit preview query.
 */
export type AtlasAerialBreakId=Exclude<BreakId,'snapper'>;
export const ATLAS_AERIAL_PLATE_URLS:Readonly<Record<AtlasAerialBreakId,string>>=Object.freeze({
 // The initial breaks' real aerials (atlas-initial-aerial.ts).
 ...INITIAL_AERIAL_PLATE_URLS,
 cloudbreak:'/assets/atlas/cloudbreak-full-reef-clean-v1.png',
 jbay:'/assets/atlas/jeffreys-bay-supertubes-clean.png',
 hts:'/assets/atlas/hts-hollow-trees-katiet-deep-v2.png',
 'desert-point':'/assets/atlas/desert-point-bangko-bangko-lombok-clean.png',
 teahupoo:'/assets/atlas/teahupoo-tahiti-clean.png',
});

export function atlasAerialCameraDistance(aspect:number,fovDegrees=44){
 const safeAspect=Math.max(.1,aspect),safeFov=THREE.MathUtils.clamp(fovDegrees,15,100);
 return 1.06*Math.max(1,1/safeAspect)/Math.tan(safeFov*Math.PI/360);
}

export type AerialPoint=readonly [number,number];
export type AtlasAerialWaveBehavior='point-peel'|'reef-break';
export interface AtlasAerialWaveRoute {
 readonly points:readonly AerialPoint[];
 readonly width:number;
 readonly speed:number;
 readonly phase:number;
 readonly power:number;
 readonly shoreward:number;
 /** A reef-break flickers in place; a point-peel travels along its edge. */
 readonly behavior?:AtlasAerialWaveBehavior;
 /** Incoming swell direction in image space. Teahupoo is due south: [0,-1]. */
 readonly incident?:AerialPoint;
}

/**
 * Image-space traces follow the named break's actual reef edge and peel
 * direction. Coordinates are normalized image coordinates with origin at the
 * upper-left, matching the clean north-up source plates. These are concise
 * water-pass guides, not new geography or a replacement for the plates.
 */
export const ATLAS_AERIAL_WAVE_ROUTES:Readonly<Record<BreakId,readonly AtlasAerialWaveRoute[]>>={
 ...INITIAL_AERIAL_ROUTES,
 cloudbreak:[
  // Registered to the user's Google swell reference and full north-up plate:
  // wrap the northern lip, the NW bend, and the entire western inside rim.
  // A moving set rides over a lower, persistent band of broken reef whitewater.
  {points:[[.612,.449],[.59,.446],[.567,.437],[.550,.439],[.532,.452],[.518,.470],[.517,.489],[.523,.512],[.535,.539],[.551,.566],[.568,.595],[.583,.622],[.600,.647],[.621,.670],[.644,.690],[.661,.713],[.673,.739],[.683,.766],[.699,.790],[.718,.803]],width:.010,speed:.055,phase:.08,power:1.1,shoreward:-1,behavior:'point-peel'},
  {points:[[.612,.449],[.59,.446],[.567,.437],[.550,.439],[.532,.452],[.518,.470],[.517,.489],[.523,.512],[.535,.539],[.551,.566],[.568,.595],[.583,.622],[.600,.647],[.621,.670],[.644,.690],[.661,.713],[.673,.739],[.683,.766],[.699,.790],[.718,.803]],width:.009,speed:.035,phase:.37,power:1.1,shoreward:-1,behavior:'reef-break'},
 ],
 jbay:[
  // Registration guides; coherent moving fronts use the J-Bay field below.
  {points:JBAY_AERIAL_BANK,width:.012,speed:.115,phase:.12,power:1,shoreward:-1},
  {points:JBAY_AERIAL_BANK.map(([x,y])=>[x+.025,y] as const),width:.008,speed:.08,phase:.50,power:.62,shoreward:-1},
 ],
 snapper:SNAPPER_AERIAL_WAVE_ROUTES.map(route=>({...route,power:.72,shoreward:1})),
 hts:[
  // Registration guides only; the HT-specific field moves coherent fronts.
  {points:HTS_AERIAL_BANK,width:.014,speed:.105,phase:.10,power:1,shoreward:-1},
  {points:HTS_AERIAL_BANK.map(([x,y])=>[x+.020,y] as const),width:.008,speed:.075,phase:.48,power:.62,shoreward:-1},
 ],
 'desert-point':[
  {points:[[.245,.685],[.285,.635],[.365,.56],[.44,.50],[.505,.40],[.515,.26],[.54,.16]],width:.021,speed:.105,phase:.16,power:1,shoreward:1},
  {points:[[.22,.72],[.275,.67],[.345,.60],[.42,.53],[.485,.43],[.51,.32]],width:.011,speed:.078,phase:.53,power:.64,shoreward:1},
 ],
 teahupoo:[
  // The only point-peel in this plate is on Teahupoo's large bottom-right
  // reef. The source swell arrives from due south (bottom to top), while the
  // left-hand peel follows the southern/ocean rim back toward the channel.
  {points:[[.985,.925],[.94,.90],[.89,.86],[.84,.82],[.79,.78],[.75,.75],[.71,.72]],width:.021,speed:.11,phase:.14,power:1,shoreward:1,behavior:'point-peel',incident:[0,-1]},
  {points:[[.98,.96],[.92,.925],[.87,.89],[.82,.85],[.77,.81],[.73,.77]],width:.011,speed:.078,phase:.47,power:.62,shoreward:1,behavior:'point-peel',incident:[0,-1]},
  // Nearby reef patches still break, but do not compete with the bottom-right
  // point peel. These are deliberately short image-space edge traces.
  {points:[[.66,.62],[.63,.63],[.59,.63],[.55,.62],[.51,.60],[.48,.58]],width:.019,speed:.11,phase:.14,power:.78,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.0,.425],[.10,.47],[.20,.51],[.29,.55],[.34,.58],[.45,.615],[.54,.64],[.63,.66]],width:.014,speed:.085,phase:.22,power:.72,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.086,.26],[.112,.287],[.129,.26],[.126,.22],[.101,.18]],width:.009,speed:.064,phase:.56,power:.52,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.17,.345],[.21,.352],[.25,.347]],width:.008,speed:.058,phase:.71,power:.48,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.168,.355],[.174,.36],[.180,.356]],width:.007,speed:.052,phase:.77,power:.42,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.17,.245],[.185,.252],[.199,.256]],width:.007,speed:.050,phase:.80,power:.40,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.075,.063],[.065,.07],[.045,.065]],width:.007,speed:.048,phase:.83,power:.38,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.0,.07],[.025,.08],[.045,.065]],width:.007,speed:.046,phase:.86,power:.40,shoreward:1,behavior:'reef-break',incident:[0,-1]},
  {points:[[.45,.467],[.49,.48],[.52,.52],[.55,.47]],width:.008,speed:.061,phase:.34,power:.46,shoreward:1,behavior:'reef-break',incident:[0,-1]},
 ],
};

export const ATLAS_AERIAL_WAVE_NOTES:Readonly<Record<BreakId,string>>=Object.freeze({
 ...INITIAL_AERIAL_NOTES,
 cloudbreak:'Curved S–SW swell refracts over the reef approaches; breaking water wraps the northern corner and western inside edge, fading into the channel.',
 jbay:'Sets wrap onto the coastal reef, peel north along Supertubes, and soften into whitewater toward the beach.',
 snapper:'Existing Snapper candidate routes retained for the clean plate.',
 hts:"Lance's Right / HT's right-hander following the deep-water side of the Katiet reef, peeling up the island edge.",
 'desert-point':'Desert Point left-hander beginning at the southwest headland and running up the west-facing reef shelf.',
 teahupoo:"South swell enters from the bottom of the plate; every visible reef edge breaks, while only Hava'e on the large bottom-right reef peels left/up from the southern rim.",
});

/** Static aerial plates are every break but Snapper (the tour's five, the initial breaks' real
 * aerials); Snapper's existing procedural view and explicit candidate query keep their ownership. */
export function atlasAerialIsStatic(id:BreakId,mode:string,entryMode:boolean,candidateActive:boolean){
 return !entryMode&&mode==='aerial'&&id!=='snapper'&&!candidateActive;
}

const clamp01=(value:number)=>Math.max(0,Math.min(1,value));
const smoothstep=(edge0:number,edge1:number,value:number)=>{
 const t=clamp01((value-edge0)/Math.max(.0001,edge1-edge0));
 return t*t*(3-2*t);
};
const ellipseMask=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>1-smoothstep(.72,1.05,((x-cx)/rx)**2+((y-cy)/ry)**2);
const rotatedEllipseMask=(x:number,y:number,cx:number,cy:number,rx:number,ry:number,angle:number)=>{
 const dx=x-cx,dy=y-cy,ca=Math.cos(angle),sa=Math.sin(angle),localX=dx*ca+dy*sa,localY=-dx*sa+dy*ca;
 return 1-smoothstep(.72,1.05,(localX/rx)**2+(localY/ry)**2);
};

/** CPU mirror of Cloudbreak's full-water incoming field. The SW-to-NE
 * approach uses signed-distance reference offsets around every visible mass,
 * plus persistent downstream lee shadows so fronts cannot reappear behind
 * the three upper islands or the lower reef.
 */
const cloudbreakMasses=Object.freeze([
 {center:[.35,.015],radius:[.08,.055],angle:0},
 {center:[.49,.10],radius:[.067,.050],angle:0},
 {center:[.635,.211],radius:[.060,.064],angle:0},
 {center:[.65,.62],radius:[.23,.10],angle:1.17},
 {center:[.77,.96],radius:[.18,.10],angle:.22},
] as const);
const cloudbreakNearestMass=(x:number,y:number)=>{
 const pX=clamp01(x),pY=clamp01(y);let depth=Infinity;
 for(const mass of cloudbreakMasses){
  const dx=pX-mass.center[0],dy=pY-mass.center[1],ca=Math.cos(mass.angle),sa=Math.sin(mass.angle),localX=dx*ca+dy*sa,localY=-dx*sa+dy*ca;
  const candidate=Math.max(Math.hypot(localX/mass.radius[0],localY/mass.radius[1])-1,0);
  if(candidate<depth)depth=candidate;
 }
 return {depth};
};
const cloudbreakMassShadow=(x:number,y:number,cx:number,cy:number,rx:number,ry:number,angle:number)=>{
 const dx=x-cx,dy=y-cy,along=dx*.8-dy*.6,cross=dx*.6+dy*.8;
 const ca=Math.cos(angle),sa=Math.sin(angle),alongLocalX=.8*ca-.6*sa,alongLocalY=.8*sa+.6*ca,crossLocalX=.6*ca+.8*sa,crossLocalY=.6*sa-.8*ca;
 const alongRadius=Math.hypot(rx*alongLocalX,ry*alongLocalY),crossRadius=Math.hypot(rx*crossLocalX,ry*crossLocalY);
 const downstream=smoothstep(alongRadius-.02,alongRadius+.025,along)*(1-smoothstep(crossRadius*.70,crossRadius*1.35,Math.abs(cross)));
 const eastRadius=Math.hypot(rx*ca,ry*sa),northRadius=Math.hypot(rx*sa,ry*ca);
 const directEast=smoothstep(eastRadius*.65,eastRadius*1.05,dx)*(1-smoothstep(northRadius*.85,northRadius*1.5,Math.abs(dy)));
 return clamp01(Math.max(downstream,directEast));
};
export function cloudbreakIncomingSwellShadow(x:number,y:number){
 const pX=clamp01(x),pY=clamp01(y);
 return cloudbreakMasses.reduce((shadow,mass)=>Math.max(shadow,cloudbreakMassShadow(pX,pY,mass.center[0],mass.center[1],mass.radius[0],mass.radius[1],mass.angle)),0);
}
export function cloudbreakIncomingSwellTravel(x:number,y:number){
 const pX=clamp01(x),pY=clamp01(y);
 const cross=pX*.6+pY*.8;
 const deepTravel=pX*.8-pY*.6+.012*Math.sin(cross*7+.4)+.004*Math.sin(cross*17+1.2);
 let weightTotal=0,weightedOffset=0;
 for(const mass of cloudbreakMasses){
  const dx=pX-mass.center[0],dy=pY-mass.center[1],ca=Math.cos(mass.angle),sa=Math.sin(mass.angle),localX=dx*ca+dy*sa,localY=-dx*sa+dy*ca;
  const candidate=Math.max(Math.hypot(localX/mass.radius[0],localY/mass.radius[1])-1,0);
  const weight=Math.exp(-candidate/.48),reference=mass.center[0]*.8-mass.center[1]*.6-.04;
  weightTotal+=weight;weightedOffset+=weight*(deepTravel-reference);
 }
 return deepTravel-.90*weightedOffset/Math.max(1,weightTotal);
}
export function cloudbreakIncomingSwellLevel(x:number,y:number,seconds=0){
 const pX=clamp01(x),pY=clamp01(y),depth=cloudbreakNearestMass(pX,pY).depth,gate=smoothstep(.006,.022,depth)*(1-cloudbreakIncomingSwellShadow(pX,pY));
 const phase=((cloudbreakIncomingSwellTravel(x,pY)-seconds*.005)*9.25+.11)%1,wrapped=phase<0?phase+1:phase;
 const crest=Math.exp(-(((wrapped-.5)/.035)**2)),shoulder=Math.exp(-(((wrapped-.5)/.075)**2));
 return clamp01(gate*(crest*.95+shoulder*.07));
}

const cloudbreakSurfRim=(x:number,y:number)=>{
 let distance=Infinity;
 const points=ATLAS_AERIAL_WAVE_ROUTES.cloudbreak[0].points;
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],dx=b[0]-a[0],dy=b[1]-a[1];
  const t=clamp01(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
  distance=Math.min(distance,Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t));
 }
 return 1-smoothstep(.004,.018,distance);
};

/**
 * CPU mirror of the shader's conservative water mask. Besides making the
 * registration reviewable, this is used by focused tests to keep every route
 * point in open water and to pin known land/lagoon exclusions.
 */
export function atlasAerialWaterMask(id:BreakId,x:number,y:number){
 const pX=clamp01(x),pY=clamp01(y);
 if(isInitialBreak(id))return initialAerialWater(id,pX,pY);
 if(id==='cloudbreak'){
  const reefCoverage=cloudbreakMasses.reduce((coverage,mass)=>coverage+rotatedEllipseMask(pX,pY,mass.center[0],mass.center[1],mass.radius[0],mass.radius[1],mass.angle),0);
  return Math.max(clamp01(1-Math.min(1,reefCoverage)),cloudbreakSurfRim(pX,pY));
 }
 if(id==='jbay')return jbayImageWaterMask(pX,pY);
 if(id==='snapper'){
  let shore=pX<.18?.25+(.30-.25)*pX/.18:pX<.34?.30+(.37-.30)*(pX-.18)/.16:pX<.52?.37+(.40-.37)*(pX-.34)/.18:pX<.65?.40+(.28-.40)*(pX-.52)/.13:pX<.86?.28+(.34-.28)*(pX-.65)/.21:.34+(.43-.34)*(pX-.86)/.14;
  return clamp01((1-smoothstep(shore-.045,shore+.045,pY))*(1-smoothstep(.57,.76,pY))*(1-(pX>.56&&pX<.86?smoothstep(.34,.54,pY):0)));
 }
 if(id==='hts')return htsImageWaterMask(pX,pY);
 if(id==='desert-point'){
  const shore=.78-.36*pY;
  const headland=ellipseMask(pX,pY,.32,.70,.05,.045);
  return clamp01((1-smoothstep(shore-.030,shore+.014,pX))*(1-headland));
 }
 const coast=.02+.68*pX;
 const ocean=smoothstep(coast-.035,coast+.025,pY);
 // Keep the open lagoon/village basin and deep eastern pass calm, while
 // allowing the small shallow reef patches at their margins to break.
 const lagoonVillage=ellipseMask(pX,pY,.48,.43,.27,.10);
 const eastPass=ellipseMask(pX,pY,.72,.61,.05,.08);
 const smallReefs=Math.max(ellipseMask(pX,pY,.523,.504,.038,.026),ellipseMask(pX,pY,.462,.45,.030,.020),ellipseMask(pX,pY,.50,.49,.07,.05));
 return clamp01(Math.max(ocean*(1-Math.max(lagoonVillage*.96,eastPass*.96)),smallReefs));
}

/** Reviewed Teahupoo seaward envelope from the connected western reef,
 * through the deep-pass gap, to the large bottom-right reef. The smooth
 * cubic segments keep incoming fronts horizontal offshore and turn them
 * continuously into the existing reef-edge shapes near shore.
 */
const teahupooEnvelopeSegment=(x:number,x0:number,x1:number,y0:number,y1:number,m0:number,m1:number)=>{
 const t=clamp01((x-x0)/Math.max(.0001,x1-x0)),t2=t*t,t3=t2*t,dx=x1-x0;
 return (2*t3-3*t2+1)*y0+(t3-2*t2+t)*dx*m0+(-2*t3+3*t2)*y1+(t3-t2)*dx*m1;
};
const teahupooSwellEnvelopeY=(x:number)=>{
 const pX=clamp01(x);
 if(pX<.10)return teahupooEnvelopeSegment(pX,0,.10,.425,.47,.45,.425);
 if(pX<.20)return teahupooEnvelopeSegment(pX,.10,.20,.47,.51,.425,.42105);
 if(pX<.29)return teahupooEnvelopeSegment(pX,.20,.29,.51,.55,.42105,.50);
 if(pX<.34)return teahupooEnvelopeSegment(pX,.29,.34,.55,.58,.50,.40625);
 if(pX<.45)return teahupooEnvelopeSegment(pX,.34,.45,.58,.615,.40625,.30);
 if(pX<.54)return teahupooEnvelopeSegment(pX,.45,.54,.615,.64,.30,.25);
 if(pX<.63)return teahupooEnvelopeSegment(pX,.54,.63,.64,.66,.25,.35294);
 if(pX<.71)return teahupooEnvelopeSegment(pX,.63,.71,.66,.72,.35294,.75);
 if(pX<.75)return teahupooEnvelopeSegment(pX,.71,.75,.72,.75,.75,.75);
 if(pX<.79)return teahupooEnvelopeSegment(pX,.75,.79,.75,.78,.75,.80);
 if(pX<.84)return teahupooEnvelopeSegment(pX,.79,.84,.78,.82,.80,.80);
 if(pX<.89)return teahupooEnvelopeSegment(pX,.84,.89,.82,.86,.80,.80);
 if(pX<.94)return teahupooEnvelopeSegment(pX,.89,.94,.86,.90,.80,.67708);
 if(pX<.985)return teahupooEnvelopeSegment(pX,.94,.985,.90,.925,.67708,0);
 return teahupooEnvelopeSegment(pX,.985,1,.925,.925,0,0);
};

/** Monotonic travel coordinate shared by the CPU review helper and the
 * shader's incoming front phase. It is image-space y offshore, then gains a
 * smooth reference offset toward the reef so fronts slow and turn parallel.
 */
export const TEAHUPOO_INCOMING_SWELL_FREQUENCY=9.25;

export function teahupooIncomingSwellTravel(x:number,y:number){
 const pX=clamp01(x),pY=clamp01(y),rim=teahupooSwellEnvelopeY(pX);
 const depth=Math.max(pY-rim,0);
 return pY-(rim-.40)*Math.exp(-depth/.14);
}

/** CPU mirror of the dedicated incoming Teahupoo field for focused tests. */
export function teahupooIncomingSwellLevel(x:number,y:number,seconds=0){
 const pX=clamp01(x),pY=clamp01(y),rim=teahupooSwellEnvelopeY(pX),depth=pY-rim;
 const below=smoothstep(.006,.022,depth),bottomFade=1-smoothstep(.995,1,pY);
 const travel=teahupooIncomingSwellTravel(pX,pY);
 const phase=((travel+seconds*.005)*TEAHUPOO_INCOMING_SWELL_FREQUENCY+.11)%1;
 const wrapped=phase<0?phase+1:phase;
 const crest=Math.exp(-(((wrapped-.5)/.035)**2)),shoulder=Math.exp(-(((wrapped-.5)/.075)**2));
 return clamp01(below*bottomFade*(crest*.95+shoulder*.07));
}

interface AtlasAerialOrbit {target:THREE.Vector3;update():unknown}

const routeSegmentShader=`
 float cloudbreakIncomingSwellTravel(vec2 p);
 vec3 routeSegment(vec2 p,vec2 a,vec2 b,float start,float end,float width,float speed,float phase,float power,float shoreward,float behavior,float incidentY){
  vec2 ab=b-a;float len=max(.0001,length(ab));float along=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);vec2 nearest=a+ab*along;float d=length(p-nearest);
  float travel=fract((start+(end-start)*along)-aerialTime*speed+phase);float pulse=exp(-pow((travel-.52)/.17,2.));float trail=exp(-pow((travel-.72)/.24,2.));
  float crestWidth=mix(.0017,.0032,clamp(width/.022,0.,1.));float bodyWidth=mix(.006,.012,clamp(width/.022,0.,1.));
  vec2 shoreNormal=normalize(vec2(-ab.y,ab.x))*shoreward;vec2 facePoint=nearest+shoreNormal*.010;
  if(breakIndex==0){
   // The same refracted phase that approaches the reef powers its breaking
   // edge. Foam runs a short way shoreward, then breaks up into fading patches.
   float arc=start+(end-start)*along;
   float cycle=fract((cloudbreakIncomingSwellTravel(nearest)-aerialTime*.005)*9.25+.11);
   float arrival=exp(-pow((cycle-.5)/.13,2.));
   float wash=exp(-pow((cycle-.68)/.24,2.));
   float signedDistance=dot(p-nearest,shoreNormal);
   float detail=noise(p*420.+vec2(-aerialTime*.12,aerialTime*.19));
   float patches=smoothstep(.25,.72,noise(vec2(arc*180.-aerialTime*.08,signedDistance*330.+aerialTime*.10)));
   float runup=.0015+.005*wash;
   float lip=exp(-pow((signedDistance-runup)/.0035,2.));
   float residue=exp(-pow((signedDistance-.004-runup)/.006,2.));
   float corridor=exp(-pow(d/.014,4.));
   float northwestFocus=smoothstep(.035,.065,arc)*(1.-smoothstep(.20,.26,arc));
   float breakEnergy=(behavior>1.5?arrival:.64+.36*wash)*(1.-northwestFocus);
   float froth=(lip*(.55+.45*patches)+residue*.35*patches)*(.65+.35*detail);
   return vec3(power*breakEnergy*froth*corridor,0.,0.);
  }
  float southToNorth=incidentY<-.5?exp(-pow((fract((p.y+aerialTime*speed*.26+phase)*4.6)-.46)/.13,2.)):0.;
  float incomingBand=southToNorth*exp(-pow(d/(bodyWidth*1.65),2.));
  // Incoming swell is a dark blue ridge. A separate hairline spray channel
  // may tint only the lip edge; it never feeds the broad whitewater layer.
  float incomingSpray=southToNorth*exp(-pow(d/.00075,2.))*(.35+.65*smoothstep(.38,.72,noise(p*118.+vec2(-aerialTime*.16,aerialTime*.12))));
  if(behavior>.5&&behavior<1.5){
   float reefPulse=.58+.22*sin(aerialTime*.34+phase*6.283+along*14.)+.20*noise(vec2(along*64.+phase*8.,aerialTime*.18+phase));
   float reefBreak=smoothstep(.30,.70,noise(vec2(along*88.+phase*11.,aerialTime*.22)));
   float reefJitter=(noise(p*105.+vec2(-aerialTime*.15,aerialTime*.11))-.5)*.0012;
   float reefFace=exp(-pow(d/(bodyWidth*1.50),2.))*(.10+.12*noise(p*54.+vec2(aerialTime*.2,-aerialTime*.12)));
   float reefRail=exp(-pow((d+reefJitter)/(crestWidth*1.25),2.))*(.16+.34*reefBreak)*reefPulse;
   return vec3(power*(reefFace+reefRail),power*incomingBand*.22,power*incomingSpray);
  }
  // Keep the crest hairline thin while giving it enough contrast at the
  // full Atlas view. The broader face remains teal and localized.
  float body=exp(-pow(d/(bodyWidth*1.35),2.))*(.04+.04*noise(p*70.+vec2(aerialTime*.7,-aerialTime*.4)));
  float face=exp(-pow(length(p-facePoint)/bodyWidth,2.))*pulse*.46;
  float crestJitter=(noise(p*120.+vec2(aerialTime*.42,-aerialTime*.30))-.5)*.0014;
  float breakup=smoothstep(.28,.68,noise(p*92.+vec2(-aerialTime*.18,aerialTime*.12)));
  float rail=exp(-pow((d+crestJitter)/crestWidth,2.))*pulse*(.50+.50*breakup)*(.90+.28*noise(p*46.+vec2(-aerialTime*.9,aerialTime*.55)));
  float wake=exp(-pow((travel-.76)/.26,2.))*exp(-pow(d/(bodyWidth*1.5),2.))*.15*trail;
  return vec3((face+rail+wake)*power,(body+incomingBand*.34)*power,incomingSpray*power);
 }
`;

const cloudbreakIncomingShader=`
 float cloudbreakMassDepth(vec2 p,vec2 center,vec2 radius,float angle){vec2 d=p-center;vec2 q=vec2(dot(d,vec2(cos(angle),sin(angle)))/radius.x,dot(d,vec2(-sin(angle),cos(angle)))/radius.y);return max(length(q)-1.,0.);}
 float cloudbreakLeeShadow(vec2 p,vec2 center,vec2 radius,float angle){
  vec2 delta=p-center;float along=dot(delta,vec2(.8,-.6)),cross=dot(delta,vec2(.6,.8));
  vec2 major=vec2(cos(angle),sin(angle)),minor=vec2(-sin(angle),cos(angle));
  float alongRadius=length(vec2(dot(vec2(.8,-.6),major)*radius.x,dot(vec2(.8,-.6),minor)*radius.y));
  float crossRadius=length(vec2(dot(vec2(.6,.8),major)*radius.x,dot(vec2(.6,.8),minor)*radius.y));
  float downstream=smoothstep(alongRadius-.02,alongRadius+.025,along)*(1.-smoothstep(crossRadius*.70,crossRadius*1.35,abs(cross)));
  float eastRadius=length(vec2(major.x*radius.x,minor.x*radius.y)),northRadius=length(vec2(major.y*radius.x,minor.y*radius.y));
  float directEast=smoothstep(eastRadius*.65,eastRadius*1.05,delta.x)*(1.-smoothstep(northRadius*.85,northRadius*1.5,abs(delta.y)));
  return clamp(max(downstream,directEast),0.,1.);
 }
 float cloudbreakIncomingSwellShadow(vec2 p){
  float shadow=cloudbreakLeeShadow(p,vec2(.35,.015),vec2(.08,.055),0.);
  shadow=max(shadow,cloudbreakLeeShadow(p,vec2(.49,.10),vec2(.067,.050),0.));
  shadow=max(shadow,cloudbreakLeeShadow(p,vec2(.635,.211),vec2(.060,.064),0.));
  shadow=max(shadow,cloudbreakLeeShadow(p,vec2(.65,.62),vec2(.23,.10),1.17));
  shadow=max(shadow,cloudbreakLeeShadow(p,vec2(.77,.96),vec2(.18,.10),.22));
  return shadow;
 }
 vec2 cloudbreakNearestMass(vec2 p){
  float d1=cloudbreakMassDepth(p,vec2(.35,.015),vec2(.08,.055),0.),depth=d1;
  float d2=cloudbreakMassDepth(p,vec2(.49,.10),vec2(.067,.050),0.);
  if(d2<depth)depth=d2;
  float d3=cloudbreakMassDepth(p,vec2(.635,.211),vec2(.060,.064),0.);
  if(d3<depth){depth=d3;}
  float d4=cloudbreakMassDepth(p,vec2(.65,.62),vec2(.23,.10),1.17);
  if(d4<depth){depth=d4;}
  float d5=cloudbreakMassDepth(p,vec2(.77,.96),vec2(.18,.10),.22);
  if(d5<depth){depth=d5;}
  return vec2(depth,0.);
 }
 float cloudbreakIncomingSwellTravel(vec2 p){
  float d1=cloudbreakMassDepth(p,vec2(.35,.015),vec2(.08,.055),0.);
  float d2=cloudbreakMassDepth(p,vec2(.49,.10),vec2(.067,.050),0.);
  float d3=cloudbreakMassDepth(p,vec2(.635,.211),vec2(.060,.064),0.);
  float d4=cloudbreakMassDepth(p,vec2(.65,.62),vec2(.23,.10),1.17);
  float d5=cloudbreakMassDepth(p,vec2(.77,.96),vec2(.18,.10),.22);
  float cross=dot(p,vec2(.6,.8));
  float deepTravel=dot(p,vec2(.8,-.6))+.012*sin(cross*7.+.4)+.004*sin(cross*17.+1.2);
  float w1=exp(-d1/.48),w2=exp(-d2/.48),w3=exp(-d3/.48),w4=exp(-d4/.48),w5=exp(-d5/.48),weightTotal=w1+w2+w3+w4+w5;
  float r1=dot(vec2(.35,.015),vec2(.8,-.6))-.04,r2=dot(vec2(.49,.10),vec2(.8,-.6))-.04;
  float r3=dot(vec2(.635,.211),vec2(.8,-.6))-.04,r4=dot(vec2(.65,.62),vec2(.8,-.6))-.04,r5=dot(vec2(.77,.96),vec2(.8,-.6))-.04;
  float weightedOffset=w1*(deepTravel-r1)+w2*(deepTravel-r2)+w3*(deepTravel-r3)+w4*(deepTravel-r4)+w5*(deepTravel-r5);
  return deepTravel-.90*weightedOffset/max(1.,weightTotal);
 }
 vec3 cloudbreakIncomingSwell(vec2 p){
  vec2 nearest=cloudbreakNearestMass(p);float depth=nearest.x;
  float travel=cloudbreakIncomingSwellTravel(p);
  // SW-to-NE fronts move along (+x,-y), so their offshore crests are
  // perpendicular to that vector, bend around every mass, and fade in each
  // persistent eastern/downstream lee shadow.
  float phase=fract((travel-aerialTime*.005)*9.25+.11);
  float crest=exp(-pow((phase-.5)/.035,2.));
  float shoulder=exp(-pow((phase-.5)/.075,2.));
  float gate=smoothstep(.006,.022,depth)*(1.-cloudbreakIncomingSwellShadow(p));
  float grain=.78+.22*noise(p*vec2(19.,12.)+vec2(-aerialTime*.06,aerialTime*.04));
  float level=gate*(crest*.95+shoulder*.07)*grain;
  return vec3(0.,level*1.75,0.);
 }
`;

function routeShader(index:number,route:AtlasAerialWaveRoute,routeIndex:number){
 const behavior=route.behavior==='reef-break'?1:route.behavior==='point-peel'?2:0;
 const incidentY=route.incident?.[1]??0;
 let traveled=0;
 const segments=route.points.slice(0,-1).map((point,pointIndex)=>{
  const next=route.points[pointIndex+1],start=traveled;traveled+=Math.hypot(next[0]-point[0],next[1]-point[1]);
  return `value=max(value,routeSegment(p,vec2(${point[0].toFixed(4)},${point[1].toFixed(4)}),vec2(${next[0].toFixed(4)},${next[1].toFixed(4)}),${start.toFixed(4)},${traveled.toFixed(4)},${route.width.toFixed(4)},${route.speed.toFixed(4)},${route.phase.toFixed(4)},${route.power.toFixed(3)},${route.shoreward.toFixed(1)},${behavior.toFixed(1)},${incidentY.toFixed(1)}));`;
 }).join('');
 return `vec3 route_${index}_${routeIndex}(vec2 p){vec3 value=vec3(0.);${segments}return value;}`;
}

const routeFunctions=BREAK_IDS.map((id,index)=>ATLAS_AERIAL_WAVE_ROUTES[id].map((route,routeIndex)=>routeShader(index,route,routeIndex)).join('')).join('');
const routeSwitch=BREAK_IDS.map((id,index)=>`if(breakIndex==${index}){${ATLAS_AERIAL_WAVE_ROUTES[id].map((_,routeIndex)=>`value=max(value,route_${index}_${routeIndex}(p));`).join('')}return value;}`).join('');

const cloudbreakRimSegments=ATLAS_AERIAL_WAVE_ROUTES.cloudbreak[0].points.slice(1).map((b,i)=>{
 const a=ATLAS_AERIAL_WAVE_ROUTES.cloudbreak[0].points[i];
 return `d=min(d,rimSegmentDistance(p,vec2(${a.join(',')}),vec2(${b.join(',')})));`;
}).join('');

const maskShader=`
 float rimSegmentDistance(vec2 p,vec2 a,vec2 b){vec2 ab=b-a;return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));}
 float cloudbreakSurfRim(vec2 p){float d=1.;${cloudbreakRimSegments}return 1.-smoothstep(.004,.018,d);}
 float ellipse(vec2 p,vec2 center,vec2 radius){vec2 q=(p-center)/radius;return 1.-smoothstep(.72,1.05,dot(q,q));}
 float rotatedEllipse(vec2 p,vec2 center,vec2 radius,float angle){vec2 d=p-center;vec2 q=vec2(dot(d,vec2(cos(angle),sin(angle)))/radius.x,dot(d,vec2(-sin(angle),cos(angle)))/radius.y);return 1.-smoothstep(.72,1.05,dot(q,q));}
 float cloudbreakMask(vec2 p){
  // Full plate registration: three northern islands, the tilted main reef,
  // and the lower-edge reef fragment each occlude incoming water overlays.
  float coverage=rotatedEllipse(p,vec2(.35,.015),vec2(.08,.055),0.)+rotatedEllipse(p,vec2(.49,.10),vec2(.067,.050),0.)+rotatedEllipse(p,vec2(.635,.211),vec2(.060,.064),0.)+rotatedEllipse(p,vec2(.65,.62),vec2(.23,.10),1.17)+rotatedEllipse(p,vec2(.77,.96),vec2(.18,.10),.22);
  return max(clamp(1.-min(1.,coverage),0.,1.),cloudbreakSurfRim(p));
 }
 float jbayMask(vec2 p){float shore=.45+.08*p.y;return smoothstep(shore-.012,shore+.030,p.x);}
 float snapperMask(vec2 p){float shore;if(p.x<.18)shore=mix(.25,.30,p.x/.18);else if(p.x<.34)shore=mix(.30,.37,(p.x-.18)/.16);else if(p.x<.52)shore=mix(.37,.40,(p.x-.34)/.18);else if(p.x<.65)shore=mix(.40,.28,(p.x-.52)/.13);else if(p.x<.86)shore=mix(.28,.34,(p.x-.65)/.21);else shore=mix(.34,.43,(p.x-.86)/.14);float openOcean=1.-smoothstep(shore-.045,shore+.045,p.y);float deepCut=1.-smoothstep(.57,.76,p.y);float river=(p.x>.56&&p.x<.86)?smoothstep(.34,.54,p.y):0.;return clamp(openOcean*deepCut*(1.-river),0.,1.);}
 float htsMask(vec2 p){return texture2D(htsWaterField,(p*255.+.5)/256.).r;}
 float desertMask(vec2 p){float shore=.78-.36*p.y;float headland=ellipse(p,vec2(.32,.70),vec2(.05,.045));return (1.-smoothstep(shore-.030,shore+.014,p.x))*(1.-headland);}
 float teahupooMask(vec2 p){
  // All visible reef patches may break. Only the open lagoon/village basin
  // and the deep eastern pass stay calm; the bottom-right rim owns the sole
  // traveling point-peel route.
  float coast=.02+.68*p.x;
  float ocean=smoothstep(coast-.035,coast+.025,p.y);
  float lagoonVillage=ellipse(p,vec2(.48,.43),vec2(.27,.10));
  float eastPass=ellipse(p,vec2(.72,.61),vec2(.05,.08));
  float smallReefs=max(max(ellipse(p,vec2(.523,.504),vec2(.038,.026)),ellipse(p,vec2(.462,.45),vec2(.030,.020))),ellipse(p,vec2(.50,.49),vec2(.07,.05)));
  return clamp(max(ocean*(1.-max(lagoonVillage*.96,eastPass*.96)),smallReefs),0.,1.);
 }
 float waterForBreak(vec2 p){if(breakIndex>=6)return texture2D(initialWaterField,p).r;if(breakIndex==0)return cloudbreakMask(p);if(breakIndex==1)return jbayMask(p);if(breakIndex==2)return snapperMask(p);if(breakIndex==3)return htsMask(p);if(breakIndex==4)return desertMask(p);return teahupooMask(p);}
`;

const teahupooIncomingShader=`
 float teahupooEnvelopeSegment(float x,float x0,float x1,float y0,float y1,float m0,float m1){
  float t=clamp((x-x0)/max(.0001,x1-x0),0.,1.),t2=t*t,t3=t2*t,dx=x1-x0;
  return (2.*t3-3.*t2+1.)*y0+(t3-2.*t2+t)*dx*m0+(-2.*t3+3.*t2)*y1+(t3-t2)*dx*m1;
 }
 float teahupooEnvelopeY(float x){
  if(x<.10)return teahupooEnvelopeSegment(x,0.,.10,.425,.47,.45,.425);
  if(x<.20)return teahupooEnvelopeSegment(x,.10,.20,.47,.51,.425,.42105);
  if(x<.29)return teahupooEnvelopeSegment(x,.20,.29,.51,.55,.42105,.50);
  if(x<.34)return teahupooEnvelopeSegment(x,.29,.34,.55,.58,.50,.40625);
  if(x<.45)return teahupooEnvelopeSegment(x,.34,.45,.58,.615,.40625,.30);
  if(x<.54)return teahupooEnvelopeSegment(x,.45,.54,.615,.64,.30,.25);
  if(x<.63)return teahupooEnvelopeSegment(x,.54,.63,.64,.66,.25,.35294);
  if(x<.71)return teahupooEnvelopeSegment(x,.63,.71,.66,.72,.35294,.75);
  if(x<.75)return teahupooEnvelopeSegment(x,.71,.75,.72,.75,.75,.75);
  if(x<.79)return teahupooEnvelopeSegment(x,.75,.79,.75,.78,.75,.80);
  if(x<.84)return teahupooEnvelopeSegment(x,.79,.84,.78,.82,.80,.80);
  if(x<.89)return teahupooEnvelopeSegment(x,.84,.89,.82,.86,.80,.80);
  if(x<.94)return teahupooEnvelopeSegment(x,.89,.94,.86,.90,.80,.67708);
  if(x<.985)return teahupooEnvelopeSegment(x,.94,.985,.90,.925,.67708,0.);
  return teahupooEnvelopeSegment(x,.985,1.,.925,.925,0.,0.);
 }
 vec3 teahupooIncomingSwell(vec2 p){
  float rim=teahupooEnvelopeY(p.x),depth=p.y-rim;
  float below=smoothstep(.006,.022,depth),bottomFade=1.-smoothstep(.995,1.,p.y);
  // Far offshore fronts are horizontal. The exponential reference offset
  // continuously bends and slows their phase toward the connected reef
  // envelope, so the same fronts meet its diagonal whitewater edges.
  float travel=p.y-(rim-.40)*exp(-depth/.14);
  float phase=fract((travel+aerialTime*.005)*9.25+.11);
  float crest=exp(-pow((phase-.5)/.035,2.));
  float shoulder=exp(-pow((phase-.5)/.075,2.));
  float grain=.76+.24*noise(p*vec2(21.,5.)+vec2(-aerialTime*.11,aerialTime*.04));
  float gate=below*bottomFade;
  float level=gate*(crest*.95+shoulder*.07)*grain;
  float sprayCrest=exp(-pow((phase-.5)/.020,2.));
  float hair=gate*sprayCrest*smoothstep(.4,.7,noise(p*93.+vec2(aerialTime*.17,-aerialTime*.09)))*.055;
  return vec3(0.,level*1.75,hair);
 }
`;

/** The Google reference shows SW incident fronts turning along the NW reef rim.
 * Distance to the reef controls breaking eligibility, never the crest phase:
 * constant-distance phases would generate the rejected concentric rings.
 */
const cloudbreakNorthwestCurve=new THREE.CatmullRomCurve3(
 ATLAS_AERIAL_WAVE_ROUTES.cloudbreak[0].points.slice(0,11).map(([x,y])=>new THREE.Vector3(x,y,0)),
 false,'centripetal',
);
const cloudbreakNorthwestGuide=cloudbreakNorthwestCurve.getPoints(48);
let cloudbreakNorthwestArc=0;
const cloudbreakNorthwestSegments=cloudbreakNorthwestGuide.slice(1).map((b,i)=>{
 const a=cloudbreakNorthwestGuide[i],start=cloudbreakNorthwestArc;
 cloudbreakNorthwestArc+=a.distanceTo(b);
 return `northwestSegment(p,vec2(${a.x.toFixed(5)},${a.y.toFixed(5)}),vec2(${b.x.toFixed(5)},${b.y.toFixed(5)}),${start.toFixed(5)},${cloudbreakNorthwestArc.toFixed(5)},nearest);`;
}).join('');
const cloudbreakNorthwestSetShader=`
 void northwestSegment(vec2 p,vec2 a,vec2 b,float start,float end,inout vec4 nearest){
  vec2 ab=b-a;float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);
  vec2 delta=p-a-ab*t;float d=length(delta);
  vec2 shoreNormal=normalize(vec2(ab.y,-ab.x));
  if(d<nearest.x)nearest=vec4(d,dot(delta,shoreNormal),mix(start,end,t),dot(shoreNormal,vec2(.8,-.6)));
 }
 vec3 cloudbreakNorthwestSets(vec2 p){
  if(p.x<.44||p.x>.65||p.y<.38||p.y>.64)return vec3(0.);
  vec4 nearest=vec4(10.,0.,0.,0.);${cloudbreakNorthwestSegments}
  float shoreDistance=nearest.y,arc=nearest.z;
  float alongGate=smoothstep(.012,.040,arc)*(1.-smoothstep(.190,.255,arc));
  float crossGate=smoothstep(-.050,-.036,shoreDistance)*(1.-smoothstep(.003,.012,shoreDistance));
  // SW energy bends onto the northern lip; a fixed incident-dot mask would hide it.
  float gate=alongGate*crossGate;
  if(gate<.001)return vec3(0.);
  // Arrival times inherit SW incident direction and slow over the reef shelf.
  // Their contours turn around the NW bend; the cross gate keeps foam at the lip.
  vec2 fieldUv=(p*255.+.5)/256.;
  vec2 packedTravel=texture2D(cloudbreakTravelField,fieldUv).rg;
  float travel=dot(packedTravel,vec2(65280./65535.,255./65535.))*2.3-.7;
  float phase=fract((travel-aerialTime*.0075)*14.5+.22);
  float shoal=smoothstep(-.011,-.001,shoreDistance);
  float pitching=exp(-pow((phase-.50)/.095,2.));
  float face=exp(-pow((phase-.65)/.17,2.));
  float texture=.66+.34*noise(p*430.+vec2(-aerialTime*.21,aerialTime*.13));
  float setStrength=.76+.24*sin(aerialTime*.31+.6);
  float crestBreakup=.30+.70*smoothstep(.28,.72,noise(vec2(arc*185.-aerialTime*.16,shoreDistance*240.+aerialTime*.09)));
  float spilling=exp(-pow((phase-.35)/.14,2.))*shoal*shoal*.42;
  float foam=gate*(pitching*shoal*crestBreakup+spilling)*texture*setStrength*1.35;
  float wall=gate*face*(.4+.6*shoal)*setStrength;
  // Cloudbreak's third channel is the visible blue-green pitching face.
  return vec3(foam,0.,wall);
 }
`;

// User-requested offset breakers belong to these neighboring W/SW reef
// margins only. Cloudbreak itself keeps the incident-direction model above.
const cloudbreakNeighborRims:readonly (readonly AerialPoint[])[]=[
 [[.296,0],[.307,.026],[.325,.047],[.348,.063],[.375,.061],[.393,.045]],
 [[.453,.065],[.437,.087],[.434,.110],[.450,.130],[.478,.142],[.507,.135],[.526,.123]],
 [[.622,.169],[.600,.190],[.586,.214],[.589,.236],[.611,.251],[.635,.247]],
 [[.700,.927],[.671,.944],[.648,.967],[.638,.990],[.637,1.015]],
];
const cloudbreakNeighborFunctions=cloudbreakNeighborRims.map((rim,index)=>{
 const curve=new THREE.CatmullRomCurve3(rim.map(([x,y])=>new THREE.Vector3(x,y,0)),false,'centripetal');
 const points=curve.getPoints(24);let arc=0;
 const segments=points.slice(1).map((b,i)=>{
  const a=points[i],start=arc;arc+=a.distanceTo(b);
  return `northwestSegment(p,vec2(${a.x.toFixed(5)},${a.y.toFixed(5)}),vec2(${b.x.toFixed(5)},${b.y.toFixed(5)}),${start.toFixed(5)},${arc.toFixed(5)},nearest);`;
 }).join('');
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const bounds=[Math.min(...xs)-.045,Math.max(...xs)+.045,Math.min(...ys)-.045,Math.max(...ys)+.045];
 return `vec3 neighborReef${index}(vec2 p){
  if(p.x<${bounds[0].toFixed(5)}||p.x>${bounds[1].toFixed(5)}||p.y<${bounds[2].toFixed(5)}||p.y>${bounds[3].toFixed(5)})return vec3(0.);
  vec4 nearest=vec4(10.,0.,0.,0.);${segments}
  return neighborOffsetBreakers(p,nearest,${arc.toFixed(5)},${(index*.23).toFixed(3)});
 }`;
}).join('');
const cloudbreakNeighborShader=`
 vec3 neighborOffsetBreakers(vec2 p,vec4 nearest,float rimLength,float offset){
  float shoreDistance=nearest.y,arc=nearest.z;
  float along=smoothstep(0.,.014,arc)*(1.-smoothstep(rimLength-.018,rimLength,arc));
  float exposed=smoothstep(-.10,.35,nearest.w);
  float gate=along*exposed*smoothstep(-.040,-.030,shoreDistance)*(1.-smoothstep(.004,.015,shoreDistance));
  float phase=fract((shoreDistance-aerialTime*.0028)/.018+offset);
  float ridge=exp(-pow((phase-.5)/.07,2.));
  float shoal=smoothstep(-.027,-.012,shoreDistance);
  float grain=.45+.55*noise(p*380.+vec2(-aerialTime*.14,aerialTime*.18));
  float wash=exp(-pow((phase-.34)/.17,2.))*.20*shoal;
  return vec3(gate*(ridge+wash)*shoal*grain*.85,0.,gate*exp(-pow((phase-.64)/.16,2.))*.30);
 }
 ${cloudbreakNeighborFunctions}
 vec3 cloudbreakNeighborBreakers(vec2 p){return max(max(neighborReef0(p),neighborReef1(p)),max(neighborReef2(p),neighborReef3(p)));}
`;

const aerialFragmentShader=`
 uniform float aerialTime;uniform int breakIndex;uniform sampler2D cloudbreakTravelField,initialWaterField,plateMap;varying vec2 vUv;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
 ${jbayAerialShader}${htsAerialShader}${routeSegmentShader}${routeFunctions}${maskShader}${cloudbreakIncomingShader}${teahupooIncomingShader}${cloudbreakNorthwestSetShader}${cloudbreakNeighborShader}
 vec3 waveForBreak(vec2 p){vec3 value=vec3(0.);${routeSwitch}return value;}
 void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y);
  if(breakIndex==1){
   vec3 jbay=jbayAerialWaves(p);float foamAlpha=jbay.x*1.14,faceAlpha=jbay.y*.045;
   float alpha=jbay.z*(foamAlpha+faceAlpha);if(alpha<.007)discard;
   vec3 color=(vec3(.01,.055,.08)*faceAlpha+vec3(.96,.99,.98)*foamAlpha)/max(.001,foamAlpha+faceAlpha);
   gl_FragColor=vec4(color,min(.93,alpha));return;
  }
  if(breakIndex==3){
   vec3 hts=htsAerialWaves(p);float foam=hts.x,face=hts.y,wet=hts.z;
   float foamAlpha=foam*1.18,faceAlpha=face*.058,alpha=wet*(foamAlpha+faceAlpha);
   if(alpha<.008)discard;
   vec3 color=(vec3(.015,.07,.105)*faceAlpha+vec3(.95,.99,.97)*foamAlpha)/max(.001,foamAlpha+faceAlpha);
   gl_FragColor=vec4(color,min(.92,alpha));return;
  }
  float water=waterForBreak(p);
  vec3 wave=waveForBreak(p);
  if(breakIndex==0){
   vec3 localBreakers=max(cloudbreakNorthwestSets(p),cloudbreakNeighborBreakers(p));
   wave=max(max(wave,cloudbreakIncomingSwell(p)),localBreakers);
   // The tightly bounded breaker passes can wash onto the wet reef rim;
   // offshore fronts retain their independent depth and lee-shadow gates.
   water=max(water,smoothstep(0.,.025,localBreakers.x+localBreakers.z));
  }
  if(breakIndex==5)wave=max(wave,teahupooIncomingSwell(p));
  float foam=wave.x,swell=wave.y,spray=wave.z;
  float mist=noise(p*18.+vec2(aerialTime*.38,-aerialTime*.22));
  float breaking=breakIndex==0?smoothstep(.015,.14,foam):smoothstep(.08,.55,foam);
  // Keep Cloudbreak incoming ridges subtle; the reef lip has its own visible whitewater coverage.
  float swellOpacity=breakIndex==0?.045:.12;
  float foamOpacity=breakIndex==0?1.3+.3*mist:.52+.38*mist;
  float faceOpacity=breakIndex==0?.48:.06*breaking;
  float alpha=water*(swell*swellOpacity+foam*foamOpacity+spray*faceOpacity);
  // The initial breaks' photographs were taken in surf: over their own whitewater only the breaking crest
  // shows, never the dark face (it greyed the foam).
  if(breakIndex>=6)alpha*=mix(1.,breaking,smoothstep(.3,.55,dot(texture2D(plateMap,vUv).rgb,vec3(.2126,.7152,.0722))));
  if(alpha<.012)discard;
  vec3 swellColor=vec3(.001,.009,.019);
  vec3 foamColor=mix(vec3(.02,.38,.46),vec3(.98,1.,.98),breaking);
  vec3 color=mix(swellColor,foamColor,breaking);
  if(breakIndex==0)color=mix(color,vec3(.006,.10,.14),clamp(spray*3.,0.,1.)*(1.-breaking));
  color=mix(color,vec3(.96,.99,.98),min(.10,spray)*breaking);
  gl_FragColor=vec4(color,min(.92,alpha));
 }

`;

/**
 * A full-frame image plate plus a break-specific animated water pass. The
 * image is never cropped or mirrored; only the transparent wave pass uses the
 * route and water mask for the currently selected break.
 */
export function createAtlasAerialPlate(initial:AtlasAerialBreakId='cloudbreak'){
 const root=new THREE.Group();root.name='Atlas north-up aerial geography plates';
 const geometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
 const material=new THREE.MeshBasicMaterial({color:0x173b4b,side:THREE.DoubleSide,toneMapped:false});
 const image=new THREE.Mesh(geometry,material);image.name='Full square clean geography reference plate';image.position.y=-.002;image.renderOrder=1;root.add(image);
 const waveGeometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
 const refractionField=getCloudbreakRefractionField();
 const refractionTexture=new THREE.DataTexture(refractionField.rgba,refractionField.size,refractionField.size,THREE.RGBAFormat,THREE.UnsignedByteType);
 refractionTexture.minFilter=THREE.LinearFilter;refractionTexture.magFilter=THREE.LinearFilter;
 refractionTexture.wrapS=THREE.ClampToEdgeWrapping;refractionTexture.wrapT=THREE.ClampToEdgeWrapping;
 refractionTexture.generateMipmaps=false;refractionTexture.flipY=false;refractionTexture.needsUpdate=true;
 const htsField=getHtsAerialField();
 const htsTexture=(data:Uint8Array)=>{
  const texture=new THREE.DataTexture(data,htsField.size,htsField.size,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.generateMipmaps=false;texture.flipY=false;texture.needsUpdate=true;return texture;
 };
 const htsTravelTexture=htsTexture(htsField.travelData),htsWaterTexture=htsTexture(htsField.maskData);
 const jbayField=getJbayAerialField();
 const jbayTexture=(data:Uint8Array)=>{
  const texture=new THREE.DataTexture(data,jbayField.size,jbayField.size,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.generateMipmaps=false;texture.flipY=false;texture.needsUpdate=true;return texture;
 };
 const jbayTravelTexture=jbayTexture(jbayField.travelData),jbayWaterTexture=jbayTexture(jbayField.maskData);
 const waveMaterial=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,blending:THREE.NormalBlending,uniforms:{aerialTime:{value:0},breakIndex:{value:BREAK_IDS.indexOf(initial)},cloudbreakTravelField:{value:refractionTexture},jbayTravelField:{value:jbayTravelTexture},jbayWaterField:{value:jbayWaterTexture},jbayArrivalStart:{value:jbayField.start},jbayArrivalScale:{value:jbayField.scale},htsTravelField:{value:htsTravelTexture},htsWaterField:{value:htsWaterTexture},htsArrivalStart:{value:htsField.start},htsArrivalScale:{value:htsField.scale},initialWaterField:{value:null as THREE.Texture|null},plateMap:{value:null as THREE.Texture|null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:aerialFragmentShader});
 const waves=new THREE.Mesh(waveGeometry,waveMaterial);waves.name='Break-specific animated aerial swell';waves.position.y=.004;waves.renderOrder=2;root.add(waves);
 const loader=new THREE.TextureLoader(),textures=new Map<BreakId,THREE.Texture>(),readyIds=new Set<BreakId>(),errors=new Map<BreakId,string>();
 let activeBreak:AtlasAerialBreakId=initial,disposed=false;

 function applyTexture(id:BreakId,texture:THREE.Texture){if(disposed)return;material.map=texture;waveMaterial.uniforms.plateMap.value=texture;material.color.set(readyIds.has(id)?0xffffff:0x173b4b);material.needsUpdate=true;}
 // The initial breaks' OSM water masks, one small texture each, made when first shown.
 const initialWater=new Map<BreakId,THREE.DataTexture>();
 function initialWaterTexture(id:BreakId){
  let texture=initialWater.get(id);if(texture||!isInitialBreak(id))return texture;
  texture=new THREE.DataTexture(initialAerialWaterData(id),INITIAL_AERIAL_MASK_SIZE,INITIAL_AERIAL_MASK_SIZE,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.generateMipmaps=false;texture.flipY=false;texture.needsUpdate=true;initialWater.set(id,texture);return texture;
 }
 function setBreak(id:AtlasAerialBreakId){activeBreak=id;waveMaterial.uniforms.breakIndex.value=BREAK_IDS.indexOf(id);if(isInitialBreak(id))waveMaterial.uniforms.initialWaterField.value=initialWaterTexture(id)??null;const cached=textures.get(id);if(cached){applyTexture(id,cached);return;}try{const texture=loader.load(ATLAS_AERIAL_PLATE_URLS[id],loaded=>{if(disposed){loaded.dispose();return;}loaded.colorSpace=THREE.SRGBColorSpace;loaded.wrapS=THREE.ClampToEdgeWrapping;loaded.wrapT=THREE.ClampToEdgeWrapping;loaded.anisotropy=4;readyIds.add(id);errors.delete(id);if(activeBreak===id)applyTexture(id,loaded);},undefined,error=>{if(!disposed)errors.set(id,error instanceof Error?error.message:'aerial plate unavailable');});texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;textures.set(id,texture);applyTexture(id,texture);}catch(error){if(!disposed)errors.set(id,error instanceof Error?error.message:'aerial plate unavailable');}}
 setBreak(initial);

 return {
  root,
  get breakId(){return activeBreak;},
  get ready(){return readyIds.has(activeBreak);},
  get loadError(){return errors.get(activeBreak)??'';},
  setBreak,
  update(seconds:number){waveMaterial.uniforms.aerialTime.value=seconds;},
  setWavesVisible(visible:boolean){waves.visible=visible;},
  fitCamera(camera:THREE.PerspectiveCamera,orbit:AtlasAerialOrbit,aspect=innerWidth/innerHeight){camera.near=.01;camera.far=20;camera.position.set(0,atlasAerialCameraDistance(aspect,camera.fov),.001);camera.up.set(0,0,-1);camera.updateProjectionMatrix();orbit.target.set(0,0,0);orbit.update();},
  setVisible(visible:boolean){root.visible=visible;},
  dispose(){if(disposed)return;disposed=true;for(const texture of initialWater.values())texture.dispose();root.remove(image,waves);geometry.dispose();waveGeometry.dispose();material.dispose();waveMaterial.dispose();refractionTexture.dispose();jbayTravelTexture.dispose();jbayWaterTexture.dispose();htsTravelTexture.dispose();htsWaterTexture.dispose();for(const texture of textures.values())texture.dispose();textures.clear();readyIds.clear();errors.clear();},
 };
}

/** Keep the runtime mapping in one place for focused checks and integrations. */
export const atlasAerialBreakIds=BREAK_IDS;
