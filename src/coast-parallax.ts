import type {BreakId} from './break-profile';

/** False travel distance: at a short beach break a long ride (a few airs in)
 * carries the wave onto the sand and the rider into the headland. The coast,
 * and its seabed, recede with the ride instead, so the beach and hill draw
 * closer but only by part of the true distance: the share left after these
 * fractions. Along the line, `reach` caps it: past `knee` metres seen, the
 * rest comes ever more slowly, never past `most` (the coast slides with you
 * instead). Wave-local metres; zero when nothing is ridden. */
export interface CoastParallax {along:number;shoreward:number;reach?:{knee:number;most:number}}
export const COAST_PARALLAX:Partial<Record<BreakId,CoastParallax>>={
 // Duranbah: short punchy sandbanks under Point Danger's hill. You close about
 // a third of the distance to the beach and half the way to the hill. Along the
 // line you never see yourself more than 120 m from the peak: going left, the
 // Tweed's training wall angles out across the line ~160 m along (Point Danger's
 // rocks ~255 m going right). The player, Oct 2026: the last 15% of a ride ran
 // into the rocks, out of sight.
 duranbah:{along:.55,shoreward:.7,reach:{knee:90,most:120}},
};

/** How far along the line the rider sees themselves travel, for `ridden` metres ridden. */
export function seenAlong(p:CoastParallax,ridden:number){
 const s=Math.sign(ridden),seen=(1-p.along)*Math.abs(ridden),r=p.reach;
 if(!r||seen<=r.knee)return s*seen;
 const room=r.most-r.knee;
 return s*(r.knee+room*(1-Math.exp(-(seen-r.knee)/room)));
}

/** The coast's offset for a ride that started at (x0 along the line, z0 the
 * wave's shoreward position) and is now at (x, z). */
export function coastParallax(id:BreakId|undefined,x0:number,z0:number,x:number,z:number):[number,number]{
 const p=id?COAST_PARALLAX[id]:undefined;
 if(!p||!Number.isFinite(x0+z0+x+z))return [0,0];
 return [x-x0-seenAlong(p,x-x0),p.shoreward*Math.max(0,z-z0)];
}
