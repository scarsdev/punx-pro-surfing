/**
 * C-O-M-B-O (user's v1 scope, Oct 16 2026): five letters on one wave, THPS's S-K-A-T-E for surfing. Collect all five on
 * a single wave without falling; a wipeout loses them, and every wave lays them out fresh.
 * None of them sits on the open face where riding past takes it (the user, Nov 12 2026: "make all the COMBO letter in hard
 * to reach locations not just sitting easily on the wave face"). Each asks for one of surfing's hard things, at a place
 * this wave gives for it:
 * - critical: up at the top of the lip just after the drop: a hit at the very top of the lip right under it, or an air
 *   through it. (Until Nov 13 2026 it also had to be within 7 m of the breaking curl; at Cloudbreak the curl is still
 *   17-40 m back when the rider gets there (the user's recordings), so it never came: "ive nearly touched it 15 times
 *   and it still hasnt collected".)
 * - high: a big air, well above the lip, off the wave's first air section;
 * - floater: up on the lip of a section down the line (line-sections.ts), riding a floater along it (surf-floater.ts);
 * - deep: deep in a barrel section, behind the curtain, not at the tube's mouth;
 * - super: high above the lip off the wave's last air section, or its end section. Only a super air (a full Flowmeter's
 *   air, surf-super-air.ts) gets up there (the user, Oct 17 2026: "at least one super air requirement to reach one of
 *   the combo letters"), so the line's moves build the flow that takes the last letter.
 * A wave with no barrel section or no section to float gives a big air in that one's place. The letters read C-O-M-B-O
 * down the line whatever the places, the super air always last.
 * A letter sits at a place on the break (metres down the line, `x`) and a height on the face (`u`, the rider's own face
 * coordinate: about 1/7 at the trough, 2/7 at the crest), so it rides the face when the rider gets there.
 * The HUD says what the next one asks in plain words with the real numbers (letterHint; the user, Nov 13 2026: "add hint
 * for any weird COMBO letters like "To get C launch an air 3m above the lip""), and when the rider tries for one and goes
 * by without it, why (createLetterMisses: "C · 6M SHORT OF IT").
 */
export const COMBO_WORD=['C','O','M','B','O'] as const;
export type LetterSpot='critical'|'high'|'floater'|'deep'|'super';
export interface ComboLetter {readonly index:number;readonly char:string;readonly spot:LetterSpot;readonly x:number;readonly u:number;collected:boolean}
export const COMBO_LETTERS={
 /** Metres down the line from where the ride starts (the critical C; each other place's own when the wave has none). A
  * break shorter than `span` from there squeezes them in. */
 at:{critical:16,high:48,floater:80,deep:110,super:150},span:150,
 /** Air sections for the big air, sections to float and barrel sections are looked for from this far on. */sectionsFrom:28,
 /** Letters keep this far apart, and this far short of the break's end. */minGap:18,endMargin:20,
 /** Where each spot's letter sits on the face. */
 u:{critical:.262,high:.25,floater:.272,deep:.2,super:.25} as Readonly<Record<LetterSpot,number>>,
 /** Reach along the line (m). */
 reach:{critical:4,high:4,floater:8,deep:6,super:7} as Readonly<Record<LetterSpot,number>>,
 /** The critical C: a hit at the top of the lip (from this u), or an air through it. */criticalU:.255,
 /** The big air: at least this high above the face (m); the stat point's big air is 2.4 (stat-points.ts). */highHeight:2,
 /** Deep in the tube: at least this far in (BarrelState.depth, 0 at the mouth to 1 at its closure). */deepDepth:.4,
 /** The super-air letter: taken in a super air at least this high (m). */superHeight:1.5,
 /** A try for a letter is watched from this far beyond its reach (m): the rider doing what it asks this close by, or
  * nearly so at it, and gone by without it, is a near miss and the HUD says why. */near:8,
 /** Going for it: this high on the face (u) at a letter that wants the lip. */tryU:.22,
} as const;

/** This wave's letters: from where the ride starts (`startX`) to the break's end (`endX`; none: the pool), with the wave's
 * air sections, barrel sections and sections down the line to float (metres down the line) as their places. */
