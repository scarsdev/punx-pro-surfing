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
export function enhancedWhitewaterForStyle(style:number){return style>=2;}
