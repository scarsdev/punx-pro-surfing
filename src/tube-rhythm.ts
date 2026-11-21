/** Tube rhythm: the barrel is no longer a free ride (the user, Nov 21 2026: "to make it more of a challenge … bring up a
 * button combo that needs to be pressed to maintain balance in the barrel. the longer the user wants to remain in the
 * barrel the harder the button combination required gets").
 *
 * Once he is covered, short phrases of button prompts (△ ○ ✕ □ and the d-pad's ← →) slide along a lane to a hit gate on
 * a steady beat. Hitting them on the beat keeps his balance; a sloppy press (the right button, off the beat) costs a
 * little, a miss, a wrong button or a hold let go too soon more,
 * and with none left the lip takes him (main.ts sets the ride's wipeout reason). Keeping the beat also keeps him in the
 * pocket (`grip`, surf-barrel.ts stepBarrelPocket): hits hold him at a good depth, misses let him sink toward the foam. Phrases take their level from how long
 * he has been in the tube (and how deep): the first second or two is a welcome (a count-in, two of the same button,
 * slow); deep, long tubes ask for long mixed phrases, d-pad and face buttons together, off-beats, a faster tempo and
 * tighter windows, one button at a time; only past half a minute in come two buttons at once and held notes.
 *
 * Pure: the game feeds it the ride's clock, the button presses (with their times) and what is held; it returns what
 * happened this step (`events`) for the HUD and sounds. Points pay into the barrel's score when the tube banks
 * (surf-barrel.ts barrelDisciplinePoints) and the accuracy into its judging (surf-wave-judging.ts). */

export type BeatButton='triangle'|'circle'|'cross'|'square'|'left'|'right';
export const BEAT_BUTTONS:readonly BeatButton[]=['triangle','circle','cross','square','left','right'];
export type BeatGrade='perfect'|'good'|'sloppy'|'miss'|'wrong'|'dropped';
/** The per-hit grades, in our own words (surf talk): dead on the beat, near it, the right button well off it (the user's
 * word, Nov 21 2026), missed, the wrong button, a hold let go. */
export const BEAT_WORDS:Record<BeatGrade,string>={perfect:'DIALLED',good:'SOLID',sloppy:'SLOPPY',miss:'WOBBLE',wrong:'WRONG RAIL',dropped:'LET GO'};
/** A phrase hit all dead on the beat. */
export const BEAT_PHRASE_WORD='IN THE POCKET';

export interface BeatLevel {
 /** 0 = the welcome. */level:number;name:string;bpm:number;
 /** Prompts in a phrase. */notes:number;
 /** Face buttons it draws from (1: the same one all phrase; 4: all of them), and whether the d-pad joins them. */faces:number;dpad:boolean;
 /** Chances per prompt: half a beat after the last (an eighth), two buttons at once, a held prompt, half a beat late (off the beat). */
 eighths:number;doubles:number;holds:number;offbeat:number;
 /** Timing windows either side of the beat (s): dead on (`perfect`) and near it (`good`, the most a clean hit can be off;
  * out to TUBE_RHYTHM.sloppy.window × it the right button is a sloppy press). */
 perfect:number;good:number;
 /** Balance a miss or a wrong button costs (a full balance is 1). */cost:number;
 /** Beats of rest after a phrase. */rest:number;
}
const L=(level:number,name:string,bpm:number,notes:number,faces:number,dpad:boolean,eighths:number,doubles:number,holds:number,offbeat:number,perfect:number,good:number,cost:number,rest:number):BeatLevel=>
 ({level,name,bpm,notes,faces,dpad,eighths,doubles,holds,offbeat,perfect,good,cost,rest});

