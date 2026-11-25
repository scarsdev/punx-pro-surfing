import {HEAT_WAVE_LIMIT,type HeatState} from './surf-heat';

/** "Cletus Rawlins" → "C. Rawlins", as the broadcast board names surfers. */
export function heatBoardName(name:string){const [first,...rest]=name.trim().split(/\s+/);return rest.length&&first?`${first[0]}. ${rest.join(' ')}`:name;}

/** Where this heat sits in its event: the round (0 quarterfinal, 1 semifinal, 2 final) and heat number,
 * and the event's other heats, whose waves count toward its top five. */
export interface HeatBoardEvent {round?:0|1|2;heat?:number;heats?:readonly HeatState[];
 /** The two lines beside the clock in place of the round (a career session: RIPPER / FINAL). */labels?:readonly [string,string]}
export interface HeatTopWave {name:string;score:number;inHeat:boolean}
/** The event's five best single waves so far, this heat included; surfers in this heat are marked. */
export function eventTopWaves(heat:HeatState,others:readonly HeatState[]=[],count=5):HeatTopWave[]{
 const inHeat=new Set(heat.entrants.map(e=>e.surferId));
 return [heat,...others].flatMap(h=>h.entrants.flatMap(e=>e.waves.map(w=>({name:heatBoardName(e.name),score:w.score,inHeat:inHeat.has(e.surferId)}))))
  .filter(w=>w.score>0).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,count);
}
/** The two-line round label beside the clock: QF/SF and the heat number, FINAL, or R1 H1 for a single heat. */
export function heatRoundLabel(event:HeatBoardEvent):[string,string]{
 if(event.labels)return [event.labels[0],event.labels[1]];
 if(event.round===2)return ['FINAL',''];
 if(event.round===undefined)return ['R1','H1'];
 return [event.round===0?'QF':'SF',`H${event.heat??1}`];
}
/** The heat's news line, as on the broadcast (the clock and the board say the rest): the heat over, the wave limit,
 * the horn, paused, or the player's priority; a board that isn't a timed heat writes its own (`view`). `seconds`: the
 * time left, rounded up. Shared by the board (surf-heat-hud.ts) and the score bug (heat-bug.ts). */
/** A pool-runs heat on the board: which wave the player is on in the clock's place, the format as its news. */
export function heatRunsView(heat:HeatState):{clock:string;status:string}|undefined{
 if(!heat.runs)return undefined;
 const n=heat.entrants[0].waves.length;
 return {clock:`WAVE ${Math.min(heat.runs,n+1)}/${heat.runs}`,status:heat.finished?'Heat complete':n===heat.runs-1?'Last wave · best two count':'Best two waves count'};
}
export function heatNews(heat:HeatState,seconds:number,paused:boolean,waveComplete=false,view?:{status:string}){
 const priority=heat.priority;
 return view?view.status:heat.finished?'Heat complete':heat.entrants[0].waves.length>=HEAT_WAVE_LIMIT?'Wave limit · best two count':seconds===0?(waveComplete?'Horn · whitewater run-out':'Last wave · finish your ride'):paused?'Paused':priority?.queue[0]==='player'&&priority.queue.length>1?'Your priority · P to pass':'';
}
