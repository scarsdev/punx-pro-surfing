import type {SurferStance} from './surfer-stance';

/** Portrait/competition identity. Tuning remains shared until rider-specific mechanics are authored. */
export const SURFER_IDS=['cletus-rawlins','spike-dooley','tico-navalha','makoa-grimes','dazza-muldoon','gaz-feral','earl-tibbs','bluey-finnegan'] as const;
export type SurferId=typeof SURFER_IDS[number];
export const GOOFY_SURFER_IDS:ReadonlySet<SurferId>=new Set(['tico-navalha','earl-tibbs','bluey-finnegan']);
export const SURFER_STATS=['Style','Control','Speed','Power','Barrel','Air','Big Waves','Agility','Psyche','Edge'] as const;
export type SurferStats=readonly [number,number,number,number,number,number,number,number,number,number];
export interface SurferProfile {subtitle:string;stats:SurferStats;stance:SurferStance;id:SurferId;first:string;last:string;name:string;country:string;flag:string;accent:string;portrait:string;size:string;position:string;aspect:number;facesRight:boolean}
// (Portraits rendered from the game's own characters, 24 Nov 2026, in the old sheets' layout: nobody's likeness.)
const original='/assets/versus/punx-duo.png',newcomers='/assets/versus/punx-roster.png';
// Display names. (The ids above were renamed with them, Nov 2026: saves and audio assignments made under the old
// ids are carried over by formerSurferId, below.)
const people=[
 // (User, 24 Nov 2026: the game is PUNX and uses nobody's likeness. Original characters, punk and hillbilly; their
 // looks: surfer-looks.ts. No name, bio or rating here is any real surfer's.)
 ['Cletus','Rawlins','United States','us','#72ede2'],['Spike','Dooley','United States','us','#ff9970'],
 ['Tico','Navalha','Brazil','br','#86e6ad'],['Makoa','Grimes','Hawaii','haw','#ffc471'],
 ['Dazza','Muldoon','Australia','au','#81baf4'],['Gaz','Feral','Australia','au','#ff9073'],
 ['Earl','Tibbs','United States','us','#82dddb'],['Bluey','Finnegan','Australia','au','#d7a2ed'],
];
/** A short hash of a name or id (FNV-1a). The roster's earlier names and ids are kept only as these, slot for slot,
 * so what was saved under them still finds its surfer and nobody's name stays in the game. */
const nameHash=(text:string)=>{let h=2166136261;for(const byte of new TextEncoder().encode(text)){h^=byte;h=Math.imul(h,16777619);}return h>>>0;};
/** The names heats were saved under before the roster was renamed (Oct 2026, then Nov 2026). */
const FORMER_NAMES:readonly (readonly number[])[]=[[3213851065, 1533882807, 3120087519, 25354385, 57736431, 2942427749, 2486692291, 351777931],[2702872164, 515886720, 170887819, 390784336, 390133522, 1914012085, 543824979, 1610463989]];
/** A camera view named after a surfer until Nov 2026 (game-camera.ts 'lip-follow'), by hash too. */
const FORMER_TERMS:ReadonlyMap<number,string>=new Map([[1938289958,'lip-follow']]);
/** The ids the eight had before Nov 2026. */
const FORMER_IDS:readonly number[]=[1696166730, 2467631701, 2425183160, 4227390158, 1078242666, 792732176, 910863948, 147512664];
// Initial arcade profile ratings, out of five. Display only; these are game
// design choices, not measured athlete statistics or hidden physics modifiers.
const stats:SurferStats[]=[[5,5,4,4,5,4,5,4,5,5],[5,5,4,5,4,2,4,4,4,5],[4,4,5,4,5,5,4,5,5,5],[3,4,5,4,5,5,5,5,4,4],[5,5,4,5,4,3,4,4,4,4],[4,4,5,4,3,5,3,5,4,4],[5,5,4,4,4,3,4,4,4,5],[5,3,4,4,5,4,4,4,5,5]];
const subtitles=["Bayou-raised. Mullet-certified.","Loud hair. Louder turns.","Rat tail. Razor rail.","Spikes up. Lips get smashed.","Sunburnt, singleted, unstoppable.","Two mohawks. Zero brakes.","Fixes his boards with duct tape.","The ginger menace of the points."];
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
/** The surfer an id from before the rename belongs to now (none: not one of them). */
export function formerSurferId(value:string):SurferId|undefined{const i=FORMER_IDS.indexOf(nameHash(value));return i<0?undefined:SURFER_IDS[i];}
/** Carry what a browser saved under the old ids over to the new ones, once: the chosen surfer, each surfer's career,
 * stat points, followers, tapes, and a saved camera view that was named after one. Keys and values both; nothing already saved under a new id is overwritten. */
