import {HOLD_BULLSEYE_EVENT} from './surf-hold-gauge';
import {BORROWED_SOUND_NAMES} from './dev-audio';
import {MAP_ANNOUNCEMENT_EVENTS,MAP_ARRIVAL_AUDIO} from './map-announcement-events';
import {SECTION_CALL_EVENTS,SUPER_WEDGE_CALL,SUPER_WEDGE_LANDED_CALL,WAIMEA_SHOREY_CALL} from './section-call-events';
import {SUPER_AIR_ROTATION_MILESTONES,rotationVoiceEvent} from './surf-air-rotation-milestones';
import type {MusicMix} from './music-mix';
import {audioTiming,playTimedMedia,validAudioOffset} from './audio-timing';
import {SCORE_VOICE_EVENTS} from './score-announcer';
import {REVEAL_EVENTS} from './score-reveal-events';
import {projectAudio,connectProjectEditor,projectRequest,uploadProjectMedia} from './audio-project';
import {BUILTIN_CLIPS} from './audio-library';
import {SCORE_BANDS,SCORE_BAND_CLIPS,scoreBandClips,scoreBandEvent} from './score-bands';
import {EXTRA_TAKE_CLIPS,HIGH_SCORE_URL,TUTORIAL_PASS_URLS} from './sound-takes';
import {createTrackOrder} from './audio-order';
import {FREE_SURF_HEIGHTS,freeSurfHeightName} from './free-surf-height';
import {paidAssignments,paidPreview} from './paid-preview';
import {SECRET_SURFER_IDS,SURFER_IDS,formerSurferId} from './surf-roster';
import {BOARD_IDS,QUIVER,isBoardId,type BoardId} from './surf-quiver';
import {EXIT_CALLS,NOMINATOR,NOMINATOR_CALLS,NOMINATOR_LINES,NOMINATOR_NUMBERS,nominatorCallEvent,nominatorNumberEvent} from './nominator';
import {gameAudioElement} from './game-audio-tape';
export const AUDIO_STORAGE_KEY='breakwater-audio-allocations-v1';
export type AudioAssignment={clip:string|null;volume:number;clips?:string[];shuffle?:boolean;offsetSeconds?:number};
export type AudioAssignments=Record<string,AudioAssignment>;
export type AudioEvent={id:string;name:string;category:string;defaultClip?:string;playlist?:boolean;variants?:boolean;
 /** Up to this many alternative recordings, one played each time (shuffled, never twice running): a trick's call. */variations?:number;note?:string};
export const freeSurfHeightEvent=(height:number)=>`ui:wave-height-${height}`;
/** Confirming a wave height or a board: its name called (user, Nov 2026: "OVERHEAD", "SHORTBOARD"), on its own voice
 * over the shared confirm sound. Apart from the call as the picker lands on it. */
export const freeSurfHeightConfirmEvent=(height:number)=>`ui:wave-height-confirm-${height}`;
export const boardConfirmEvent=(id:BoardId)=>`ui:board-confirm-${id}`;
/** Picking a board: a sound for each board, in the Free Surf board select (free-surf-board-modal.ts) and the session
 * desk's quiver and career list (surf-session-desk.ts). */
export const boardSelectEvent=(id:BoardId)=>`ui:board-${id}`;
/** Landing on a surfer slot that is still locked (player-select.ts): where an unlocked surfer's name is called. */
/** The highlight moving onto a menu option (game-front-end.ts): a click of its own for each of the main menu's four
 * and the map's three ways to surf (user, Nov 2026). Pressing one is its `ui:<id>` event. */
export const MENU_HIGHLIGHTS:Readonly<Record<string,string>>={'go-tour':'Pro Tour','go-wotd':'Wave of the Day','go-free':'Free Surf','go-settings':'Settings','surf-here':'Paddle Out','run-here':'2-Minute Run','nominator-here':'The Nominator'};
export const menuHighlightEvent=(id:string)=>`ui:highlight-${id}`;
export const LOCKED_SURFER_EVENT='ui:surfer-slot-locked';
export const audioSlug=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const tricks='backflip,rodeo,christ,shoveit,superman,mctwist,madonna,kickflip-indy,varial,miller-flip,alley-oop,varial-sexchange,rocket,sean-penn,andrecht,judo,cannonball,truckdriver'.split(',');
/** The two-button chord airs (surf-air-tricks.ts ChordAirTrickId), by their names in the game: ○ + △ the flips and
 * the big moves, ✕ + ○ the chord grabs, □ + △ the exits. */
const chordTricks:Record<string,string>={'front-flip':'Front Flip','right-flip':'Right Flip','left-flip':'Left Flip','air-walk':'Air Walk','sun-child':'Sun Child',helicopter:'Helicopter','cross-air':'Cross Air','jc-air':'JC Air',
 lien:'Lien Air',tweaker:'Tweaker Air',nacnac:'Nac Nac',roastbeef:'Roastbeef Grab',indian:'Indian Air',heelflip:'Heelflip',monkeyman:'Monkeyman',nuclear:'Nuclear Grab',
 'pressure-drop':'Pressure Drop','fist-pump':'Fist Pump','back-flop':'Back Flop','tuck-and-roll':'Tuck & Roll','nose-dive':'Nose Dive','cannonball-exit':'Cannonball Exit',flapper:'Flapper','indy-bail':'Indy Bail'};
const grabs='nose,mute,indy,stalefish,tail,judo,benihana,melon,method'.split(',');
const turns=['Roundhouse cutback','Power carve','Grab-rail bottom turn','Grab-rail carve','Bottom turn','Top carve','Face carve','Tail flair','Barrel ride','Deep barrel','Straight air',
 // Every other move the scoring banks by name (surf-scoring.ts): the lip moves, cutbacks, floaters and backdoor barrels.
 'Frontside cutback','Backside cutback','Frontside speed carve','Backside speed carve','Frontside floater','Backside floater','Frontside closeout turn','Backside closeout turn','Frontside snap','Frontside snap to tail release','Frontside re-entry','Backside re-entry',
 'Backside fin blast','Backside fin blast to tailslide','Vertical snap','Tail blast','Carving 360','Backdoor barrel ride','Backdoor deep barrel',
 // The □ + △ turn moves (surf-arc-moves.ts).
 'Gouge','Revert Cutback','Rebound','Tail Chuck','Layback Slide'];
/** The chord's face and tube tricks (surf-face-trick.ts FACE_TRICKS, less the turn moves above), banked by name. */
const faceTricks=['Hang Ten',"Cheater's Five",'Cruzer','Manual','Sitter','Dark Slide','Head Stand','Shove-it Ollie','Chop Hop',
 'Caveman','Coffin','Lawndart','Tube Spit','Christ Tube',"Grab 'n' Drag",'Foot Drag','Layback Drag','One Hand Drag','Two Hand Drag','One Hand Roof Drag','Two Hand Roof Drag','Quick Cut Left','Quick Cut Right','Tube Tailslide','Super Stall'];
