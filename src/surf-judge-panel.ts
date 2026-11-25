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

/** How far a judge's score may sit from the wave's (the user, Nov 25 2026: "score variations within 15%"). */
export const JUDGE_SPREAD=.15;
/** The five judges' scores for a wave, as a panel gives them: tenths, each within JUDGE_SPREAD of the wave's
 * score, no two panels alike (seeded by the heat and the wave, so a wave shows the same five every time). The middle
 * three average to the score (to the nearest tenth they can); the high and the low are the two dropped. */
export function judgeSpread(score:number,seed:number,wave:number):number[]{
 const tenth=(v:number)=>Math.max(0,Math.min(100,Math.round(v*10)));
 if(!(score>0))return [0,0,0,0,0];
 let state=(Math.imul(seed>>>0,2654435761)^Math.imul(wave+1,40503))>>>0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const span=score*JUDGE_SPREAD,lo=tenth(score-span),hi=tenth(score+span),sum=Math.round(score*30);
 // Two of the middle three vary freely; the third makes their average the score.
 let a=tenth(score+(random()-.5)*span),b=tenth(score+(random()-.5)*span),c=sum-a-b;
 if(c<lo||c>hi){a=tenth(score);b=a;c=Math.max(lo,Math.min(hi,sum-a-b));}
 const top=Math.max(a,b,c),bottom=Math.min(a,b,c);
 const high=Math.min(hi,top+Math.round(random()*Math.max(0,hi-top))),low=Math.max(lo,bottom-Math.round(random()*Math.max(0,bottom-lo)));
 const five=[a,b,c,high,low];
 for(let i=4;i>0;i--){const j=Math.floor(random()*(i+1));[five[i],five[j]]=[five[j],five[i]];}
 return five.map(v=>v/10);
}
