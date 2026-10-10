/** The sponsors on the broadcast slate (broadcast.ts). Logos are white on transparent; add a sponsor here and drop
 * its files in public/assets/sponsors/. The presenting sponsor gets the "Presented by" slate to itself. */
export interface Sponsor {id:string;name:string;
 /** Wide lockup, for "Presented by". */lockup:string;
 /** Compact mark, for the "Brought to you by our sponsors" row. */mark:string}
export const SPONSORS:readonly Sponsor[]=[
 {id:'natural-selection',name:'Natural Selection',lockup:'/assets/sponsors/natural-selection.png',mark:'/assets/sponsors/natural-selection-nst.png'},
];
export const PRESENTING_SPONSOR:Sponsor=SPONSORS[0];
