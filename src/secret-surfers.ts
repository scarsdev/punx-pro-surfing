import {SECRET_SURFERS,isSecretSurferId,readSecretRider,readSelectedSurfer,type RiderId,type SecretSurferId} from './surf-roster';
import {ownedSurfers,readOverride} from './ownership';
import {PAID_CHEATS_KEY,paidPreview} from './paid-preview';

/**
 * Cheat codes and what they unlock (the user's v1 scope: "Secret surfers: unlockable" and "Cheats"; the user, Oct 16
 * 2026: the Fantasy Queen is a secret surfer, unlocked "by a cheat code"). THPS-style: entered on the pause menu as a
 * button sequence of the d-pad and the shoulder buttons, which never press a menu item (the arrows only move the
 * highlight). Keyboard: the arrows, L for L1, R for R1. Unlocks are kept in the browser for good.
 */
export type CheatInput='up'|'down'|'left'|'right'|'l1'|'r1';
export interface CheatCode {readonly id:string;readonly name:string;readonly code:readonly CheatInput[];
 /** The secret surfer it unlocks. */readonly surfer?:SecretSurferId}
export const CHEAT_CODES:readonly CheatCode[]=[
 {id:'fantasy-queen',name:'SECRET SURFER · FANTASY QUEEN',code:['up','up','down','down','left','right','left','right','l1','r1'],surfer:'fantasy-queen'},
 {id:'jackal-princess',name:'SECRET SURFER · JACKAL PRINCESS',code:['left','right','left','right','up','down','up','down','l1','r1'],surfer:'jackal-princess'},
 {id:'crimson-knight',name:'SECRET SURFER · CRIMSON KNIGHT',code:['up','up','up','down','down','down','l1','l1','r1','r1'],surfer:'crimson-knight'},
 {id:'cyber-monk',name:'SECRET SURFER · CYBER MONK',code:['l1','r1','l1','r1','up','right','down','left','up','up'],surfer:'cyber-monk'},
 {id:'lizard-king',name:'SECRET SURFER · LIZARD KING',code:['down','down','left','left','right','right','up','up','r1','l1'],surfer:'lizard-king'},
 {id:'varkor-bloomdaw',name:'SECRET SURFER · VARKOR BLOOMDAW',code:['r1','l1','r1','l1','down','up','down','up','left','right'],surfer:'varkor-bloomdaw'},
 {id:'akane-shiro',name:'SECRET SURFER · AKANE SHIRO',code:['up','down','up','down','left','left','right','right','r1','r1'],surfer:'akane-shiro'},
];
/**
 * DEV UNLOCK: the one switch for the secret surfers still being made (user, Oct 25 2026: "keep them unlocked for me to
 * test during game development and we can lock them before release"). In a dev build (`npm run dev`) the surfers listed
 * here are open to pick without their cheat codes; nothing is saved, so their codes still unlock them for good. A
 * production build (`npm run build`, the friends site) never opens them: there they are locked until their code is
 * keyed in. To lock them in dev as well, set DEV_UNLOCK to false (or take a surfer off the list).
 */
export const DEV_UNLOCK:boolean=import.meta.env?.DEV===true;
export const DEV_UNLOCKED_SURFERS:readonly SecretSurferId[]=['jackal-princess','crimson-knight','cyber-monk','lizard-king','varkor-bloomdaw','akane-shiro'];
export const CHEAT_GLYPH:Readonly<Record<CheatInput,string>>={up:'↑',down:'↓',left:'←',right:'→',l1:'L1',r1:'R1'};
const longest=Math.max(...CHEAT_CODES.map(c=>c.code.length));

