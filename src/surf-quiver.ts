/** Original handling profiles, calibrated relative to the existing shortboard.
 * All boards retain the proven contact proxy and collision tests. Visual nose
 * and tail changes stay outside the rider's planted stance.
 *
 * The quiver by wave size (user, Oct 2026: "we need to add some boards that allow the surfer tad more drive and speed and
 * power and the waves increase in size the user cant always ride their shortboard, bigger boards lose manouvreability
 * but gain drive"): the fish 5'5" for 2-3 m (squirty, short bursts of speed, less drive, super manoeuvrable, rotates
 * fastest), the shortboard 6'2" for 3-4 m, the step-up 6'4" for 4-5 m (more drive to reach the bigger sections), the
 * gun 6'8"-7'2" for Waimea and 5-6 m (sized to the swell), the longboard for small clean waves. Ridden in waves bigger
 * than its range a board runs short of drive (boardFit); in waves smaller than it, a big board turns stiffly. */
export const BOARD_IDS=['shortboard','fish','gun','longboard','stepup'] as const;
export type BoardId=typeof BOARD_IDS[number];
/** The quiver smallest board to biggest, as the menus list it. */
export const QUIVER_ORDER:readonly BoardId[]=['fish','shortboard','stepup','gun','longboard'];
export interface BoardHandling {id:BoardId;name:string;description:string;drive:number;drag:number;rail:number;yawInertia:number;rollResponse:number;tubeStability:number;airLift:number;spin:number;flex:number;
 /** Pumping's push (the speed burst out of each pump and turn exit), times the shortboard's. */
 burst:number;
 /** Length (inches): the gun's is sized to the swell (gunLength). */
 length:number;
 /** The swell heights (m) it copes with before boardFit bites, and the sizes it is made for as the menus show them. */
 waves:readonly [number,number];madeFor:string}
const SHORTBOARD:BoardHandling={id:'shortboard',name:'Shortboard 6\'2"',description:'Your everyday board for 3-4 m: responsive rails, full air lift, precise in the tube.',drive:1,drag:1,rail:1,yawInertia:1,rollResponse:1,tubeStability:1,airLift:1,spin:1,flex:1,burst:1,length:74,waves:[2,4],madeFor:'3-4 m'};
/** The gun at its two ends, 6'8" and 7'2": longer, more drive and a calmer line, slower to turn and to rotate. */
const GUN_SHORT={drive:1.15,drag:.96,rail:1.1,yawInertia:1.4,rollResponse:.76,tubeStability:1.25,airLift:.76,spin:.76,flex:.7,burst:.8} as const;
const GUN_LONG={drive:1.22,drag:.95,rail:1.14,yawInertia:1.6,rollResponse:.68,tubeStability:1.35,airLift:.7,spin:.68,flex:.6,burst:.72} as const;
export const GUN_LENGTHS={min:80,max:86,step:2} as const;
export const QUIVER:Readonly<Record<BoardId,Readonly<BoardHandling>>>=Object.freeze({
 shortboard:Object.freeze(SHORTBOARD),
 fish:Object.freeze({id:'fish',name:'Fish 5\'5"',description:'Twin-fin for 2-3 m: squirty bursts of speed from every pump but less drive, turns anywhere on the face, spins fastest in the air.',drive:.92,drag:.98,rail:.84,yawInertia:.66,rollResponse:1.2,tubeStability:.88,airLift:.9,spin:1.25,flex:1.1,burst:1.4,length:65,waves:[1.5,3],madeFor:'2-3 m'} as BoardHandling),
 stepup:Object.freeze({id:'stepup',name:'Step-up 6\'4"',description:'For 4-5 m when the shortboard feels small: more drive to reach the bigger sections, a little less snap.',drive:1.08,drag:.97,rail:1.05,yawInertia:1.18,rollResponse:.88,tubeStability:1.12,airLift:.9,spin:.88,flex:.88,burst:.92,length:76,waves:[3.5,5],madeFor:'4-5 m'} as BoardHandling),
 gun:Object.freeze({id:'gun',name:'Gun 6\'8"-7\'2"',description:'Waimea and 5-6 m: big drive and a calm line in heavy water, long turns and restrained airs. Sized to the swell, 6\'8" to 7\'2".',...GUN_SHORT,length:GUN_LENGTHS.min,waves:[5,7],madeFor:'5-6 m+'} as BoardHandling),
 longboard:Object.freeze({id:'longboard',name:'Longboard 9\'0"',description:'Gliding trim and smooth rail arcs for small clean waves. Stable, with low air lift and slow rotations.',drive:1.06,drag:.84,rail:.82,yawInertia:1.7,rollResponse:.62,tubeStability:1.08,airLift:.60,spin:.56,flex:.72,burst:.7,length:108,waves:[.5,3],madeFor:'under 3 m'} as BoardHandling),
});
export const isBoardId=(v:unknown):v is BoardId=>typeof v==='string'&&(BOARD_IDS as readonly string[]).includes(v);
/** The gun's length (inches) for this swell (m): 6'8" up to 5 m, 2" longer each third of a metre, 7'2" from 6 m. */
export function gunLength(height?:number){
 const h=Number.isFinite(height)?height!:5,t=Math.max(0,Math.min(1,h-5));
 return GUN_LENGTHS.min+Math.round(t*(GUN_LENGTHS.max-GUN_LENGTHS.min)/GUN_LENGTHS.step)*GUN_LENGTHS.step;
}
/** The board's length (inches) in this swell (m). */
export const boardLength=(id?:BoardId,height?:number)=>id==='gun'?gunLength(height):getBoardHandling(id).length;
/** A length in feet and inches, 6'4". */
export const feetInches=(inches:number)=>`${Math.floor(inches/12)}'${Math.round(inches%12)}"`;
/** The board's handling; the gun's by its length in this swell (height, m). */
export function getBoardHandling(id?:BoardId,height?:number):Readonly<BoardHandling>{
 const board=QUIVER[id??'shortboard']??QUIVER.shortboard;
 if(board.id!=='gun'||height===undefined)return board;
 const length=gunLength(height),t=(length-GUN_LENGTHS.min)/(GUN_LENGTHS.max-GUN_LENGTHS.min);if(t<=0)return board;
 const mix={} as Record<keyof typeof GUN_SHORT,number>;
 for(const k of Object.keys(GUN_SHORT) as (keyof typeof GUN_SHORT)[])mix[k]=GUN_SHORT[k]+(GUN_LONG[k]-GUN_SHORT[k])*t;
 return {...board,...mix,length};
}
/** How a board copes with this swell (m): ridden in waves over its range it runs short of drive to keep up with the
 * bigger, faster sections (7% a metre, to 80%); a board too big for the waves turns stiffly (7% a metre, to 80%). */
