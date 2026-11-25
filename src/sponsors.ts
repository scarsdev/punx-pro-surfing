/** The sponsors on the broadcast slate (broadcast.ts). Logos are white on transparent; add a sponsor here and drop
 * its files in public/assets/sponsors/. The presenting sponsor gets the "Presented by" slate to itself. */
export interface Sponsor {id:string;name:string;
 /** Its logos, any shape: each slate shows one of them, picked at random (the user, Nov 25 2026: "use a few different
  * logos one at random"). */logos:readonly string[]}
export const SPONSORS:readonly Sponsor[]=[
 // (Wilderness: the user's own marks, Nov 25 2026, in place of the Natural Selection ones: the solid wordmark, and the
 // outline wordmark and the round emblem drawn from their Illustrator file. A black copy of the wordmark is beside them.)
 {id:'wilderness',name:'Wilderness Surfboards',logos:['/assets/sponsors/wilderness.png','/assets/sponsors/wilderness-outline.png','/assets/sponsors/wilderness-emblem.png']},
];
export const PRESENTING_SPONSOR:Sponsor=SPONSORS[0];
/** One of a sponsor's logos; never the one shown last, where it has another. */
const last=new Map<string,string>();
export function sponsorLogo(s:Sponsor,random:()=>number=Math.random){
 const pool=s.logos.length>1?s.logos.filter(l=>l!==last.get(s.id)):s.logos,logo=pool[Math.floor(random()*pool.length)%pool.length];
 last.set(s.id,logo);return logo;
}
