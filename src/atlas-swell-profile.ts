import {INITIAL_BREAKS,isInitialBreak,initialBreakRecord,sampleInitialBreak} from './initial-breaks';
import type {BreakId} from './break-profile';
import {reefLine,reefEdgeOffset} from './reef-topography';
import {snapperMapToWorld} from './snapper-map';

/** Reference-directed, fair-weather set studies, in authored game coordinates.
 * Bearings describe the source swell, not a georeferenced transform of this scene.
 * See design/REEF-ATLAS-SWELL-V2.md for evidence and provisional tuning.
 */
export interface SwellStudy {
  source: string;
  sequence: string;
  duration: number;
  interval: number;
  approachSpeed: number;
  brokenSpeed: number;
  washReach: number;
  height: number;
  exit: 'channel'|'shorebreak';
}
export const SWELL_STUDIES:Record<BreakId,SwellStudy> = {
  ...initialBreakRecord<SwellStudy>((_,d)=>({source:d.swell+' · '+(d.hand===1?'left':'right'),sequence:d.sections.map(s=>s.shape.label.split(' · ')[0]).join(' → '),duration:d.length/12,interval:14,approachSpeed:10,brokenSpeed:3.5,washReach:80,height:d.recommendedHeight,exit:'shorebreak'})),
  snapper:{source:'E–SE swell · right',sequence:'Outer rocks barrel → Rainbow / Greenmount → Coolangatta turns & tubes → Big Groyne → heavy Kirra run',duration:86,interval:13,approachSpeed:9,brokenSpeed:2.8,washReach:75,height:2.6,exit:'shorebreak'},
  jbay:{source:'SW–SSW swell · right',sequence:'Supertubes → long racing walls → hollow inside sections',duration:60,interval:14,approachSpeed:10,brokenSpeed:3.5,washReach:90,height:3,exit:'shorebreak'},
  hts:{source:'SW swell with west in it · right',sequence:'Top takeoff → double-up → The Office → Surgeon’s Table',duration:22,interval:13,approachSpeed:9,brokenSpeed:3.5,washReach:85,height:3.6,exit:'shorebreak'},
  'desert-point':{source:'S–SW groundswell · left',sequence:'Outside takeoff → fast linking tubes → Grower',duration:48,interval:15,approachSpeed:11,brokenSpeed:3.2,washReach:80,height:3.2,exit:'shorebreak'},
  cloudbreak:{source:'S–SW groundswell · left',sequence:'Outside ledge → wrapping wall → inside bowl → channel',duration:36,interval:14,approachSpeed:10,brokenSpeed:3.6,washReach:100,height:3.6,exit:'channel'},
  teahupoo:{source:'SW groundswell · left',sequence:'Outer ledge → concentrated bowl → short exit into Havae pass',duration:10,interval:16,approachSpeed:10,brokenSpeed:4,washReach:75,height:5.2,exit:'channel'},
};
export const swellCycle=(id:BreakId)=>SWELL_STUDIES[id].duration+SWELL_STUDIES[id].interval*2+30;
export const swellInitialTime=(id:BreakId)=>18+SWELL_STUDIES[id].duration*.42;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const bump=(x:number,c:number,w:number)=>Math.exp(-(((x-c)/w)**2));
export function sectionPower(id:BreakId,u:number){
  const q=clamp(u);
  if(isInitialBreak(id)){const s=sampleInitialBreak(id,q);return s.height*(.6+s.hollow*.5);}
  if(id==='snapper')return .9+1.65*(1-smooth(.10,.16,q))
    +.55*bump(q,.20,.035)+.65*bump(q,SNAPPER_SWELL_SECTIONS.greenmount,.035)
    +.55*bump(q,.40,.035)+.7*bump(q,.51,.035)
    +1.9*smooth(SNAPPER_SWELL_SECTIONS.kirra-.055,SNAPPER_SWELL_SECTIONS.kirra+.025,q);
  if(id==='hts')return 1.1+.5*bump(q,.29,.12)+.7*smooth(.83,1,q);
  if(id==='desert-point')return 1+.2*Math.cos(q*Math.PI*8)+1.1*smooth(.85,1,q);
  if(id==='teahupoo')return 1.25+.75*bump(q,.42,.27);
  if(id==='cloudbreak')return .9+.4*bump(q,.43,.2)+.7*smooth(.72,.91,q);
  return .85+.23*Math.cos(q*Math.PI*6)+.4*smooth(.75,.95,q);
}
// Smooth manual trace of the active sandbank; shoreline points remain separate.
// Map pixels use the same uniform transform as the coast. The westward extension
// keeps Kirra running well beyond the groyne without stretching any landmarks.
const snapperBank:readonly (readonly [number,number])[] = [[1759,163],[1678,212],[1560,285],[1415,354],[1287,413],[1180,442],[1030,472],[835,497],[665,495],[555,475],[442,492],[297,549],[140,610],[-40,655],[-240,710]];
export const SNAPPER_SWELL_SECTIONS={greenmount:4/(snapperBank.length-1),kirra:9/(snapperBank.length-1)};
function interpolate(points:readonly (readonly [number,number])[],u:number){
  const t=clamp(u)*(points.length-1),i=Math.min(points.length-2,Math.floor(t)),f=t-i;
  const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
  return [0,1].map(k=>.5*((2*b[k])+(-a[k]+c[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(-a[k]+3*b[k]-3*c[k]+d[k])*f*f*f));
}
function routePosition(id:BreakId,length:number,u:number){
  const q=clamp(u);
  if(id==='snapper'){const [px,py]=interpolate(snapperBank,q);return snapperMapToWorld(px,py,length);}
  // The Teahupoʻo ride occupies the elbow next to the pass, not the entire
  // barrier or lagoon. The others follow their specific outer ledges.
  const x=id==='teahupoo'?length*.55+q*length*1.45:10+q*length;
  let v:number;
  if(id==='teahupoo')v=reefEdgeOffset(id,x,length)+3;
  else if(id==='desert-point')v=reefEdgeOffset(id,x,length)+8;
  else if(id==='cloudbreak')v=-38+18*Math.sin(x*.008)+6*Math.sin(x*.024)+26*smooth(length*.45,length+80,x)+8;
  else if(id==='hts')v=-9+10*bump(q,.3,.2)+12*smooth(.75,1,q);
  else v=-17+9*Math.sin(q*Math.PI*2)-8*bump(q,.65,.15);
  return {x,z:reefLine(id,x)+v};
}
export function sampleSwellRoute(id:BreakId,length:number,u:number){
  const q=clamp(u),p=routePosition(id,length,q),a=routePosition(id,length,Math.max(0,q-.001)),b=routePosition(id,length,Math.min(1,q+.001));
  const span=Math.max(.0001,Math.min(1,q+.001)-Math.max(0,q-.001));
  const dx=(b.x-a.x)/span,dz=(b.z-a.z)/span;
  // Tangent extension only supplies an unbroken shoulder outside the ride.
  const x=p.x+dx*(u-q),z=p.z+dz*(u-q);
  const start=routePosition(id,length,0),end=routePosition(id,length,1),tx=end.x-start.x,tz=end.z-start.z,normalLength=Math.hypot(tx,tz);
  const pace=id==='teahupoo'?q*.8+q*q*.2:id==='desert-point'?q*1.15-q*q*.15:id==='hts'?(q<.85?.975*(q*1.12-q*q*.12)/(.85*1.12-.85*.85*.12):.975+.025*(q-.85)/.15):q;
  return {x,z,nx:-tz/normalLength,nz:tx/normalLength,time:SWELL_STUDIES[id].duration*(pace+u-q),power:sectionPower(id,q)};
}
/** Near the ledge the front follows its plan curve; offshore it approaches as
 * one coherent, nearly straight crest. Parallel travel rays cannot fan out into
 * the backwards-moving loops produced by normals of individual reef bumps.
 */
export function sampleSwellSurface(id:BreakId,length:number,u:number,distance:number){
  const r=sampleSwellRoute(id,length,u),a=routePosition(id,length,0),b=routePosition(id,length,1);
  const blend=smooth(10,140,-distance);
  return {x:r.x*(1-blend)+(a.x+(b.x-a.x)*u)*blend+r.nx*distance,z:r.z*(1-blend)+(a.z+(b.z-a.z)*u)*blend+r.nz*distance};
}
export function swellTravelTime(id:BreakId,distance:number){
  const p=SWELL_STUDIES[id];return distance/(distance<0?p.approachSpeed:p.brokenSpeed);
}
export function swellArrivalTime(id:BreakId,length:number,u:number,distance:number){
  const local=sampleSwellRoute(id,length,u).time,offshore=SWELL_STUDIES[id].duration*u;
  const blend=smooth(0,80,-distance);
  return 18+local*(1-blend)+offshore*blend+swellTravelTime(id,distance);
}
/** Pure crest state used by review tests; each crest preserves its own identity. */
export function sampleSwellCrest(id:BreakId,length:number,u:number,seconds:number,wave=0){
  const study=SWELL_STUDIES[id],route=sampleSwellRoute(id,length,u);
  const phase=((seconds-wave*study.interval)%swellCycle(id)+swellCycle(id))%swellCycle(id);
  const age=phase-18-route.time;
  let distance=age*study.brokenSpeed;
  if(age<0){let low=-1000,high=0;for(let i=0;i<32;i++){const mid=(low+high)*.5;if(swellArrivalTime(id,length,u,mid)<phase)low=mid;else high=mid;}distance=(low+high)*.5;}
  const position=sampleSwellSurface(id,length,u,distance);
  return {...position,distance,breaking:u>=0&&u<=1&&age>=0&&distance<study.washReach,phase,age};
}