export function placeComboLetters(o:{startX:number;endX?:number;air?:readonly number[];barrel?:readonly number[];sections?:readonly number[]}):ComboLetter[]{
 const C=COMBO_LETTERS,end=o.endX!==undefined&&Number.isFinite(o.endX)?o.endX-C.endMargin:o.startX+C.span;
 const scale=Math.max(.35,Math.min(1,(end-o.startX)/C.span)),at=(metres:number)=>Math.min(end,o.startX+metres*scale),gap=C.minGap*scale;
 const ahead=(xs:readonly number[]|undefined,from:number,to=end)=>(xs??[]).filter(x=>Number.isFinite(x)&&x>=from&&x<=to).sort((a,b)=>a-b);
 const from=at(C.sectionsFrom),placed:[LetterSpot,number][]=[['critical',at(C.at.critical)]];
 const clear=(x:number)=>placed.every(([,t])=>Math.abs(t-x)>=gap);
 /** Its own spot when that is clear, else the next clear one down the line (or its own, out of room). */
 const free=(x:number)=>{for(let y=x;y<=end;y+=gap/2)if(clear(y))return y;return x;};
 const put=(spot:LetterSpot,x:number)=>{placed.push([spot,x]);};
 // The tube and the section to float first (the wave has few of them), then the big air off an air section.
 const tube=ahead(o.barrel,from).find(clear);if(tube!==undefined)put('deep',tube);
 const section=ahead(o.sections,from).find(clear);if(section!==undefined)put('floater',section);
 const airs=ahead(o.air,from);
 for(let n=placed.length;n<4;n++){const x=airs.find(clear)??free(at(n===1?C.at.high:n===2?C.at.floater:C.at.deep));put('high',x);}
 // The last O: off the last air section past the others, else as far down the line as the others leave room for.
 const last=Math.max(...placed.map(([,x])=>x)),launch=ahead(o.air,last+gap).at(-1);
 const high=launch??Math.min(end,Math.max(at(C.at.super),last+gap*1.5));
 const spots=[...placed].sort((a,b)=>a[1]-b[1]);spots.push(['super',high]);
 return spots.map(([spot,x],index)=>({index,char:COMBO_WORD[index],spot,x,u:C.u[spot],collected:false}));
}

export interface LetterRider {x:number;u:number;grounded:boolean;/** Height above the face (m) while airborne. */airHeight:number;inBarrel:boolean;
 /** Airborne in a super air. */superAir?:boolean;
 /** How deep in the tube (BarrelState.depth: 0 at the mouth, 1 at its closure). */barrelDepth?:number;
 /** Up on a section's lip riding a floater (surf-floater.ts). */floater?:boolean;
 /** Whether he, as drawn, touches the letter as drawn (pickup-touch.ts): that takes it too, wherever it is. */
 touches?:(l:ComboLetter)=>boolean}
/** The rider takes this letter now: in its place's zone, or touching it as drawn. */
export function letterHit(l:ComboLetter,r:LetterRider){return inLetterZone(l,r)||!!r.touches?.(l);}
/** In the letter's zone: along the line from it, doing what its place asks. */
export function inLetterZone(l:ComboLetter,r:LetterRider){
 const C=COMBO_LETTERS,dx=Math.abs(r.x-l.x);
 if(!Number.isFinite(dx)||dx>C.reach[l.spot])return false;
 switch(l.spot){
  case 'critical':return !r.inBarrel&&(r.grounded?r.u>=C.criticalU:r.airHeight>0);
  case 'high':return !r.grounded&&r.airHeight>=C.highHeight;
  case 'floater':return !!r.floater;
  case 'deep':return r.inBarrel&&(r.barrelDepth??0)>=C.deepDepth;
  case 'super':return !r.grounded&&!!r.superAir&&r.airHeight>=C.superHeight;
 }
}

const metres=(m:number)=>`${+m.toFixed(1)}M`,percent=(n:number)=>`${Math.round(n*100)}%`;
/** What the letter asks, as the HUD says it: plain words and the real numbers ("TO GET C HIT THE LIP OR AIR RIGHT AT IT"). */
export function letterHint(l:Pick<ComboLetter,'char'|'spot'>){
 const C=COMBO_LETTERS,get=`TO GET ${l.char}`;
 switch(l.spot){
  case 'critical':return `${get} HIT THE LIP OR AIR RIGHT AT IT`;
  case 'high':return `${get} LAUNCH AN AIR ${metres(C.highHeight)} ABOVE THE LIP`;
  case 'floater':return `${get} FLOAT THE SECTION: △ AT ITS LIP`;
  case 'deep':return `${get} GET ${percent(C.deepDepth)} DEEP IN THE TUBE`;
  case 'super':return `${get} SUPER AIR IT: FLOW AT HOT`;
 }
}

