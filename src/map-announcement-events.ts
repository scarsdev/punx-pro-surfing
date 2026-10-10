import {INITIAL_BREAK_IDS,INITIAL_BREAKS} from './initial-breaks';
import type {AudioEvent} from './audio-allocations';
import type {BreakId} from './break-profile';

/** The first locations' (and the wave pool's) built-in name callouts. Their events keep these sounds' IDs, so any
 * recording already assigned to them carries over. */
export const MAP_ARRIVAL_AUDIO:Partial<Record<BreakId|'wave-pool',string>>={
 jbay:'/audio/arcade/locations/jbay.wav',
 'desert-point':'/audio/arcade/locations/desert-point.wav',
 hts:'/audio/arcade/locations/hts.wav',
 snapper:'/audio/arcade/locations/snapper.wav',
 cloudbreak:'/audio/arcade/locations/cloudbreak.wav',
 teahupoo:'/audio/arcade/locations/teahupoo.wav',
 'wave-pool':'/audio/arcade/locations/wave-pool.wav',
};
const ORIGINAL_NAMES={cloudbreak:'Cloudbreak',jbay:'J-Bay',snapper:'Snapper Rocks',hts:'HT’s','desert-point':'Desert Point',teahupoo:'Teahupoʻo','wave-pool':'Wave pool'} as const;
type Original=keyof typeof ORIGINAL_NAMES;
export const mapAnnouncementEvent=(id:string)=>id in MAP_ARRIVAL_AUDIO?'sound:'+MAP_ARRIVAL_AUDIO[id as Original]:`map:arrival:${id}`;
const NOTE='Announces this selected location when the map flight reaches its pin (immediately with reduced motion). Assign a short name recording. Stops if you select another location, mute, hide or leave the map.';
const original=(id:Original):AudioEvent=>({id:mapAnnouncementEvent(id),name:`${ORIGINAL_NAMES[id]} · map announcement`,category:'Map & travel',
 defaultClip:MAP_ARRIVAL_AUDIO[id],note:NOTE+' Plays the built-in callout until you assign your own.'});
/** One name announcement per map destination, in the map's own order (every break, then the wave pool). The user
 * (Oct 2026) only found the newer locations' slots: the first six and the pool were named "Jbay", "Hts"… among the
 * plane sounds. */
export const MAP_ANNOUNCEMENT_EVENTS:AudioEvent[]=[
 ...(['cloudbreak','jbay','snapper','hts','desert-point','teahupoo'] as const).map(original),
 ...INITIAL_BREAK_IDS.map(id=>({id:mapAnnouncementEvent(id),name:`${INITIAL_BREAKS[id].name} · map announcement`,category:'Map & travel',note:NOTE+' Silent until assigned.'})),
 original('wave-pool'),
];
