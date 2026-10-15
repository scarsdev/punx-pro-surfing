/** Original handling profiles, calibrated relative to the existing shortboard.
 * All boards retain the proven contact proxy and collision tests. Visual nose
 * and tail changes stay outside the rider's planted stance.
 *
 * The quiver by wave size (user, Oct 2026: "we need to add some boards that allow the surfer tad more drive and speed and
 * power and the waves increase in size the user cant always ride their shortboard, bigger boards lose manouvreability
 * but gain drive"; sizes then "fish - around 5'5", Shortboard - around 5'11", Step-Up - around 6'5", Gun - around 7'0",
 * Longboard - around 9'0""): the fish for 2-3 m (squirty, short bursts of speed, less drive, super manoeuvrable, rotates
 * fastest), the shortboard for 3-4 m, the step-up for 4-5 m (more drive to reach the bigger sections), the gun for
 * Waimea and 5-6 m, the longboard for small clean waves. Ridden in waves bigger than its range a board runs short of
 * drive (boardFit); in waves smaller than it, a big board turns stiffly. Only the shortboard is open from the start; the
 * rest are unlocked (board-unlocks.ts). */
export const BOARD_IDS=['shortboard','fish','gun','longboard','stepup'] as const;
export type BoardId=typeof BOARD_IDS[number];
/** The quiver smallest board to biggest, as the menus list it. */
export const QUIVER_ORDER:readonly BoardId[]=['fish','shortboard','stepup','gun','longboard'];
export interface BoardHandling {id:BoardId;name:string;description:string;drive:number;drag:number;rail:number;yawInertia:number;rollResponse:number;tubeStability:number;airLift:number;spin:number;flex:number;
 /** Pumping's push (the speed burst out of each pump and turn exit), times the shortboard's. */
 burst:number;
 /** Length (inches). */
 length:number;
 /** The swell heights (m) it copes with before boardFit bites, and the sizes it is made for as the menus show them. */
 waves:readonly [number,number];madeFor:string}
/** The board mesh's own length (inches, surf-board.ts BOARD: 6'2"): each board's drawn length stretches it. */
export const MESH_LENGTH=74;
const SHORTBOARD:BoardHandling={id:'shortboard',name:'Shortboard 5\'11"',description:'Your everyday board for 3-4 m: responsive rails, full air lift, precise in the tube.',drive:1,drag:1,rail:1,yawInertia:1,rollResponse:1,tubeStability:1,airLift:1,spin:1,flex:1,burst:1,length:71,waves:[2,4],madeFor:'3-4 m'};
export const QUIVER:Readonly<Record<BoardId,Readonly<BoardHandling>>>=Object.freeze({
 shortboard:Object.freeze(SHORTBOARD),
 fish:Object.freeze({id:'fish',name:'Fish 5\'5"',description:'Twin-fin for 2-3 m: squirty bursts of speed from every pump but less drive, turns anywhere on the face, spins fastest in the air.',drive:.92,drag:.98,rail:.84,yawInertia:.66,rollResponse:1.2,tubeStability:.88,airLift:.9,spin:1.25,flex:1.1,burst:1.4,length:65,waves:[1.5,3],madeFor:'2-3 m'} as BoardHandling),
 stepup:Object.freeze({id:'stepup',name:'Step-up 6\'5"',description:'For 4-5 m when the shortboard feels small: more drive to reach the bigger sections, a little less snap.',drive:1.08,drag:.97,rail:1.05,yawInertia:1.18,rollResponse:.88,tubeStability:1.12,airLift:.9,spin:.88,flex:.88,burst:.92,length:77,waves:[3.5,5],madeFor:'4-5 m'} as BoardHandling),
 gun:Object.freeze({id:'gun',name:'Gun 7\'0"',description:'Waimea and 5-6 m: big drive and a calm line in heavy water, long turns and restrained airs.',drive:1.2,drag:.955,rail:1.125,yawInertia:1.53,rollResponse:.71,tubeStability:1.32,airLift:.72,spin:.71,flex:.63,burst:.75,length:84,waves:[5,7],madeFor:'5-6 m+'} as BoardHandling),
 longboard:Object.freeze({id:'longboard',name:'Longboard 9\'0"',description:'Gliding trim and smooth rail arcs for small clean waves. Stable, with low air lift and slow rotations.',drive:1.06,drag:.84,rail:.82,yawInertia:1.7,rollResponse:.62,tubeStability:1.08,airLift:.60,spin:.56,flex:.72,burst:.7,length:108,waves:[.5,3],madeFor:'under 3 m'} as BoardHandling),
});
export const isBoardId=(v:unknown):v is BoardId=>typeof v==='string'&&(BOARD_IDS as readonly string[]).includes(v);
/** The board's length (inches). (`height`: the swell, which no board's length follows now; kept for its callers.) */
export const boardLength=(id?:BoardId,_height?:number)=>getBoardHandling(id).length;
/** A length in feet and inches, 6'4". */
export const feetInches=(inches:number)=>`${Math.floor(inches/12)}'${Math.round(inches%12)}"`;
/** The board's handling. (`height`: the swell, which no board's handling follows itself, boardFit aside; kept for its
 * callers.) */
export function getBoardHandling(id?:BoardId,_height?:number):Readonly<BoardHandling>{return QUIVER[id??'shortboard']??QUIVER.shortboard;}
/** Whether the board carries a deck pad: every board but the longboard (user, Oct 2026: "remove the tail pad from
 * longbaord its best not to use on a longbaord"). The drawn pad and the feet's riding surface both follow it. */
