/** Opt-in Flow-Combo tuning. Plan A never calls these forces or stroke rules. */
export type ControlPlan='classic'|'flow';
export const CONTROL_PLAN_KEY='breakwater.controlPlan';
export function readControlPlan(query:URLSearchParams,storage?:Pick<Storage,'getItem'>):ControlPlan{
 const requested=query.get('controls');if(requested)return requested==='flow'?'flow':'classic';
 try{return storage?.getItem(CONTROL_PLAN_KEY)==='flow'?'flow':'classic';}catch{return 'classic';}
}
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:a));
export type FlowSection='bottom'|'wall'|'lip'|'barrel'|'closeout'|'air'|'flat';
export function flowSection(u:number,inside=false,flying=false,danger=0):FlowSection{
 return flying?'air':danger>.8?'closeout':inside?'barrel':u<.10||u>.286?'flat':u<.19?'bottom':u>.232?'lip':'wall';
}
export interface FlowPumpInput {dt:number;pressure:number;u:number;across:number;speed:number;alignment:number;bank:number;grounded:boolean;inside:boolean;blocked:boolean;distance:number;ceiling:number}
export function createFlowPump(){return {phase:'neutral' as 'neutral'|'ready'|'loading'|'spent',load:0,peak:0,neutral:0,impulse:0,streak:0,quality:0,lastDistance:-Infinity,feedback:'Release RT / V to ready',feedbackTime:0,progress:0,cycles:0};}
export type FlowPump=ReturnType<typeof createFlowPump>;
export function cancelFlowPump(p:FlowPump){const cycles=p.cycles;Object.assign(p,createFlowPump());p.cycles=cycles;}
export function flowPumpWindow(speed:number){const scale=clamp(1-(speed-8)*.025,.72,1.12);return {early:.22*scale,perfect:.40*scale,late:.62*scale};}
/** Returns an acceleration, never a teleport or a target-speed assignment. */
export function stepFlowPump(p:FlowPump,i:FlowPumpInput){
 if(!Number.isFinite(i.dt)||i.dt<=0)return 0;
 if(i.dt>.1||![i.pressure,i.u,i.across,i.speed,i.alignment,i.bank,i.distance,i.ceiling].every(Number.isFinite)){cancelFlowPump(p);return 0;}
 const dt=i.dt,pressure=clamp(i.pressure),window=flowPumpWindow(i.speed);
 const contact=i.grounded&&!i.blocked&&i.u>=.10&&i.u<=.28&&i.speed>=3.5&&i.alignment>.65;
 if(!contact){cancelFlowPump(p);p.feedback=i.grounded?'Find a clean moving line':'Land before pumping';return 0;}
 p.feedbackTime=Math.max(0,p.feedbackTime-dt);
 let acceleration=0;
 if(p.impulse!==0){const delivered=p.impulse*(1-Math.exp(-dt/.12));p.impulse-=delivered;acceleration=delivered/dt;if(Math.abs(p.impulse)<.005)p.impulse=0;}
 if(p.phase==='neutral'||p.phase==='spent'){
  p.neutral=pressure<.18?p.neutral+dt:0;
  if(p.neutral>=.12){p.phase='ready';p.load=p.peak=p.progress=0;}
 }
 if(p.phase==='ready'){
  if(!p.feedbackTime)p.feedback='Load low or high · RT / V';
  if(pressure>=.45){p.phase='loading';p.load=0;p.peak=pressure;p.neutral=0;}
 }
 if(p.phase==='loading'){
  p.load+=dt;p.peak=Math.max(p.peak,pressure);p.progress=clamp(p.load/window.late);
  const redirect=i.inside||i.u<.19&&i.across>=-.8||i.u>.225&&i.across<=.8;
  const purchase=i.inside||Math.abs(i.bank)>.06;
  p.feedback=p.load<window.early?'COMPRESS':p.load<=window.late?(redirect&&purchase?'RELEASE NOW':'Redirect the board'):'LATE · release and reset';
  if(pressure<.18){
   const timed=p.load>=window.early&&p.load<=window.late;
   const travelled=i.distance-p.lastDistance>=2;
   p.quality=timed&&redirect&&purchase&&travelled?clamp(1-Math.abs(p.load-window.perfect)/(window.late-window.early),.2,1)*p.peak*clamp(i.alignment):0;
   if(p.quality>.15){
    p.streak=p.quality>.7?Math.min(4,p.streak+1):0;p.cycles++;
    p.impulse+=(.45+p.quality*.85)*(1+p.streak*.12)*clamp((i.ceiling-i.speed)/3);
    p.feedback=p.quality>.7?'PERFECT PUMP · carry speed':'CLEAN PUMP';
   }else{p.impulse-=p.load<window.early?.35:.75;p.streak=0;p.feedback=!travelled?'Too soon · carry the line':!redirect||!purchase?'No redirect · speed lost':p.load<window.early?'Early · speed lost':'Late · speed lost';}
   p.lastDistance=i.distance;p.feedbackTime=1.2;p.phase='spent';p.neutral=0;
  }
 }
 return acceleration+(p.phase==='loading'?-.18*pressure:0);
}
export function createFlowWindow(){return {section:'flat' as FlowSection,remaining:0,open:false};}
export function stepFlowWindow(w:ReturnType<typeof createFlowWindow>,dt:number,section:FlowSection,speed:number,alignment:number,stalled:boolean){
 if(!(dt>0))return;
 w.remaining=Math.max(0,w.remaining-dt);
 if(section!==w.section){w.section=section;w.remaining=section!=='flat'&&speed>=4.5&&alignment>.75&&!stalled?2.4:0;}
 w.open=w.remaining>0&&speed>=4.5&&alignment>.75&&!stalled;
}
export function flowTakeoffScale(quality:number,gap:number){return .8+.15*clamp(quality)+.15*clamp((40-gap)/20);}
