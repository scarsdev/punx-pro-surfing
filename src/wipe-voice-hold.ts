/** The page wipe held for the surfer's own line after a wipeout (the user, Nov 15 2026: "delay the wipe so we can hear
 * the surfers post-wipeout audio response atm it cuts off most times midway through it": the next wave's start stopped
 * it under the wipe). When the wave would end (the wipeout's over, the hold-down's lens has had its moment), a line of
 * his still playing holds it till the line's done, whatever take it is (its real length, its offset too), and `tail` s
 * after; never more than `most` s, so a long or broken clip can't stall the game. With no line playing (none assigned,
 * or it failed) the wave ends as it always has. Once let go it stays let go till the next wave. */
export const WIPE_VOICE_HOLD={tail:.3,most:3} as const;
/** His lines after a wipeout: upset, back on his board after a hold-down (sfx:wipeout-upset; on menu-style for now,
 * wipeout-upset.ts). */
export const SURFER_WIPEOUT_LINES=['sfx:wipeout-upset'] as const;

export function createWipeVoiceHold(){
 let state:'idle'|'holding'|'done'='idle',held=0,after=0;
 return {
  /** Holding the wave's end now. */
  get holding(){return state==='holding';},
  /** How long it has held, or held (s). */
  get held(){return held;},
  /** Each frame, `dt` s (real time, as the line plays): `due`, the wave would end now; `talking`, his line is playing.
   * True while the end waits. */
  update(due:boolean,talking:boolean,dt:number){
   if(!due){state='idle';held=0;after=0;return false;}
   if(state==='idle'){if(!talking){state='done';return false;}state='holding';}
   if(state!=='holding')return false;
   const step=Number.isFinite(dt)?Math.max(0,dt):0;held+=step;after=talking?0:after+step;
   if(after>=WIPE_VOICE_HOLD.tail||held>=WIPE_VOICE_HOLD.most){state='done';return false;}
   return true;
  },
 };
}