/** A trick's call can have up to this many recordings, so the same move done over and over isn't the same line (user, Oct 2026). */
export const TRICK_VARIATIONS=4;
const VARIED=` Up to ${TRICK_VARIATIONS} variations: one plays each time, shuffled, never the same twice running.`;
/** The wipeout's sounds take variations too, so a run of wipeouts doesn't sound the same (user, Oct 2026). */
const WIPEOUT_CLIPS=['/audio/wipeout.mp3','/audio/wipeout-splash.mp3','/audio/wipeoutsong.mp3'];
/** The old three-tier score sounds, replaced by the score bands (score-bands.ts): no longer played, so no slots of their own. */
const RETIRED_SCORE_CLIPS=['/audio/actions/score-popup.mp3','/audio/actions/score-1000-2000.mp3','/audio/actions/high-score.mp3'];
const label=(s:string)=>s.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
/** A Nominator call's part, as the sound editor names it: "Indy grab", "Backflip", "360". */
const nominatorPartName=(id:string)=>{const [kind,rest='']=id.split(':');return kind==='grab'?label(rest)+' grab':kind==='trick'?chordTricks[rest]??label(rest):kind==='nominator'?rest.replace('number-',''):label(rest);};
const specialDefaults:Record<string,string>={rodeo:'/audio/actions/rodeo-clown.mp3',shoveit:'/audio/actions/shove-it.mp3',superman:'/audio/arcade/action/superman-air.mp3'};
const menu:Record<string,string>={'press-start':'Press start (title screen)','go-tour':'Go on tour','go-free':'Free surf','go-wotd':'Wave of the Day','go-settings':'Settings','surf-here':'Paddle out','run-here':'2-minute run','nominator-here':'The Nominator','change-surfer':'Change surfer','enter-challenger':'Enter challenger','enter-event':'Enter event','front-next-track':'Next menu track','front-sound':'Menu sound toggle','select-confirm':'Lock in surfer','select-back':'Back from surfer selection','select-motion':'Selection motion toggle','select-sound':'Selection sound toggle','default':'Other button clicks','select-hover':'Surfer selection change','pause':'Pause or resume','reset':'Reset wave','break-next':'New wave variation','surfer-ride':'Start or restart ride','entry-zone-open':'Open drop-off map','entry-zone-close':'Close drop-off map','entry-zone-confirm':'Confirm drop-off point','paddle-hold':'Paddle','paddle-pop':'Pop up','soundtrack-toggle':'Music toggle','soundtrack-next':'Next song','heat-new':'New heat'};
const menuDefaults:Record<string,string>={'press-start':'/audio/arcade/menu/credit-confirm.mp3','go-tour':'/audio/arcade/menu/credit-confirm.mp3','go-free':'/audio/arcade/menu/credit-confirm.mp3','surf-here':'/audio/arcade/ui/game-over-confirm.mp3','select-hover':'/audio/results/judge-score.mp3'};
const soundNames:Record<string,string>={...BORROWED_SOUND_NAMES,'aerial-wind':'General air · Atmospheric SFX','judge-score':'Judge score reveal','heat-win':'Heat win','heat-lose':'Heat loss','barrel-entry':'Barrel entry','barrel-heartbeat':'Inside barrel · heartbeat','ride-loop':'Riding · water loop','ride-start':'Ride start','wipeout-splash':'Wipeout · splash','wipeout':'Wipeout · impact','wipeoutsong':'Wipeout · music'};
/** The props' generated loops (public/audio/props): heard through their own slots, not as built-in sounds of their own. */
export const PROP_LOOP_CLIPS:readonly string[]=['/audio/props/drone-buzz.wav','/audio/props/boat-idle.wav','/audio/props/kayak-paddle.wav','/audio/props/dinghy-outboard.wav','/audio/wildlife/dolphin-calls.wav','/audio/wildlife/whale-song.wav','/audio/wildlife/orca-calls.wav'];
export const AUDIO_EVENTS:AudioEvent[]=[
 ...Object.entries({'menus':'All menus music playlist (one song through every menu)','title':'Title screen (Press Start) music playlist','main-menu':'Main menu music playlist','free-surf':'Map / Free Surf menu music playlist','tour-menu':'Pro Tour menu music playlist','character-select':'Character selection music playlist','session-desk':'Session desk music playlist','replay-studio':'Surf edit studio music playlist','super-air-replay':'Super Air replay music playlist','gameplay':'Surfing a stage music playlist','pause':'Pause screen music playlist','pause-relax':'Relax & Watch PVM music playlist','versus':'Versus screen music playlist','versus-finals':'Finals versus music playlist','judges':'Judge reveal music playlist','results':'Results screen music playlist','run-results':'2-minute run results music playlist','nominator-results':'Nominator results music playlist','winner':'Winner screen music playlist','loser':'Loser screen music playlist','continue':'Continue screen music playlist','game-over':'Game over music playlist','tour-standings':'Tour standings music playlist','event-draw':'Event draw music playlist'}).map(([id,name])=>({id:'screen:'+id,name,category:'Screen playlists',playlist:true,note:(id==='menus'?'One playlist for every menu: title, main menu, Pro Tour, rankings, the Free Surf map and the surfer select. The song carries on from screen to screen instead of a new one starting on each. While this has songs, the separate menu playlists below are not used; clear it to go back to a playlist per screen. ':id==='pause-relax'?'While watching the pause-menu PVM. Defaults to your Pause playlist; music pauses when the video sound is on. ':id==='pause'?'While gameplay is paused. Stage music resumes from its previous position on unpause. ':id==='continue'||id==='game-over'?'Reserved: audio hooks are ready; the screen is not built yet. ':id==='winner'||id==='loser'?'Plays on the completed heat report for this outcome. ':id==='versus-finals'?'Falls back to the Versus playlist if unassigned. ':id==='run-results'?'Plays on the 2-minute run\'s results, once the horn\'s wave is over. ':id==='title'?'The PRESS START screen at a clean launch. Falls back to the Main menu playlist if unassigned. ':'')+'Add songs below. Shuffle plays every song once before repeating; otherwise songs play in list order. This screen playlist takes priority over individual music replacements.'})),
 ...SCORE_VOICE_EVENTS,
 ...REVEAL_EVENTS,
 ...MAP_ANNOUNCEMENT_EVENTS,
 ...SECTION_CALL_EVENTS,
 SUPER_WEDGE_CALL,SUPER_WEDGE_LANDED_CALL,WAIMEA_SHOREY_CALL,
 {id:'ui:broadcast-stinger',name:'Broadcast stinger (wipe)',category:'Menus & buttons',note:'The broadcast wipe between the surfer select, the sponsor slate and the surf: plays as the bars sweep across. Silent until assigned.'},
 {id:'ui:sponsor-slate',name:'Sponsor slate',category:'Menus & buttons',note:'As the "Presented by" / "Brought to you by our sponsors" slate is revealed before a Free Surf session. A short broadcast sting or announcer line. Silent until assigned.'},
 {id:'ui:select-swap',name:'Surfer select · change (water spout)',category:'Menus & buttons',note:'As one surfer gives way to the next on the surfer select: starts as the water spout rises over the pedestal (the next surfer lands about 0.6 s later), under the selection sound of that surfer. A whoosh or splash of about a second. Silent until assigned.'},
 {id:'ui:board-rotate',name:'Board select · rotation',category:'Menus & buttons',note:'As the quiver turns to the next board on the board select (after the surfer is locked in), under the selection sound of that board. A short swish. Silent until assigned.'},
 {id:'ui:surfer-locked',name:'Surfer Selection SFX',category:'Menus & buttons',defaultClip:'/audio/arcade/menu/credit-confirm.mp3',note:'The moment you lock in a surfer on the surfer select, as he salutes and the pedestal reads SURFER LOCKED. Default: the built-in confirm chime, until you assign your own (Lock in surfer, if assigned, plays in its place until then).'},
 {id:'ui:board-locked',name:'Board Selection SFX',category:'Menus & buttons',defaultClip:'/audio/arcade/ui/game-over-confirm.mp3',note:'The moment you lock in a board on the board select, as it flares and BOARD LOCKED comes up, about 1.3 s before the screen closes. Default: the built-in Free Surf confirm, until you assign your own (Lock in surfer, if assigned, plays in its place until then).'},
 {id:'ui:wave-height-confirm',name:'Wave Height Selection Confirmed',category:'Menus & buttons',note:'When you confirm your chosen wave height with mouse, keyboard or controller.'},
 {id:'ui:wave-height-up',name:'Wave Height Up',category:'Menus & buttons',note:'When the Free Surf wave height increases. Mouse, keyboard and controller; silent at the upper limit.'},
 {id:'ui:wave-height-down',name:'Wave Height Down',category:'Menus & buttons',note:'When the Free Surf wave height decreases. Mouse, keyboard and controller; silent at the lower limit.'},
 {id:'nature:wind',name:'Nature mode · wind',category:'Nature mode',note:'Loops under Nature mode (no music): gusts, plus air rushing past at speed. Uses built-in synthesised wind until you assign a recording; assign a long, seamless wind loop.'},
 {id:'nature:surf',name:'Nature mode · breaking-wave roar',category:'Nature mode',note:'Loops under Nature mode: the curl roaring behind you, hollow inside the barrel. Built-in synthesised roar until you assign a recording of surf breaking.'},
 {id:'nature:crash',name:'Nature mode · wave crash',category:'Nature mode',note:'One-shot in Nature mode: sets breaking down the reef, sections throwing behind you, the lip landing in a wipeout. Built-in synthesised crash until you assign a recording.'},
 {id:'score:smash',name:'Trick Score Smash',category:'Scored moves',variations:6,note:'When a new banked trick replaces another banked trick title and points that are still on screen. Up to 6 variations: one plays each time, shuffled, never the same twice running.'},
 {id:'sfx:new-high-score',name:'New high score',category:'Scored moves',defaultClip:HIGH_SCORE_URL,variations:TRICK_VARIATIONS,note:`The moment a Free Surf ride's points pass your best ride (once a ride, never on your very first), and a new best 2-minute run on its results. Default: the High Score jingle and three built-in takes of it (up a tone, down a tone, a big hall), shuffled until you assign your own.${VARIED}`},
 // A trick score's sound by its points: six bands, each with four built-in takes (score-bands.ts).
 ...SCORE_BANDS.map(band=>({id:scoreBandEvent(band),name:`Trick score · ${band.label}`,category:'Scored moves',defaultClip:scoreBandClips(band)[0],variations:TRICK_VARIATIONS,
  note:`When a trick's score stamp of ${band.label} points appears. Four built-in takes play shuffled until you assign your own (up to ${TRICK_VARIATIONS}, shuffled, never the same twice running).`})),
 ...[...SURFER_IDS,...SECRET_SURFER_IDS].map(id=>({id:'ui:surfer-'+id,name:'Select '+label(id),category:'Menus & buttons',note:'Selection change by keyboard, controller or mouse. Falls back to the shared surfer selection sound.'})),
 ...Object.entries(MENU_HIGHLIGHTS).map(([id,name])=>({id:menuHighlightEvent(id),name:`Highlight · ${name}`,category:'Menus & buttons',note:`As the highlight moves onto ${name.toUpperCase()} (${id.startsWith('go-')?'main menu':'Free Surf map'}), by keyboard, controller or mouse: a click or a call of its own for this option. Pressing the option is a separate slot. Silent until assigned.`})),
 {id:LOCKED_SURFER_EVENT,name:'Select locked surfer',category:'Menus & buttons',note:'As the surfer select lands on a slot that is still locked (a surfer not unlocked yet), by keyboard, controller or mouse: plays where an unlocked surfer\'s name is called. Falls back to the shared surfer selection sound.'},
 ...BOARD_IDS.map(id=>({id:boardConfirmEvent(id),name:`Board confirmed · ${QUIVER[id].name}`,category:'Menus & buttons',note:`The moment you confirm the ${QUIVER[id].name.toLowerCase()} on a board select (Free Surf's, and the board stage after the surfer is locked in). Record its name called ("${QUIVER[id].name.toUpperCase()}!"). Plays on its own voice over the shared Board Selection SFX. Silent until assigned.`})),
 ...FREE_SURF_HEIGHTS.map(h=>({id:freeSurfHeightConfirmEvent(h),name:`Wave height confirmed · ${freeSurfHeightName(h)}`,category:'Menus & buttons',note:`The moment you confirm ${freeSurfHeightName(h)} (${h} m) on the Free Surf wave height picker. Record its name called ("${freeSurfHeightName(h).toUpperCase()}!"). Plays on its own voice over Wave Height Selection Confirmed. Silent until assigned.`})),
 ...BOARD_IDS.map(id=>({id:boardSelectEvent(id),name:`Board selection · ${QUIVER[id].name}`,category:'Menus & buttons',note:`When you pick the ${QUIVER[id].name.toLowerCase()}: as the Free Surf board select (after the wave height) lands on it, including when it opens on it; its button in the Session desk quiver (Quiver & conditions; falls back to Other button clicks); or the career board list in Career & Kit. Silent until assigned.`})),
 ...[180,360,540,720,900,1080,1260,1440].map(n=>({id:'spin:'+n,name:n+'° air landed',category:'Scored moves',variations:TRICK_VARIATIONS,note:'When an ordinary air with this horizontal rotation is banked. Super Air uses its in-flight rotation announcer instead.'+VARIED})),
 ...SUPER_AIR_ROTATION_MILESTONES.map(n=>({id:rotationVoiceEvent(n),name:`Super Air · ${n}° announcer`,category:'Super Air rotations',note:`Says ${n} once as the surfer reaches this rotation in flight. Includes linked flips/spins; separate from launch and landing effects. Use a short number clip; the next milestone takes priority immediately. Silent until assigned.`})),
 ...Object.entries(menu).map(([id,name])=>({id:'ui:'+id,name,defaultClip:menuDefaults[id],category:'Menus & buttons',note:'On activation. Specific assignments take priority over Other button clicks.'})),
 {id:'trick:super-air',name:'Super Air · Announcer',category:'Air tricks',note:'Announcer voice when you launch a Super Air. Plays once alongside your separately assigned Super Air SFX.'},
 {id:'sfx:use-super-air',name:'Use Super Air',category:'Ride & effects',note:'Plays once at Super Air takeoff as the flow meter spends a zone. Silent until assigned. Separate from the super-air-ready cue, announcer and flight SFX.'},
 {id:'sfx:sand-slam',name:'Shorebreak · thrown onto the sand',category:'Ride & effects',variations:TRICK_VARIATIONS,note:'Plays the moment the shorebreak dumps the surfer up onto the dry sand, where the wave meets the beach (Waimea and the other beach breaks). Alongside the usual wipeout sounds. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:closeout-swallowed',name:'Closeout · swallowed in the tube',category:'Ride & effects',variations:TRICK_VARIATIONS,note:'Plays the moment a closeout shuts down with the surfer still in the tube. Alongside the usual wipeout sounds. Silent until you assign an SFX.'+VARIED},
 {id:'ride:wake',name:'Board on water · wake loop',category:'Ride & effects',note:'Loops the whole time the board is on the water, in every mode. The game drives it from the ride itself: louder, brighter and a little higher with speed, cut the moment he leaves the water. Built-in synthesised wake until you assign a recording: a steady 5-15 s recording of a board or small boat wake, with no music or voices, loops best. Reload the game after assigning.'},
 {id:'ride:rail',name:'Board on water · rail carve loop',category:'Ride & effects',note:'Loops under every carve: the game fades it in with how hard the rail is buried, and pushes it as he goes rail to rail. Built-in synthesised water until you assign a recording: a steady recording of water tearing or a hard spray, with no music or voices. Reload the game after assigning.'},
 {id:'sfx:closeout-incoming',name:'Closeout incoming warning',category:'Ride & effects',note:'Plays once about 5 s before a closeout section shuts the wave down (Skeleton Bay, now and then at Beran; Waimea\'s shorebreak), as the camera turns to show the wall standing up down the line: time to straighten out or kick out. Silent until you assign an SFX.'},
 {id:'sfx:section-incoming',name:'Section incoming warning',category:'Ride & effects',note:'Plays once as a section breaking down the line ahead comes up (a backdoor to drive under, a fast section to float or boost), about 3.5 s before you reach it, as the camera turns to show it. Silent until you assign an SFX. Closeouts have their own warning.'},
 {id:'sfx:hazard-alert',name:'Hazard warning on the face',category:'Ride & effects',note:'Plays once as the warning pops up on the wave face (the triangle and the metres to go, at the obstacle\'s height): a hurdle, the shark or bluebottles 100 m down the line. Silent until you assign an SFX.'},
 {id:'sfx:hazard-beep',name:'Hazard countdown beep',category:'Ride & effects',note:'Plays on every beat of the warning on the wave face as you close in on a hurdle, the shark or bluebottles: about once a second 100 m out, three a second on it, a little louder and higher the nearer it is. Silent until you assign an SFX (a short beep or blip works best).'},
 {id:'sfx:barrel-blowout',name:'Barrel blowout warning',category:'Ride & effects',note:'Plays the moment a barrel starts to blow out (about 0.7 s before the spray blast shoves you toward the lip), so the surfer can prepare. Heavy reefs, long barrels only. Silent until you assign an SFX.'},
 {id:'sfx:tube-beat',name:'Tube rhythm · the beat',category:'Ride & effects',note:'Ticks on every beat while the tube rhythm\'s prompts run in the barrel (tube-rhythm.ts), a touch louder and higher on the first beat of each phrase, so the prompts can be hit in time; faster the longer you stay in. A built-in woodblock tick plays until you assign a sound (a short click, rim shot or hi-hat works best).'},
 {id:'sfx:tube-hit',name:'Tube rhythm · HIT (a prompt pressed on the beat)',category:'Ride & effects',note:'A tube rhythm prompt hit in time: dead on the beat (DIALLED) or near it (SOLID); a near one plays it a touch quieter. Assign your own hit sound here. A built-in bell (dead on) or mallet note (near) plays until you do.'},
 {id:'sfx:tube-miss',name:'Tube rhythm · MISS (off the beat or missed)',category:'Ride & effects',note:'A tube rhythm prompt not hit in time: missed (WOBBLE), the wrong button (WRONG RAIL), a held one let go too soon (LET GO), or the right button well early or late (SLOPPY, a touch quieter): no points for it. Assign your own miss sound here. A built-in low bwomp (or a dull flam for SLOPPY) plays until you do.'},
 {id:'sfx:tube-pocket',name:'Tube rhythm · IN THE POCKET (a phrase all dialled)',category:'Ride & effects',note:'Every prompt of a tube rhythm phrase hit dead on the beat: a bonus. A voice call or an SFX. Silent until you assign one.'},
 {id:'sfx:flowmeter-full',name:'Flow meter: Super Air ready',category:'Ride & effects',note:'Plays once when the flow meter heats up to HOT and the next air becomes a Super Air. Silent until you assign an SFX. Separate from Orb filling and Super Air launch.'},
 {id:'sfx:combo-letter',name:'C-O-M-B-O letter',category:'Ride & effects',note:'A 2-minute run: each C-O-M-B-O letter taken on the wave. Silent until you assign an SFX.'},
 {id:'sfx:combo-complete',name:'C-O-M-B-O complete',category:'Ride & effects',note:'A 2-minute run: all five letters on one wave (a points bonus and flow). Plays with the C-O-M-B-O! call. Silent until you assign an SFX.'},
 {id:'sfx:combo-lost',name:'C-O-M-B-O letters lost',category:'Ride & effects',note:'A 2-minute run: a wipeout with letters held; they are lost for that wave. Silent until you assign an SFX.'},
 {id:'sfx:park-gap',name:'Beach park gap',category:'Ride & effects',note:'Duranbah\'s park (park-gaps.ts): a gap made on one of its obstacles (WEDGE LAUNCH, BACKWASH BOOST, SPINE TRANSFER, SECTION GAP, LIP SLIDE, SANDBANK SLOT...), with its points, flow and the gold call. Silent until you assign an SFX.'},
 {id:'sfx:stack-bonus',name:'Stacked bonus · STACKED',category:'Ride & effects',note:'Two or three excellent things in one move or a short string (stack-bonus.ts: a 1080 air reverse over a section, two different grab airs, a big air taking a C-O-M-B-O letter). Plays with the STACKED callout and its bonus points. A voice call or an SFX. Silent until you assign one.'},
 {id:'sfx:stack-gnarly',name:'Stacked bonus · GNARLY',category:'Ride & effects',note:'A bigger stack: three different grab airs straight into a barrel, or the like. Plays with the GNARLY callout and its bonus points. A voice call ("GNARLY!") or an SFX. Silent until you assign one.'},
 {id:'sfx:stack-crazy',name:'Stacked bonus · CRAZY!!!',category:'Ride & effects',note:'The biggest stacks: three or more things packed into one move (a double alley-oop 720 taking the M letter over the kayakers), or a long string of different excellent moves. Plays with the CRAZY!!! callout and its bonus points. A voice call or an SFX. Silent until you assign one.'},
 {id:'sfx:park-new-gap',name:'Beach park gap · new',category:'Ride & effects',note:'Duranbah\'s park: a gap made for the first time (NEW GAP 3/11 on the call). Plays in place of the gap SFX. Silent until you assign an SFX.'},
 {id:'sfx:run-target',name:'Run score target beaten',category:'Ride & effects',note:'A 2-minute run: the run\'s points pass GROM, LOCAL RIPPER, QS or CT. Plays with the target\'s call. Silent until you assign an SFX.'},
 {id:'sfx:run-horn',name:'Run horn',category:'Ride & effects',note:'A 2-minute run: the clock reaches zero (finish the wave you are on). Silent until you assign an SFX.'},
 {id:'sfx:dolphins',name:'Dolphins ahead',category:'Ride & effects',note:'A pod surfing the face ahead breaches: ride alongside them for a bonus. Silent until you assign an SFX.'},
 {id:'sfx:turtle',name:'Turtle ahead',category:'Ride & effects',note:'A turtle at the surface low in front of the wave: come off the bottom by it for a bonus. Silent until you assign an SFX.'},
 {id:'sfx:whale',name:'Whale blow',category:'Ride & effects',note:'A whale blows out the back, then breaches as you come down the line. Silent until you assign an SFX.'},
 {id:'sfx:orca',name:'Orcas out the back',category:'Ride & effects',note:'Orcas blow out the back, then one breaches as you come down the line (rarer than the whale). Silent until you assign an SFX.'},
 {id:'sfx:thunder',name:'Thunder',category:'Ride & effects',note:'Storm and Cyclonic skies: a lightning strike\'s thunder, arriving at the speed of sound (3-9 km off: 9-26 s after the flash), quieter and deeper the further off. Silent until you assign an SFX.'},
 {id:'sfx:wildlife-bonus',name:'Wildlife bonus',category:'Ride & effects',note:'Rode with the dolphins, by the turtle, or through the whale\'s breach: points and flow. Silent until you assign an SFX.'},
 {id:'sfx:shark-warning',name:'Shark fin ahead',category:'Ride & effects',note:'A fin cuts up the face toward you, low: climb over it or air it. Silent until you assign an SFX.'},
 {id:'sfx:shark-bail',name:'Bailed for a shark',category:'Ride & effects',note:'Too close to the fin: you bail to get clear (a wipeout). Silent until you assign an SFX.'},
 {id:'sfx:bluebottles',name:'Bluebottles ahead',category:'Ride & effects',note:'Floats in the trough ahead: keep your bottom turn off them. Silent until you assign an SFX.'},
 {id:'sfx:jellyfish-sting',name:'Jellyfish sting',category:'Ride & effects',note:'Stung through the bluebottles: a flow demerit. Silent until you assign an SFX.'},
 // Loops on the props in the water (prop-audio.ts): each fades with the camera's distance to the nearest one.
 {id:'sfx:drone-loop',name:'Filming drone · buzz (loop)',category:'Ride & effects',defaultClip:'/audio/props/drone-buzz.wav',note:'The filming drone flying the rider down the line: a loop, louder as the camera nears it. Default: a synthesized four-rotor buzz. Assign a seamless loop.'},
 {id:'sfx:safety-ski-loop',name:'Safety jet ski · engine (loop)',category:'Ride & effects',defaultClip:'/audio/jetski-motor.mp3',note:'The water-safety ski out the back, revving as it comes in for a rider who is down: a loop, louder as the camera nears it, higher as it speeds up. Assign a seamless loop.'},
 {id:'sfx:jetski-loop',name:'Jet ski hurdle · engine (loop)',category:'Ride & effects',defaultClip:'/audio/jetski-motor.mp3',note:'A jet ski coming up the face toward you (a hurdle): its engine, a loop louder as you near it. Assign a seamless loop.'},
 {id:'sfx:kayak-loop',name:'Kayakers · paddling (loop)',category:'Ride & effects',defaultClip:'/audio/props/kayak-paddle.wav',note:'The kayakers sitting in your line (a hurdle): their paddle strokes, splashes and drips, a loop louder as you near them. Default: synthesized tandem strokes. Assign a seamless loop.'},
 {id:'sfx:dinghy-loop',name:'Dinghy · outboard (loop)',category:'Ride & effects',defaultClip:'/audio/props/dinghy-outboard.wav',note:'The inflatable dinghy drifting on the face (a hurdle): its little two-stroke outboard putting at idle, a loop louder as you near it. Default: a synthesized outboard. Assign a seamless loop.'},
 {id:'sfx:boat-loop',name:'Boats in the channel · engines (loop)',category:'Ride & effects',defaultClip:'/audio/props/boat-idle.wav',note:'The yachts and boats idling in the channel (Teahupoʻo, Cloudbreak): a low loop, louder as the camera nears the closest. Default: a synthesized diesel idle. Assign a seamless loop.'},
 {id:'sfx:dolphin-calls',name:'Dolphins · calls (loop)',category:'Ride & effects',defaultClip:'/audio/wildlife/dolphin-calls.wav',note:'The pod in the face: whistles and click trains, a loop louder as the camera nears them. Default: synthesized calls. Assign a seamless loop.'},
 {id:'sfx:whale-song',name:'Whale · song (loop)',category:'Ride & effects',defaultClip:'/audio/wildlife/whale-song.wav',note:'The whale out the back, from its blow until just after it breaches: low moans and a rising whoop, a loop louder as the camera nears it. Default: synthesized song. Assign a seamless loop.'},
 {id:'sfx:whale-sing',name:'Whale · singing before it launches',category:'Ride & effects',variations:8,note:'A whale singing 5 seconds before it launches out of the water: Angourie\'s whale that breaches right beside you, its humpbacks further out (quieter the further off), and a whale out the back of your wave. Its own voice: never cut off by the launch. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:whale-launch',name:'Whale · launching',category:'Ride & effects',variations:8,note:'A whale bursting up out of the water, water sheeting off it: beside you at Angourie (the humpbacks further out quieter), or out the back of your wave. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:whale-splash',name:'Whale · splash',category:'Ride & effects',variations:8,note:'A whale crashing back down on its side in a huge splash (the one beside you at Angourie throws water on the lens). Silent until you assign an SFX.'+VARIED},
 {id:'sfx:orca-calls',name:'Orcas · calls (loop)',category:'Ride & effects',defaultClip:'/audio/wildlife/orca-calls.wav',note:'Orcas out the back, from their blow until just after one breaches: pulsed calls and a whistle, a loop louder as the camera nears them. Default: synthesized calls. Assign a seamless loop.'},
 {id:'sfx:jetski',name:'Jet ski ahead',category:'Ride & effects',note:'A jet ski coming up the face toward you (Snapper, Duranbah), or a loose one sitting on the lip (anywhere): air it or go around. Silent until you assign an SFX.'},
 {id:'sfx:kayaker-angry',name:'Angry kayakers',category:'Ride & effects',note:'Kayakers holding their line on the lip, shaking their paddles at you: air them, spray them or go around. Silent until you assign an SFX (a shout).'},
 {id:'sfx:kayaker-abuse',name:'Kayakers · yelling abuse',category:'Ride & effects',variations:8,note:'The kayakers on the lip yelling abuse at you: just after they spot you, every few seconds while you are close, and right after you spray them, air them or run them down. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:too-early',name:'Takeoff · too early',category:'Ride & effects',variations:8,note:'Popping up before the wave can lift you ("Too early!", "Not yet!"): with the TOO EARLY call on screen; you keep paddling. Each press calls once. Silent until you assign an SFX.'},
 {id:'sfx:bikini-girl-call',name:'Bikini girl · calling out',category:'Ride & effects',variations:8,note:'The bikini girl calling out to you as you come past her: on the loose jet ski sitting on the lip, or in the dinghy high on the face (only when she\'s the one aboard; once a pass). Silent until you assign an SFX.'+VARIED},
 {id:'sfx:lifeguard-yell',name:'Lifeguard · yelling out',category:'Ride & effects',variations:8,note:'The lifeguard on the safety jet ski yelling out to you after you go down: as he sets off to pick you up, then every few seconds (three at most a wipeout). Silent until you assign an SFX.'+VARIED},
 {id:'sfx:wipeout-upset',name:'Back on the board after a hold-down · upset',category:'Ride & effects',variations:8,note:'Your surfer back on his board after a wipeout that held him under, as the camera that came up with him holds on him: he drops his chin and shakes his head, embarrassed (a groan, a sigh, "ugh", "come on!"). Plays as the head shake starts. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:faceplant-shock',name:'Fins catch the sand · shocked yelp',category:'Ride & effects',variations:8,note:'Ridden in to the beach after the wave: the moment the fins dig into the sand and the board stops dead under you, your surfer\'s shocked yelp ("Whoa!", "Oh no!") as he\'s thrown on over the nose. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:faceplant',name:'Face-plant in the sand',category:'Ride & effects',variations:8,note:'Thrown on over the nose when the fins stop the board, your surfer landing face first in the sand: the thud and the skid. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:dinghy',name:'Dinghy ahead',category:'Ride & effects',note:'An inflatable boat (its driver by the outboard) drifting high on the face: air it, spray it or go around. Silent until you assign an SFX.'},
 {id:'sfx:kook',name:'Kook ahead',category:'Ride & effects',note:'A learner riding the shoulder high under the lip: air over them or spray them. Silent until you assign an SFX.'},
 {id:'sfx:obstacle-hit',name:'Ran into a hurdle',category:'Ride & effects',note:'You ran into the jet ski, the kayakers or the dinghy: you bail (a wipeout). Silent until you assign an SFX.'},
 {id:'sfx:hurdle',name:'Hurdle cleared',category:'Ride & effects',note:'An air over the jet ski, the kayakers or the dinghy: points and flow. Silent until you assign an SFX.'},
 {id:'sfx:kayak-air',name:'Aired the kayakers',category:'Ride & effects',note:'An air over the kayakers on the lip: the bigger bonus. Silent until you assign an SFX (falls back to Hurdle cleared).'},
 {id:'sfx:kayak-spray',name:'Sprayed the kayakers',category:'Ride & effects',note:'A lip move thrown up by the kayakers on the lip, soaking them: a smaller bonus. Silent until you assign an SFX (a drenching splash, their shouts).'},
 {id:'sfx:kayak-hit',name:'Ran into the kayakers',category:'Ride & effects',note:'Running along the lip into the kayakers: you bail and their boat nearly goes over. Silent until you assign an SFX (falls back to Ran into a hurdle).'},
 {id:'sfx:drop-in',name:'Drop-in (interference)',category:'Ride & effects',note:'A heat: you went without priority. Your second counting wave is halved (a second time, only your best counts). Silent until you assign an SFX.'},
 {id:'sfx:secret-tape',name:'Secret tape found',category:'Ride & effects',note:'A Pro Tour stop\'s secret VHS tape taken (one at each of the 18 stops, in the hardest place its wave has). Silent until you assign an SFX.'},
 {id:'sfx:ig-boost',name:'IG boost found',category:'Ride & effects',note:'The Pro Tour career\'s hidden IG boost (a phone worth 1K … 1M followers, one at ten stops) taken on the wave. Silent until you assign an SFX.'},
 {id:'sfx:cheat',name:'Cheat code entered',category:'Menus & buttons',note:'A cheat code keyed in on the pause menu (d-pad and L1/R1; keyboard arrows, L, R), e.g. the secret surfer\'s unlock. Silent until you assign an SFX.'},
 {id:'sfx:stat-point',name:'Stat point found',category:'Ride & effects',note:'A hidden stat-point pickup taken on the wave (two at every break, for each surfer); spend them in the pause menu\'s STATS. Silent until you assign an SFX.'},
 {id:'sfx:flow-demerit',name:'Flow demerit',category:'Ride & effects',note:'When the flow meter takes a demerit (a speed stall, a wasted pump, the same move back to back, a sloppy landing, a Lame, a wipeout): its name drops off the gauge in red. Silent until you assign an SFX.'},
 {id:'sfx:orb-filling',name:'Orb filling',category:'Ride & effects',variations:6,note:'When a fill reaches the flow meter: a perfect or clean move, a new kind of move, linked sections, a late drop, a clean tube exit. Plays once per fill; later ride-out bonuses do not trigger it. Big fills play louder and a little deeper, small ones quieter and brighter. Up to 6 variations: one plays each time, shuffled, never the same twice running. Silent until you assign an SFX.'},
 {id:'career:goal-complete',name:'Pro Tour career · goal complete',category:'Ride & effects',variations:TRICK_VARIATIONS,note:'Plays as GOAL COMPLETE comes up after a wave that made a goal on the venue\'s Goal Tape (the Pro Tour career, career-ladder.ts). Silent until assigned.'},
 {id:'huey:last-wave',name:'Pro Tour · last wave warning',category:'Ride & effects',note:'A Pro Tour stage\'s last wave is being ridden (the tenth of a Goal Tape session\'s set, the third of the RIPPER FINAL): LAST WAVE comes up. Silent until assigned.'},
 {id:'huey:spent',name:'Pro Tour · HUEY spent (continue)',category:'Menus & buttons',note:'USE A HUEY chosen on the CONTINUE? screen: a continue spent for another set of waves at the stage. The screen\'s music is Screen playlists › Continue screen; game over is Screen playlists › Game over. Silent until assigned.'},
 {id:'huey:found',name:'Pro Tour · HUEY found (Poseidon head)',category:'Ride & effects',note:'A hidden Poseidon head taken on the wave: one more HUEY (four in the whole game). Silent until assigned.'},
 {id:'career:tier-won',name:'Pro Tour career · tier won',category:'Menus & buttons',note:'Plays on the PRO TOUR ladder when a tier\'s gate is won (the GROM COMP) and its board is unlocked. Silent until assigned.'},
 {id:HOLD_BULLSEYE_EVENT,name:'Hold gauge · dead-centre perfect',category:'Ride & effects',variations:TRICK_VARIATIONS,note:'Plays the moment you let go of a held move\'s button (the frontside re-entry\'s Square, the cutback\'s Circle, the power carve\'s Square) right on the centre bar of the gauge\'s PERFECT zone, as the gauge celebrates. Silent until assigned.'+VARIED},
 {id:'sfx:super-air',name:'Super Air · SFX',category:'Ride & effects',note:'Sound effect when you launch a Super Air. Plays once alongside the Super Air announcer; separate from the approach cue and sustained fire effect.'},
 ...[...tricks,...Object.keys(chordTricks)].map(id=>({id:'trick:'+id,name:chordTricks[id]??label(id),category:'Air tricks',defaultClip:specialDefaults[id],variations:TRICK_VARIATIONS,note:'When execution begins.'+VARIED})),
 ...grabs.map(id=>({id:'grab:'+id,name:label(id)+' grab',category:'Grabs',variations:TRICK_VARIATIONS,note:'When the grab engages in flight.'+VARIED})),
 // (Their own groups, beside the air tricks and grabs, so a move's call is easy to find: the ids are unchanged.)
 ...turns.map(name=>({id:'move:'+audioSlug(name),name,category:'Surf moves',variations:TRICK_VARIATIONS,note:'When the completed move is banked.'+VARIED})),
 // The basic Circle and Square moves' own sounds, the moment they happen (moveSoundEvents, surf-action-audio.ts).
 {id:'sfx:cutback',name:'Cutback · carve SFX',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Circle on the face: the moment the cutback starts carving round, either stance. (Its call, Frontside / Backside cutback, plays once it is banked.) Silent until you assign an SFX.'+VARIED},
 {id:'sfx:speed-carve',name:'Speed carve · carve SFX',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Circle double-tapped on the face: the moment the cutback becomes a speed carve, cut short as it comes round; it takes over from the cutback\'s carve SFX. (Its call, Frontside / Backside speed carve, plays once it is banked.) Silent until you assign an SFX.'+VARIED},
 {id:'sfx:cutback-spin-out',name:'Cutback · held too long',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Circle held on past the cutback\'s power end: the moment the carve lets go and swings down on its own. Let go in time and he rides on (still a cutback, a late release scored low; let go later still, a Lame). Silent until you assign an SFX.'+VARIED},
 {id:'sfx:cutback-wipeout',name:'Cutback · held too long, wipes out',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Circle still held on after that, past the time to let go: he loses it and falls. Alongside the usual wipeout sounds, the held-too-long SFX playing on. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:reentry',name:'Re-entry · lip hit SFX',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Square at the lip: the moment the board hits the lip, either stance. (Its call, Frontside / Backside re-entry, plays once it is banked.) A built-in spray sound plays until you assign an SFX.'+VARIED},
 {id:'sfx:snap',name:'Snap · lip hit SFX',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Triangle at the lip, frontside: the moment the snap hits the lip (as the picture freezes), with or without the tail release; and the vertical snap (a hard top turn at the lip with no button). (Its call, Frontside snap to tail release / Vertical snap, plays once it is banked.) A built-in spray sound plays until you assign an SFX.'+VARIED},
 {id:'sfx:fin-blast',name:'Fin blast · lip hit SFX',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Triangle at the lip, backside: the moment the fins blast out of the lip. (Its call, Backside fin blast / Backside fin blast to tailslide, plays once it is banked.) A built-in spray sound plays until you assign an SFX.'+VARIED},
 {id:'sfx:tailslide',name:'Fin blast · tailslide',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Backside, hung in the lip after the fin blast with the stick pushing the tail on round: the moment it slides past 180 and the fin blast becomes a tailslide. Plays on over the hit\'s SFX. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:floater',name:'Floater · onto the lip SFX',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Triangle at a section: the moment he rides up onto its lip. (Its call, Frontside / Backside floater, plays once it is banked.) Silent until you assign an SFX.'+VARIED},
 {id:'sfx:floater-landing',name:'Floater · landing',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Down with the lip (or off the end of the section) onto the face: the moment the board lands. Plays on over the floater\'s SFX; a missed landing is a wipeout instead. Silent until you assign an SFX.'+VARIED},
 {id:'sfx:closeout-hit',name:'Closeout turn · lip hit SFX',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Square at a section closing out: the moment he hits the apex of its lip. (Its call, Frontside / Backside closeout turn, plays once it is banked.) Silent until you assign an SFX.'+VARIED},
 {id:'sfx:closeout-landing',name:'Closeout turn · landing',category:'Surf moves',variations:TRICK_VARIATIONS,note:'Thrown out in front of the closeout: the moment the board lands and he absorbs it. Plays on over the hit\'s SFX; a missed landing is a wipeout instead. Silent until you assign an SFX.'+VARIED},
 ...faceTricks.map(name=>({id:'move:'+audioSlug(name),name,category:'Face & tube tricks',variations:TRICK_VARIATIONS,note:'When the trick is banked: a one-shot once it plays through, a held one when let go after 0.6 s or more.'+VARIED})),
 // The Nominator (nominator.ts): each call's own line (the banner and the voice together), the numbers the trick
 // recordings don't have, and the mode's own lines.
 ...[...NOMINATOR_CALLS,...EXIT_CALLS].map(c=>({id:nominatorCallEvent(c.id),name:`Nominator ${c.finale?'final call':'call'} · ${c.verb} ${c.title}`,category:'Nominator',variations:TRICK_VARIATIONS,
  note:`Says the ${c.finale?'session\'s last call (an exit air: made in the air, it completes the session)':'call'} as its banner comes up: "${c.verb} ${c.title}". Until you assign it, the Nominator says it with your recordings${c.parts.length?` (${c.parts.map(p=>nominatorPartName(p[0])).join(' + ')})`:''}, when every part has one; otherwise the call sting plays.`+VARIED})),
 ...NOMINATOR_NUMBERS.map(n=>({id:nominatorNumberEvent(n),name:`Nominator · says ${n}`,category:'Nominator',note:`The number in a call like "INDY ${n}", after the grab's own recording.${n>=540?` Until assigned, the Super Air's ${n}° announcer says it.`:' Silent until assigned (the trick recordings have no '+n+' yet).'}`})),
 {id:NOMINATOR_LINES.leadIn,name:'Nominator · lead-in ("Do a ...")',category:'Nominator',variations:TRICK_VARIATIONS,note:'Optional: said just before a call that is put together from your trick recordings ("Do a" + "Indy" + "360"). Never before a call with its own line. Silent until assigned.'+VARIED},
 {id:NOMINATOR_LINES.sting,name:'Nominator · call sting',category:'Nominator',note:'With the banner when a call has no voice yet (no line of its own, and a part unrecorded). Silent until assigned.'},
 {id:NOMINATOR_LINES.tick,name:'Nominator · clock tick',category:'Nominator',note:`Each of a call's last ${NOMINATOR.tickFrom} seconds while the clock runs. Silent until assigned.`},
 {id:NOMINATOR_LINES.survived,name:'Nominator · survived',category:'Nominator',variations:TRICK_VARIATIONS,note:'The called trick landed in time ("You survived"): said first, then the next call, which comes up on the banner at once. Silent until assigned.'+VARIED},
 {id:NOMINATOR_LINES.complete,name:'Nominator · session complete',category:'Nominator',variations:TRICK_VARIATIONS,note:'The final call\'s exit air made in the air: every call of the session made, COMPLETE. Silent until assigned.'+VARIED},
 {id:NOMINATOR_LINES.eliminated,name:'Nominator · eliminated',category:'Nominator',variations:TRICK_VARIATIONS,note:'Out of clock, or a wipeout with a call on you: ELIMINATED. Silent until assigned.'+VARIED},
 {id:NOMINATOR_LINES.newBest,name:'Nominator · new best',category:'Nominator',note:'On the results, when you survived more calls at this break than ever before. Silent until assigned.'},
 // Free Surf's wave height picker: a call for each size (free-surf-height-modal.ts).
 ...FREE_SURF_HEIGHTS.map(h=>({id:freeSurfHeightEvent(h),name:`Wave height · ${freeSurfHeightName(h)}`,category:'Menus & buttons',note:`Calls "${freeSurfHeightName(h)}" (${h} m) as the Free Surf wave height picker lands on it: when it opens on this size, and on each step to it. Its own voice, alongside the up/down sound. Record a short call ("${freeSurfHeightName(h)}!"). Silent until assigned.`})),
 // (The first locations' name callouts are their map announcements, above.)
 ...BUILTIN_CLIPS.filter(c=>!Object.values(specialDefaults).includes(c.id)&&!Object.values(MAP_ARRIVAL_AUDIO).includes(c.id)&&!PROP_LOOP_CLIPS.includes(c.id)&&!SCORE_BAND_CLIPS.includes(c.id)&&!EXTRA_TAKE_CLIPS.includes(c.id)&&!RETIRED_SCORE_CLIPS.includes(c.id)).map(c=>({id:'sound:'+c.id,name:soundNames[c.id.split('/').pop()!.replace(/\.[^.]+$/,'')]??c.name,defaultClip:c.id,category:c.id.includes('/music/')||c.id.includes('theme')?'Music':c.id.includes('/locations/')||c.id.includes('/map/')?'Map & travel':c.id.includes('/results/')?'Judges & results':c.id.includes('/extra/')?'Arcade extras':'Ride & effects',note:c.id==='/audio/aerial-wind.mp3'?'Atmospheric background SFX for every air, including Super Air. Fades in at takeoff, loops while airborne, then fades out over 0.45 seconds on landing. Separate from music ducking and trick voices. Assign a seamless wind or pressure loop here.':c.id.includes('506-')?'Reserved for the future continue screen.':c.id.includes('507-')||c.id.includes('gameOverAlt')?'Game-over controller cue; requires a game-over screen caller.':'Replaces this sound wherever the existing game plays it. Variants have separate slots.'})).map(e=>WIPEOUT_CLIPS.some(c=>e.id==='sound:'+c)?{...e,variations:TRICK_VARIATIONS,note:'Plays as the surfer wipes out, with the impact, splash and music together.'+VARIED}
  // The praise lines (surf-feedback-audio.ts): three built-in alternate takes each (sound-takes.ts).
  :TUTORIAL_PASS_URLS.some(c=>e.id==='sound:'+c)?{...e,variations:TRICK_VARIATIONS,note:'A praise line after a banked move worth 1,500+, one of the shuffled set. Its three built-in alternate takes (a stadium PA, a beach PA horn, a touch higher) play shuffled with it until you assign your own.'+VARIED}:e),
];
export function eventForSource(url:string){const trick=Object.entries(specialDefaults).find(([,source])=>source===url);return trick?'trick:'+trick[0]:'sound:'+url;}
export function validateAssignments(value:unknown):AudioAssignments{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid audio assignments.');
 const result:AudioAssignments={};
 for(const [key,raw] of Object.entries(value)){
  // (A surfer's select sound assigned before the roster's ids were renamed: his now, unless he has a newer one.)
  const former=/^ui:surfer-(.+)$/.exec(key),moved=former&&formerSurferId(former[1]),id=moved?'ui:surfer-'+moved:key;
  if(moved&&id in value)continue;
  if(!AUDIO_EVENTS.some(e=>e.id===id))continue;
  const a=raw as AudioAssignment;
  if(!a||!(a.clip===null||typeof a.clip==='string'&&(BUILTIN_CLIPS.some(c=>c.id===a.clip)||/^upload:[a-zA-Z0-9-]+$/.test(a.clip)))||typeof a.volume!=='number'||!Number.isFinite(a.volume)||a.volume<0||a.volume>1)throw new Error('Invalid assignment for '+id);
  result[id]={clip:a.clip,volume:a.volume};
  if(a.offsetSeconds!==undefined){if(!validAudioOffset(a.offsetSeconds))throw new Error('Invalid start offset for '+id);result[id].offsetSeconds=a.offsetSeconds;}
  if(a.clips!==undefined){
   const event=AUDIO_EVENTS.find(e=>e.id===id);
   if(!(event?.playlist||event?.variations)||!Array.isArray(a.clips)||!a.clips.length||a.clips.length>(event.variations??200)||a.clips.some(c=>typeof c!=='string'||!(BUILTIN_CLIPS.some(b=>b.id===c)||/^upload:[a-zA-Z0-9-]+$/.test(c)))||a.clip!==a.clips[0]||typeof a.shuffle!=='boolean')throw new Error('Invalid playlist for '+id);
   result[id].clips=[...new Set(a.clips)];result[id].shuffle=a.shuffle;
  }
 }
 return result;
}
export function readBrowserAudioAssignments():AudioAssignments{try{return validateAssignments(JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY)??'{}'));}catch{return {};}}
export function readAudioAssignments():AudioAssignments{return projectAudio()?validateAssignments(projectAudio()!.assignments):readBrowserAudioAssignments();}
/** All authoring APIs save to the project; localStorage is a recovery source only. */
export async function saveAudioAssignments(value:AudioAssignments){return saveProjectAudioAssignments(value,readAudioAssignments());}
// (Playing as a paid user, the game hears only what a buyer gets; the editor still reads the saved ones.)
const heardAssignments=()=>paidPreview()?paidAssignments(readAudioAssignments()):readAudioAssignments();
let assignments=heardAssignments();
/** One song through every menu (user, Nov 2026: "one song to play through all the menus … not a different song each
 * screen that loads"): the All menus playlist when it has songs, and also when no menu screen has a playlist of its
 * own (the sold game, whose menus share the game's own songs). */
export const MENUS_MUSIC_EVENT='screen:menus';
const MENU_SCREEN_EVENTS=['screen:title','screen:main-menu','screen:free-surf','screen:tour-menu','screen:character-select'];
export function menusShareMusic(assigned:(id:string)=>unknown=assignmentFor){return !!assigned(MENUS_MUSIC_EVENT)||!MENU_SCREEN_EVENTS.some(id=>assigned(id));}
export function refreshAudioAssignments(){assignments=heardAssignments();notifyAudioLevels();}
export function assignmentFor(id:string){return assignments[id];}
export function audioEventOffset(id:string){return assignments[id]?.offsetSeconds??0;}
export function hasAudioTiming(event:AudioEvent){return !event.playlist&&event.category!=='Music'&&!event.id.startsWith('score-voice:');}
const liveAudioLevels=new Map<string,number>();
const levelListeners=new Set<()=>void>();
function notifyAudioLevels(){for(const update of levelListeners)update();}
export function onAudioLevelsChanged(update:()=>void){levelListeners.add(update);return ()=>{levelListeners.delete(update);};}
export function audioEventLevel(id:string){return assignments[id]?.clip===null?0:liveAudioLevels.get(id)??assignments[id]?.volume??1;}
export function setLiveAudioLevel(id:string,value:number){
 if(!AUDIO_EVENTS.some(e=>e.id===id)||!Number.isFinite(value)||value<0||value>1)throw Error('Invalid sound level.');
 liveAudioLevels.set(id,value);notifyAudioLevels();
}
export function clearLiveAudioLevels(ids:Iterable<string>){for(const id of ids)liveAudioLevels.delete(id);notifyAudioLevels();}
/** Change levels only; preserve each event's selected clip, silence and playlist. */
export function assignmentsWithLevels(base:AudioAssignments,levels:ReadonlyMap<string,number>):AudioAssignments{
 const next=structuredClone(base);
 for(const [id,volume] of levels){
  const event=AUDIO_EVENTS.find(e=>e.id===id);if(!event)throw Error('Unknown audio event.');
  if(!next[id]&&!event.defaultClip)throw Error('Choose a sound before adjusting its level.');
  next[id]={...(next[id]??{clip:event.defaultClip!}),volume};
 }
 return validateAssignments(next);
}
const bufferEvents=new WeakMap<AudioBuffer,string>();
/** Delay the source on its audio clock, or skip lead-in for an instant cue.
 * Existing owners still stop/suspend the source on reset, pause or disposal. */
export function startAllocatedSource(context:AudioContext,source:AudioBufferSourceNode,when=0,offset=0){
 const id=source.buffer&&bufferEvents.get(source.buffer),shift=id?audioEventOffset(id):0;
 const timing=audioTiming(shift),at=Math.max(context.currentTime,when)+timing.delay;
 const seek=offset+timing.seek*(source.playbackRate?.value??1);
 const position=source.loop&&source.buffer?.duration?seek%source.buffer.duration:Math.min(source.buffer?.duration??Infinity,seek);
 source.start(at,position);return {at,offset:position};
}
/** A separate live trim preserves the controller's envelopes, mute and fades.
 * Samples stay intact, so a slider can recover from 0% without decoding again. */
export function connectAllocatedSource(context:AudioContext,source:AudioBufferSourceNode,destination:AudioNode){
 const id=source.buffer&&bufferEvents.get(source.buffer);
 if(!id||!AUDIO_EVENTS.some(e=>e.id===id)){source.connect(destination);return;}
 const trim=context.createGain();trim.gain.value=audioEventLevel(id);source.connect(trim);trim.connect(destination);
 const unsubscribe=onAudioLevelsChanged(()=>{
  if(context.state==='closed'){cleanup();return;}
  const level=audioEventLevel(id);
  if(typeof trim.gain.setTargetAtTime==='function')trim.gain.setTargetAtTime(level,context.currentTime,.015);
  else trim.gain.value=level;
 });
 function cleanup(){unsubscribe();trim.disconnect();source.removeEventListener?.('ended',cleanup);}
 source.addEventListener?.('ended',cleanup,{once:true});
}
export function needsUploadedAudio(source:string){return assignments[eventForSource(source)]?.clip?.startsWith('upload:')??false;}
export type UploadedClip={id:string;name:string;blob:Blob};
const uploads=new Map<string,{id:string;name:string;blob?:Blob}>();let legacyUploads:UploadedClip[]=[];const urls=new Map<string,string>();
function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open('breakwater-audio-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('clips',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export const uploadedClips=()=>[...uploads.values()];
function loadProjectClips(){for(const c of Object.values(projectAudio()?.assets??{})){if(!c.type.startsWith('audio/'))continue;uploads.set(c.id,{id:c.id,name:c.name});urls.set(c.id,c.url);}}
export const audioLibraryReady=(async()=>{if(typeof indexedDB==='undefined'){loadProjectClips();return;}try{const db=await database();const rows=await new Promise<UploadedClip[]>((resolve,reject)=>{const r=db.transaction('clips').objectStore('clips').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});db.close();legacyUploads=rows;for(const c of rows){uploads.set(c.id,c);urls.set(c.id,URL.createObjectURL(c.blob));}}catch{/* Built-in and project audio still work if browser storage is unavailable. */}loadProjectClips();})();
export async function storeUploadedClip(clip:UploadedClip){
 if(!/^upload:[a-zA-Z0-9-]+$/.test(clip.id)||!clip.blob.size||clip.blob.size>50*1024*1024)throw new Error('Use an audio file smaller than 50 MB.');
 await uploadProjectMedia(clip.id,clip.name,clip.blob);loadProjectClips();
}
export function clipUrl(id:string){return urls.get(id)??(BUILTIN_CLIPS.some(c=>c.id===id)?id:undefined);}
export function resolveAudio(source:string,eventId=eventForSource(source)){
 const a=assignments[eventId];if(!a)return {url:source,volume:audioEventLevel(eventId)};
 return {url:a.clip===null?source:clipUrl(a.clip)??source,volume:audioEventLevel(eventId)};
}
/** Decode the assigned asset once. connectAllocatedSource applies its live trim at playback. */
/** Every recording assigned to a preloaded sound: its variations (AudioEvent.variations) when it has several, else
 * the one clip allocatedBuffer gives. The player picks one per play (nextVariationIndex). */
/** An event's takes, decoded: its assigned variations, else its one assigned clip, else `defaults` (built-in takes). */
export async function allocatedBuffers(context:AudioContext,source:string,eventId=eventForSource(source),defaults:readonly string[]=[]):Promise<AudioBuffer[]>{
 await audioLibraryReady;const a=assignments[eventId],clips=a&&a.clip!==null&&a.clips&&a.clips.length>1?a.clips.map(clipUrl).filter((u):u is string=>!!u):!a&&defaults.length>1?[...defaults]:[];
 if(clips.length<2)return [await allocatedBuffer(context,source,eventId)];
 return Promise.all(clips.map(async url=>{const r=await fetch(url);if(!r.ok)throw new Error(`Audio HTTP ${r.status}`);const buffer=await context.decodeAudioData(await r.arrayBuffer());bufferEvents.set(buffer,eventId);return buffer;}));
}
export async function allocatedBuffer(context:AudioContext,source:string,eventId=eventForSource(source)){
 await audioLibraryReady;const resolved=resolveAudio(source,eventId);
 const decode=async(url:string)=>{const r=await fetch(url);if(!r.ok)throw new Error(`Audio HTTP ${r.status}`);return context.decodeAudioData(await r.arrayBuffer());};
 let buffer:AudioBuffer;
 try{buffer=await decode(resolved.url);}catch(error){if(resolved.url===source)throw error;buffer=await decode(source);}
 bufferEvents.set(buffer,eventId);
 return buffer;
}
/** A trick's recorded variations (AudioEvent.variations): its next one, through a shuffled bag shared by every player
 * of that event, so the same move done again and again gets a different take, never the same one twice running. */
const variationOrders=new Map<string,{clips:string;order:ReturnType<typeof createTrackOrder>}>();
export function nextVariation(id:string,clips:readonly string[]){return clips[nextVariationIndex(id,clips.join('|'),clips.length)];}
/** The same shuffled bag by index, for players holding decoded buffers (key: what the takes are). */
export function nextVariationIndex(id:string,key:string,count:number){
 let entry=variationOrders.get(id);
 if(!entry||entry.clips!==key){entry={clips:key,order:createTrackOrder(count,true)};variationOrders.set(id,entry);}
 return entry.order.next();
}
/** How many recordings an event has assigned (1 for a single clip, 0 for none or silent). */
export function assignedVariations(id:string){const a=assignmentFor(id);return a?.clips?.length??(a?.clip?1:0);}
/** Short additional event cues use a single voice and never bypass gameplay mute or pause. A play may carry its own
 * `gain` (0-1, under the event's level) and `rate` (playback speed, pitch with it): the flow meter's hits by size. */
export function createAssignedCues(){
 let voice:HTMLAudioElement|undefined,muted=false,volume=1,hidden=false,removeLevelListener:(()=>void)|undefined,cancelPlayback:(()=>void)|undefined,level:(()=>void)|undefined,gain=1,event:string|undefined;
 function stop(){cancelPlayback?.();cancelPlayback=undefined;removeLevelListener?.();removeLevelListener=undefined;level=undefined;voice?.pause();if(typeof document!=='undefined')voice?.remove();voice=undefined;event=undefined;}
 return {play(id:string,fallback?:string,options:{timingHandled?:boolean;gain?:number;rate?:number}={}){
  const key=assignmentFor(id)?id:fallback,a=key?assignmentFor(key):undefined;if(!a)return false;
  stop();const clip=a.clip&&a.clips&&a.clips.length>1?nextVariation(key!,a.clips):a.clip;
  if(!clip||muted||hidden||typeof Audio==='undefined')return true;const url=clipUrl(clip);if(!url)return true;
  gain=Number.isFinite(options.gain)?Math.max(0,Math.min(1,options.gain!)):1;
  const current=voice=new Audio(url),update=()=>{current.volume=audioEventLevel(key!)*volume*gain;};update();level=update;removeLevelListener=onAudioLevelsChanged(update);event=id;
  gameAudioElement(current);
  if(Number.isFinite(options.rate)&&options.rate!==1){current.preservesPitch=false;current.playbackRate=Math.max(.5,Math.min(2,options.rate!));}
  current.onended=()=>{if(voice===current)stop();};
  if(typeof document!=='undefined'){current.hidden=true;current.dataset.audioRole='assigned-event';current.dataset.audioEvent=id;document.body.append(current);}
  cancelPlayback=playTimedMedia(current,audioTiming(options.timingHandled?0:audioEventOffset(key!)),()=>{},()=>{if(voice===current)stop();});return true;
 },stop,setMuted(v:boolean){muted=v;if(v)stop();},setVolume(v:number){volume=Math.max(0,Math.min(1,v));notifyAudioLevels();},setHidden(v:boolean){hidden=v;if(v)stop();},
  /** The line now playing's level (0-1), as it plays: a voice that rides along, as near as its speaker is now. */
  setGain(v:number){if(!Number.isFinite(v))return;gain=Math.max(0,Math.min(1,v));level?.();},
  /** A line is still playing (or about to start): not over, not cut off. */
  get playing(){return !!voice;},
  /** The event whose line that is (undefined: none playing). */
  get event(){return voice?event:undefined;}};
}
/** The board a menu control picks, as its selection sound: the quiver's buttons carry `data-board` (surf-session-desk.ts). */
export function boardChoiceEvent(element:{tagName:string;value?:string;getAttribute(name:string):string|null}){
 const id=element.tagName==='SELECT'?undefined:element.getAttribute('data-board');
 return isBoardId(id)?boardSelectEvent(id):undefined;
}
export function installMenuAudio(){
 if(typeof document==='undefined')return ()=>{};
 const cue=createAssignedCues();
 const muted=()=>{try{return localStorage.getItem('breakwater-versus-muted')==='true';}catch{return false;}};
 const click=(event:Event)=>{const element=(event.target as Element)?.closest?.('button,a');if(!element||element.closest('.sfx-mixer'))return;cue.setMuted(muted());
 // A board picked from the quiver: its own sound, in place of the button click.
 const board=boardChoiceEvent(element);if(board){cue.play(board,'ui:default');return;}
 const id=element.id||Array.from(element.classList).find(c=>c.startsWith('select-'))||'default';
 // These actions already own their default sound. Only replace when configured.
 if(['go-tour','go-free','surf-here','run-here','nominator-here','select-tile','select-confirm'].includes(id)||element.hasAttribute('data-height-up')||element.hasAttribute('data-height-down')||element.classList.contains('wave-height-confirm')
  ||element.hasAttribute('data-board-prev')||element.hasAttribute('data-board-next')||element.classList.contains('board-select-confirm'))return; // (the board select's own)
 cue.play('ui:'+id,'ui:default');};
 // A board picked from a list (the career board): its sound, only when assigned.
 const change=(event:Event)=>{const element=event.target as HTMLSelectElement|null,board=element?.tagName?boardChoiceEvent(element):undefined;if(!board)return;cue.setMuted(muted());cue.play(board);};
 const visibility=()=>cue.setHidden(document.hidden);document.addEventListener('click',click,true);document.addEventListener('change',change,true);document.addEventListener('visibilitychange',visibility);
 return ()=>{cue.stop();document.removeEventListener('click',click,true);document.removeEventListener('change',change,true);document.removeEventListener('visibilitychange',visibility);};
}

if(typeof document!=='undefined'&&typeof location!=='undefined'&&!location.pathname.startsWith('/settings/audio')){const cleanup=installMenuAudio();if(import.meta.hot)import.meta.hot.dispose(cleanup);}

/** Recover this origin without deleting the browser copy or replacing project choices. */
export async function prepareAudioProjectEditor(){
 await audioLibraryReady;await connectProjectEditor();
 let note='';const marker='breakwater-audio-project-recovery-v1';
 const legacy=readBrowserAudioAssignments(),fingerprint=JSON.stringify({assignments:legacy,uploads:legacyUploads.map(c=>c.id)});
 let recovered=false;try{recovered=localStorage.getItem(marker)===fingerprint;}catch{}
 if(!recovered&&(Object.keys(legacy).length||legacyUploads.length)){
  for(const clip of legacyUploads)if(!projectAudio()!.assets[clip.id])await uploadProjectMedia(clip.id,clip.name,clip.blob);
  const before=projectAudio()!.assignments,conflicts=Object.entries(legacy).filter(([id,a])=>before[id]&&JSON.stringify(before[id])!==JSON.stringify(a)).length;
  await projectRequest('recover',{origin:location.origin,assignments:legacy});
  const missing=Object.values(legacy).flatMap(a=>a.clips??(a.clip?[a.clip]:[])).filter(id=>id.startsWith('upload:')&&!projectAudio()!.assets[id]).length;
  try{localStorage.setItem(marker,fingerprint);}catch{}
  note=`Recovered ${legacyUploads.length} browser uploads. Browser assignments were backed up in the game project.${conflicts?' '+conflicts+' conflicting choices kept in the recovery snapshot; existing game choices were preserved.':''}${missing?' '+missing+' references have missing original files; the recovery snapshot retains them.':''}`;
 }
 loadProjectClips();refreshAudioAssignments();return note||'Game library loaded. Imports and saved assignments are stored in the project.';
}
export async function saveProjectAudioAssignments(value:AudioAssignments,base:AudioAssignments,mix?:{musicMix:MusicMix;baseMusicMix:MusicMix}){
 const next=validateAssignments(value);await projectRequest('save',{assignments:next,baseAssignments:base,...mix});refreshAudioAssignments();return readAudioAssignments();
}
