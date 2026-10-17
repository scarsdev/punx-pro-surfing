import {SECRET_SURFERS,isSecretSurferId,readSecretRider,readSelectedSurfer,type RiderId,type SecretSurferId} from './surf-roster';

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
];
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
export interface Unlocks {secretSurfers:SecretSurferId[]}
export function readUnlocks(storage?:Pick<Storage,'getItem'>):Unlocks{
 try{
  const raw=JSON.parse(storage?.getItem(UNLOCKS_KEY)??'{}') as Partial<Unlocks>;
  return {secretSurfers:[...new Set(Array.isArray(raw?.secretSurfers)?raw.secretSurfers.filter(isSecretSurferId):[])]};
 }catch{return {secretSurfers:[]};}
}
export const isUnlocked=(id:SecretSurferId,storage?:Pick<Storage,'getItem'>)=>readUnlocks(storage).secretSurfers.includes(id);
/** A cheat's unlock: true the first time. */
export function unlockCheat(cheat:CheatCode,storage?:Pick<Storage,'getItem'|'setItem'>){
 if(!cheat.surfer)return false;
 const unlocks=readUnlocks(storage);if(unlocks.secretSurfers.includes(cheat.surfer))return false;
 unlocks.secretSurfers.push(cheat.surfer);
 try{storage?.setItem(UNLOCKS_KEY,JSON.stringify(unlocks));}catch{}
 return true;
}
/** Free Surf's rider: a secret surfer picked and unlocked, else the tour's pick. */
export function readSelectedRider(storage?:Pick<Storage,'getItem'>):RiderId{
 const secret=readSecretRider(storage);
 return secret&&isUnlocked(secret,storage)?secret:readSelectedSurfer();
}
export const secretSurferProfile=(id:SecretSurferId)=>SECRET_SURFERS.find(s=>s.id===id)!;
