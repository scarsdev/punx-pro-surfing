import type * as T from 'three';
export interface FinishVenueKit {
 root:T.Group;
 part(geometry:T.BufferGeometry,color:number,position:number[]):void;
 box(size:number[],position:number[],color:number):void;
 rod(from:number[],to:number[],radius:number,color:number):void;
 canopy(x:number,z:number,width:number,depth:number,label:string):void;
 sign(text:string,width:number,height:number,position:number[],background?:string,foreground?:string):T.Mesh;
}
