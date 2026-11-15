import * as T from 'three';

/**
 * The props in a saved replay besides its encounters (wildlife-replay.ts): the crew's filming drone and safety jet ski
 * (surf-crew.ts), the boats in the channel (channel-boats.ts) and the pickups on the wave (combo-letters-view.ts: the
 * C-O-M-B-O letters, stat points, an IG boost, a secret tape). The replay studio draws only what each frame's `world`
 * records, so these stood frozen wherever they were last drawn live (a dark safety ski parked beside a replayed
 * dinghy). Each replay frame (session-replay.ts) carries them as the live views drew them that frame: JSON-safe and
 * small. Clips saved before carry none, and play without them.
 */
/** Where a prop was drawn in the wave's own frame: its position (m) and its quaternion. */
export type PropPose=[x:number,y:number,z:number,qx:number,qy:number,qz:number,qw:number];
export interface CrewFrame {drone:PropPose;/** None: no safety ski (the pool). */ski?:PropPose}
/** A pickup as drawn: its slot, what it is, where on the wave, and the seconds since it was taken while it pops. */
export interface MarkerSlotFrame {i:number;char:string;spot:string;x:number;u:number;pop?:number}
export interface MarkerFrame {/** The view's clock (the bob, the wobble, the twinkles). */time:number;list:MarkerSlotFrame[]}
export const MARKER_KINDS=['letters','stats','ig','tape'] as const;
export type MarkerKind=typeof MARKER_KINDS[number];
export interface PropsFrame {
 crew?:CrewFrame;
 /** The break whose channel boats were out (channel-boats.ts: `id:length`); they're drawn at anchor on the replay's clock. */boats?:string;
 markers?:Partial<Record<MarkerKind,MarkerFrame>>;
}

export const roundProp=(v:number,places:number)=>{const k=10**places;return Math.round(v*k)/k;};
/** A prop's pose as drawn now (its local position and quaternion: the wave frame's, for the crew). */
export function propPose(o:T.Object3D):PropPose{
 const p=o.position,q=o.quaternion;
 return [roundProp(p.x,4),roundProp(p.y,4),roundProp(p.z,4),roundProp(q.x,5),roundProp(q.y,5),roundProp(q.z,5),roundProp(q.w,5)];
}
const from=new T.Quaternion(),to=new T.Quaternion();
/** A prop put where it was between two frames (`b`: the next frame's pose, none at a cut). */
export function applyPropPose(o:T.Object3D,a:PropPose,b:PropPose|undefined,mix:number){
 const k=b?mix:0,lerp=(i:number)=>a[i]+((b?.[i]??a[i])-a[i])*k;
 o.position.set(lerp(0),lerp(1),lerp(2));
 from.set(a[3],a[4],a[5],a[6]).normalize();
 if(b)o.quaternion.slerpQuaternions(from,to.set(b[3],b[4],b[5],b[6]).normalize(),k);else o.quaternion.copy(from);
}
/** This frame's props as drawn (none: nothing out). */
export function propsFrame(crew:CrewFrame|undefined,boats:string|undefined,markers:Partial<Record<MarkerKind,MarkerFrame|undefined>>):PropsFrame|undefined{
 const f:PropsFrame={},shown=MARKER_KINDS.filter(k=>markers[k]);
 if(crew)f.crew=crew;if(boats)f.boats=boats;if(shown.length)f.markers=Object.fromEntries(shown.map(k=>[k,markers[k]]));
 return f.crew||f.boats||f.markers?f:undefined;
}
const isPose=(p:unknown):p is PropPose=>Array.isArray(p)&&p.length===7&&p.every(Number.isFinite);
const isMarkers=(m:unknown):m is MarkerFrame=>!!m&&Number.isFinite((m as MarkerFrame).time)&&Array.isArray((m as MarkerFrame).list);
/** A frame's `world.props` as recorded, what of it is whole (an old clip's, or another snapshot's: none). */
export function readPropsFrame(world:unknown):PropsFrame|undefined{
 const raw=(world as {props?:PropsFrame}|undefined)?.props;if(!raw||typeof raw!=='object')return;
 const f:PropsFrame={};
 if(raw.crew&&isPose(raw.crew.drone))f.crew=isPose(raw.crew.ski)?{drone:raw.crew.drone,ski:raw.crew.ski}:{drone:raw.crew.drone};
 if(typeof raw.boats==='string'&&raw.boats)f.boats=raw.boats;
 const shown=MARKER_KINDS.filter(k=>isMarkers(raw.markers?.[k]));if(shown.length)f.markers=Object.fromEntries(shown.map(k=>[k,raw.markers![k]]));
 return f.crew||f.boats||f.markers?f:undefined;
}