/** Tuning, in one place (tests assert the rules, not these numbers). */
export const TUBE_RHYTHM={
 levels:[
  L(0,'EASE IN',     92,2,1,false,0,  0,  0,  0,  .100,.190,.12,1),
  L(1,'FIND THE BEAT',100,3,2,false,0, 0,  0,  0,  .090,.170,.15,1),
  L(2,'GREEN ROOM', 108,4,4,false,.25,0,  0,  0,  .080,.155,.18,1),
  L(3,'DEEPER',     116,5,4,true, .35,0,  0,  .1, .072,.140,.21,1),
  L(4,'HEAVY',      124,6,4,true, .4, 0,  0,  .15,.065,.130,.24,1),
  L(5,'SPITTING',   132,7,4,true, .5, 0,  0,  .2, .058,.120,.27,1),
  L(6,'MAXED OUT',  142,8,4,true, .55,0,  0,  .3, .052,.110,.30,1),
  L(7,'NO WAY OUT', 150,9,4,true, .6, 0,  0,  .35,.048,.100,.34,1),
  // (Two buttons at once and held prompts only past half a minute in: the user, Nov 22 2026, "thats way too early for
  // double button presses - maybe after 30 seconds start adding harder combinations". They come in at the top tempo
  // and windows, a few at first, then more.)
  L(8,'DOUBLE OVERHEAD',150,9,4,true,.6,.15,.12,.35,.048,.100,.34,1),
  L(9,'DEATH OR GLORY', 156,10,4,true,.6,.35,.2,.35,.046,.096,.36,1),
 ] as readonly BeatLevel[],
 /** Seconds in the tube each level starts at; a phrase takes the level of the tube time it starts at. Single buttons
  * until `combosAt` (DOUBLE OVERHEAD), however deep he is. */
 at:[0,2.3,4.1,5.9,7.8,9.8,12,14.5,30,40] as readonly number[],
 combosAt:30,
 /** All the way deep in the tube counts as this many seconds more in it. */
 depthSeconds:2,
 /** Beats ticked before the first prompt, and how many beats ahead a prompt shows on the lane (its scroll). */
 countIn:2,lead:3,
 /** Covered again within this many seconds of slipping out (a flicker at the cover's edge): the rhythm picks up where
  * it was, its tube time and balance, never a fresh easy start or a refill. */
 carryGap:1,
 /** Balance gained by a dead-on hit, a near one and a hold kept to its end (capped at full). A hold let go early costs
  * this share of the level's miss cost. */
 gain:{perfect:.08,good:.04,hold:.03},dropShare:.5,
 /** A sloppy press: the right button out to `window` × the level's near window off the beat. It gains nothing and costs
  * `share` of a miss, so a press that's off still answers (its sound, its word: EARLY or LATE) and beats no press. */
 sloppy:{window:1.6,share:.35},
 /** Points (× (1 + levelStep × level)): a hit dead on, near, a hold kept to its end, a phrase all dead on. */
 points:{perfect:75,good:35,sloppy:10,hold:50,phrase:150,levelStep:.3},
 /** How firmly the beat holds him in the pocket (TubeRhythm.grip, 0-1; surf-barrel.ts stepBarrelPocket turns it into his
  * depth): `start` as he's covered (the welcome holds him while he finds the beat), then up with each hit and down with
  * each miss, fading `fade` a second between them, so only a rider keeping the beat keeps the hold. */
 grip:{start:.7,fade:.08,perfect:.2,good:.12,hold:.08,sloppy:-.12,miss:-.45,wrong:-.45,dropped:-.25},
 /** Seconds a press is taken back for the screen's own lag (presses land a touch late of what's drawn). */
 inputLag:.03,
 /** Never ask for a third ✕ inside this many seconds: three ✕ taps that quick are the pull-off (pull-off.ts PULL_OFF). */
 crossRun:{taps:3,within:.95},
 /** Two buttons at once: never a chord trick's pair (○ + △, ✕ + ○, □ + △: surf-air-tricks.ts), nor ○ with the d-pad
  * (an air grab's direction). */
 doubles:[['left','cross'],['right','cross'],['left','triangle'],['right','triangle'],['left','square'],['right','square'],['cross','triangle']] as readonly (readonly [BeatButton,BeatButton])[],
 /** Buttons a held prompt may ask for (not □: it is the tube stall in Plan B). */
 holdButtons:['cross','triangle','circle','left','right'] as readonly BeatButton[],
} as const;

export interface BeatNote {
 id:number;phrase:number;level:number;
 /** Ride time of the beat it lands on, and how long it is held after (0: a tap). */at:number;hold:number;
 buttons:readonly BeatButton[];
 state:'open'|'held'|'hit'|'missed';grade?:BeatGrade;
 /** Presses made so far (a double needs both), and the hit's timing (s, + late). */pressed:BeatButton[];offset:number;
 /** Ride time it was resolved, for the HUD's hit flash. */resolvedAt:number;
}
export interface BeatPhrase {id:number;level:number;start:number;beat:number;notes:number;resolved:number;perfect:number;missed:number}
export type BeatEvent=
 |{kind:'beat';at:number;accent:boolean}
 |{kind:'grade';grade:BeatGrade;note:BeatNote;points:number;streak:number}
 |{kind:'hold';note:BeatNote;points:number}
 |{kind:'phrase';phrase:BeatPhrase;points:number}
 |{kind:'level';level:BeatLevel}
 |{kind:'fall'};
