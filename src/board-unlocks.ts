import {eventPlacings,heatWinner,readCareer,type CareerCircuit,type CareerStorage} from './tour-career';
import {SURFER_IDS} from './surf-roster';
import {QUIVER_ORDER,isBoardId,type BoardId} from './surf-quiver';

/**
 * Which boards a player has (user, Oct 2026: "lets have longboard, gun, step-up and fish as unlocks only. Obv as dev
 * testting i need access to all for testing"). The shortboard from the start; the others earned on the World Tour and the
 * Challenger circuit (tour-career.ts, any surfer's career), and kept once earned (a new season's career can't take them
 * back). A dev build (the Vite dev server) has them all; ?boards=locked there shows the locks as a player sees them.
 */
export interface BoardProgress {heatWins:number;challengerPodium:boolean;challengerWin:boolean;tourWin:boolean}
export const BOARD_UNLOCKS:Readonly<Record<BoardId,{how:string;open:(p:BoardProgress)=>boolean}>>={
 shortboard:{how:'',open:()=>true},
 fish:{how:'WIN YOUR FIRST HEAT',open:p=>p.heatWins>=1},
 stepup:{how:'FINISH TOP 3 IN A CHALLENGER EVENT',open:p=>p.challengerPodium},
 gun:{how:'WIN A CHALLENGER EVENT',open:p=>p.challengerWin},
 longboard:{how:'WIN A WORLD TOUR EVENT',open:p=>p.tourWin},
};
export const BOARD_UNLOCKS_KEY='breakwater-board-unlocks-v1';
const NONE:BoardProgress={heatWins:0,challengerPodium:false,challengerWin:false,tourWin:false};
/** The player's results across every surfer's World Tour and Challenger careers. */
export function readBoardProgress(storage?:CareerStorage):BoardProgress{
 if(!storage)return NONE;
 const p={...NONE};
 for(const id of SURFER_IDS)for(const circuit of ['tour','challenger'] as CareerCircuit[]){
  const {career,status}=readCareer(storage,id,circuit);if(status!=='ready')continue;
  p.heatWins+=career.heats.filter(h=>heatWinner(h)===id).length;
  for(const e of career.events){
   const place=eventPlacings(e)[id];if(!place)continue;
   if(circuit==='challenger'){if(place<=3)p.challengerPodium=true;if(place===1)p.challengerWin=true;}
   else if(place===1)p.tourWin=true;
  }
 }
 return p;
}
/** Whether this is a dev build with its boards open (a player's locks with ?boards=locked). */
export function boardsDevOpen(query?:URLSearchParams){
 const dev=(import.meta as unknown as {env?:{DEV?:boolean}}).env?.DEV===true;
 return dev&&query?.get('boards')!=='locked';
}
/** The boards the player has: the shortboard, any earned now or before (saved), or all in a dev build. */
export function unlockedBoards(storage?:Pick<Storage,'getItem'|'setItem'>,devOpen=false):ReadonlySet<BoardId>{
 if(devOpen)return new Set(QUIVER_ORDER);
 const progress=readBoardProgress(storage);
 let saved:BoardId[]=[];try{const raw=JSON.parse(storage?.getItem(BOARD_UNLOCKS_KEY)??'[]');if(Array.isArray(raw))saved=raw.filter(isBoardId);}catch{/* none saved */}
 const open=new Set<BoardId>(['shortboard',...saved,...QUIVER_ORDER.filter(id=>BOARD_UNLOCKS[id].open(progress))]);
 // (Newly earned: kept from now on.)
 if(open.size!==new Set(saved).size){try{storage?.setItem(BOARD_UNLOCKS_KEY,JSON.stringify([...open]));}catch{/* kept for this visit */}}
 return open;
}
