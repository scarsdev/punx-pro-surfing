import type {SurferStance} from './surfer-stance';

/** Portrait/competition identity. Tuning remains shared until rider-specific mechanics are authored. */
export const SURFER_IDS=['kelly-slater','tom-curren','gabriel-medina','barron-mamiya','ethan-ewing','dane-henry','bobby-martinez','harry-bryant'] as const;
export type SurferId=typeof SURFER_IDS[number];
export const GOOFY_SURFER_IDS:ReadonlySet<SurferId>=new Set(['gabriel-medina','bobby-martinez','harry-bryant']);
export const SURFER_STATS=['Style','Control','Speed','Power','Barrel','Air','Big Waves','Agility','Psyche','Edge'] as const;
export type SurferStats=readonly [number,number,number,number,number,number,number,number,number,number];
export interface SurferProfile {subtitle:string;stats:SurferStats;stance:SurferStance;id:SurferId;first:string;last:string;name:string;country:string;flag:string;accent:string;portrait:string;size:string;position:string;aspect:number;facesRight:boolean}
const original='/assets/versus/slater-curren.png',newcomers='/assets/versus/surfer-roster.png';
// Display names. The ids above stay as they were: saves, audio assignments
// and assets are keyed by them.
const people=[
 ['Jimmy','Slade','United States','us','#72ede2'],['Randy','Bines','United States','us','#ff9970'],
 ['Rabby','Mendia','Brazil','br','#86e6ad'],['BJ','Tamiya','Hawaii','haw','#ffc471'],
 ['Eton','Yewling','Australia','au','#81baf4'],['Hane','Denry','Australia','au','#ff9073'],
 ['Mobby','Bartinez','United States','us','#82dddb'],['Barry','Hyrant','Australia','au','#d7a2ed'],
];
/** The names heats were saved under before the roster was renamed (Oct 2026), slot for slot. */
const FORMER_NAMES=['Kelly Slater','A I','Gabriel Medina','Barron Mamiya','Ethan Ewing','Dane Henry','Bobby Martinez','Harry Bryant'];
// Initial arcade profile ratings, out of five. Display only; these are game
// design choices, not measured athlete statistics or hidden physics modifiers.
const stats:SurferStats[]=[[5,5,4,4,5,4,5,4,5,5],[5,5,4,5,4,2,4,4,4,5],[4,4,5,4,5,5,4,5,5,5],[3,4,5,4,5,5,5,5,4,4],[5,5,4,5,4,3,4,4,4,4],[4,4,5,4,3,5,3,5,4,4],[5,5,4,4,4,3,4,4,4,5],[5,3,4,4,5,4,4,4,5,5]];
const subtitles=["The GOAT · 11x World Champ","Everyone’s favourite surfer","The best goofy ever!?","Barrel wizard and can punt.","Powerhouse from Downunder.","Pro Junior World Champ","Most underrated Goofy ever","Raw, Rough and Rips."];
export const SURFERS:readonly SurferProfile[]=people.map(([first,last,country,flag,accent],index)=>({
 id:SURFER_IDS[index],subtitle:subtitles[index],stats:stats[index],stance:GOOFY_SURFER_IDS.has(SURFER_IDS[index])?'goofy':'natural',first,last,name:`${first} ${last}`,country,flag,accent,
 portrait:index<2?original:newcomers,size:index<2?'200% 100%':'300% 200%',
 position:index<2?`${index*100}% 0%`:`${((index-2)%3)*50}% ${Math.floor((index-2)/3)*100}%`,
 aspect:index<2?.75:1,facesRight:index!==1,
}));
/** The GROM COMP's field (career-ladder.ts, the 'grom' circuit): local groms in the roster's eight slots, so the draw
 * and its heats keep their surfer ids (user, Oct 2026: "make the GROM COMP rivals groms not pros"). Fictional; the
 * player stays himself. No portrait art yet: the versus intro shows a grom's initials (heat-versus.ts). */
export interface GromProfile {name:string;country:string;flag:string;initials:string}
/** A grom's size against the roster's grown surfers (user, Oct 2026: "grom sized versions of our 8 surfers at like 70%
 * scaled size"): the player in the GROM tier and the GROM COMP's rivals, drawn at this scale (surfer-lab.ts bodyScale). */
export const GROM_SCALE=.7;
const groms:readonly [string,string,string,string][]=[['Koa','Akana','Hawaii','haw'],['Jett','Lowry','Australia','au'],['Caio','Ribeiro','Brazil','br'],['Wayan','Putra','Indonesia','id'],
 ['Bodhi','Kerr','Australia','au'],['Rio','Tanaka','Japan','jp'],['Mateo','Cruz','United States','us'],['Leo','Duval','France','fr']];
export const GROM_FIELD:Readonly<Record<SurferId,GromProfile>>=Object.fromEntries(SURFER_IDS.map((id,i)=>{const [first,last,country,flag]=groms[i];return [id,{name:`${first} ${last}`,country,flag,initials:first[0]+last[0]}];})) as Record<SurferId,GromProfile>;
export function isSurferId(value:unknown):value is SurferId{return typeof value==='string'&&(SURFER_IDS as readonly string[]).includes(value);}
export function surferProfile(id:unknown):SurferProfile{return SURFERS.find(s=>s.id===id)??SURFERS[0];}
export function surferForName(name:string):SurferProfile|undefined{return SURFERS.find((s,i)=>s.name===name||FORMER_NAMES[i]===name);}
export function heatRivals(player:SurferId,count:number){return SURFERS.filter(s=>s.id!==player).slice(0,count);}
export const SELECTED_SURFER_KEY='breakwater-selected-surfer';
export function readSelectedSurfer():SurferId{try{const value=localStorage.getItem(SELECTED_SURFER_KEY);return isSurferId(value)?value:SURFER_IDS[0];}catch{return SURFER_IDS[0];}}
export function saveSelectedSurfer(id:SurferId){try{localStorage.setItem(SELECTED_SURFER_KEY,id);}catch{}}
