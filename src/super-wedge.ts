import {breakOpportunities} from './break-cues';
import {breakPosition,breakShoreZ,type BreakId} from './break-profile';
import type {WaveSettings} from './wave';

/**
 * The Super Wedge: Waimea's last hurrah (user, Oct 2026: "The final shorebreak section should be huge wedging trick
 * launch section where the surfer hits a pattern on the wave face that gives the user a speed boost to launch extra
 * hard before the wedge climaxes into its final closeout section"; "make that pattern on the wave face be like a
 * super mario kart speed pad and yes its like hitting a super air but we want the surfer land past 'the rock' in
 * waimea bay"). A speed pad of chevrons sits on the upper face before the wedge's launch ramp (its air cue,
 * break-pacing.ts). Riding over it gives a burst of speed and the "Super Wedge" call; an air launched soon after
 * is fired clear across the bay, over Waimea Rock, to splash down beyond it. Then the wedge closes out onto the
 * sand (its shorebreak dump) behind you. Arcade tuning, not surf physics. Once per wave.
 */
export const SUPER_WEDGE={
 // Switched off for now (user, Oct 10 2026: "waimea mario kart speed pad isnt working lets remove that for now");
 // Waimea's finale is its draining shorebreak barrel (break-pacing.ts). ['waimea'] brings it back.
 breaks:[] as readonly BreakId[],
 /** The pad: metres before the launch ramp (from, to), and the face band (u) it covers, the upper face a rider
  * trims along before hitting the lip. */
 before:[36,8] as const,band:[.16,.25] as const,
 /** Extra speed (m/s) added over `ramp` seconds. */
 boost:6,ramp:.35,
 /** An air launched within `lingers` s of the boost is a Super Wedge flight. */
 lingers:3.5,
 /** Where it lands: just past the Rock (wave-local x; the Rock stands at x 516-536, z 266-309, measured with
  * __breakwaterDev.rockSurge()), `offshore` metres out from where the sand meets the wave's line there
  * (break-profile.ts breakShoreZ), else at `z` without a real coast shown. Past the Rock the beach turns to run
  * across the line (x ~550-590 for z 290-180), so this is ~20 m from the sand. */
 landing:{waimea:{x:555,offshore:50,z:222}} as Partial<Record<BreakId,{x:number;offshore:number;z:number}>>,
 /** Flight: its horizontal speed (m/s), its length (s) within these bounds, how high it arcs (m) over the
  * straight line from lip to landing, and where the top of the arc comes (share of the way): past halfway, so it
  * soars high over the Rock and dives into the bay beyond it. */
 speed:48,duration:[4.5,7] as const,peak:34,apex:.7,
 /** The sea's height where it lands (m). */
 sea:0,
 /** After the splashdown the board glides on, losing speed with this time constant (s), carving out to sea:
  * this much seaward (−z) is added to the line of flight. */
 glide:1.2,glideOut:2,
} as const;

export interface SuperWedgePad {x0:number;x1:number;u0:number;u1:number;ramp:number}
const padCache=new WeakMap<object,{key:string;pad:SuperWedgePad|undefined}>();
/** The wave's speed pad (wave-local metres and u), before its last air ramp; none at other breaks or the secret wave. */
export function superWedgePad(s:WaveSettings):SuperWedgePad|undefined{
 const p=s.profile;if(!p||s.secret||!SUPER_WEDGE.breaks.includes(p.id))return undefined;
 const ops=breakOpportunities(p),key=ops.map(o=>o.kind+o.progress).join(',');
 const hit=padCache.get(p);if(hit&&hit.key===key)return hit.pad;
 const air=ops.filter(o=>o.kind==='air').at(-1);
 const ramp=air?breakPosition(p,air.progress):undefined;
 const pad=ramp===undefined?undefined:{x0:ramp-SUPER_WEDGE.before[0],x1:ramp-SUPER_WEDGE.before[1],u0:SUPER_WEDGE.band[0],u1:SUPER_WEDGE.band[1],ramp};
 padCache.set(p,{key,pad});return pad;
}
/** The wave's Super Wedge on a ride: when the pad was hit (ride age), and what came of it. */
export interface SuperWedgeState {at:number;called?:boolean;launched?:boolean;landed?:boolean}
export interface SuperWedgeRider {x:number;u:number;age:number;speed:number;velocityAlong:number;velocityAcross:number;
 aerial:{phase:string};superWedge?:SuperWedgeState}
