import type {AudioEvent} from './audio-allocations';

/** Commentator calls for the sections that form at random as a wave is surfed (user, Oct 2026: "an audio
 * event so I can name these fun sections ... so they can anticipate what's ahead on the wave to prepare their
 * line"; "one event per section type and I'll record commentator names for them"). One per kind: the pools of
 * break-pacing.ts (PACING_EVENTS), rolling whitewater and the barrel sucking up after it, Skeleton Bay's
 * closeouts, the racing and fat sections of the breaks without their own pacing, and the sections breaking
 * down the line ahead of the curl (line-sections.ts). */
export const SECTION_CALLS={
 wedge:{name:'Wedge',what:'a wedge (it doubles up: hit the lip)'},
 doubleUp:{name:'Double-up',what:'a double-up (two swells merge and jack)'},
 double:{name:'Giant double-up · backdoor',what:'a double-up twice the size, entered through the back door'},
 mush:{name:'Mushy section',what:'a mushy section (it backs off and slows: pump or cut back)'},
 shrink:{name:'Shrinking section',what:'a shrinking section (the wave backs off small)'},
 race:{name:'Racing wall',what:'a racing wall (it runs off: draw a high, fast line)'},
 speed:{name:'Speed section',what:'a speed section (it runs and goes hollow)'},
 narrow:{name:'Narrow barrel',what:'a narrow barrel (a quick tuck)'},
 barrel:{name:'Barrel',what:'a barrel standing up'},
 wide:{name:'Big barrel',what:'a big, wide barrel'},
 long:{name:'Long tube',what:'a long tube'},
 ledge:{name:'Ledge',what:'a ledge (the face steps out)'},
 crumble:{name:'Rolling whitewater',what:'rolling whitewater (no barrel there, it spills)'},
 reform:{name:'Sucking up',what:'the wave sucking up into a barrel again after whitewater'},
 closeout:{name:'Closeout',what:'a closeout (the wave shuts down: straighten out)'},
 fat:{name:'Fat section',what:'a fat section (softer face, tighter barrel)'},
 // Sections breaking down the line ahead of the curl, off the seabed's shoals (line-sections.ts).
 backdoorSection:{name:'Backdoor section',what:'a section peaking down the line ahead of the curl (drive to it and pull in under its lip from behind the peak)'},
 fastSection:{name:'Fast section',what:'a fast section throwing ahead of the curl (float it or boost an air to link it)'},
 // A beach park's kicker (beach-park.ts): the backwash off the wall kicking up the face.
 ramp:{name:'Backwash ramp',what:'a backwash ramp (the backwash kicks up the face ahead: hit it at speed and launch)'},
} as const;
export type SectionCall=keyof typeof SECTION_CALLS;
export const SECTION_CALL_CATEGORY='Commentator · wave sections';
export const sectionCallEvent=(kind:SectionCall)=>'section-call:'+kind.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
/** Waimea's Super Wedge (super-wedge.ts): the call as the surfer rides over its speed pad. */
export const SUPER_WEDGE_CALL:AudioEvent={id:'section-call:super-wedge',name:'Super Wedge · call',category:SECTION_CALL_CATEGORY,
 note:'The commentator shouts "Super Wedge!" the moment the surfer rides over the speed pad on Waimea\'s shorebreak wedge (the glowing chevrons on the face): their next air fires them across the bay past the Rock. Record a short, hyped call. Silent until assigned.'};
/** And as that flight splashes down clean past the Rock. */
export const SUPER_WEDGE_LANDED_CALL:AudioEvent={id:'section-call:super-wedge-landed',name:'Super Wedge · landed past the Rock',category:SECTION_CALL_CATEGORY,
 note:'The commentator reacts as a Super Wedge flight splashes down clean past Waimea Rock and the "PAST THE ROCK!" banner shows. Record a short, hyped call. Silent until assigned.'};
/** Waimea's shorey (waimea-shorey.ts): the surfer made it out of the shorebreak's draining barrel before it closed out. */
export const WAIMEA_SHOREY_CALL:AudioEvent={id:'section-call:waimea-shorey',name:'Waimea shorey · made it out',category:SECTION_CALL_CATEGORY,
 note:'The commentator reacts as the surfer comes out of Waimea\'s draining shorebreak barrel before it closes out on the sand, and the "WAIMEA SHOREY!" bonus banner shows. Record a short, hyped call. Silent until assigned.'};
export const SECTION_CALL_EVENTS:AudioEvent[]=(Object.keys(SECTION_CALLS) as SectionCall[]).map(kind=>({
 id:sectionCallEvent(kind),name:`${SECTION_CALLS[kind].name} · call`,category:SECTION_CALL_CATEGORY,
 note:`The commentator names ${SECTION_CALLS[kind].what} forming ahead: once, about 3 s before the surfer reaches it, so they can set their line. Record a short call. Silent until assigned.`,
}));
