import type {BoardshortPanel} from './select-boardshorts';

/** The player's own boardshort colour (the user, Nov 26 2026: "option to change surfers boardshort colour", "press r1
 * L1 on player select screen"). One pick for whoever he rides as, saved; the first is each surfer's own pair (black,
 * or his jean shorts). The side panel's print stays the surfer's. */
export const SHORTS_COLOURS:readonly {id:string;name:string;cloth?:number}[]=[
 {id:'own',name:"Surfer's Own"},
 {id:'black',name:'Black'},
 {id:'navy',name:'Navy',cloth:0x1c2c5c},
 {id:'blue',name:'Blue',cloth:0x1f5fd0},
 {id:'aqua',name:'Aqua',cloth:0x1fb6c4},
 {id:'green',name:'Green',cloth:0x2f8a3c},
 {id:'yellow',name:'Yellow',cloth:0xf2c61f},
 {id:'orange',name:'Orange',cloth:0xf07a1c},
 {id:'red',name:'Red',cloth:0xc8262c},
 {id:'pink',name:'Pink',cloth:0xf04f9c},
 {id:'purple',name:'Purple',cloth:0x6a3fb8},
 {id:'white',name:'White',cloth:0xe8e6de},
];
export const SHORTS_COLOUR_KEY='punx-shorts-colour';
export function readShortsColour(){
 let id='own';try{id=localStorage.getItem(SHORTS_COLOUR_KEY)??'own';}catch{}
 return Math.max(0,SHORTS_COLOURS.findIndex(c=>c.id===id));
}
/** The next (or the one before), saved; its place in the list. */
export function stepShortsColour(by:number){
 const n=SHORTS_COLOURS.length,next=((readShortsColour()+by)%n+n)%n;
 try{localStorage.setItem(SHORTS_COLOUR_KEY,SHORTS_COLOURS[next].id);}catch{}
 return next;
}
/** A surfer's panel on the player's pick of cloth. */
export function playerShorts(panel:BoardshortPanel,pick=readShortsColour()):BoardshortPanel{
 const colour=SHORTS_COLOURS[pick];if(!colour||colour.id==='own')return panel;
 return {...panel,cloth:colour.cloth,plain:true};
}
