/**
 * C-O-M-B-O (user's v1 scope, Oct 16 2026): five letters on one wave, THPS's S-K-A-T-E for surfing. Collect all five on
 * a single wave without falling; a wipeout loses them, and every wave lays them out fresh.
 * None of them sits on the open face where riding past takes it (the user, Nov 12 2026: "make all the COMBO letter in hard
 * to reach locations not just sitting easily on the wave face"). Each asks for one of surfing's hard things, at a place
 * this wave gives for it:
 * - critical: up in the lip right by the curl, just after the drop. A hit at the top of the lip (or an air off it) taken
 *   in the pocket, no more than `pocket.ahead` m out in front of the breaking curl. Out on the shoulder, where the user's
 *   own lip moves land (a median 14-18 m ahead of the curl; debug/recordings, Nov 2026), it doesn't count;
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
 /** The critical C: in the pocket, from this far behind the curl (under the lip) to this far out in front of it (m). */
 pocket:{behind:3,ahead:7},
 /** ...at the top of the lip (from this u), or in the air off it. */criticalU:.255,
 /** The big air: at least this high above the face (m); the stat point's big air is 2.4 (stat-points.ts). */highHeight:2,
 /** Deep in the tube: at least this far in (BarrelState.depth, 0 at the mouth to 1 at its closure). */deepDepth:.4,
 /** The super-air letter: taken in a super air at least this high (m). */superHeight:1.5,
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
 /** Metres out in front of the breaking curl (+ down the line; behind it, under the lip, -): none, never in the pocket. */curl?:number;
 /** How deep in the tube (BarrelState.depth: 0 at the mouth, 1 at its closure). */barrelDepth?:number;
 /** Up on a section's lip riding a floater (surf-floater.ts). */floater?:boolean}
/** In the pocket: close by the breaking curl, not out on the shoulder. */
export function inPocket(r:Pick<LetterRider,'curl'>){
 const P=COMBO_LETTERS.pocket;return r.curl!==undefined&&Number.isFinite(r.curl)&&r.curl>=-P.behind&&r.curl<=P.ahead;
}
/** What each place asks, for the HUD. */
export const LETTER_HINTS:Readonly<Record<LetterSpot,string>>={critical:'HIT THE LIP IN THE POCKET',high:'BIG AIR',floater:'FLOAT THE SECTION',deep:'DEEP IN THE TUBE',super:'SUPER AIR'};
/** The rider takes this letter now: along the line from it, doing what its place asks. */
export function letterHit(l:ComboLetter,r:LetterRider){
 const C=COMBO_LETTERS,dx=Math.abs(r.x-l.x);
 if(!Number.isFinite(dx)||dx>C.reach[l.spot])return false;
 switch(l.spot){
  case 'critical':return inPocket(r)&&!r.inBarrel&&(r.grounded?r.u>=C.criticalU:r.airHeight>0);
  case 'high':return !r.grounded&&r.airHeight>=C.highHeight;
  case 'floater':return !!r.floater;
  case 'deep':return r.inBarrel&&(r.barrelDepth??0)>=C.deepDepth;
  case 'super':return !r.grounded&&!!r.superAir&&r.airHeight>=C.superHeight;
 }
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