export const BOARD_FIT={perMetre:.07,floor:.8} as const;
export function boardFit(id?:BoardId,height?:number){
 const h=Number.isFinite(height)?height!:undefined,[lo,hi]=getBoardHandling(id).waves;
 if(h===undefined)return {drive:1,turn:1};
 const f=(m:number)=>Math.max(BOARD_FIT.floor,1-BOARD_FIT.perMetre*Math.max(0,m));
 return {drive:f(h-hi),turn:f(lo-h)};
}
/** The board made for this swell (m). */
export function recommendedBoard(height:number):BoardId{
 if(!Number.isFinite(height))return 'shortboard';
 return height>=5?'gun':height>=4?'stepup':height>=3?'shortboard':'fish';
}
export interface BoardFlexInput {speed:number;compression:number;bank:number;grounded:boolean;time:number}
/** Bounded dynamic flex in metres. Pure and history-free for replay scrubbing. */
export function boardFlexAmount(id:BoardId|undefined,input:BoardFlexInput){
 if(!input.grounded)return 0;
 const safe=(n:number)=>Number.isFinite(n)?n:0;
 const load=Math.max(0,Math.min(1,safe(input.compression)))*Math.max(0,Math.min(1,safe(input.speed)/14));
 return getBoardHandling(id).flex*Math.min(.013,load*(.005+Math.min(.72,Math.abs(safe(input.bank)))*.011));
}
/** Visual shell only: fixed centre deck prevents feet/grabs drifting. The nose and tail stretch to the board's real
 * length (`length`, inches; the mesh is the 6'2" shortboard). */
export function boardVisualPoint(x:number,y:number,z:number,id:BoardId='shortboard',flex=0,length=boardLength(id)):[number,number,number]{
 const end=Math.max(0,Math.min(1,(Math.abs(x)-.43)/.5)),ease=end*end*(3-2*end),stretch=length/SHORTBOARD.length-1;
 let xx=x,zz=z;
 if(id==='fish'){xx=x*(1+stretch*ease);zz=z*(1+.22*ease);if(x<-.66)xx+=.10*ease*Math.exp(-((z/.085)**2));}
 else if(id==='longboard'){xx=x*(1+.48*ease);zz=z*(1+.20*ease);}
 else if(id==='gun'){xx=x*(1+stretch*ease);zz=z*(1-.16*ease);}
 else if(id==='stepup'){xx=x*(1+stretch*ease);zz=z*(1-.07*ease);}
 return [xx,y+Math.max(0,Math.min(.016,flex))*ease*ease,zz];
}