export const SURFER_ID_MIGRATION_KEY='punx-surfer-ids-v3';
export function migrateSurferIds(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>){
 if(storage.getItem(SURFER_ID_MIGRATION_KEY))return 0;
 const renamed=(text:string)=>text.replace(/[a-z]+-[a-z]+/g,word=>formerSurferId(word)??FORMER_TERMS.get(nameHash(word))??word),keys:string[]=[];
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key!==null)keys.push(key);}
 let moved=0;
 for(const key of keys){
  const value=storage.getItem(key);if(value===null)continue;
  const nextKey=renamed(key),nextValue=renamed(value);if(nextKey===key&&nextValue===value)continue;
  if(nextKey!==key){if(storage.getItem(nextKey)===null)storage.setItem(nextKey,nextValue);storage.removeItem(key);}else storage.setItem(key,nextValue);
  moved++;
 }
 storage.setItem(SURFER_ID_MIGRATION_KEY,'1');
 return moved;
}
try{if(typeof localStorage!=='undefined')migrateSurferIds(localStorage);}catch{/* Saves stay as they are where storage is unavailable. */}
export function surferProfile(id:unknown):SurferProfile{return SURFERS.find(s=>s.id===id)??SURFERS[0];}
export function surferForName(name:string):SurferProfile|undefined{return SURFERS.find((s,i)=>s.name===name||FORMER_NAMES.some(names=>names[i]===nameHash(name)));}
export function heatRivals(player:SurferId,count:number){return SURFERS.filter(s=>s.id!==player).slice(0,count);}
export const SELECTED_SURFER_KEY='breakwater-selected-surfer';
export function readSelectedSurfer():SurferId{try{const value=localStorage.getItem(SELECTED_SURFER_KEY);return isSurferId(value)?value:SURFER_IDS[0];}catch{return SURFER_IDS[0];}}
export function saveSelectedSurfer(id:SurferId){try{localStorage.setItem(SELECTED_SURFER_KEY,id);}catch{}}

/**
 * Secret surfers (the user's v1 scope: "Secret surfers: unlockable"). Not on the tour: World Tour's field and every
 * heat stay the eight above (SURFER_IDS). Each is unlocked by a cheat code (secret-surfers.ts; in a dev build the ones
 * still being made are open: DEV_UNLOCK there), then picked on the Select Surfer screen's "?" places, in this order, and
 * ridden in Free Surf (and its 2-minute runs). Ridden on their own rigged models (`nativeModel`: Tripo's UE5 Mannequin
 * or Mixamo rig, surf-native-retarget.ts), the game's body driving them unseen.
 */
export const SECRET_SURFER_IDS=['fantasy-queen','jackal-princess','crimson-knight','cyber-monk','lizard-king','varkor-bloomdaw','akane-shiro'] as const;
export type SecretSurferId=typeof SECRET_SURFER_IDS[number];
/** Anyone who can ride: the tour's eight or a secret surfer. */
export type RiderId=SurferId|SecretSurferId;
export interface RiderProfile extends Omit<SurferProfile,'id'> {id:RiderId;secret?:true;
 /** The katakana under her name. */kana?:string;
 /** Her own model in the select screen's preview (static), and rigged for riding (Tripo's humanoid rig). */model?:string;nativeModel?:string;
 /** Her portrait cut out (white on clear, framed as the portrait): the select screen's dark silhouette until she's unlocked. */silhouette?:string}
/** A secret surfer made from one rigged model (no static figure): it stands on the select screen's turntable and rides,
 * following the game's body (surf-native-retarget.ts); portrait and cut-out rendered from it, in place of its id. */
