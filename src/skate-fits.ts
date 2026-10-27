/**
 * Skate wear: whole fits a surfer can paddle out in instead of boardshorts (user, Oct 2026: "redress our surfers in
 * full skate wear as an unlock"). Every piece is the game's own, cut from the surfer's body (skate-wear.ts): no brand,
 * band or other game's art (the ReSkate mods the look came from are reference only). A fit is a set of pieces and
 * their colours; SURF (boardshorts, as before) is always open, the rest are unlocks, kept like the boards
 * (board-unlocks.ts): earned fits saved here, every fit open in a dev build (?fits=locked shows a player's locks).
 */
export const SKATE_TOPS=['hoodie','hoodie-up'] as const;
export const SKATE_BOTTOMS=['jeans','cargos'] as const;
export const SKATE_HATS=['beanie','ushanka','cap'] as const;
export type SkateTop=typeof SKATE_TOPS[number];
export type SkateBottom=typeof SKATE_BOTTOMS[number];
export type SkateHat=typeof SKATE_HATS[number];
/** How a fabric is printed (skate-wear.ts draws each in its shader, from the garment's rest shape). */
export type FabricPattern='solid'|'heather'|'denim'|'camo'|'fur';
/** `color` the main colour; `color2`/`color3`/`color4` a pattern's others (denim: the dark wash and the seam thread;
 * camo: its blotches). */
export interface Fabric {pattern:FabricPattern;color:number;color2?:number;color3?:number;color4?:number}
export interface SkateFit {
 id:string;name:string;
 /** One line under the name at Select Surfer. */
 blurb:string;
 top?:{piece:SkateTop;fabric:Fabric;/** Drawstrings and stitching. */trim:number};
 bottom?:{piece:SkateBottom;fabric:Fabric};
 hat?:{piece:SkateHat;fabric:Fabric};
 shades?:boolean;
 backpack?:{color:number;trim:number};
}
export const SURF_FIT_ID='surf';
export const SKATE_FITS:readonly SkateFit[]=[
 {id:SURF_FIT_ID,name:'SURF',blurb:'Boardshorts, as you paddle out.'},
 {id:'hood-up',name:'HOOD UP',blurb:'Black hoodie, hood up, city camo cargos and a backpack.',
  top:{piece:'hoodie-up',fabric:{pattern:'solid',color:0x17181b},trim:0xe8e4da},
  bottom:{piece:'cargos',fabric:{pattern:'camo',color:0x4b4d50,color2:0x2a2b2e,color3:0x77787a,color4:0x151618}},
  backpack:{color:0x1d1e21,trim:0x3a3c40}},
 {id:'street',name:'STREET',blurb:'Grey marl hoodie, baggy blue jeans, black beanie and shades.',
  top:{piece:'hoodie',fabric:{pattern:'heather',color:0x6f7175,color2:0x4a4c50},trim:0xf2f0ea},
  bottom:{piece:'jeans',fabric:{pattern:'denim',color:0x5b7ca8,color2:0x22345a,color3:0xc8913f}},
  hat:{piece:'beanie',fabric:{pattern:'solid',color:0x151517}},shades:true},
 {id:'woodland',name:'WOODLAND',blurb:'Woodland camo hoodie, khaki cargos and a blaze orange beanie.',
  top:{piece:'hoodie',fabric:{pattern:'camo',color:0x5f6a3e,color2:0x3d4a2c,color3:0x8a7a52,color4:0x1f2118},trim:0x2b2c22},
  bottom:{piece:'cargos',fabric:{pattern:'solid',color:0x8d7f5c}},
  hat:{piece:'beanie',fabric:{pattern:'solid',color:0xe0611f}}},
 {id:'cold-water',name:'COLD WATER',blurb:'Navy hoodie, charcoal jeans and a fur trapper hat.',
  top:{piece:'hoodie',fabric:{pattern:'solid',color:0x1d2a44},trim:0xd9d4c6},
  bottom:{piece:'jeans',fabric:{pattern:'denim',color:0x55575c,color2:0x222326,color3:0x8e8a80}},
  hat:{piece:'ushanka',fabric:{pattern:'fur',color:0x6b5038,color2:0x3a2a1d}}},
 {id:'denim',name:'DENIM',blurb:'No shirt, light wash baggy jeans, a flipped brim trucker and shades.',
  bottom:{piece:'jeans',fabric:{pattern:'denim',color:0x8eaacb,color2:0x3d5a86,color3:0xd09a48}},
  hat:{piece:'cap',fabric:{pattern:'solid',color:0xf1eee6,color2:0x1a1b1e}},shades:true},
 {id:'late-night',name:'LATE NIGHT',blurb:'Purple hoodie, hood up, black jeans and a backpack.',
  top:{piece:'hoodie-up',fabric:{pattern:'solid',color:0x3c2466},trim:0xd8343a},
  bottom:{piece:'jeans',fabric:{pattern:'denim',color:0x2b2b30,color2:0x111114,color3:0x55555c}},
  backpack:{color:0x101012,trim:0x4b2d7a}},
];
export const skateFit=(id:string|undefined)=>SKATE_FITS.find(f=>f.id===id);
export const isSkateFitId=(v:unknown):v is string=>typeof v==='string'&&SKATE_FITS.some(f=>f.id===v);

