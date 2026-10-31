import * as T from 'three';
/** Captured (mocap-retargeted) surfer clips, opt-in with ?motion=capture.
 * Clips come from tools/mocap/bake.ts and replace authored V4 clips of the same
 * name (e.g. Trim, BottomTurn, TopCarve). While a captured clip plays, the
 * procedural body overlays are skipped so the captured motion is what you see;
 * foot contact, grabs and air poses still apply. */
export const CAPTURE_CLIPS_URL='/assets/surfer-capture/clips.json';
/** ?motion=kimodo: clips generated with NVIDIA Kimodo and retargeted the same way (tools/kimodo). */
export const KIMODO_CLIPS_URL='/assets/surfer-kimodo/clips.json';
/** ?motion=keypose: moves authored from key poses matched to the references (tools/keypose). */
export const KEYPOSE_CLIPS_URL='/assets/surfer-keypose/clips.json';
/** Moves with no authored V4 clip, authored from key poses (tools/keypose) and
 * always loaded: BacksideReo/BacksideReoSlide (backside_reo.py) and
 * FrontsideSnapRelease/FrontsideSnapReleaseSlide (frontside_snap_release.py). */
export const MOVE_CLIPS_URL='/assets/surfer-moves/clips.json';
/** The chord tricks' animations (airs, exits, face and tube tricks: STAB's own key poses, tools/stab-tricks), always
 * loaded: AirTrick_<id> and FaceTrick_<id>. */
export const TRICK_CLIPS_URL='/assets/surfer-tricks/clips.json';
export function captureMotionRequested(search:string=typeof location!=='undefined'?location.search:''){
 const m=new URLSearchParams(search).get('motion');return m==='capture'||m==='kimodo'||m==='keypose';
}
export function captureClipsUrl(search:string=typeof location!=='undefined'?location.search:''){
 const m=new URLSearchParams(search).get('motion');return m==='kimodo'?KIMODO_CLIPS_URL:m==='keypose'?KEYPOSE_CLIPS_URL:CAPTURE_CLIPS_URL;
}
export function parseCaptureClips(data:unknown):T.AnimationClip[]{
 const clips=(data as {clips?:unknown[]})?.clips;
 if(!Array.isArray(clips))throw new Error('Capture clip file has no clips array');
 return clips.map(c=>T.AnimationClip.parse(c as Parameters<typeof T.AnimationClip.parse>[0]));
}
export async function loadCaptureClips(url=captureClipsUrl()){
 const response=await fetch(url,{priority:'high'});if(!response.ok)throw new Error(`Capture clips ${response.status} at ${url}`);
 return parseCaptureClips(await response.json());
}
/** Captured clips replace authored clips with the same name; others are kept. */
export function mergeCaptureClips(authored:T.AnimationClip[],captured:T.AnimationClip[]){
 const names=new Set(captured.map(c=>c.name));
 return {clips:[...authored.filter(c=>!names.has(c.name)),...captured],names};
}
