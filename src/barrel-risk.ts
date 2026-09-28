const unit=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
export const FOAMBALL_WIPEOUT_PRESSURE=1;
export const BARREL_LIP_TOLERANCE=.01;
export const BARREL_RISK_START=.65;

/** The open tube occupies the first 80% of the gauge. Closing water enters
 * red, but only the physics pressure limit reaches its wipeout endpoint. */
export function barrelDepthPressure(distance:number,closure:number,closureLength:number,foamDanger:number){
 const position=.8*unit(distance/Math.max(1,closure))+.15*unit((distance-closure)/Math.max(2,closureLength*.35));
 const pressure=foamDanger>0?.8+.2*unit(foamDanger/FOAMBALL_WIPEOUT_PRESSURE):0;
 return unit(Math.max(position,pressure));
}
/** Sustained proximity earns more than briefly touching the deep end. */
export function barrelRiskRate(depthPressure:number){
 if(depthPressure>=1)return 0;
 return 900*unit((depthPressure-BARREL_RISK_START)/(1-BARREL_RISK_START))**2;
}
export function barrelRiskGauge(b:{depthPressure:number;clearance:number;foamDanger:number;inside:boolean;danger:number}){
 const lip=Number.isFinite(b.clearance)?unit((.35-b.clearance)/(.35+BARREL_LIP_TOLERANCE)):0;
 const failed=b.foamDanger>=FOAMBALL_WIPEOUT_PRESSURE||b.clearance<-BARREL_LIP_TOLERANCE||!b.inside&&b.danger>=1;
 const value=failed?1:Math.max(b.depthPressure,Math.min(.995,lip));
 const lipThreat=lip>b.depthPressure;
 const label=failed?'WIPEOUT':lipThreat&&value>=BARREL_RISK_START?'LOW ROOF · TUCK':value>=.9?'TOO DEEP · DRIVE OUT':value>=BARREL_RISK_START?'DEEP · RISK BUILDING':value>=.2?'HOLD YOUR LINE':'OPEN EXIT';
 return {value:unit(value),label,zone:failed?'wipeout':value>=.9?'critical':value>=BARREL_RISK_START?'risk':'safe',rate:b.inside&&!failed?barrelRiskRate(b.depthPressure):0};
}
