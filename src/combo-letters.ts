/**
 * C-O-M-B-O (user's v1 scope, Oct 16 2026): five letters on one wave, THPS's S-K-A-T-E for surfing. Collect all five on
 * a single wave without falling; a wipeout loses them, and every wave lays them out fresh. They follow the natural line
 * down a wave (the scope: pocket → wall → lip → barrel → shoulder), placed from this wave's own sections so a good
 * surfer collects them in flow:
 * - C low in the pocket, just after the drop;
 * - O up the open wall;
 * - M at the lip, on the wave's first air section if it has one there (a top turn, a re-entry or an air takes it);
 * - B inside a barrel section, or above the lip (an air) where this wave has none;
 * - O out on the shoulder.
 * A letter sits at a place on the break (metres down the line, `x`) and a height on the face (`u`, the rider's own face
 * coordinate: about 1/7 at the trough, 2/7 at the crest), so it rides the face when the rider gets there.
 */
export const COMBO_WORD=['C','O','M','B','O'] as const;
export type LetterSpot='pocket'|'wall'|'lip'|'barrel'|'air'|'shoulder';
export interface ComboLetter {readonly index:number;readonly char:string;readonly spot:LetterSpot;readonly x:number;readonly u:number;collected:boolean}
export const COMBO_LETTERS={
 /** Metres down the line from where the ride starts. A break shorter than `span` from there squeezes them in. */
 at:{pocket:14,wall:42,lip:72,shoulder:150},span:150,
 /** The M takes the first air section in this stretch; a barrel section from `barrelFrom` on takes the B. */
 lipStretch:[55,105],barrelFrom:25,
 /** Letters keep this far apart, and this far short of the break's end. */minGap:18,endMargin:20,
 /** Where each spot's letter sits on the face. */
 u:{pocket:.16,wall:.205,lip:.245,barrel:.2,air:.25,shoulder:.17} as Readonly<Record<LetterSpot,number>>,
 /** Reach along the line (m) and up the face (u); a barrel or an air letter, along the line only. */
 reach:{x:2.6,u:.035,barrel:6,air:4},
 /** The M is taken at the lip (from this u) or in the air off it; the air B only airborne at least this high (m). */
 lipU:.228,airHeight:.8,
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
 const shoulder=Math.min(end,Math.max(at(C.at.shoulder),Math.max(...taken)+gap*1.5));
 const spots:[LetterSpot,number][]=[['pocket',pocket],['wall',wall],['lip',lip],b,['shoulder',shoulder]];
 return spots.map(([spot,x],index)=>({index,char:COMBO_WORD[index],spot,x,u:C.u[spot],collected:false}));
}

export interface LetterRider {x:number;u:number;grounded:boolean;/** Height above the face (m) while airborne. */airHeight:number;inBarrel:boolean}
/** The rider takes this letter now. */
export function letterHit(l:ComboLetter,r:LetterRider){
 const C=COMBO_LETTERS,dx=Math.abs(r.x-l.x);
 if(!Number.isFinite(dx))return false;
 switch(l.spot){
  case 'barrel':return r.inBarrel&&dx<=C.reach.barrel;
  case 'air':return !r.grounded&&r.airHeight>=C.airHeight&&dx<=C.reach.air;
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