/** One ride step: on the pad, grounded and not yet boosted, it takes the boost (returns true that step); through
 * the next `ramp` seconds the speed climbs by `boost`. Allocation-free after the hit. */
export function stepSuperWedge(m:SuperWedgeRider,s:WaveSettings,dt:number){
 const pad=superWedgePad(s);if(!pad)return false;
 let hit=false;
 if(!m.superWedge&&m.aerial.phase==='grounded'&&m.x>=pad.x0&&m.x<=pad.x1&&m.u>=pad.u0&&m.u<=pad.u1){m.superWedge={at:m.age};hit=true;}
 const since=m.superWedge?m.age-m.superWedge.at:Infinity;
 if(since<SUPER_WEDGE.ramp&&m.aerial.phase==='grounded'&&m.speed>.5){
  const k=(m.speed+SUPER_WEDGE.boost*Math.min(dt,SUPER_WEDGE.ramp-since)/SUPER_WEDGE.ramp)/m.speed;
  m.velocityAlong*=k;m.velocityAcross*=k;m.speed*=k;
 }
 return hit;
}
/** An air launched now is a Super Wedge flight: the pad was hit within `lingers` s and nothing has launched since. */
export const superWedgeArmed=(m:Pick<SuperWedgeRider,'age'|'superWedge'>)=>!!m.superWedge&&!m.superWedge.launched&&m.age-m.superWedge.at<=SUPER_WEDGE.lingers;

type Vec=[number,number,number];
/** A Super Wedge flight: from the lip to the splashdown past the Rock, over `duration` s, arcing `peak` m above the
 * straight line between them. `splash` once it is down. */
export interface SuperWedgeFlight {from:Vec;to:Vec;duration:number;peak:number;apex:number;splash?:{landed:boolean;age:number}}
/** Where the flight comes down: past the Rock, out from the sand there. */
export function superWedgeLanding(s:WaveSettings):Vec|undefined{
 const p=s.profile,l=p?SUPER_WEDGE.landing[p.id]:undefined;if(!p||!l)return undefined;
 const shore=breakShoreZ(p,l.x);
 return [l.x,SUPER_WEDGE.sea,Number.isFinite(shore)?shore-l.offshore:l.z];
}
export function superWedgeFlight(from:Vec,s:WaveSettings):SuperWedgeFlight|undefined{
 const to=superWedgeLanding(s);if(!to)return undefined;
 const reach=Math.hypot(to[0]-from[0],to[2]-from[2]);
 const duration=Math.min(SUPER_WEDGE.duration[1],Math.max(SUPER_WEDGE.duration[0],reach/SUPER_WEDGE.speed));
 return {from:[...from],to,duration,peak:SUPER_WEDGE.peak,apex:SUPER_WEDGE.apex};
}
/** The flight at `t` s in: position and velocity (written into `p` and `v`). Straight across the bay at an even
 * speed; the height is the line from lip to sea plus two half-parabolas meeting level at the apex: a long rise and
 * a steeper dive (an even pull down on each side). */
export function sampleSuperWedgeFlight(f:SuperWedgeFlight,t:number,p:Vec,v:Vec){
 const k=Math.min(1,Math.max(0,t/f.duration)),D=f.duration,side=k<f.apex?f.apex:1-f.apex,r=(k-f.apex)/side;
 for(const i of [0,2]){p[i]=f.from[i]+(f.to[i]-f.from[i])*k;v[i]=(f.to[i]-f.from[i])/D;}
 p[1]=f.from[1]+(f.to[1]-f.from[1])*k+f.peak*(1-r*r);
 v[1]=(f.to[1]-f.from[1]-2*f.peak*r/side)/D;
}
