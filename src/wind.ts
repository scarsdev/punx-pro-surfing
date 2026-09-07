export type WindPreset='calm'|'onshore'|'offshore'|'cross-left'|'cross-right';
export type WindVector=readonly [number,number];
export const CALM:WindVector=[0,0];
export const TEN_KNOTS=10*1852/3600;
// +Z points toward shore. Cross directions are viewed from shore looking out.
// Convert world X into the mirrored group's local X so wind does not reverse.
export function windVector(preset:WindPreset,handedness=1):WindVector{
 switch(preset){
  case 'onshore':return [0,TEN_KNOTS];
  case 'offshore':return [0,-TEN_KNOTS];
  case 'cross-left':return [-TEN_KNOTS*handedness,0];
  case 'cross-right':return [TEN_KNOTS*handedness,0];
  default:return CALM;
 }
}
// Integrate gradual entrainment, not an instantaneous sideways velocity jump.
export function windDrift(age:number,coupling=1){
 const t=Math.max(0,age),tau=.35;
 return coupling*(t-tau*(1-Math.exp(-t/tau)));
}