export interface BeatPress {button:BeatButton;at:number}
/** A rider the game plays for (dev / tests): every prompt dead on (`perfect`), or a player of `accuracy` (0-1) whose
 * misses grow with the level. */
export type BeatAuto='perfect'|{accuracy:number};

export interface TubeRhythm {
 active:boolean;fallen:boolean;seed:number;rng:()=>number;
 /** Ride time the tube began, the clock's last step. */started:number;now:number;
 balance:number;streak:number;bestStreak:number;points:number;
 /** His hold on the pocket (TUBE_RHYTHM.grip): what the barrel's depth keeping runs on. */grip:number;
 counts:{perfect:number;good:number;sloppy:number;miss:number;wrong:number;dropped:number;held:number};
 level:BeatLevel;maxLevel:number;
 notes:BeatNote[];phrases:BeatPhrase[];
 /** Beat ticks to come (ride times) and whether each opens a phrase. */ticks:{at:number;accent:boolean;beat:number}[];
 /** Where the next phrase starts and its beat (s). */nextStart:number;nextBeat:number;
 /** Ride times of the ✕ prompts asked for lately (the pull-off guard). */crosses:number[];
 /** Buttons held down at the last step, for holds. */events:BeatEvent[];
 nextId:number;phraseId:number;
}

const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:a));
function mulberry32(seed:number){let a=seed>>>0||1;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/** The level for this many seconds in the tube, this deep (0-1). */
export function beatLevel(tubeTime:number,depth=0):BeatLevel{
 // (Deep counts as longer in, but never into the two-button levels before `combosAt` of real tube time.)
 const real=Math.max(0,tubeTime),t=real+clamp(depth)*TUBE_RHYTHM.depthSeconds;let i=0;
 while(i+1<TUBE_RHYTHM.at.length&&t>=TUBE_RHYTHM.at[i+1]&&(real>=TUBE_RHYTHM.combosAt||TUBE_RHYTHM.at[i+1]<TUBE_RHYTHM.combosAt))i++;
 return TUBE_RHYTHM.levels[Math.min(i,TUBE_RHYTHM.levels.length-1)];
}
/** What a prompt hit at `level` pays. */
export const beatPoints=(kind:'perfect'|'good'|'sloppy'|'hold'|'phrase',level:number)=>Math.round(TUBE_RHYTHM.points[kind]*(1+TUBE_RHYTHM.points.levelStep*level));

export function createTubeRhythm():TubeRhythm{
 return {active:false,fallen:false,seed:1,rng:mulberry32(1),started:0,now:0,balance:1,grip:0,streak:0,bestStreak:0,points:0,
  counts:{perfect:0,good:0,sloppy:0,miss:0,wrong:0,dropped:0,held:0},level:TUBE_RHYTHM.levels[0],maxLevel:0,notes:[],phrases:[],ticks:[],
  nextStart:0,nextBeat:60/TUBE_RHYTHM.levels[0].bpm,crosses:[],events:[],nextId:1,phraseId:1};
}
/** A tube begins at ride time `now`: a fresh balance, the count-in ticking. `carry`: picked up from a tube he slipped
 * out of a moment ago (TUBE_RHYTHM.carryGap): its tube time (the level), balance and grip go on. */
export function startTubeRhythm(r:TubeRhythm,now:number,seed:number,carry?:{time:number;balance:number;grip?:number}){
 const carried=Math.max(0,carry?.time??0),level=beatLevel(carried),beat=60/level.bpm;
 Object.assign(r,{active:true,fallen:false,seed,rng:mulberry32(seed),started:now-carried,now,balance:carry?clamp(carry.balance):1,grip:clamp(carry?.grip??TUBE_RHYTHM.grip.start),streak:0,bestStreak:0,points:0,
  counts:{perfect:0,good:0,sloppy:0,miss:0,wrong:0,dropped:0,held:0},level,maxLevel:level.level,nextStart:now+TUBE_RHYTHM.countIn*beat,nextBeat:beat,nextId:1,phraseId:1});
 r.notes.length=0;r.phrases.length=0;r.ticks.length=0;r.crosses.length=0;r.events.length=0;
 for(let i=0;i<TUBE_RHYTHM.countIn;i++)r.ticks.push({at:now+i*beat,accent:i===0,beat});
 return r;
}
/** The tube is over (made, left, or he fell). */
export function endTubeRhythm(r:TubeRhythm){r.active=false;r.events.length=0;return tubeRhythmSummary(r);}
export function tubeRhythmSummary(r:TubeRhythm){
 // (A held prompt is judged twice: its press, then whether it was held to its end.)
 const c=r.counts,judged=c.perfect+c.good+c.sloppy+c.miss+c.wrong+c.dropped+c.held;
 return {judged,perfect:c.perfect,good:c.good,sloppy:c.sloppy,hits:c.perfect+c.good+c.held,missed:c.miss+c.wrong+c.dropped,
  /** Dead-on hits and holds kept count whole, near ones .6, sloppy ones .2. */accuracy:judged?beatAccuracy(c,judged):0,
  points:r.points,maxLevel:r.maxLevel,bestStreak:r.bestStreak,fallen:r.fallen};
}
export type TubeRhythmSummary=ReturnType<typeof tubeRhythmSummary>;
const beatAccuracy=(c:TubeRhythm['counts'],judged:number)=>clamp((c.perfect+.6*c.good+.2*c.sloppy+c.held)/judged);
/** The tally the barrel keeps while it runs (surf-barrel.ts BarrelRhythm), written into `into` (no allocation per step). */
export function tallyTubeRhythm(r:TubeRhythm,into:{points:number;accuracy:number;judged:number;hits:number;level:number}){
 const c=r.counts,judged=c.perfect+c.good+c.sloppy+c.miss+c.wrong+c.dropped+c.held;
 into.points=r.points;into.judged=judged;into.hits=c.perfect+c.good+c.held;into.level=r.maxLevel;
 into.accuracy=judged?beatAccuracy(c,judged):0;
 return into;
}
/** His ride's reason when his balance is gone (surf-wipeout.ts reads "lip" as a heavy one). */
export const TUBE_RHYTHM_FALL='Lost your balance in the tube — the lip took you. Hit the prompts on the beat to hold your line.';

/** The ✕ prompts asked within the pull-off's window of `at` (the guard against a pull-off by the beat). */
function crossesNear(r:TubeRhythm,at:number){let n=0;for(const t of r.crosses)if(Math.abs(t-at)<TUBE_RHYTHM.crossRun.within)n++;return n;}

/** Lay out the next phrase from `nextStart`, at the level of the tube time it starts at. */
function addPhrase(r:TubeRhythm,depth:number){
 const level=beatLevel(r.nextStart-r.started,depth),beat=60/level.bpm,rng=r.rng,start=r.nextStart;
 const faces:BeatButton[]=['cross','triangle','square','circle'];
 // (Shuffled per phrase; a one-button phrase is any of them, the welcome mostly ✕, the pump.)
 for(let i=faces.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[faces[i],faces[j]]=[faces[j],faces[i]];}
 if(level.faces===1&&rng()<.6)faces.unshift('cross');
 const pool=faces.slice(0,level.faces);
 const phrase:BeatPhrase={id:r.phraseId++,level:level.level,start,beat,notes:level.notes,resolved:0,perfect:0,missed:0};
 const pick=():BeatButton=>level.dpad&&rng()<.3?(rng()<.5?'left':'right'):pool[Math.floor(rng()*pool.length)];
 let pos=0,last:BeatButton|undefined;
 for(let i=0;i<level.notes;i++){
  const at=start+pos*beat;
  let buttons:BeatButton[];
  if(i>0&&rng()<level.doubles){const d=TUBE_RHYTHM.doubles[Math.floor(rng()*TUBE_RHYTHM.doubles.length)];buttons=[d[0],d[1]];}
  else{let b=pick();
   // (A phrase of two or more buttons doesn't ask for the same one three times running.)
   if(level.faces>1&&b===last&&rng()<.5)b=pick();buttons=[b];}
  // The pull-off guard: a third ✕ this quick becomes △.
  if(buttons.includes('cross')&&crossesNear(r,at)>=TUBE_RHYTHM.crossRun.taps-1)buttons=buttons.map(b=>b==='cross'?'triangle':b);
  if(buttons.length===2&&buttons[0]===buttons[1])buttons=[buttons[0]];
  // A held prompt: the last of the phrase, or one with a beat clear after it.
  const hold=i>0&&buttons.length===1&&TUBE_RHYTHM.holdButtons.includes(buttons[0])&&rng()<level.holds?(level.level>=6&&rng()<.5?2:1):0;
  if(buttons.includes('cross'))r.crosses.push(at);
  r.notes.push({id:r.nextId++,phrase:phrase.id,level:level.level,at,hold:hold*beat,buttons,state:'open',pressed:[],offset:0,resolvedAt:-1});
  last=buttons[0];
  // The next prompt: a beat on (half a beat at an eighth; one and a half off the beat), after any hold.
  pos+=hold?hold+1:rng()<level.eighths?.5:rng()<level.offbeat?1.5:1;
 }
 // (The phrase's last prompt and its hold, then the rest, onto the next whole beat.)
 const lastNote=r.notes[r.notes.length-1],end=(lastNote.at+lastNote.hold-start)/beat;
 const nextBeats=Math.ceil(end+1+level.rest-1e-6);
 for(let b=0;b<nextBeats;b++)r.ticks.push({at:start+b*beat,accent:b===0,beat});
 r.nextStart=start+nextBeats*beat;r.nextBeat=beat;
 r.phrases.push(phrase);
 while(r.crosses.length&&r.crosses[0]<start-2)r.crosses.shift();
}

const windowFor=(n:BeatNote)=>TUBE_RHYTHM.levels[n.level];
function resolve(r:TubeRhythm,n:BeatNote,grade:BeatGrade,at:number){
 const level=windowFor(n),phrase=r.phrases.find(p=>p.id===n.phrase);
 n.grade=grade;n.resolvedAt=at;r.grip=clamp(r.grip+TUBE_RHYTHM.grip[grade]);
 let points=0;
 if(grade==='perfect'||grade==='good'){
  n.state=n.hold>0?'held':'hit';r.counts[grade]++;r.streak++;r.bestStreak=Math.max(r.bestStreak,r.streak);
  points=beatPoints(grade,n.level);r.balance=clamp(r.balance+TUBE_RHYTHM.gain[grade]);
  if(phrase&&grade==='perfect')phrase.perfect++;
 }else if(grade==='sloppy'){
  // (Taken, but off: no gain, a little balance, the streak gone; a held one still has to be held.)
  n.state=n.hold>0?'held':'hit';r.counts.sloppy++;r.streak=0;points=beatPoints('sloppy',n.level);
  r.balance=clamp(r.balance-level.cost*TUBE_RHYTHM.sloppy.share);
 }else{
  n.state='missed';r.counts[grade]++;r.streak=0;
  r.balance=clamp(r.balance-level.cost*(grade==='dropped'?TUBE_RHYTHM.dropShare:1));
  if(phrase)phrase.missed++;
 }
 r.points+=points;
 r.events.push({kind:'grade',grade,note:n,points,streak:r.streak});
 // (A held prompt counts toward its phrase when it ends.)
 if(phrase&&n.state!=='held')finishNote(r,phrase);
}
function finishNote(r:TubeRhythm,phrase:BeatPhrase){
 phrase.resolved++;
 if(phrase.resolved===phrase.notes&&phrase.perfect===phrase.notes&&!phrase.missed){
  const points=beatPoints('phrase',phrase.level);r.points+=points;r.events.push({kind:'phrase',phrase,points});
 }
}

/** How far off the beat a press can be and still be taken (sloppily) for a prompt. */
const reachFor=(n:BeatNote)=>windowFor(n).good*TUBE_RHYTHM.sloppy.window;
/** The prompt a press at `t` is for: the nearest open one in reach that wants that button, else (a wrong button) the
 * first whose near window holds it. */
function noteFor(r:TubeRhythm,button:BeatButton,t:number){
 let best:BeatNote|undefined,bestOff=Infinity,wrong:BeatNote|undefined;
 for(const n of r.notes){
  if(n.state!=='open')continue;
  const off=Math.abs(t-n.at);if(off>reachFor(n))continue;
  if(n.buttons.includes(button)&&!n.pressed.includes(button)){if(off<bestOff){best=n;bestOff=off;}}
  else if(off<=windowFor(n).good)wrong??=n;
 }
 return best??wrong;
}

/** One step of the ride's clock to `now`: lay out phrases ahead, take the presses, grade what's due, tick the beat.
 * `held`: the buttons down now (holds). `depth`: how deep he is (0-1). Returns this step's events (reused array). */
const autoDown=new Set<BeatButton>();
export function stepTubeRhythm(r:TubeRhythm,now:number,presses:readonly BeatPress[],held:ReadonlySet<BeatButton>,depth=0,auto?:BeatAuto){
 r.events.length=0;
 if(!r.active||r.fallen){r.now=now;return r.events;}
 const before=r.now;r.now=now;
 r.grip=clamp(r.grip-TUBE_RHYTHM.grip.fade*Math.max(0,now-before));
 // Phrases out to what the lane shows, a beat more.
 while(r.nextStart<now+(TUBE_RHYTHM.lead+1)*r.nextBeat)addPhrase(r,depth);
 // The level he's riding at: the phrase now due.
 const due=r.notes.find(n=>n.state==='open'||n.state==='held');
 const level=TUBE_RHYTHM.levels[due?due.level:beatLevel(now-r.started,depth).level];
 if(level!==r.level){r.level=level;if(level.level>r.maxLevel){r.maxLevel=level.level;r.events.push({kind:'level',level});}}
 // A rider the game plays for: presses as he'd make them, and he holds what a held prompt asks.
 let autoHeld:Set<BeatButton>|undefined;
 if(auto){
  autoHeld=autoDown;autoDown.clear();for(const b of held)autoDown.add(b);
  for(const n of r.notes){
   if(n.state==='open'&&n.at<=now){
    const lv=windowFor(n),acc=auto==='perfect'?1:clamp(auto.accuracy-.08*n.level);
    // (Seeded off the prompt, so the same ride plays the same way.)
    const roll=mulberry32(r.seed^n.id*2654435761)();
    if(roll<acc){const off=auto==='perfect'?0:(roll/acc<.6?.4:.85)*lv.good*(n.id%2?1:-1);for(const b of n.buttons)tryPress(r,b,n.at+off);}
   }
   if(n.state==='held'&&now<n.at+n.hold)for(const b of n.buttons)autoHeld.add(b);
  }
 }
 for(const p of presses)tryPress(r,p.button,p.at-TUBE_RHYTHM.inputLag);
 const down=autoHeld??held;
 for(const n of r.notes){
  // Missed: its reach gone by with it not (fully) pressed.
  if(n.state==='open'&&now-TUBE_RHYTHM.inputLag>n.at+reachFor(n))resolve(r,n,'miss',n.at+reachFor(n));
  // A held prompt: let go before its end costs; held to it, it pays.
  else if(n.state==='held'){
   const end=n.at+n.hold;
   if(now>=end){n.state='hit';r.counts.held++;const points=beatPoints('hold',n.level);r.points+=points;r.balance=clamp(r.balance+TUBE_RHYTHM.gain.hold);r.grip=clamp(r.grip+TUBE_RHYTHM.grip.hold);r.events.push({kind:'hold',note:n,points});
    const phrase=r.phrases.find(p=>p.id===n.phrase);if(phrase)finishNote(r,phrase);}
   else if(n.buttons.some(b=>!down.has(b))&&now<end-windowFor(n).good){n.state='open';resolve(r,n,'dropped',now);}
  }
 }
 // The beat.
 while(r.ticks.length&&r.ticks[0].at<=now){const t=r.ticks.shift()!;if(t.at>before-.05)r.events.push({kind:'beat',at:t.at,accent:t.accent});}
 // Long gone notes and phrases.
 while(r.notes.length&&r.notes[0].state!=='open'&&r.notes[0].state!=='held'&&r.notes[0].resolvedAt<now-1.5)r.notes.shift();
 while(r.phrases.length>1&&r.phrases[0].resolved>=r.phrases[0].notes)r.phrases.shift();
 if(r.balance<=0&&!r.fallen){r.fallen=true;r.grip=0;r.events.push({kind:'fall'});}
 return r.events;
}
function tryPress(r:TubeRhythm,button:BeatButton,t:number){
 const n=noteFor(r,button,t);if(!n)return; // (A press near no prompt is ignored: ✕ still pumps, ○ still grabs the rail.)
 if(!n.buttons.includes(button)||n.pressed.includes(button)){resolve(r,n,'wrong',t);return;}
 n.pressed.push(button);n.offset=Math.abs(t-n.at)>Math.abs(n.offset)?t-n.at:n.offset;
 if(n.pressed.length<n.buttons.length)return;
 const off=Math.abs(n.offset),lv=windowFor(n);
 resolve(r,n,off<=lv.perfect?'perfect':off<=lv.good?'good':'sloppy',t);
}

/** Where a prompt sits on the lane: 1 at the far end as it shows, 0 at the hit gate, below 0 past it. */
export function laneSpot(n:BeatNote,now:number){return (n.at-now)/(TUBE_RHYTHM.lead*60/TUBE_RHYTHM.levels[n.level].bpm);}