const rigged=(id:SecretSurferId,first:string,last:string,accent:string,subtitle:string,kana:string,stats:SurferStats,stance:SurferStance):RiderProfile=>({
 id,secret:true,first,last,name:`${first} ${last}`,country:'Secret surfer',flag:'',accent,subtitle,kana,stats,stance,
 portrait:`/assets/versus/${id}.png`,silhouette:`/assets/versus/${id}-silhouette.png`,size:'cover',position:'50% 18%',aspect:1,facesRight:true,
 nativeModel:`/assets/surfers/${id}.glb`,
});
export const SECRET_SURFERS:readonly RiderProfile[]=[{
 id:'fantasy-queen',secret:true,first:'Fantasy',last:'Queen',name:'Fantasy Queen',country:'Secret surfer',flag:'',accent:'#c9a7ff',
 subtitle:'Rules every wave she rides.',kana:'ファンタジー・クイーン',stats:[5,4,4,5,4,5,5,4,5,5],stance:'natural',
 portrait:'/assets/versus/fantasy-queen.png',silhouette:'/assets/versus/fantasy-queen-silhouette.png',size:'cover',position:'50% 18%',aspect:1,facesRight:true,
 model:'/assets/surfers/fantasy-queen.glb',nativeModel:'/assets/surfers/fantasy-queen-rigged.glb',
},
 // The user's five Tripo rigs (Oct 25 2026: four UE5 Mannequin, the Lizard King Mixamo).
 rigged('jackal-princess','Jackal','Princess','#e9c46a','Guards the gates of the lineup.','ジャッカル・プリンセス',[4,4,5,3,4,5,3,5,5,4],'natural'),
 rigged('crimson-knight','Crimson','Knight','#e0474c','Sworn never to pull back.','クリムゾン・ナイト',[3,5,3,5,4,2,5,3,5,5],'goofy'),
 rigged('cyber-monk','Cyber','Monk','#ff9a4d','Inner peace. Titanium arms.','サイバー・モンク',[5,5,4,4,4,4,4,4,5,4],'natural'),
 rigged('lizard-king','Lizard','King','#a3c96b','Cold-blooded in the barrel.','リザード・キング',[4,3,5,4,5,4,4,5,4,4],'goofy'),
 rigged('varkor-bloomdaw','Varkor','Bloomdaw','#c7826b','Claws first. Questions later.','ヴァーコー・ブルームドー',[3,3,4,5,4,3,5,3,5,5],'natural'),
 // (Oct 26 2026: the user's anime girl, UE5 Mannequin.)
 rigged('akane-shiro','Akane','Shiro','#ff7a8a','Red hair, white water.','アカネ・シロ',[5,4,4,3,4,5,3,5,4,4],'goofy'),
];
export const isSecretSurferId=(value:unknown):value is SecretSurferId=>typeof value==='string'&&(SECRET_SURFER_IDS as readonly string[]).includes(value);
export const isRiderId=(value:unknown):value is RiderId=>isSurferId(value)||isSecretSurferId(value);
/** A rider's profile: a secret surfer's, or the tour surfer's (the first for anything else). */
export function riderProfile(id:unknown):RiderProfile{return SECRET_SURFERS.find(s=>s.id===id)??surferProfile(id);}
/** A secret surfer picked to ride (Free Surf only; the tour's own pick, SELECTED_SURFER_KEY, stays one of the eight). */
export const SECRET_RIDER_KEY='breakwater-secret-rider';
export function readSecretRider(storage?:Pick<Storage,'getItem'>):SecretSurferId|undefined{try{const v=storage?.getItem(SECRET_RIDER_KEY);return isSecretSurferId(v)?v:undefined;}catch{return undefined;}}
/** Picked on the Select Surfer screen: a secret surfer is kept apart from the tour's pick; one of the eight clears it. */
export function saveSelectedRider(id:RiderId,storage?:Pick<Storage,'setItem'|'removeItem'>){
 try{if(isSecretSurferId(id))storage?.setItem(SECRET_RIDER_KEY,id);else{storage?.removeItem(SECRET_RIDER_KEY);saveSelectedSurfer(id);}}catch{}
}
