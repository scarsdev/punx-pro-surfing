/** Visual presets only: never feed these values into rider or board physics. */
export const sprayLayers=[
 {life:.65,size:.095,expansion:.8,gravity:4.9,coupling:.22,opacity:.9},
 {life:1.15,size:.28,expansion:2.0,gravity:1.6,coupling:.85,opacity:.42},
 {life:2.1,size:1.05,expansion:2.4,gravity:.22,coupling:1.4,opacity:.22},
] as const;
export function visualWindGust(time:number){
 return 1+.12*Math.sin(time*.73)+.08*Math.sin(time*1.91+.8);
}
export function waterArtFromQuery(query:URLSearchParams){
 // An explicit water override also lets V4 animation use V5 water independently.
 const version=query.get('water')??query.get('graphics');
 return version==='5'?3:version==='3'||version==='4'?2:version==='1'?0:1;
}
export function enhancedWhitewaterForStyle(style:number){return style>=2;}