/** The last few presses; a code fires when they end with it, and the record starts again. */
export function createCheatEntry(codes:readonly CheatCode[]=CHEAT_CODES){
 let presses:CheatInput[]=[];
 return {
  press(input:CheatInput):CheatCode|undefined{
   presses.push(input);if(presses.length>longest)presses.shift();
   const hit=codes.find(c=>c.code.length<=presses.length&&c.code.every((k,i)=>presses[presses.length-c.code.length+i]===k));
   if(hit)presses=[];
   return hit;
  },
  get presses():readonly CheatInput[]{return presses;},
  reset(){presses=[];},
 };
}
/** A key on the keyboard as a cheat input. */
export function keyCheatInput(code:string):CheatInput|undefined{
 return ({ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyL:'l1',KeyR:'r1'} as Record<string,CheatInput|undefined>)[code];
}
/** A standard gamepad's newly pressed cheat inputs this frame (d-pad 12-15, L1 4, R1 5). */
export function createPadCheatReader(){
 const BUTTONS:readonly [number,CheatInput][]=[[12,'up'],[13,'down'],[14,'left'],[15,'right'],[4,'l1'],[5,'r1']];
 let held=new Set<number>(),armed=false;
 return {
  read(pad:{buttons:readonly {pressed:boolean}[]}|undefined):CheatInput[]{
   if(!pad){held=new Set();armed=false;return [];}
   const now=new Set(BUTTONS.filter(([b])=>pad.buttons[b]?.pressed).map(([b])=>b));
   // Buttons already down when the pause opened don't count.
   const fresh=armed?BUTTONS.filter(([b])=>now.has(b)&&!held.has(b)).map(([,input])=>input):[];
   held=now;armed=true;return fresh;
  },
  reset(){held=new Set();armed=false;},
 };
}

export const UNLOCKS_KEY='breakwater-unlocks';
/** (Playing as a paid user on the dev server, a new account: its cheats are kept apart from the dev's own.) */
const unlocksKey=()=>paidPreview()?PAID_CHEATS_KEY:UNLOCKS_KEY;
export interface Unlocks {secretSurfers:SecretSurferId[]}
export function readUnlocks(storage?:Pick<Storage,'getItem'>):Unlocks{
 try{
  const raw=JSON.parse(storage?.getItem(unlocksKey())??'{}') as Partial<Unlocks>;
  return {secretSurfers:[...new Set(Array.isArray(raw?.secretSurfers)?raw.secretSurfers.filter(isSecretSurferId):[])]};
 }catch{return {secretSurfers:[]};}
}
/** The secret surfers open to ride: those unlocked by their codes and, with `dev` (DEV_UNLOCK), the ones still being made. */
export function unlockedSecretSurfers(storage?:Pick<Storage,'getItem'>,dev=DEV_UNLOCK):SecretSurferId[]{
 // (Earned or bought as well, ownership.ts: each has its own hard task. A dev build's open ones stay locked in its
 // new-player and earned-only views, ?unlocks=new|earned.)
 const view=readOverride(storage),kept=[...new Set([...readUnlocks(storage).secretSurfers,...[...ownedSurfers(storage)].filter(isSecretSurferId)])];
 return dev&&view!=='new'&&view!=='earned'?[...new Set([...kept,...DEV_UNLOCKED_SURFERS])]:kept;
}
export const isUnlocked=(id:SecretSurferId,storage?:Pick<Storage,'getItem'>,dev=DEV_UNLOCK)=>unlockedSecretSurfers(storage,dev).includes(id);
/** A cheat's unlock: true the first time. */
export function unlockCheat(cheat:CheatCode,storage?:Pick<Storage,'getItem'|'setItem'>){
 if(!cheat.surfer)return false;
 const unlocks=readUnlocks(storage);if(unlocks.secretSurfers.includes(cheat.surfer))return false;
 unlocks.secretSurfers.push(cheat.surfer);
 try{storage?.setItem(unlocksKey(),JSON.stringify(unlocks));}catch{}
 return true;
}
/** Free Surf's rider: a secret surfer picked and unlocked, else the tour's pick. */
export function readSelectedRider(storage?:Pick<Storage,'getItem'>,dev=DEV_UNLOCK):RiderId{
 const secret=readSecretRider(storage);
 return secret&&isUnlocked(secret,storage,dev)?secret:readSelectedSurfer();
}
export const secretSurferProfile=(id:SecretSurferId)=>SECRET_SURFERS.find(s=>s.id===id)!;
