import * as T from 'three';
/** Captured (mocap-retargeted) surfer clips, opt-in with ?motion=capture.
 * Clips come from tools/mocap/bake.ts and replace authored V4 clips of the same
 * name (e.g. Trim, BottomTurn, TopCarve). While a captured clip plays, the
 * procedural body overlays are skipped so the captured motion is what you see;
 * foot contact, grabs and air poses still apply. */
export const CAPTURE_CLIPS_URL='/assets/surfer-capture/clips.json';
export function captureMotionRequested(search:string=typeof location!=='undefined'?location.search:''){
 return new URLSearchParams(search).get('motion')==='capture';
}
export function parseCaptureClips(data:unknown):T.AnimationClip[]{
 const clips=(data as {clips?:unknown[]})?.clips;
 if(!Array.isArray(clips))throw new Error('Capture clip file has no clips array');
 return clips.map(c=>T.AnimationClip.parse(c as Parameters<typeof T.AnimationClip.parse>[0]));
}
export async function loadCaptureClips(url=CAPTURE_CLIPS_URL){
 const response=await fetch(url);if(!response.ok)throw new Error(`Capture clips ${response.status} at ${url}`);
 return parseCaptureClips(await response.json());
}
/** Captured clips replace authored clips with the same name; others are kept. */
export function mergeCaptureClips(authored:T.AnimationClip[],captured:T.AnimationClip[]){
 const names=new Set(captured.map(c=>c.name));
 return {clips:[...authored.filter(c=>!names.has(c.name)),...captured],names};
}
