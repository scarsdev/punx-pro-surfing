import type {TrickScore} from './surf-scoring';

export const COMBO_LINK_SECONDS=8;
export const COMBO_MAX_MULTIPLIER=5;
export type ComboPhase='idle'|'linking'|'banked'|'broken';
export interface ComboBest {moves:readonly string[];points:number;count:number;multiplier:number}
export interface ComboMoveStack {name:string;count:number;key:string}

/** Collapse repeated maneuvers in the short on-screen combo trail. */
export function groupComboMoves(moves:readonly string[]):ComboMoveStack[]{
 const groups:ComboMoveStack[]=[],byKey=new Map<string,ComboMoveStack>();
 for(const name of moves){
  const key=name.trim().toLocaleLowerCase().replace(/\s+/g,' ');
  const existing=byKey.get(key);
  if(existing)existing.count++;
  else{const group={name,count:1,key};groups.push(group);byKey.set(key,group);}
 }
 return groups;
}

/** A completed move refills the link clock. Plan A risks the extra bonus;
 * Plan B holds the whole chain until the link clock expires or the wave ends. */
export function createSurfCombo(flowMode:()=>boolean=()=>false){
 let flowLinks=0,flowControlled=true,flowFrozen=false;
 let phase:ComboPhase='idle',count=0,base=0,remaining=0,protectedTime=0,resultTime=0,seenId=0,holding=false;
 const moves:string[]=[],allMoves:string[]=[],members:TrickScore[]=[];let best:ComboBest|null=null;
 const multiplier=()=>Math.min(COMBO_MAX_MULTIPLIER,1+Math.max(0,flowMode()?flowLinks:count-1)*.5);
 const bonus=()=>Math.round(base*(multiplier()-1));
 function clear(){flowLinks=0;phase='idle';count=base=remaining=protectedTime=resultTime=0;holding=false;moves.length=0;allMoves.length=0;members.length=0;}
 function finish(failed=false){
  if(phase!=='linking')return 0;
  const extra=bonus(),reward=failed?0:extra+(flowMode()?base:0);
  for(const move of members)if(move.factors)move.factors.combination=failed?1:multiplier();
  if(!failed&&count>=2&&base+extra>(best?.points??0))best={moves:[...allMoves],points:base+extra,count,multiplier:multiplier()};
  if(failed&&flowMode()){flowLinks=0;base=0;}
  phase=failed?'broken':'banked';remaining=0;holding=false;resultTime=3.6;return reward;
 }
 return {
  reset(){clear();flowControlled=true;flowFrozen=false;seenId=0;best=null;},finish,get best(){return best;},
  get flowMode(){return flowMode();},get frozen(){return flowMode()&&flowFrozen;},
  setFlowLink(controlled:boolean,stalled:boolean){flowControlled=controlled&&!stalled;flowFrozen=!flowControlled;},
  get phase(){return phase;},get count(){return count;},get base(){return base;},
  get multiplier(){return multiplier();},get bonus(){return phase==='broken'?0:bonus();},
  get points(){return phase==='broken'?base:base+bonus();},get remaining(){return remaining;},
  get holding(){return holding;},get moves(){return moves as readonly string[];},
  get members(){return members as readonly TrickScore[];},
  add(move:TrickScore){
   if(move.id<=seenId)return;seenId=move.id;
   if(move.status!=='banked'||move.points<=0)return;
   if(phase!=='linking')clear();
   if(flowMode()&&phase==='linking'&&flowControlled)flowLinks++;
   phase='linking';count++;base+=move.points;remaining=COMBO_LINK_SECONDS;protectedTime=0;holding=false;
   members.push(move);allMoves.push(move.name);moves.push(move.name);if(moves.length>3)moves.shift();
  },
  step(dt:number,active:TrickScore|null,failed=false){
   if(!(dt>0)||!Number.isFinite(dt))return 0;
   if(failed)return finish(true);
   if(phase!=='linking'){if(resultTime>0){resultTime-=dt;if(resultTime<=0)clear();}return 0;}
   // Give real turns, flight and tube rides time to finish. A held input cannot
   // protect a stale chain forever; only a completed move refills its clock.
   const committed=active&&active.status==='building';
   const limit=active?.kind==='barrel'?30:active?.kind==='air'?12:8;
   holding=!!committed&&protectedTime<limit&&(!flowMode()||!flowFrozen);
   if(holding)protectedTime+=dt;
   else remaining=Math.max(0,remaining-dt);
   return remaining<=1e-8?finish():0;
  }
 };
}
export type SurfCombo=ReturnType<typeof createSurfCombo>;
