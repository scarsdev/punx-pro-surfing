import {PANEL_STYLES,type BoardshortPanel} from './select-boardshorts';

/** The player's own boardshort colour (the user, Nov 26 2026: "option to change surfers boardshort colour", "press r1
 * L1 on player select screen"). One pick for whoever he rides as, saved; the first is each surfer's own pair (black,
 * or his jean shorts). Then (the same day: "colour and design sometimes a user might not like the design - r1 cycles
 * colour l1 cycles design") the side panel's print too: the surfer's own, none, or any of the prints, in his colours. */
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
const DESIGN_NAMES:Record<typeof PANEL_STYLES[number],string>={solid:'Solid Stripe',twin:'Twin Stripe',pinstripes:'Pinstripes',chevron:'Chevrons',check:'Check',diagonal:'Diagonals',dots:'Dots',zigzag:'Zigzag',tartan:'Tartan',leopard:'Leopard',camo:'Camo',hazard:'Hazard',patches:'Patches'};
export const SHORTS_DESIGNS:readonly {id:string;name:string;style?:typeof PANEL_STYLES[number]}[]=[
 {id:'own',name:"Surfer's Own"},{id:'none',name:'Plain'},...PANEL_STYLES.map(style=>({id:style,name:DESIGN_NAMES[style],style})),
];
export const SHORTS_DESIGN_KEY='punx-shorts-design';
export function readShortsDesign(){
 let id='own';try{id=localStorage.getItem(SHORTS_DESIGN_KEY)??'own';}catch{}
 return Math.max(0,SHORTS_DESIGNS.findIndex(d=>d.id===id));
}
export function stepShortsDesign(by:number){
 const n=SHORTS_DESIGNS.length,next=((readShortsDesign()+by)%n+n)%n;
 try{localStorage.setItem(SHORTS_DESIGN_KEY,SHORTS_DESIGNS[next].id);}catch{}
 return next;
}
/** A surfer's panel on the player's pick of cloth and print. */
export function playerShorts(panel:BoardshortPanel,pick=readShortsColour(),print=readShortsDesign()):BoardshortPanel{
 const colour=SHORTS_COLOURS[pick],design=SHORTS_DESIGNS[print];let worn=panel;
 if(design?.id==='none')worn={...worn,style:'solid',width:0};
 // (A print with two colours on a surfer whose own has one: its second is cream.)
 else if(design?.style)worn={...worn,style:design.style,width:Math.max(.13,panel.width),color2:panel.color2||0xf2f2ee};
 if(colour&&colour.id!=='own')worn={...worn,cloth:colour.cloth,plain:true};
 return worn;
}
