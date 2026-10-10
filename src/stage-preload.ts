/**
 * The surf stage loads while the player picks a surfer (user, Oct 2026: "if the location is already chosen and the
 * surfer is deciding which surfer to select why arent we preloading the stage"). The menu asks the browser to
 * prerender the game page (Chrome's speculation rules); the game page pumps its own frames while hidden (main.ts) so
 * the surfer, shaders and ride are ready, holds its clock at zero, and says so here. Locked in, the menu plays the
 * broadcast transition (broadcast.ts) and navigates to that same URL, which then shows at once. Browsers without
 * prerendering load it normally behind the sponsor slate.
 */
export type SlateKind='presented'|'brought';
export const STAGE_ALIVE_KEY='stab-stage-alive',STAGE_READY_KEY='stab-stage-ready',HANDOFF_KEY='stab-broadcast',ROTATION_KEY='stab-broadcast-rotation';
/** The game URL's flag for a stage reached through the broadcast transition (it starts covered and held). */
export const PRELOAD_PARAM='preload';

type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
function localStore():Store|undefined{try{return typeof localStorage==='undefined'?undefined:localStorage;}catch{return undefined;}}

/** "Presented by" and "Brought to you by our sponsors" take turns, launch after launch. */
export function nextSlateKind(storage:Store|undefined=localStore()):SlateKind{
 let n=0;try{n=Number(storage?.getItem(ROTATION_KEY))||0;storage?.setItem(ROTATION_KEY,String(n+1));}catch{}
 return n%2===0?'presented':'brought';
}
export const otherSlateKind=(kind:SlateKind):SlateKind=>kind==='presented'?'brought':'presented';

/** What the menu's slate showed, for the game page to carry on from. */
export interface BroadcastHandoff {kind:SlateKind;loop:string;search:string;label:string;detail:string;at:number}
export function writeHandoff(h:BroadcastHandoff,storage:Store|undefined=localStore()){try{storage?.setItem(HANDOFF_KEY,JSON.stringify(h));}catch{}}
/** The handoff for this page, if the menu wrote it in the last minute. */
export function readHandoff(search:string,storage:Store|undefined=localStore(),now=Date.now()):BroadcastHandoff|undefined{
 try{const h=JSON.parse(storage?.getItem(HANDOFF_KEY)??'null') as BroadcastHandoff|null;return h&&h.search===search&&now-h.at<60000?h:undefined;}catch{return undefined;}
}

/** A game URL's query, normalised so the menu and the game page compare the same thing. */
export const stageSearch=(url:string,origin='http://x')=>new URL(url,origin).search;

/** The stage: held (its clock at zero) until the transition reveals it, and ready once the surfer, the coast and
 * the ride are up. One instance per page (main.ts and broadcast-arrival.ts share it). */
export const stage={ready:false,held:false};
const readyListeners=new Set<()=>void>(),releaseListeners=new Set<()=>void>();
export function holdStage(){stage.held=true;}
export function onStageRelease(f:()=>void){releaseListeners.add(f);}
export function releaseStage(){if(!stage.held)return;stage.held=false;for(const f of releaseListeners)f();}
export function onStageReady(f:()=>void){if(stage.ready)f();else readyListeners.add(f);}
/** Called by the game once it can be shown: tells this page and the menu that prerendered it. */
export function markStageReady(search=typeof location==='undefined'?'':location.search,storage:Store|undefined=localStore()){
 if(stage.ready)return;stage.ready=true;
 try{storage?.setItem(STAGE_READY_KEY,JSON.stringify({search,at:Date.now()}));}catch{}
 for(const f of readyListeners)f();readyListeners.clear();
}
/** The menu: has the prerendered stage at this query said it is ready? */
export function stageIsReady(search:string,storage:Store|undefined=localStore()){
 try{const v=JSON.parse(storage?.getItem(STAGE_READY_KEY)??'null') as {search:string}|null;return !!v&&v.search===search;}catch{return false;}
}
export function clearStageReady(storage:Store|undefined=localStore()){try{storage?.removeItem(STAGE_READY_KEY);storage?.removeItem(STAGE_ALIVE_KEY);}catch{}}
/** The prerendered page's heartbeat (broadcast-arrival.ts), so the menu waits for a stage only while one is loading:
 * a browser can drop a prerender (memory, battery saver) without telling the page that asked for it. */
export function beatStage(search:string,storage:Store|undefined=localStore(),now=Date.now()){try{storage?.setItem(STAGE_ALIVE_KEY,JSON.stringify({search,at:now}));}catch{}}
export function stageAlive(search:string,storage:Store|undefined=localStore(),now=Date.now(),within=1500){
 try{const v=JSON.parse(storage?.getItem(STAGE_ALIVE_KEY)??'null') as {search:string;at:number}|null;return !!v&&v.search===search&&now-v.at<within;}catch{return false;}
}

export const supportsPrerender=()=>typeof HTMLScriptElement!=='undefined'&&!!(HTMLScriptElement as unknown as {supports?:(t:string)=>boolean}).supports?.('speculationrules');
/** Ask the browser to prerender this URL now; returns the cancel (removing the rule discards the prerender). */
export function prerenderStage(url:string):()=>void{
 clearStageReady();
 if(!supportsPrerender()||typeof document==='undefined')return ()=>{};
 const rules=document.createElement('script');rules.type='speculationrules';
 rules.textContent=JSON.stringify({prerender:[{source:'list',urls:[url],eagerness:'immediate'}]});
 document.head.append(rules);
 return ()=>{rules.remove();clearStageReady();};
}
