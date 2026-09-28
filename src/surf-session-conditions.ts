import {INITIAL_BREAKS,isInitialBreak} from './initial-breaks';
/** Deterministic, art-directed session conditions. These are gameplay responses,
 * not surveyed bathymetry or a numerical fluid simulation. Relative direction is
 * measured against the break's authored swell window, not geographic north. */
export type SessionWind='calm'|'offshore'|'onshore'|'cross';
export type BreakArchetype='reef'|'point'|'beach'|'slab';
export interface SessionConditions {
 readonly seed:number;readonly waveIndex:number;readonly swellSize:number;readonly swellPeriod:number;
 readonly swellDirection:number;readonly tide:number;readonly wind:SessionWind;readonly windStrength:number;
 readonly variability:number;readonly currentStrength:number;
}
export const SESSION_CONDITIONS_DEFAULTS:Readonly<SessionConditions>=Object.freeze({seed:1,waveIndex:0,swellSize:1,swellPeriod:12,swellDirection:0,tide:0,wind:'calm',windStrength:0,variability:0,currentStrength:0});
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const sane=(v:unknown,fallback:number,a:number,b:number)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):fallback;
const smooth=(a:number,b:number,v:number)=>{const q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q);};
export function normalizeSessionConditions(value:Partial<SessionConditions>={}):Readonly<SessionConditions>{
 const d=SESSION_CONDITIONS_DEFAULTS;
 return Object.freeze({seed:sane(value.seed,d.seed,0,0xffffffff)>>>0,waveIndex:Math.floor(sane(value.waveIndex,0,0,1000000)),
  swellSize:sane(value.swellSize,1,.55,1.65),swellPeriod:sane(value.swellPeriod,12,6,22),swellDirection:sane(value.swellDirection,0,-60,60),
  tide:sane(value.tide,0,-1,1),wind:['calm','offshore','onshore','cross'].includes(value.wind??'')?value.wind!:d.wind,
  windStrength:sane(value.windStrength,0,0,1),variability:sane(value.variability,0,0,1),currentStrength:sane(value.currentStrength,0,0,1)});
}
export function breakArchetype(id?:string):BreakArchetype{return isInitialBreak(id)?INITIAL_BREAKS[id].archetype:id==='teahupoo'?'slab':id==='jbay'||id==='snapper'?'point':id?'reef':'beach';}
function hash(seed:number,index:number){let n=(seed^Math.imul(index+1,0x9e3779b1))>>>0;n=Math.imul(n^(n>>>16),0x85ebca6b);n=Math.imul(n^(n>>>13),0xc2b2ae35);return ((n^(n>>>16))>>>0)/4294967296;}
export function sessionWaveSet(c:SessionConditions){
 const group=Math.floor(c.waveIndex/4),pulse=.5+.5*Math.sin((c.waveIndex%4+1)*Math.PI/5);
 const size=1+c.variability*((hash(c.seed,group)-.5)*.20+pulse*.13);
 return {size,closeout:c.variability*(hash(c.seed+97,c.waveIndex)>.68? .7+.3*hash(c.seed+53,group):0),phase:hash(c.seed+7,group)*Math.PI*2};
}
interface Shape {height:number;steepness:number;incomingSteepness:number;throw:number;thickness:number;speed:number;hollow:number;waveSpeed:number}
/** Static part of a wave's condition response. Freeze the condition snapshot
 * for that wave; waveIndex changes only when the next wave is generated. */