export const boardHasDeckPad=(id?:BoardId|string)=>id!=='longboard';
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
/** Each board's plan shape: width (in), widest point (0 tail .. 1 nose), tail width (share of the widest), the nose's and
 * tail's curves, a swallow tail, and its fins. All from the user's reference boards (Oct 2026: "your fish is wrong
 * shape heres a proper fish outline", then a step-up, gun, shortboard and longboard "here"): the fish a Lost fish (full
 * pointed nose, smooth rails into a wide swallow with pointed tips); the shortboard a Channel Islands (widest at the
 * middle, a straight-tapering pointed nose, a squash tail a third as wide); the step-up an Al Merrick (a long fine nose,
 * a long taper to a narrow pin); the gun an Al Merrick gun (long and narrow, near-parallel rails through a long middle,
 * a long pointed nose and a long taper to a narrow round pin); the longboard a Channel Islands log (a wide round nose,
 * near-parallel rails, a squared tail half as wide). */
export interface BoardPlan {width:number;wide:number;tail:number;noseA:number;noseB:number;tailA:number;tailB:number;swallow?:boolean;fins:'twin'|'thruster'|'single'}
export const BOARD_PLANS:Readonly<Record<BoardId,BoardPlan>>={
 fish:{width:20.5,wide:.5,tail:.42,noseA:2.2,noseB:.7,tailA:2,tailB:.7,swallow:true,fins:'twin'},
 shortboard:{width:19,wide:.5,tail:.33,noseA:1.9,noseB:.85,tailA:2.4,tailB:.7,fins:'thruster'},
 stepup:{width:19,wide:.52,tail:.06,noseA:2,noseB:1,tailA:2.3,tailB:.8,fins:'thruster'},
 gun:{width:18.75,wide:.5,tail:.11,noseA:2.6,noseB:.9,tailA:2.6,tailB:.82,fins:'thruster'},
 longboard:{width:22.5,wide:.55,tail:.53,noseA:4.5,noseB:.5,tailA:3.4,tailB:.85,fins:'single'},
};

/** The swallow's notch, its depth as a share of the board's length. */
export const SWALLOW_DEPTH=.04;
/** The board's half width at t along it (0 tail .. 1 nose), as a share of its widest. */
export function boardPlanShare(id:BoardId,t:number){
 const S=BOARD_PLANS[id];
 if(t>=S.wide){const u=(t-S.wide)/(1-S.wide);return Math.pow(Math.max(0,1-Math.pow(u,S.noseA)),S.noseB);}
 const u=(S.wide-t)/S.wide;return S.tail+(1-S.tail)*Math.pow(Math.max(0,1-Math.pow(u,S.tailA)),S.tailB);
}
/** The board mesh's own half width (m) along it, every 4 cm from its tail (x -0.94 m) to its nose (+0.94 m): the
 * hull of surf-board-visual.ts, the 6'2" x 19" shortboard (surf-quiver.test.ts checks it against the mesh). */
export const MESH_HALF_WIDTH=[.113,.1443,.1561,.1649,.177,.1862,.1952,.2034,.2104,.2159,.2199,.2238,.2276,.2311,.2342,.2369,.239,.2405,.2412,.2412,.2408,.24,.2389,.2375,.236,.2343,.2316,.2278,.2216,.2161,.2102,.2041,.1978,.1911,.1836,.1753,.1663,.1566,.1464,.1356,.1234,.1099,.0952,.0797,.0579,.0394,.0196,0] as const;
export function meshHalfWidth(x:number){
 const f=Math.max(0,Math.min(MESH_HALF_WIDTH.length-1,(x+.94)/.04)),i=Math.min(MESH_HALF_WIDTH.length-2,Math.floor(f));
 return MESH_HALF_WIDTH[i]+(MESH_HALF_WIDTH[i+1]-MESH_HALF_WIDTH[i])*(f-i);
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
 * length (`length`, inches; the mesh is the 6'2" shortboard) and every station's width to the board's plan outline
 * (BOARD_PLANS, the same the board select draws), with the fish's swallow notch cut into its tail. */
export function boardVisualPoint(x:number,y:number,z:number,id:BoardId='shortboard',flex=0,length=boardLength(id)):[number,number,number]{
 const end=Math.max(0,Math.min(1,(Math.abs(x)-.43)/.5)),ease=end*end*(3-2*end),stretch=length/MESH_LENGTH-1;
 const P=BOARD_PLANS[id],half=MESH_LENGTH*.0254/2*(1+stretch);
 let xx=x*(1+stretch*ease);
 const t=Math.max(0,Math.min(1,(xx+half)/(2*half))),target=P.width*.0254/2*boardPlanShare(id,t);
 // (Eased toward the tips, where both widths run to nothing; up to 12x, so the log's round nose comes out of the
 // shortboard's point.)
 const ratio=Math.max(.2,Math.min(12,(target+.012)/(meshHalfWidth(x)+.012)));
 const zz=z*ratio;
 if(P.swallow){
  // The notch: the tail's centre pushed forward up to SWALLOW_DEPTH of the length, a V out to the tips, over the last
  // 18% (never folding the hull: its shift falls slower than the hull runs).
  const tw=P.tail*P.width*.0254/2,depth=SWALLOW_DEPTH*2*half,last=Math.max(0,1-(xx+half)/(.18*2*half));
  xx+=depth*last*Math.pow(Math.max(0,1-Math.abs(zz)/Math.max(.01,tw)),1.5);
 }
 return [xx,y+Math.max(0,Math.min(.016,flex))*ease*ease,zz];
}
