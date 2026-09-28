/** Original handling profiles, calibrated relative to the existing shortboard.
 * All boards retain the proven contact proxy and collision tests. Visual nose
 * and tail changes stay outside the rider's planted stance. */
export const BOARD_IDS=['shortboard','fish','gun','longboard'] as const;
export type BoardId=typeof BOARD_IDS[number];
export interface BoardHandling {id:BoardId;name:string;description:string;drive:number;drag:number;rail:number;yawInertia:number;rollResponse:number;tubeStability:number;airLift:number;spin:number;flex:number}
export const QUIVER:Readonly<Record<BoardId,Readonly<BoardHandling>>>=Object.freeze({
 shortboard:Object.freeze({id:'shortboard',name:'Performance shortboard',description:'Responsive rail changes and full air lift. Precise tube control.',drive:1,drag:1,rail:1,yawInertia:1,rollResponse:1,tubeStability:1,airLift:1,spin:1,flex:1}),
 fish:Object.freeze({id:'fish',name:'Twin-fin fish',description:'Fast down the line with a loose, playful rail. Lower airs and less hold in heavy turbulence.',drive:1.14,drag:.90,rail:.87,yawInertia:.78,rollResponse:1.10,tubeStability:.92,airLift:.82,spin:.91,flex:.85}),
 longboard:Object.freeze({id:'longboard',name:'Flow longboard',description:'Gliding trim and smooth rail arcs. Stable, with low air lift and slow rotations.',drive:1.06,drag:.84,rail:.82,yawInertia:1.7,rollResponse:.62,tubeStability:1.08,airLift:.60,spin:.56,flex:.72}),
 gun:Object.freeze({id:'gun',name:'Big-wave gun',description:'Strong drive and calm tube tracking. Longer turns and restrained airs.',drive:1.08,drag:.96,rail:1.13,yawInertia:1.48,rollResponse:.73,tubeStability:1.30,airLift:.73,spin:.74,flex:.65}),
});
export const isBoardId=(v:unknown):v is BoardId=>typeof v==='string'&&(BOARD_IDS as readonly string[]).includes(v);
export function getBoardHandling(id?:BoardId):Readonly<BoardHandling>{return QUIVER[id??'shortboard']??QUIVER.shortboard;}
export interface BoardFlexInput {speed:number;compression:number;bank:number;grounded:boolean;time:number}
/** Bounded dynamic flex in metres. Pure and history-free for replay scrubbing. */
export function boardFlexAmount(id:BoardId|undefined,input:BoardFlexInput){
 if(!input.grounded)return 0;
 const safe=(n:number)=>Number.isFinite(n)?n:0;
 const load=Math.max(0,Math.min(1,safe(input.compression)))*Math.max(0,Math.min(1,safe(input.speed)/14));
 return getBoardHandling(id).flex*Math.min(.013,load*(.005+Math.min(.72,Math.abs(safe(input.bank)))*.011));
}
/** Visual shell only: fixed centre deck prevents feet/grabs drifting. */
export function boardVisualPoint(x:number,y:number,z:number,id:BoardId='shortboard',flex=0):[number,number,number]{
 const end=Math.max(0,Math.min(1,(Math.abs(x)-.43)/.5)),ease=end*end*(3-2*end);
 let xx=x,zz=z;
 if(id==='fish'){xx=x*(1-.10*ease);zz=z*(1+.22*ease);if(x<-.66)xx+=.10*ease*Math.exp(-((z/.085)**2));}
 else if(id==='longboard'){xx=x*(1+.48*ease);zz=z*(1+.20*ease);}
 else if(id==='gun'){xx=x*(1+.30*ease);zz=z*(1-.15*ease);}
 return [xx,y+Math.max(0,Math.min(.016,flex))*ease*ease,zz];
}
