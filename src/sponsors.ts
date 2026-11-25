/** The sponsors on the broadcast slate (broadcast.ts). Logos are white on transparent; add a sponsor here and drop
 * its files in public/assets/sponsors/. The presenting sponsor gets the "Presented by" slate to itself. */
export interface Sponsor {id:string;name:string;
 /** Wide lockup, for "Presented by". */lockup:string;
 /** Compact mark, for the "Brought to you by our sponsors" row. */mark:string}
export const SPONSORS:readonly Sponsor[]=[
 // (Wilderness: the user's own wordmark, Nov 25 2026, in place of the Natural Selection marks. It has no compact mark,
 // so the sponsors row shows the wordmark too, on a canvas the row can size by height. A black copy is beside them.)
 {id:'wilderness',name:'Wilderness Surfboards',lockup:'/assets/sponsors/wilderness.png',mark:'/assets/sponsors/wilderness-mark.png'},
];
export const PRESENTING_SPONSOR:Sponsor=SPONSORS[0];
