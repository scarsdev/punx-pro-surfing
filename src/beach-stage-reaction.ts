import type {HeatSnapshot} from './surf-heat';
export type StageReaction='win'|'lose'|'neutral';
export function resultReaction(heat:HeatSnapshot):StageReaction{
 const player=heat.standings.find(e=>!e.computer);
 if(!heat.complete||!player||heat.standings.filter(e=>e.total===player.total).length>1)return 'neutral';
 return player.rank===1?'win':'lose';
}
const smooth=(t:number)=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
/** Anticipation, gesture, hold, settle, then a quiet pause. Continuous at the loop seam. */
export function sampleStageReaction(reaction:StageReaction,time:number){
 const t=Math.max(0,time)%12;
 const lift=smooth((t-.7)/1.0)*(1-smooth((t-4.7)/1.6));
 const pulse=Math.sin(Math.max(0,t-1.7)*Math.PI*2.0)*smooth((t-1.7)/.4)*(1-smooth((t-3.7)/.5));
 const frustration=smooth((t-.6)/.8)*(1-smooth((t-5.6)/1.4));
 const throwDown=smooth((t-1.6)/.35);
 return {win:reaction==='win'?lift:0,lose:reaction==='lose'?frustration:0,pulse:reaction==='win'?pulse:throwDown,shake:reaction==='lose'?Math.sin((t-2)*5)*smooth((t-2)/.5)*(1-smooth((t-4.5)/1)):0};
}
