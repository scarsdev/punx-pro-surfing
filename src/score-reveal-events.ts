import type {AudioEvent} from './audio-allocations';

/** The score reveal's sounds as audio-library events (score-reveal-audio.ts plays them): apart from it, so the library's
 * registry can list them without loading the player. */
export const REVEAL_CATEGORY='Score reveal';
/** The crowd's four reactions, best first: the lowest score each one answers. */
export const REVEAL_CROWD=[
 {id:'reveal:crowd-excellent',label:'Excellent (8 and up)',from:8,clip:'/audio/results/crowd-beach-1.mp3',gain:.9},
 {id:'reveal:crowd-good',label:'Good (6 to 8)',from:6,clip:'/audio/results/crowd-medium.mp3',gain:.8},
 {id:'reveal:crowd-average',label:'Average (4 to 6)',from:4,clip:'/audio/results/crowd-small.mp3',gain:.7},
 {id:'reveal:crowd-poor',label:'Low (under 4)',from:0,clip:'/audio/results/crowd-subtle.mp3',gain:.6},
] as const;
export const REVEAL_CARD={id:'reveal:judge-card',clip:'/audio/results/judge-score.mp3',gain:.5} as const;
export const REVEAL_EVENTS:AudioEvent[]=[
 {id:REVEAL_CARD.id,name:"Score reveal · Judge's score",category:REVEAL_CATEGORY,defaultClip:REVEAL_CARD.clip,note:"Each of the five judges' scores coming up on the score reveal after a heat wave. Default: the built-in judge's card."},
 ...REVEAL_CROWD.map(c=>({id:c.id,name:`Score reveal · Crowd · ${c.label}`,category:REVEAL_CATEGORY,defaultClip:c.clip,note:`The crowd as the wave score lands on the score reveal: ${c.label.toLowerCase()}. Default: a built-in crowd. Assign your own (a roar for a big score, a groan for a low one).`})),
];
/** The crowd's reaction to a score. */
export const revealCrowd=(score:number)=>REVEAL_CROWD.find(c=>score>=c.from)??REVEAL_CROWD[REVEAL_CROWD.length-1];

