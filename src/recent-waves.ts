import {heatStandings,type HeatState} from './surf-heat';

export interface RecentWave {number:number;score:number;counting?:boolean}
export const RECENT_WAVES_SHOWN=3;

/** The last three waves, oldest to newest, as they read across the HUD. A heat's come from its own record (the two
 * counting waves marked); Free Surf keeps its own run for the session. The newest is held back while the previous-wave
 * panel is still revealing it, so the strip never gives the score away. */
export function recentWaves(free:readonly RecentWave[],heat?:HeatState,holdNewest=false):RecentWave[]{
 let waves:RecentWave[];
 if(heat){
  const player=heatStandings(heat).standings.find(e=>e.id==='player');
  const counting=new Set(player?.best.map(w=>w.id));
  waves=(player?.waves??[]).map(w=>({number:w.number,score:w.score,counting:counting.has(w.id)}));
 }else waves=[...free];
 if(holdNewest)waves=waves.slice(0,-1);
 return waves.slice(-RECENT_WAVES_SHOWN);
}
