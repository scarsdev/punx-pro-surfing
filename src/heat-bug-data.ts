import {heatStandings,scoreNeededToLead,type HeatState,type HeatStanding} from './surf-heat';
import {heatRoundLabel,type HeatBoardEvent} from './heat-board';
import {GROM_FIELD,SURFERS,surferProfile} from './surf-roster';
import {WILDCARDS} from './tour-career';
import {LOCALS} from './career-ladder';

/** What the heat's score bug shows (heat-bug.ts), apart from the page: who is in each slot, their headshot's crop,
 * the round's name and what second place needs. */
/** A headshot's crop of its portrait sheet (px): x, y, width, height, and the sheet's size. */
export type Crop=readonly [number,number,number,number,number,number];
/** The portraits' heads and shoulders at the blocks' 7:4, each inside its own surfer's part of the sheet. */
export const HEADSHOTS:readonly Crop[]=[[18,90,734,420,1536,1024],[782,110,736,420,1536,1024],[5,25,490,280,1536,1024],[519,15,490,280,1536,1024],
 [1029,8,490,280,1536,1024],[9,527,490,280,1536,1024],[509,522,490,280,1536,1024],[1039,537,490,280,1536,1024]];
/** A portrait of its own (the secret surfers'): the head of a square. */
const OWN_PORTRAIT:Crop=[11,30,490,280,512,512];
export interface BugSide {name:string;abbr:string;flag?:string;accent:string;portrait?:{url:string;crop:Crop};initials:string}
/** Who's in a heat's slot: a pro with their headshot, a grom, or a career local (initials, no art yet; their break's flag). */
export function bugSide(heat:Pick<HeatState,'field'|'npc'>,e:Pick<HeatStanding,'surferId'|'name'|'computer'>&{id?:string}):BugSide{
 const last=(name:string)=>name.trim().split(/\s+/).at(-1)??name,abbr=(name:string)=>last(name).replace(/[^A-Za-z]/g,'').slice(0,3).toUpperCase();
 const initials=(name:string)=>name.trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
 // (An event's wildcard, tour-career.ts WILDCARDS: his own name and flag, initials for a face.)
 if(heat.npc&&heat.npc.entrant===e.id){const name=heat.npc.name;return {name,abbr:abbr(name),flag:WILDCARDS.find(w=>w.name===name)?.flag,accent:'#ffe45c',initials:initials(name)};}
 if(heat.field==='groms'&&e.computer){const g=GROM_FIELD[e.surferId];return {name:g.name,abbr:abbr(g.name),flag:g.flag,accent:'#ffe45c',initials:g.initials};}
 const p=surferProfile(e.surferId);
 if(e.computer&&p.name!==e.name)return {name:e.name,abbr:abbr(e.name),flag:Object.values(LOCALS).find(l=>l?.name===e.name)?.flag,accent:'#ffe45c',initials:initials(e.name)};
 const index=SURFERS.findIndex(s=>s.id===p.id);
 return {name:p.name,abbr:abbr(p.name),flag:p.flag,accent:p.accent,initials:initials(p.name),portrait:{url:p.portrait,crop:HEADSHOTS[index]??OWN_PORTRAIT}};
}
/** A block's background showing `crop` of the sheet, filling it (the block is the crop's shape). */
export function headshotStyle(url:string,[x,y,w,h,W,H]:Crop){
 return {backgroundImage:`url("${url}")`,backgroundSize:`${(W/w*100).toFixed(3)}% auto`,backgroundPosition:`${(x/(W-w)*100).toFixed(3)}% ${(y/(H-h)*100).toFixed(3)}%`};
}
/** The heat's name on the bug: QF1, SF2, FINAL, RD1; a career session's own (RIPPER FINAL, GOAL TAPE). */
export function bugRound(event:HeatBoardEvent):[string,string]{
 if(event.labels)return [event.labels[0],event.labels[1]];
 const [a,b]=heatRoundLabel(event);
 return a==='FINAL'?['','FINAL']:a==='R1'?['ROUND','RD1']:['',`${a}${b.replace(/^H/,'')}`];
}
/** What second place needs for first, as the bug writes it. */
export function bugNeeds(heat:HeatState):{who:string;value:string}|undefined{
 const snapshot=heatStandings(heat);if(snapshot.standings.length<2)return;
 const second=snapshot.standings[1],chase=scoreNeededToLead(snapshot,second.id),who=bugSide(heat,second).abbr;
 const value={unscored:'—',leading:'—','one-wave':chase.score?.toFixed(2)??'—','two-waves':'COMBO','perfect-tie':'20.00',tied:'TIED'}[chase.kind];
 return {who,value};
}
