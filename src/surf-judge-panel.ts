export const JUDGE_COUNTRIES=[
 {code:'USA',name:'United States',flag:'/flags/us.svg'},
 {code:'AUS',name:'Australia',flag:'/flags/au.svg'},
 {code:'JPN',name:'Japan',flag:'/flags/jp.svg'},
 {code:'NZL',name:'New Zealand',flag:'/flags/nz.svg'},
 {code:'RSA',name:'South Africa',flag:'/flags/za.svg'},
 {code:'FRA',name:'France',flag:'/flags/fr.svg'},
 {code:'IDN',name:'Indonesia',flag:'/flags/id.svg'},
] as const;
export type JudgeCountry=typeof JUDGE_COUNTRIES[number];
/** Five distinct countries, stable across every wave and restored session in a heat. */
export function judgePanelForHeat(seed:number):JudgeCountry[]{
 let state=seed>>>0;
 // Avalanche adjacent seeds before shuffling so low wave seeds use the full pool.
 state=Math.imul(state^(state>>>16),0x7feb352d);state=Math.imul(state^(state>>>15),0x846ca68b);state=(state^(state>>>16))>>>0;
 const panel:JudgeCountry[]=[...JUDGE_COUNTRIES];
 for(let i=panel.length-1;i>0;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=Math.floor(state/4294967296*(i+1));[panel[i],panel[j]]=[panel[j],panel[i]];}
 return panel.slice(0,5);
}
