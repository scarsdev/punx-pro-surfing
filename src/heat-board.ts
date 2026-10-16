import type {HeatState} from './surf-heat';

/** "Jimmy Slade" → "J. Slade", as the broadcast board names surfers. */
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
