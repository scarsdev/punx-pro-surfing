import {QUIVER_ORDER,type BoardId} from './surf-quiver';
import {boardItem,grantEarned,ownedBoards} from './ownership';

/**
 * Which boards a player has (user, Oct 2026: "lets have longboard, gun, step-up and fish as unlocks only. Obv as dev
 * testting i need access to all for testing", then "lets define unlocks later"). The shortboard from the start; the
 * others are unlocks, how they are earned still to be decided: once earned they are kept here (BOARD_UNLOCKS_KEY), and
 * until then a player sees them locked. A dev build (the Vite dev server) has them all; ?boards=locked there shows the
 * locks as a player sees them.
 */
export const BOARD_UNLOCKS_KEY='breakwater-board-unlocks-v1';
/** The boards earned rather than had from the start. */
export const UNLOCK_BOARDS:readonly BoardId[]=QUIVER_ORDER.filter(id=>id!=='shortboard');
/** Whether this is a dev build with its boards open (a player's locks with ?boards=locked). */
export function boardsDevOpen(query?:URLSearchParams){
 const dev=(import.meta as unknown as {env?:{DEV?:boolean}}).env?.DEV===true;
 return dev&&query?.get('boards')!=='locked';
}
/** The boards the player has: the shortboard and any earned, bought or kept (ownership.ts, where every lock is decided;
 * a board saved under BOARD_UNLOCKS_KEY before then is kept), or all in a dev build. */
export function unlockedBoards(storage?:Pick<Storage,'getItem'>,devOpen=false):ReadonlySet<BoardId>{
 if(devOpen)return new Set(QUIVER_ORDER);
 return ownedBoards(storage);
}
/** Earn a board: kept from now on (a tier's board, handed over as its gate is won). */
export function unlockBoard(storage:Pick<Storage,'getItem'|'setItem'>|undefined,id:BoardId){
 grantEarned(storage,boardItem(id));
}
