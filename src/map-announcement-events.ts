import {INITIAL_BREAK_IDS,INITIAL_BREAKS} from './initial-breaks';
import type {AudioEvent} from './audio-allocations';

export const mapAnnouncementEvent=(id:string)=>`map:arrival:${id}`;
/** Independent recording slots; original location sound IDs retain their saved assignments. */
export const MAP_ANNOUNCEMENT_EVENTS:AudioEvent[]=INITIAL_BREAK_IDS.map(id=>({
 id:mapAnnouncementEvent(id),name:`${INITIAL_BREAKS[id].name} · map announcement`,category:'Map & travel',
 note:'Announces this selected location when the map flight reaches its pin (immediately with reduced motion). Assign a short name recording. Silent until assigned. Stops if you select another location, mute, hide or leave the map.',
}));
