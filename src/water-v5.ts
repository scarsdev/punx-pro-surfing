/** Visual presets only: never feed these values into rider or board physics. */
export const sprayLayers=[
 {life:.65,size:.095,expansion:.8,gravity:4.9,coupling:.22,opacity:.9},
 {life:1.15,size:.28,expansion:2.0,gravity:1.6,coupling:.85,opacity:.42},
 {life:2.1,size:1.05,expansion:2.4,gravity:.22,coupling:1.4,opacity:.22},
] as const;
export function visualWindGust(time:number){
 return 1+.12*Math.sin(time*.73)+.08*Math.sin(time*1.91+.8);
}
/** V4 · LV curtain (the user, Oct 2026, of Louis Vuitton's SS27 wave): V1's water with every barrel's thrown curtain
 * streaked with falling water, a foam line along its lip line (water.ts reefLipStreaks). Its own direction so it
 * changes none of the others. Picked only by an explicit ?water=4 (graphics=4 alone still means V3's water). */
export const LV_WATER_ART=4;
export const lvCurtainFromQuery=(query:URLSearchParams)=>query.get('water')==='4';
export function waterArtFromQuery(query:URLSearchParams){
 if(lvCurtainFromQuery(query))return 0; // (V4 draws on V1's water)
 if(query.get('water')==='6')return 3; // (V6 · Reef draws on V5's water: reef-look.ts)
 // An explicit water override also lets V4 animation use V5 water independently.
 const version=query.get('water')??query.get('graphics');
 return version==='5'?3:version==='3'||version==='4'?2:version==='1'?0:1;
}
/** V5 · Wind & light's lip and barrel curtain at the heavy reefs (the user, Oct 2026, with photos of Pipeline and big
 * reef waves on an offshore day: "add this lip and barrel curtain look to pipeline, sunset, beran, cloudbreak, nias").
 * `curtain`: the thrown lip streaked with falling white water and a ragged white line along its lip line, as V4's LV
 * curtain draws it (water.ts reefLipStreaks) but on V5's water; `veil`: the spray torn off the lip and blown up and
 * back over the crest in tall streaky plumes (crest-mist.ts LIP_VEIL), its thickness. Teahupoʻo and Temae since (the
 * user, Oct 2026): Chopes' thick lip at full curtain, Temae's lighter one a little less; then (the user: "it looks so
 * good lets add to angourie, snapper, HT's, Nias, desert point, g-land, macaronis") the other reefs and the points,
 * the sand-bottom points' thinner lips lighter. Lowers' crumbling lip, Waimea's bay wall (its own WALL_FEATHER) and
 * Duranbah's wedges and the other water art directions draw as before. */
export const V5_CURTAIN:Readonly<Record<string,{curtain:number;veil:number}>>={
 pipeline:{curtain:1,veil:1},sunset:{curtain:.85,veil:.9},beran:{curtain:1,veil:.8},cloudbreak:{curtain:.9,veil:1},nias:{curtain:.9,veil:.85},
 teahupoo:{curtain:1,veil:.9},temae:{curtain:.85,veil:.75},
 'g-land':{curtain:.95,veil:.9},'desert-point':{curtain:.95,veil:.85},hts:{curtain:.95,veil:.85},macaronis:{curtain:.85,veil:.8},
 angourie:{curtain:.85,veil:.8},snapper:{curtain:.75,veil:.7},
};
export const v5Curtain=(style:number,id:unknown)=>style===3&&typeof id==='string'?V5_CURTAIN[id]:undefined;
/** 0-1: how much of the V5 lip veil the wind at the wave (wind.ts frame, +z shoreward) lets stand. The plumes are the
 * offshore and cross-shore wind tearing spray up and back off the lip (the user, Oct 2026: "its an offshore and cross
 * shore effect if the wind is onshore those spikes should be not shown"): full offshore, cross-shore and calm (and in
 * Beran's cross trades, a little onshore), gone once the wind blows onshore, fading in between. */
export function v5VeilWind(wind:readonly [number,number]){
 const speed=Math.hypot(wind[0],wind[1]),step=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
 return speed>0?1-step(.45,.8,wind[1]/speed)*step(.1,.6,speed):1;
}
export function enhancedWhitewaterForStyle(style:number){return style>=2;}