/** One try for a letter, watched while the rider is close by (within its reach and `near` m more). */
interface LetterTry {
 /** Nearest along the line doing what it asks (m; Infinity: never did), and on which side (-: short of it). */off:number;side:number;
 /** Within its reach: up in the air (highest, m), high on the face (highest u), in the tube (deepest), floating, a super air. */
 air:number;airborne:boolean;top:number;tube:boolean;depth:number;floater:boolean;superAir:boolean;
 /** Went for it: in the air, up at the lip, in the tube or floating close by. */tried:boolean;
}
const freshTry=():LetterTry=>({off:Infinity,side:0,air:0,airborne:false,top:0,tube:false,depth:0,floater:false,superAir:false,tried:false});
/** Doing what the letter asks, wherever along the line. */
function doingIt(l:ComboLetter,r:LetterRider){return inLetterZone({...l,x:r.x},r);}
/** Why a try for this letter didn't take it, for the HUD ("C · 6M SHORT OF IT"); none when he didn't go for it. */
function missReason(l:ComboLetter,t:LetterTry){
 const C=COMBO_LETTERS,c=l.char;
 if(!t.tried)return undefined;
 if(Number.isFinite(t.off))return `${c} · ${Math.max(1,Math.round(t.off))}M ${t.side<0?'SHORT OF IT':'PAST IT'}`;
 switch(l.spot){
  case 'critical':return t.tube?`${c} · NOT FROM IN THE TUBE`:t.top>0?`${c} · HIT HIGHER: THE TOP OF THE LIP`:undefined;
  case 'high':return t.airborne?`${c} · ${metres(t.air)} UP · NEEDS ${metres(C.highHeight)}`:t.top>0?`${c} · NEEDS AN AIR ${metres(C.highHeight)} UP`:undefined;
  case 'floater':return t.airborne?`${c} · FLOAT IT, DON'T AIR IT`:t.top>0?`${c} · NEEDS A FLOATER: △ AT THE LIP`:undefined;
  case 'deep':return t.tube?`${c} · ${percent(t.depth)} DEEP · NEEDS ${percent(C.deepDepth)}`:undefined;
  case 'super':return t.superAir?`${c} · SUPER AIR TOO LOW`:t.airborne?`${c} · NEEDS A SUPER AIR: FLOW AT HOT`:undefined;
 }
}
export interface LetterMiss {readonly letter:ComboLetter;readonly reason:string}
/** Near misses: a letter the rider went for close by and went on without (out past its watch, or turned away). One step
 * after the letters' own (createComboLetters.step), with the wave's letters out (none: nothing to watch). */
export function createLetterMisses(){
 const tries=new Map<ComboLetter,LetterTry>();let watching:readonly ComboLetter[]|undefined;
 return {
  step(letters:readonly ComboLetter[],r:LetterRider):LetterMiss|undefined{
   if(letters!==watching){tries.clear();watching=letters;}
   const C=COMBO_LETTERS;let miss:LetterMiss|undefined;
   for(const l of letters){
    const dx=r.x-l.x,reach=C.reach[l.spot];
    if(l.collected||!Number.isFinite(dx)){tries.delete(l);continue;}
    let t=tries.get(l);
    if(Math.abs(dx)>reach+C.near){
     if(t){tries.delete(l);const reason=missReason(l,t);if(reason&&!miss)miss={letter:l,reason};}
     continue;
    }
    if(!t){t=freshTry();tries.set(l,t);}
    const airborne=!r.grounded,high=r.grounded&&r.u>=C.tryU;
    if(airborne||r.inBarrel||r.floater||high&&Math.abs(dx)<=reach)t.tried=true;
    if(Math.abs(dx)>reach){if(doingIt(l,r)&&Math.abs(dx)-reach<t.off){t.off=Math.abs(dx)-reach;t.side=Math.sign(dx);}continue;}
    if(airborne){t.airborne=true;t.air=Math.max(t.air,r.airHeight);if(r.superAir)t.superAir=true;}
    else if(high)t.top=Math.max(t.top,r.u);
    if(r.inBarrel){t.tube=true;t.depth=Math.max(t.depth,r.barrelDepth??0);}
    if(r.floater)t.floater=true;
   }
   return miss;
  },
  clear(){tries.clear();watching=undefined;},
 };
}

const NONE:readonly ComboLetter[]=Object.freeze([]);
/** One wave's letters: laid out as the ride starts (begin), taken as the rider reaches them (step), lost in a wipeout. */
export function createComboLetters(){
 let letters:ComboLetter[]=[],active=false;
 const count=()=>letters.reduce((n,l)=>n+Number(l.collected),0);
 return {
  get letters():readonly ComboLetter[]{return letters;},
  /** Letters are out on this wave. */get active(){return active;},
  get count(){return count();},
  get complete(){return letters.length===COMBO_WORD.length&&count()===letters.length;},
  begin(next:ComboLetter[]){letters=next;active=true;},
  /** Once a simulation step while riding: the letters taken this step (usually none). All five ends the wave's letters. */
  step(r:LetterRider):readonly ComboLetter[]{
   if(!active)return NONE;
   let got:ComboLetter[]|undefined;
   for(const l of letters)if(!l.collected&&letterHit(l,r)){l.collected=true;(got??=[]).push(l);}
   if(got&&count()===letters.length)active=false;
   return got??NONE;
  },
  /** A wipeout: this wave's letters are gone. How many were held. */
  fail(){const held=active?count():0;if(active){letters.forEach(l=>l.collected=false);active=false;}return held;},
  clear(){letters=[];active=false;},
 };
}
export type ComboLetters=ReturnType<typeof createComboLetters>;
