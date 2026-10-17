/**
 * C-O-M-B-O (user's v1 scope, Oct 16 2026): five letters on one wave, THPS's S-K-A-T-E for surfing. Collect all five on
 * a single wave without falling; a wipeout loses them, and every wave lays them out fresh. They follow the natural line
 * down a wave (the scope: pocket → wall → lip → barrel → shoulder), placed from this wave's own sections so a good
 * surfer collects them in flow:
 * - C low in the pocket, just after the drop;
 * - O up the open wall;
 * - M at the lip, on the wave's first air section if it has one there (a top turn, a re-entry or an air takes it);
 * - B inside a barrel section, or above the lip (an air) where this wave has none;
 * - O high above the lip off the wave's last air section, or its end section: only a super air (a full Flowmeter's air,
 *   surf-super-air.ts) gets up there (the user, Oct 17 2026: "at least one super air requirement to reach one of the
 *   combo letters"), so the line's moves build the flow that takes the last letter.
 * A letter sits at a place on the break (metres down the line, `x`) and a height on the face (`u`, the rider's own face
 * coordinate: about 1/7 at the trough, 2/7 at the crest), so it rides the face when the rider gets there.
 */
export const COMBO_WORD=['C','O','M','B','O'] as const;
export type LetterSpot='pocket'|'wall'|'lip'|'barrel'|'air'|'super';
export interface ComboLetter {readonly index:number;readonly char:string;readonly spot:LetterSpot;readonly x:number;readonly u:number;collected:boolean}
export const COMBO_LETTERS={
 /** Metres down the line from where the ride starts. A break shorter than `span` from there squeezes them in. */
 at:{pocket:14,wall:42,lip:72,super:150},span:150,
 /** The M takes the first air section in this stretch; a barrel section from `barrelFrom` on takes the B. */
 lipStretch:[55,105],barrelFrom:25,
 /** Letters keep this far apart, and this far short of the break's end. */minGap:18,endMargin:20,
 /** Where each spot's letter sits on the face. */
 u:{pocket:.16,wall:.205,lip:.245,barrel:.2,air:.25,super:.25} as Readonly<Record<LetterSpot,number>>,
 /** Reach along the line (m) and up the face (u); a barrel or an air letter, along the line only. */
 reach:{x:2.6,u:.035,barrel:6,air:4,super:7},
 /** The M is taken at the lip (from this u) or in the air off it; the air B only airborne at least this high (m). */
 lipU:.228,airHeight:.8,
 /** The super-air letter: taken in a super air at least this high (m). */superHeight:1.5,
} as const;

/** This wave's letters: from where the ride starts (`startX`) to the break's end (`endX`; none: the pool), with the wave's
 * air sections and barrel sections (metres down the line) as places for the M and the B. */
export function placeComboLetters(o:{startX:number;endX?:number;air?:readonly number[];barrel?:readonly number[]}):ComboLetter[]{
 const C=COMBO_LETTERS,end=o.endX!==undefined&&Number.isFinite(o.endX)?o.endX-C.endMargin:o.startX+C.span;
 const scale=Math.max(.35,Math.min(1,(end-o.startX)/C.span)),at=(metres:number)=>o.startX+metres*scale,gap=C.minGap*scale;
 const ahead=(xs:readonly number[]|undefined,from:number,to=end)=>(xs??[]).filter(x=>Number.isFinite(x)&&x>=from&&x<=to).sort((a,b)=>a-b);
 const pocket=at(C.at.pocket),wall=at(C.at.wall);
 const lip=ahead(o.air,at(C.lipStretch[0]),at(C.lipStretch[1]))[0]??at(C.at.lip);
 const taken=[pocket,wall,lip],clear=(x:number)=>taken.every(t=>Math.abs(t-x)>=gap);
 const tube=ahead(o.barrel,at(C.barrelFrom)).find(clear);
 const air=tube===undefined?ahead(o.air,lip+gap).find(clear):undefined;
 const b:[LetterSpot,number]=tube!==undefined?['barrel',tube]:['air',air??Math.min(end,lip+2*gap)];
 taken.push(b[1]);
 // The last O: off the last air section past the others, else as far down the line as the others leave room for.
 const launch=ahead(o.air,Math.max(...taken)+gap).at(-1);
 const high=launch??Math.min(end,Math.max(at(C.at.super),Math.max(...taken)+gap*1.5));
 const spots:[LetterSpot,number][]=[['pocket',pocket],['wall',wall],['lip',lip],b,['super',high]];
 return spots.map(([spot,x],index)=>({index,char:COMBO_WORD[index],spot,x,u:C.u[spot],collected:false}));
}

export interface LetterRider {x:number;u:number;grounded:boolean;/** Height above the face (m) while airborne. */airHeight:number;inBarrel:boolean;
 /** Airborne in a super air. */superAir?:boolean}
/** The rider takes this letter now. */
export function letterHit(l:ComboLetter,r:LetterRider){
 const C=COMBO_LETTERS,dx=Math.abs(r.x-l.x);
 if(!Number.isFinite(dx))return false;
 switch(l.spot){
  case 'barrel':return r.inBarrel&&dx<=C.reach.barrel;
  case 'air':return !r.grounded&&r.airHeight>=C.airHeight&&dx<=C.reach.air;
  case 'super':return !r.grounded&&!!r.superAir&&r.airHeight>=C.superHeight&&dx<=C.reach.super;
  case 'lip':return dx<=C.reach.x&&(!r.grounded||r.u>=C.lipU);
  default:return r.grounded&&!r.inBarrel&&dx<=C.reach.x&&Math.abs(r.u-l.u)<=C.reach.u;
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
