/** A still of each break (and the wave pool) for the pause menu's Change Location page:
 * public/assets/location-photos/<id>.jpg, 16:9. The player's own, taken in Fly Around (P / Square on the dev
 * server: grabLocationPhoto, saveLocationPhoto), or the game's renders from the shoulder jetski camera
 * (tools/location-photos/shoot.mjs, 1280x720). The set shipped is the user's own, all 19 (Oct 30 2026). A break
 * without one shows an empty frame. */
const saved=new Map<string,number>();
/** The photo's address; one saved this session is fetched afresh. */
export const locationPhoto=(id:string)=>`/assets/location-photos/${id}.jpg${saved.has(id)?`?v=${saved.get(id)}`:''}`;
/** The width a photo taken in Fly Around is saved at (16:9). */
export const LOCATION_PHOTO_WIDTH=1600;
/** The game's picture, its middle cropped to 16:9 (what Fly Around's frame shows) and scaled down to
 * LOCATION_PHOTO_WIDTH, as a JPEG data URL. Call straight after the frame is drawn: the WebGL canvas keeps no copy. */
export function grabLocationPhoto(source:HTMLCanvasElement){
 const sw=Math.min(source.width,source.height*16/9),sh=sw*9/16,w=Math.min(LOCATION_PHOTO_WIDTH,Math.round(sw)),h=Math.round(w*9/16);
 const out=Object.assign(document.createElement('canvas'),{width:w,height:h}),g=out.getContext('2d')!;
 g.imageSmoothingQuality='high';g.drawImage(source,(source.width-sw)/2,(source.height-sh)/2,sw,sh,0,0,w,h);
 return out.toDataURL('image/jpeg',.88);
}
/** Dev server only (scripts/move-recorder-plugin.ts /__location-photo): saves it as the break's photo. */
export async function saveLocationPhoto(id:string,image:string){
 const r=await fetch('/__location-photo',{method:'POST',headers:{'content-type':'application/json','x-breakwater-editor':'1'},body:JSON.stringify({id,image})});
 if(!r.ok)throw Error((await r.text()).slice(0,120)||`HTTP ${r.status}`);
 saved.set(id,Date.now());
}
