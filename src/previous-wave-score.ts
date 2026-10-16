/** Presentation clock only. The recorded wave score is never changed or re-banked. */
export const SCORE_ARRIVAL_DELAY=1.5;
export const SCORE_COUNT_SECONDS=3;
export const SCORE_HOLD_SECONDS=6;
export const SCORE_EXIT_SECONDS=.6;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function createPreviousWaveScore(){
 let active=false,arrived=false,announced=false,elapsed=0,score=0;
 return {
  start(value:number){score=Number.isFinite(value)?Math.max(0,Math.min(10,value)):0;elapsed=0;arrived=false;announced=false;active=true;},
  reset(){active=false;arrived=false;elapsed=0;},
  step(dt:number,carrying:boolean,covered:boolean,postHeat:boolean){
   if(postHeat){active=false;return;}
   // Wait for the incoming scene to be fully revealed, regardless of runout length.
   if(active&&!carrying&&!covered&&Number.isFinite(dt)&&dt>0){arrived=true;elapsed+=dt;}
  },
  /** A started score not yet fully counted in (still behind the closeout carry or the fade, or counting up). */
  get settled(){return !active||arrived&&elapsed>=SCORE_ARRIVAL_DELAY+SCORE_COUNT_SECONDS;},
  takeAnnouncement(){
   if(!active||!arrived||announced||elapsed<SCORE_ARRIVAL_DELAY)return null;
   announced=true;return score;
  },
  sample(){
   const progress=clamp((elapsed-SCORE_ARRIVAL_DELAY)/SCORE_COUNT_SECONDS);
   const fade=clamp((elapsed-SCORE_ARRIVAL_DELAY-SCORE_COUNT_SECONDS-SCORE_HOLD_SECONDS)/SCORE_EXIT_SECONDS);
   const phase=!active||!arrived||fade>=1?'hidden':elapsed<SCORE_ARRIVAL_DELAY?'pending':progress<1?'revealing':'confirmed';
   // Decelerate toward the recorded score; never overshoot it or invent judge cards.
   const amount=1-Math.pow(1-progress,3);
   return {phase,progress,opacity:1-fade,value:phase==='pending'||phase==='hidden'?null:progress===1?score:Math.floor(score*amount*100)/100} as const;
  },
 };
}
