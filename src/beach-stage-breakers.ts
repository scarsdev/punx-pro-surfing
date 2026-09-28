import * as T from 'three';
import {beachEdge} from './beach-stage-environment';
import {createShoreBreakReef} from './shorebreak-reef';

// This beach runs along Z, with water to the right (+X). The staged breaker's
// positive across distance travels towards shore. Keep it away from the bathers.
export function placeBeachBreaker(along:number,across:number,set:number,out:T.Vector3){
 const z=-2-along;
 // Tighter cross-shore footprint keeps the dissipating foam off the sand.
 return out.set(beachEdge(z)+12+set*9-across*.70,0,z);
}

export function createBeachStageBreakers(material:T.Material){
 const water=createShoreBreakReef({
  xMin:0,xMax:58,sets:2,height:1.05,period:13,peelSpeed:7,
  seaLevel:.033,material,place:placeBeachBreaker,
 });
 water.root.name='Beach stage · ShoreBreak peeling waves';
 return water;
}
