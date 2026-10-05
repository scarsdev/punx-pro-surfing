import type {BreakId} from './break-profile';

/** False travel distance: at a short beach break a long ride (a few airs in)
 * carries the wave onto the sand and the rider into the headland. The coast,
 * and its seabed, recede with the ride instead, so the beach and hill draw
 * closer but only by part of the true distance: the share left after these
 * fractions. Wave-local metres; zero when nothing is ridden. */
export interface CoastParallax {along:number;shoreward:number}
export const COAST_PARALLAX:Partial<Record<BreakId,CoastParallax>>={
 // Duranbah: short punchy sandbanks under Point Danger's hill. You close about
 // a third of the distance to the beach and half the way to the hill.
 duranbah:{along:.55,shoreward:.7},
};

/** The coast's offset for a ride that started at (x0 along the line, z0 the
 * wave's shoreward position) and is now at (x, z). */
export function coastParallax(id:BreakId|undefined,x0:number,z0:number,x:number,z:number):[number,number]{
 const p=id?COAST_PARALLAX[id]:undefined;
 if(!p||!Number.isFinite(x0+z0+x+z))return [0,0];
 return [p.along*(x-x0),p.shoreward*Math.max(0,z-z0)];
}
