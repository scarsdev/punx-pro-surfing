/**
 * Barrel Rockets (the user, Nov 23 2026: "users can earn Barrel Rockets everytime they break a highscore or a something
 * monumental in the game they earn a barrel rocket - user can be extremely deep inside a barrel about to wipeout and they
 * press L1+L2+R1+R2 simultanesouly and they get a rocket propulsion type push through the barrel and get spat out").
 *
 * Earned one at a time, kept between sessions (localStorage), at most `max` in hand; a new player starts with `start`
 * to learn what it is. What earns one (main.ts): a new high score on a wave, a new best two-minute run, a new best Wave
 * of the Day, all five C-O-M-B-O letters on one wave, and a CRAZY!!! stack. Spent in the tube with all four shoulder
 * buttons (keyboard K): surf-barrel.ts fireBarrelRocket drives him out through it, nothing in it able to take him down
 * on the way, and it spits him out. This file is the count only.
 */
export const BARREL_ROCKETS={max:5,start:1,key:'stab-barrel-rockets-v1'} as const;
export type RocketReason='high-score'|'run-best'|'wave-of-the-day'|'combo-letters'|'crazy-stack';
export const ROCKET_REASONS:Readonly<Record<RocketReason,string>>={'high-score':'NEW HIGH SCORE','run-best':'NEW BEST RUN','wave-of-the-day':'WAVE OF THE DAY BEST','combo-letters':'C-O-M-B-O','crazy-stack':'CRAZY!!! STACK'};
type Store=Pick<Storage,'getItem'|'setItem'>;

export function createBarrelRockets(storage?:Store){
 const read=()=>{try{const raw=storage?.getItem(BARREL_ROCKETS.key);if(raw==null)return BARREL_ROCKETS.start;const n=Math.floor(Number(JSON.parse(raw).count));return Number.isFinite(n)?Math.max(0,Math.min(BARREL_ROCKETS.max,n)):BARREL_ROCKETS.start;}catch{return BARREL_ROCKETS.start;}};
 let count=read(),earned=0,used=0;
 const save=()=>{try{storage?.setItem(BARREL_ROCKETS.key,JSON.stringify({count}));}catch{}};
 return {
  get count(){return count;},get earned(){return earned;},get used(){return used;},
  /** One more, unless the hand is full: true when it was added. */
  earn(){if(count>=BARREL_ROCKETS.max)return false;count++;earned++;save();return true;},
  /** One fired: false with none in hand. */
  spend(){if(count<=0)return false;count--;used++;save();return true;},
  set(n:number){count=Math.max(0,Math.min(BARREL_ROCKETS.max,Math.floor(n)||0));save();return count;},
 };
}
export type BarrelRockets=ReturnType<typeof createBarrelRockets>;
