/**
 * Saving an exit (the user, Nov 23 2026: "the pull out wipeout tricks like NOSE DIVE should be reversible if a user can
 * hit a very hard fast code of 4-6 button combo presses and the board should retract and user can continue surfing").
 *
 * The exits (□ + △ in the air: surf-air-tricks.ts, Nose Dive and the rest) end the ride on purpose: he bails off the
 * board and hits the water. From the moment one starts a code shows: `min`..`max` face buttons (△ ○ ✕ □), drawn at
 * random, never the same one twice running, and no longer than the air has room for (never under `min`). Pressed in
 * order, each a fresh press, inside `react` + `perPress` s a button and with at least `retract` + `margin` s of air left,
 * it takes the exit back: the trick runs backwards to the board (surf-air-tricks.ts saveExitAir, over `retract` s), it
 * counts as caught, and he still has to land it. One wrong button, or the clock, and it's gone: the exit goes on into
 * the water as it always did.
 *
 * Slow motion (the user, the same day, having played it: "too hard, give me a bit more time per button or add in a exit
 * save time slowdown feature"): while the code is up the game runs at `slow` of its speed (main.ts exitSaveTimeScale,
 * eased in at `slowIn` and back out at `slowOut` a second). The times above are the ride's own, so in the player's hands
 * each is 1 / `slow` as long: about 1.1 s a button, and a normal air's .8 s becomes 3.6 s (`slow` .4 at first: "still too hard, slow it down more"). Pure: buttons and times in, events out (main.ts wires the pad, the keys, the HUD and
 * the sounds).
 */
export const EXIT_SAVE={min:4,max:6,react:.3,perPress:.24,retract:.28,margin:.08,slow:.22,slowIn:14,slowOut:6} as const;
export const SAVE_BUTTONS=['triangle','circle','cross','square'] as const;
export type SaveButton=typeof SAVE_BUTTONS[number];
export type SaveHeld=Readonly<Record<SaveButton,boolean>>;
export type ExitSaveStatus='idle'|'live'|'saved'|'missed';
export type ExitSaveEvent={kind:'start'}|{kind:'hit';index:number}|{kind:'saved'}|{kind:'missed';why:'wrong'|'slow'|'late'};

function mulberry32(seed:number){let a=seed>>>0||1;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
/** How many buttons a code drawn with `air` s of flight left gets: `want` (min..max), cut to what the air has room for. */
export function exitSaveLength(want:number,air:number){
 const fit=Math.floor((air-EXIT_SAVE.retract-EXIT_SAVE.margin-EXIT_SAVE.react)/EXIT_SAVE.perPress);
 return Math.max(EXIT_SAVE.min,Math.min(EXIT_SAVE.max,Math.round(want),Number.isFinite(fit)?fit:EXIT_SAVE.max));
}
/** A code for this exit: its length by `seed` and the air left, no button twice running. */
export function exitSaveCode(seed:number,air:number):SaveButton[]{
 const rng=mulberry32(seed),length=exitSaveLength(EXIT_SAVE.min+Math.floor(rng()*(EXIT_SAVE.max-EXIT_SAVE.min+1)),air),code:SaveButton[]=[];
 while(code.length<length){const b=SAVE_BUTTONS[Math.floor(rng()*SAVE_BUTTONS.length)];if(b!==code.at(-1))code.push(b);}
 return code;
}
/** Seconds a code of `length` buttons is given, start to last press. */
export const exitSaveTime=(length:number)=>EXIT_SAVE.react+length*EXIT_SAVE.perPress;

export function createExitSave(){
 let status:ExitSaveStatus='idle',code:SaveButton[]=[],at=0,started=0,now=0;
 const was:Record<SaveButton,boolean>={triangle:false,circle:false,cross:false,square:false};
 return {
  get status(){return status;},get code():readonly SaveButton[]{return code;},
  /** Buttons of the code pressed so far. */
  get entered(){return at;},
  /** The share of its time left (1 → 0) while live. */
  get left(){return status==='live'?Math.max(0,1-(now-started)/exitSaveTime(code.length)):0;},
  /** A step: `exiting` while an exit runs in the air, the buttons held, the ride's clock, the air left (s) and a seed for
   * a new code. Buttons already down as the exit starts (its own □ + △) count only once let go and pressed again. */
  step(exiting:boolean,held:SaveHeld,clock:number,air:number,seed:number):ExitSaveEvent[]{
   const events:ExitSaveEvent[]=[];now=clock;
   if(!exiting){status='idle';code=[];at=0;for(const b of SAVE_BUTTONS)was[b]=held[b];return events;}
   if(status==='idle'){
    status='live';code=exitSaveCode(seed,air);at=0;started=clock;for(const b of SAVE_BUTTONS)was[b]=held[b];
    events.push({kind:'start'});return events;
   }
   const pressed=SAVE_BUTTONS.filter(b=>held[b]&&!was[b]);for(const b of SAVE_BUTTONS)was[b]=held[b];
   if(status!=='live')return events;
   const miss=(why:'wrong'|'slow'|'late')=>{status='missed';events.push({kind:'missed',why});return events;};
   if(air<EXIT_SAVE.retract+EXIT_SAVE.margin)return miss('late');
   if(clock-started>exitSaveTime(code.length))return miss('slow');
   // (Two landing in one step count in the code's order.)
   while(pressed.length){
    const i=pressed.indexOf(code[at]);if(i<0)return miss('wrong');
    pressed.splice(i,1);events.push({kind:'hit',index:at});at++;
    if(at>=code.length){status='saved';events.push({kind:'saved'});return events;}
   }
   return events;
  },
  reset(){status='idle';code=[];at=0;for(const b of SAVE_BUTTONS)was[b]=false;},
 };
}
export type ExitSave=ReturnType<typeof createExitSave>;
