/** Playstyle changes which valid maneuvers are celebrated, not contact safety.
 * Difficulty/catch assistance remain independent. No playstyle bypasses a
 * collision or banks an unfinished/bailed move. */
export const PLAYSTYLES=['purist','balanced','highlight'] as const;
export type SurfPlaystyle=typeof PLAYSTYLES[number];
export const PLAYSTYLE_LABELS:Readonly<Record<SurfPlaystyle,string>>={purist:'Purist · flow & wave reading',balanced:'Balanced · complete surfing',highlight:'Highlight reel · amplitude & rotations'};
export const isSurfPlaystyle=(v:unknown):v is SurfPlaystyle=>typeof v==='string'&&(PLAYSTYLES as readonly string[]).includes(v);
export interface StyleScore {kind:'turn'|'air'|'barrel';points:number;quality:number;status:'building'|'banked'|'bailed';rotation?:number;duration?:number}
const unit=(v:number)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
export function playstyleScoreMultiplier(style:SurfPlaystyle|undefined,move:Pick<StyleScore,'kind'|'quality'|'rotation'>){
 const q=unit(move.quality);
 if(style==='purist')return move.kind==='air'?.82:move.kind==='barrel'?1.10+.15*q:1.12+.20*q;
 if(style==='highlight')return move.kind==='air'?1.12+.18*q+.12*unit(Math.abs(move.rotation??0)/720):.92;
 return 1;
}
/** Use once at the scoring boundary, keeping raw points for judged heats. */
export function scoreForPlaystyle(style:SurfPlaystyle|undefined,move:StyleScore){
 if(move.status!=='banked')return 0;
 return Math.round(Math.max(0,Number.isFinite(move.points)?move.points:0)*playstyleScoreMultiplier(style,move));
}
export function playstylePresentation(style:SurfPlaystyle|undefined,move:Pick<StyleScore,'kind'|'quality'|'rotation'>){
 const intensity=move.kind==='air'?unit(move.quality)*unit(Math.abs(move.rotation??0)/540):0;
 return {cameraPunch:(style==='highlight'?4:style==='purist'?0:2)*intensity,speedLines:(style==='highlight'?.22:style==='purist'?0:.09)*intensity,
  label:style==='purist'?'Flow & wave reading':style==='highlight'?'Amplitude & rotations':'Complete surfing'};
}