export const SKATE_FIT_KEY='breakwater-skate-fit-v1';
export const SKATE_FIT_UNLOCKS_KEY='breakwater-skate-fit-unlocks-v1';
/** The window event a new fit is announced with (the rider on the wave changes into it: skate-wear.ts). */
export const SKATE_FIT_EVENT='breakwater:skate-fit';
type Read=Pick<Storage,'getItem'>;type Write=Pick<Storage,'getItem'|'setItem'>;
/** Whether this is a dev build with every fit open (a player's locks with ?fits=locked). */
export function fitsDevOpen(query?:URLSearchParams){
 const dev=(import.meta as unknown as {env?:{DEV?:boolean}}).env?.DEV===true;
 return dev&&query?.get('fits')!=='locked';
}
/** The fits the player has: SURF and any earned (saved), or all in a dev build. */
export function unlockedSkateFits(storage?:Read,devOpen=false):ReadonlySet<string>{
 if(devOpen)return new Set(SKATE_FITS.map(f=>f.id));
 let saved:string[]=[];try{const raw=JSON.parse(storage?.getItem(SKATE_FIT_UNLOCKS_KEY)??'[]');if(Array.isArray(raw))saved=raw.filter(isSkateFitId);}catch{/* none saved */}
 return new Set([SURF_FIT_ID,...saved]);
}
/** Earn a fit: kept from now on. (How they're earned is still to be decided, as for the boards.) */
export function unlockSkateFit(storage:Write|undefined,id:string){
 if(!isSkateFitId(id))return;const open=new Set(unlockedSkateFits(storage));if(open.has(id))return;open.add(id);
 try{storage?.setItem(SKATE_FIT_UNLOCKS_KEY,JSON.stringify([...open].filter(f=>f!==SURF_FIT_ID)));}catch{/* kept for this visit only */}
}
/** The fit the player last chose, if they still have it (otherwise SURF). */
export function readSkateFit(storage?:Read,devOpen=false):SkateFit{
 let id:string|null=null;try{id=storage?.getItem(SKATE_FIT_KEY)??null;}catch{/* none saved */}
 return id&&unlockedSkateFits(storage,devOpen).has(id)?skateFit(id)!:SKATE_FITS[0];
}
/** Wear a fit from now on (a locked one is not kept), and tell the rider on the wave. */
export function saveSkateFit(storage:Write|undefined,id:string,devOpen=false){
 if(!unlockedSkateFits(storage,devOpen).has(id))return false;
 try{storage?.setItem(SKATE_FIT_KEY,id);}catch{/* worn for this visit only */}
 if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(SKATE_FIT_EVENT,{detail:id}));
 return true;
}