export function conditionBaseShape<T extends Shape>(s:T,c:SessionConditions,kind:BreakArchetype):T{
 if(isNeutralSession(c))return s;
 const period=(c.swellPeriod-12)/10,angle=c.swellDirection*Math.PI/180,low=-c.tide;
 const wind=c.windStrength,off=c.wind==='offshore'?wind:0,on=c.wind==='onshore'?wind:0;
 const tideResponse=kind==='slab'?1.15:kind==='reef'?1:kind==='beach'?.9:.55;
 const set=sessionWaveSet(c),height=c.swellSize*set.size*(1-Math.abs(Math.sin(angle))*.10)*(1+period*.08);
 return {...s,height:s.height*height,steepness:clamp(s.steepness+low*.12*tideResponse+off*.035-on*.075,.25,1),
  incomingSteepness:clamp(s.incomingSteepness+low*.12*tideResponse+off*.04-on*.09,.25,1),
  throw:s.throw*(1+low*.15*tideResponse+period*.12+off*.13-on*.16),thickness:s.thickness*(1+low*.12*tideResponse+period*.14),
  speed:s.speed*(1+period*.13+Math.sin(angle)*.17+low*.055*tideResponse),
  hollow:clamp(s.hollow+low*.13*tideResponse+off*.10-on*.18,.05,1),waveSpeed:s.waveSpeed*(1+period*.10)};
}
export function isNeutralSession(c:SessionConditions){return c.swellSize===1&&c.swellPeriod===12&&c.swellDirection===0&&c.tide===0&&(c.wind==='calm'||c.windStrength===0)&&c.variability===0&&c.currentStrength===0;}
/** Broad section-based closing set. Both contact and drawing consume this
 * shape; it never teleports a closeout onto the rider's current position. */
export function sessionHazardAt(x:number,c:SessionConditions){
 const set=sessionWaveSet(c),centre=90+hash(c.seed+131,c.waveIndex)*310,width=24+hash(c.seed+17,c.waveIndex)*30;
 const closeout=set.closeout*(1-smooth(width*.25,width,Math.abs(x-centre)));
 let rip=0,ripCentre=0;const cell=Math.floor(x/240);
 for(let k=cell-1;k<=cell+1;k++){
  const centre=35+hash(c.seed+211,k)*190+k*240;
  const weight=(1-smooth(4,28,Math.abs(x-centre)))*c.currentStrength;
  if(weight>rip){rip=weight;ripCentre=centre;}
 }
 return {closeout,rip,closeoutCentre:centre,ripCentre,label:closeout>.35?'Closing set — find the shoulder':rip>.35?'Rip channel — maintain your line':''};
}
export function conditionLocalShape<T extends Shape>(s:T,x:number,c:SessionConditions):T{
 if(c.variability<=0)return s;
 const close=sessionHazardAt(x,c).closeout;
 if(close<=0)return s;
 return {...s,height:s.height*(1+close*.12),hollow:s.hollow*(1-close*.65),throw:s.throw*(1-close*.25),speed:s.speed*(1+close*.20),steepness:Math.min(1,s.steepness+close*.12)};
}
/** Small surface chop, blended away from the attached lip to preserve its
 * continuous silhouette. Evaluated from simulation time (including replay). */
export function sessionSurfaceOffset(x:number,u:number,time:number,c:SessionConditions){
 const side=Math.sin(c.swellDirection*Math.PI/180),wind=c.wind==='calm'?0:c.windStrength;
 const on=c.wind==='onshore'?1:c.wind==='cross'?.55:.12;
 const face=Math.sin(Math.PI*u)**2*(1-smooth(.27,.33,u));
 const phase=c.seed*.137;
 return {height:wind*on*.10*face*(Math.sin(x*1.3+u*73-time*3.1+phase)+.36*Math.sin(x*2.6-u*97+time*4.3)),
  // Long oblique swell gradient, not a localized dogleg around the surfer.
  shore:side*x*.035};
}
/** Water velocity in world X / shoreward Z. Rip force is strongest on the
 * apron and fades above mid-face, so it changes approach/exit line choice. */
export function sampleSessionCurrent(x:number,u:number,time:number,c:SessionConditions){
 const phase=time/(c.swellPeriod*2)+c.seed*.17;
 const rip=sessionHazardAt(x,c).rip*(.82+.18*Math.sin(phase));
 const lowFace=1-smooth(.16,.25,u);
 const cross=c.wind==='cross'?c.windStrength*.45:0;
 return {x:c.currentStrength*.30*Math.sin(c.swellDirection*Math.PI/180)+cross,z:-rip*1.9*lowFace,rip:rip*lowFace};
}
export function sessionConditionsSummary(c:SessionConditions){
 const tide=c.tide<-.3?'Low tide':c.tide>.3?'High tide':'Mid tide';
 return `${tide} · ${c.swellPeriod.toFixed(0)} s swell · ${c.swellSize.toFixed(2)}× size · ${c.swellDirection>0?'+':''}${c.swellDirection.toFixed(0)}° · ${c.wind}${c.variability?' · variable sets':''}${c.currentStrength?' · rip currents':''}`;
}
