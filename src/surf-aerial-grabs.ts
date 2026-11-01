import {airTrickPace} from './air-trick-pace';
export type AerialGrabId='nose'|'mute'|'indy'|'stalefish'|'tail'|'judo'|'melon'|'method'|'benihana';
export const AERIAL_GRABS:readonly {id:AerialGrabId;label:string;direction:string;x:number;y:number}[]=[
 {id:'nose',label:'Nose grab',direction:'↑',x:0,y:-1},
 {id:'mute',label:'Mute',direction:'↗',x:1,y:-1},
 {id:'indy',label:'Indy',direction:'→',x:1,y:0},
 {id:'stalefish',label:'Stalefish',direction:'↘',x:1,y:1},
 {id:'tail',label:'Tail grab',direction:'↓',x:0,y:1},
 {id:'benihana',label:'Benihana',direction:'↙',x:-1,y:1},
 {id:'melon',label:'Melon',direction:'←',x:-1,y:0},
 {id:'method',label:'Method',direction:'↖',x:-1,y:-1},
];
export const grabLabel=(id:AerialGrabId)=>id==='judo'?'Judo':AERIAL_GRABS.find(g=>g.id===id)!.label;
/** Discrete D-pad, arrow or quantized left-stick direction. Circle alone is Indy. */
export function selectAerialGrab(circle:boolean,x:number,y:number):AerialGrabId|null{
 if(!circle)return null;
 x=Number.isFinite(x)?Math.sign(x):0;y=Number.isFinite(y)?Math.sign(y):0;
 return AERIAL_GRABS.find(g=>g.x===x&&g.y===y)?.id??'indy';
}
export interface AerialGrabState {id:AerialGrabId|null;weight:number;heldTime:number;performed:AerialGrabId[]}
export const createAerialGrab=():AerialGrabState=>({id:null,weight:0,heldTime:0,performed:[]});
/** A grab's hold-in (hand to the rail), the hold that counts it and its let-go (s), at today's pace: a novice's take
 * longer (air-trick-pace.ts). */
export const AERIAL_GRAB_TIMING={acquire:.16,credit:.1,release:.12} as const;
/** Release an old contact before acquiring another. Never drag a gripping hand
 * across the deck. All time is fixed-step simulation time, including pauses. */
export function stepAerialGrab(a:AerialGrabState,requested:AerialGrabId|null,eligible:boolean,dt:number,pace=airTrickPace()){
 if(dt<=0||!Number.isFinite(dt))return;
 const wanted=eligible?requested:null,G=AERIAL_GRAB_TIMING;
 if(a.id!==wanted&&a.weight>0){a.weight=Math.max(0,a.weight-dt/(G.release*pace));a.heldTime=0;return;}
 if(a.weight===0&&a.id!==wanted){a.id=wanted;a.heldTime=0;}
 if(!a.id){a.weight=0;return;}
 a.weight=Math.min(1,a.weight+dt/(G.acquire*pace));
 if(a.weight>.9){a.heldTime+=dt;if(a.heldTime>=G.credit*pace&&!a.performed.includes(a.id))a.performed.push(a.id);}
}
