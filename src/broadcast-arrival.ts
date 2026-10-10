import {createBroadcast} from './broadcast';
import {beatStage,holdStage,onStageReady,otherSlateKind,readHandoff,releaseStage,stage,PRELOAD_PARAM} from './stage-preload';

/** How long the game page's own slate stays up at least, and how long it waits for a stage that never says ready. */
export const ARRIVAL={minSlate:1.8,giveUp:25,rotate:4.5} as const;
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
const prerendering=()=>(document as Document&{prerendering?:boolean}).prerendering===true;

/**
 * The game page reached through the broadcast transition (stage-preload.ts): it opens covered by the stinger, the
 * game held. Prerendered, the stage is ready the moment it is shown: the bars sweep off onto the wave. Loaded fresh,
 * the bars reveal the sponsor slate (the other one in the rotation) until the stage is ready, then wipe to the wave.
 */
export async function arrive(){
 holdStage();
 document.documentElement.classList.add('bc-arriving');
 const bc=createBroadcast(document.body,{covered:true});
 if(prerendering()){
  // Tell the menu this stage is loading, until it is shown.
  beatStage(location.search);const beat=setInterval(()=>beatStage(location.search),500);
  await new Promise<void>(r=>document.addEventListener('prerenderingchange',()=>r(),{once:true}));clearInterval(beat);
 }
 const handoff=readHandoff(location.search);
 const ready=new Promise<void>(r=>onStageReady(r));
 const readyOrGiveUp=Promise.race([ready,wait(ARRIVAL.giveUp*1000)]);
 if(!stage.ready){
  const kind=handoff?otherSlateKind(handoff.kind):'presented';
  bc.showSlate({kind,loop:handoff?.loop??'cobalt-cove',label:handoff?.label??'',detail:handoff?.detail??'',startedAt:handoff?.at});
  await wait(120);await bc.uncover();const shown=performance.now();
  const rotate=setInterval(()=>bc.setSlateKind(otherSlateKind(bc.slateKind??kind)),ARRIVAL.rotate*1000);
  await readyOrGiveUp;
  await wait(Math.max(0,ARRIVAL.minSlate*1000-(performance.now()-shown)));
  clearInterval(rotate);
  await bc.cover();bc.hideSlate();
 }else await wait(120);
 // The wave starts as the bars sweep off it.
 releaseStage();document.documentElement.classList.remove('bc-arriving');
 const q=new URLSearchParams(location.search);q.delete(PRELOAD_PARAM);history.replaceState(history.state,'',`${location.pathname}?${q}`);
 await bc.uncover();bc.dispose();
}
