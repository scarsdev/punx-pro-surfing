/** One turn as one move (the classic console surf game rhythm): LOAD (deep crouch
 * as the lean starts), DRIVE (body thrown into the turn, arms wide, the spray
 * burst) at the peak, RELEASE (unwind toward the exit) as the lean comes off.
 * Driven by the rider's actual lean; outputs smoothed 0-1 stage weights. */
export type TurnStage='idle'|'load'|'drive'|'release';
export const TURN_PHASE={start:.15,drive:.42,loadMax:.24,dropOff:.72,end:.2,release:.4,tau:.07};
export function createTurnPhase(){
 let stage:TurnStage='idle',t=0,peak=0,dir=0,prev=0;
 const w={load:0,drive:0,release:0};
 return {
  get stage(){return stage;},get dir(){return dir;},/** Seconds in the current stage. */get time(){return t;},weights:w,
  update(lean:number,dt:number,grounded=true){
   if(!(dt>0)||!Number.isFinite(dt))return w;
   const a=Math.abs(lean),P=TURN_PHASE,rising=a>prev+1e-4||Math.sign(lean)!==dir;prev=a;t+=dt;
   if(!grounded){stage='idle';}
   else if(stage==='idle'||stage==='release'){
    // From a release only a fresh, rising lean (the next turn) starts again.
    if(a>P.start&&(stage==='idle'||rising&&a>.3)){stage=stage==='release'&&a>.3?'drive':'load';t=0;peak=a;dir=Math.sign(lean);}
    else if(stage==='release'&&t>P.release)stage='idle';
   }else if(stage==='load'){peak=Math.max(peak,a);if(a>P.drive||t>P.loadMax){stage='drive';t=0;}else if(a<P.end*.7)stage='idle';}
   else if(stage==='drive'){peak=Math.max(peak,a);if(a<peak*P.dropOff||a<P.end){stage='release';t=0;}}
   const k=1-Math.exp(-dt/P.tau);
   w.load+=((stage==='load'?1:0)-w.load)*k;
   w.drive+=((stage==='drive'?Math.min(1,a/.6):0)-w.drive)*k;
   w.release+=((stage==='release'?1-Math.min(1,t/P.release):0)-w.release)*k;
   return w;
  },
  reset(){stage='idle';t=0;peak=0;w.load=w.drive=w.release=0;},
 };
}
