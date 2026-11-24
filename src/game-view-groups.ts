/** The pause menu's Game View picker (the user, Oct 28 2026: "we need a more intuitive way to see all the camera views
 * rather than just cycling through them all one by one"): every view the ‹ › cycler offers, at once, in families, each
 * with a short name and a line on where it films from. A view no family lists still shows, under Other. */
export interface GameViewOption {value:string;label:string}
export interface GameViewInfo {name:string;line:string}
export interface GameViewGroup {id:string;label:string;views:readonly string[]}
export const GAME_VIEW_GROUPS:readonly GameViewGroup[]=[
 {id:'directed',label:'Directed',views:['broadcast','surf']},
 {id:'eyes',label:'Surfer’s Eyes',views:['pov','pov-wide']},
 {id:'follow',label:'Follow',views:['skate-cam','follow-close','follow-medium','line-follow','lip-follow']},
 {id:'water',label:'On The Water',views:['jetski','shoulder-jetski','set-jetski','jetski-filmer','jetski-angled','trick-cam','paddle-out']},
 {id:'drone',label:'Drones',views:['drone','drone-follow','drone-close','drone-angled','barrel-drone','shore-drone']},
 {id:'beach',label:'From The Beach',views:['beach-follow','beach-filmer','beach-zoom','judges-tower','carpark']},
];
/** The picker's two columns of names, the families stacked so they come out even. */
export const GAME_VIEW_COLUMNS:readonly (readonly string[])[]=[['directed','follow','water'],['eyes','drone','beach']];
export const GAME_VIEW_INFO:Readonly<Record<string,GameViewInfo>>={
 broadcast:{name:'Broadcast',line:'A TV director picks the shots'},
 surf:{name:'Automatic',line:'Frames each turn for you'},
 pov:{name:'Surfer’s Eyes',line:'Your eyes, the board underfoot'},
 'pov-wide':{name:'Wide Tube Lens',line:'Your eyes, wide open in the tube'},
 'skate-cam':{name:'Skate Cam',line:'Locked in behind you, holds through spins'},
 'follow-close':{name:'Close Follow',line:'Tight in behind you'},
 'follow-medium':{name:'Medium Follow',line:'Further back, more of the wave'},
 'line-follow':{name:'Down The Line',line:'See the sections coming'},
 'lip-follow':{name:'Lip Follow',line:'Behind you, eyes on the lip'},
 jetski:{name:'Jetski',line:'Out in the channel, filming the tube'},
 'shoulder-jetski':{name:'Shoulder Jetski',line:'On the shoulder, beach behind'},
 'set-jetski':{name:'Jetski Ahead',line:'On the next wave in, zoomed'},
 'jetski-filmer':{name:'Jetski Filmer',line:'Front-on from the flats'},
 'jetski-angled':{name:'Jetski Angled',line:'The beach filmer’s angle, on a ski'},
 'trick-cam':{name:'Extreme Trick Cam',line:'Crash zoom and slow-mo on every trick'},
 'paddle-out':{name:'Paddling Out',line:'Low on the water, from the shoulder'},
 drone:{name:'FPV Drone',line:'Flies round you, always the best angle'},
 'drone-follow':{name:'Drone Follow',line:'High above and behind you'},
 'drone-close':{name:'Close Drone',line:'Just above and behind you'},
 'drone-angled':{name:'Drone Angled',line:'High down the line, looking back'},
 'barrel-drone':{name:'Barrel Drone',line:'Face-on, flies into the tube'},
 'shore-drone':{name:'Shoreline Drone',line:'Low and side-on from the inside'},
 'beach-follow':{name:'From The Beach',line:'Wide from the sand'},
 'beach-filmer':{name:'Beach Filmer',line:'Long zoom lens, the coast looming'},
 'beach-zoom':{name:'Beach Zoom',line:'Tight long lens, right on you'},
 'judges-tower':{name:'Judges’ Tower',line:'Up the scaffold, the whole lineup'},
 carpark:{name:'Carpark',line:'Telephoto from up on the land'},
};
/** A view's name and line: its own, or read off the cycler's label ("Name · line"). */
export function gameViewInfo(option:GameViewOption):GameViewInfo{
 const own=GAME_VIEW_INFO[option.value];if(own)return own;
 const [name,...rest]=option.label.split(' · ');return {name,line:rest.join(' · ')};
}
/** The cycler's options in families, in the families' order; each option once; families with none left out. */
export function groupGameViews(options:readonly GameViewOption[]){
 const byValue=new Map(options.map(o=>[o.value,o])),placed=new Set<string>();
 const groups=GAME_VIEW_GROUPS.map(g=>({id:g.id,label:g.label,views:g.views.flatMap(v=>{const o=byValue.get(v);if(!o||placed.has(v))return [];placed.add(v);return [{...o,...gameViewInfo(o)}];})}));
 const other=options.filter((o,i)=>!placed.has(o.value)&&options.findIndex(p=>p.value===o.value)===i).map(o=>({...o,...gameViewInfo(o)}));
 if(other.length)groups.push({id:'other',label:'Other',views:other});
 return groups.filter(g=>g.views.length);
}
export type GameViewGroups=ReturnType<typeof groupGameViews>;
