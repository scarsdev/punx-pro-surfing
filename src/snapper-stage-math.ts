export const SNAPPER_CYCLE_SECONDS=14, SNAPPER_PLATE_ASPECT=1.5;
const clamp=(n:number,min=0,max=1)=>Math.max(min,Math.min(max,n));
const smooth=(n:number)=>{n=clamp(n);return n*n*(3-2*n);};
const ellipse=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>1-smooth((Math.hypot((x-cx)/rx,(y-cy)/ry)-.68)/.4);
export function snapperCyclePhase(time:number){return ((time%SNAPPER_CYCLE_SECONDS)+SNAPPER_CYCLE_SECONDS)%SNAPPER_CYCLE_SECONDS/SNAPPER_CYCLE_SECONDS;}
export function snapperShoreline(x:number){return .595-.085*smooth((x-.55)/.45)+.028*smooth((.28-x)/.28);}
export function snapperBottomOpen(x:number,y:number){return smooth((x-.14)/.08)*(1-smooth((x-.76)/.10))*smooth((y-.69)/.08);}
export function snapperSafeWashMask(x:number,y:number){return smooth((x-.01)/.02)*(1-smooth((x-.14)/.03))*smooth((y-.77)/.02)*(1-smooth((y-.85)/.02));}
export function snapperBakedPeople(x:number,y:number){
 let m=0;
 for(const [cx,cy,rx,ry] of [[.075,.485,.020,.055],[.175,.535,.034,.047],[.235,.505,.026,.047],[.315,.485,.027,.052],[.385,.455,.024,.040],[.438,.435,.027,.040],[.492,.420,.025,.037],[.535,.415,.026,.040],[.645,.425,.022,.040],[.700,.410,.020,.037],[.407,.614,.023,.050],[.486,.612,.027,.050],[.528,.614,.024,.050],[.547,.624,.021,.041],[.585,.622,.027,.048],[.610,.637,.021,.037],[.639,.638,.021,.037],[.700,.605,.022,.050],[.718,.605,.022,.050],[.736,.600,.022,.048],[.838,.624,.024,.047],[.155,.785,.035,.090],[.245,.775,.032,.085],[.300,.745,.034,.100],[.385,.750,.032,.095],[.455,.770,.032,.100],[.545,.760,.030,.095],[.620,.770,.034,.100],[.700,.765,.034,.095],[.790,.775,.032,.095],[.905,.790,.035,.100],[.985,.800,.028,.100],[.185,.895,.036,.070],[.330,.875,.034,.075],[.505,.855,.125,.085],[.565,.885,.034,.075],[.825,.885,.034,.075]] as const)m=Math.max(m,ellipse(x,y,cx,cy,rx,ry));
 return clamp(m);
}
export function snapperRockMask(x:number,y:number){
 const ridge=smooth((y-snapperShoreline(x))/.055),outcrops=Math.max(ellipse(x,y,.09,.735,.15,.09),ellipse(x,y,.91,.735,.16,.10),ellipse(x,y,.72,.945,.16,.065),ellipse(x,y,.15,.965,.15,.06));
 return clamp(Math.max(ridge*(1-snapperBottomOpen(x,y)),outcrops));
}
export function snapperWaterMask(x:number,y:number){
 const ocean=smooth((y-.018)/.047)*(1-smooth((y-.56)/.10)),face=smooth((y-.27)/.10)*(1-smooth((y-.55)/.10))*smooth((x-.20)/.14),shallow=snapperBottomOpen(x,y);
 return clamp(Math.max(Math.max(ocean,face),shallow)*(1-Math.max(snapperBakedPeople(x,y),snapperRockMask(x,y))));
}
export function snapperDepthAt(x:number,y:number){
 const foreground=smooth((y-snapperShoreline(x)+.025)/.135),face=ellipse(x,y,.62,.48,.35,.24)*.18,rocks=snapperRockMask(x,y)*.84;
 return Math.max(-.38+y*.13,foreground*.72+face,rocks);
}
