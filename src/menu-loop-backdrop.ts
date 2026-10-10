/**
 * Looping video backdrops for the front-end screens. The loops are rendered
 * offline (src/menu-loops, tools/menu-loops/capture.mjs) into small seamless
 * MP4s, so a menu costs one hardware video decode instead of a live 3D scene.
 * Film grain is layered on live (baking it in would bloat the video). With `type`, the
 * page's marked type is drawn into the loop itself (submerged-type.ts).
 */
import {createSubmergedType,type SubmergedTypeHandle,type TypeMedia} from './submerged-type';

export const MENU_LOOP_SETS={
 /** The title screen: top-down water, the type under its surface. */
 title:['deep-surface','pool-surface','teahupoo-reef-top'],
 /** Free Surf's chart lies under top-down water like the title. */
 freesurf:['deep-surface','pool-surface'],
 // (Oct 2026, the user: "we need more variety as im already seeing the same screens over and over": ten more
 // loops from their second set of references, spread across the screens.)
 home:['arch-steps','grotto-falls','lagoon-falls','lazy-river','rainbow-river','teahupoo-reef','retro-hills','retro-lagoon','jungle-float','canyon-falls','neon-falls','cobalt-cove','sparkle-shore','palm-island','split-view','dusk-palm'],
 tour:['colonnade','sunset-pool','ruins-path','cobalt-cove','canyon-falls','palm-island','retro-hills'],
 rankings:['sunset-pool','lazy-river','colonnade','sparkle-shore','jungle-float','retro-lagoon','dusk-palm'],
 standings:['teahupoo-reef-top','teahupoo-reef','palm-island','cobalt-cove','canyon-falls'],
 /** Behind the broadcast's sponsor slate (broadcast.ts). */
 sponsor:['neon-falls','cobalt-cove','sparkle-shore','palm-island','canyon-falls'],
 eventDraw:['moon-pool','sand-caustics','neon-falls','split-view','dusk-palm'],
} as const;
export type MenuLoopSet=keyof typeof MENU_LOOP_SETS;
export type MenuLoopId=(typeof MENU_LOOP_SETS)[MenuLoopSet][number];
export type MenuLoopScrim='none'|'soft'|'strong';
/** Loops filmed looking down into water: type over them sits under the surface. */
export const SUBMERGED_LOOPS:ReadonlySet<string>=new Set(['deep-surface','pool-surface','teahupoo-reef-top','sand-caustics']);

const LAST_KEY='breakwater-menu-loop-last:',BAG_KEY='breakwater-menu-loop-bag:';
const MOTION_KEY='breakwater-menu-motion';

/** Background loops play unless the player paused them (home's PAUSE BACKGROUND);
 * the choice is remembered. They are the point of these screens, so the system
 * reduced-motion setting doesn't stop them; the player can. */
export function menuMotionEnabled(storage:Pick<Storage,'getItem'>|undefined=localStore()){
 try{return storage?.getItem(MOTION_KEY)!=='off';}catch{return true;}
}
export function setMenuMotion(on:boolean,storage:Pick<Storage,'setItem'>|undefined=localStore()){
 try{storage?.setItem(MOTION_KEY,on?'on':'off');}catch{}
}
function localStore(){try{return typeof localStorage==='undefined'?undefined:localStorage;}catch{return undefined;}}

export function menuLoopSources(id:MenuLoopId,base='/assets/menu-loops/'){
 return {video:`${base}${id}.mp4`,poster:`${base}${id}.jpg`};
}

/** The set's next loop from a shuffled bag: every loop it has plays once before any comes round again, and never
 * the same one twice running across a refill (user, Oct 2026: "I'm already seeing the same screens over and over";
 * a plain random pick that only skipped the last one kept landing on the same few). Remembered across visits. */
export function pickMenuLoop(set:MenuLoopSet,random=Math.random,storage:Pick<Storage,'getItem'|'setItem'>|undefined=localStore(),forced=forcedLoop()):MenuLoopId{
 if(forced)return forced;
 const options:readonly MenuLoopId[]=MENU_LOOP_SETS[set];
 let last:string|null=null,bag:MenuLoopId[]=[];
 try{last=storage?.getItem(LAST_KEY+set)??null;const saved:unknown=JSON.parse(storage?.getItem(BAG_KEY+set)??'[]');if(Array.isArray(saved))bag=saved.filter((id):id is MenuLoopId=>options.includes(id));}catch{}
 if(!bag.length){
  bag=[...options];
  for(let i=bag.length-1;i>0;i--){const j=Math.min(i,Math.floor(Math.max(0,random())*(i+1)));[bag[i],bag[j]]=[bag[j],bag[i]];}
  if(bag.length>1&&bag[0]===last)[bag[0],bag[1]]=[bag[1],bag[0]];
 }
 const id=bag.shift()!;
 try{storage?.setItem(LAST_KEY+set,id);storage?.setItem(BAG_KEY+set,JSON.stringify(bag));}catch{}
 return id;
}
export const MENU_LOOP_IDS:readonly MenuLoopId[]=[...new Set(Object.values(MENU_LOOP_SETS).flat())];
/** ?menuLoop=<id> shows that loop on every screen (previewing / picking favourites). */
function forcedLoop():MenuLoopId|undefined{
 try{const id=new URLSearchParams(location.search).get('menuLoop');return MENU_LOOP_IDS.find(x=>x===id);}catch{return undefined;}
}

export type MenuLoopHandle={
 readonly id:MenuLoopId;
 readonly element:HTMLDivElement;
 /** Crossfades to another loop (no-op if it is already showing). */
 show(id:MenuLoopId):void;
 setScrim(scrim:MenuLoopScrim):void;
 /** User pause (e.g. the home screen's PAUSE BACKGROUND button): holds the current frame. */
 setPaused(paused:boolean):void;
 /** Re-reads reducedMotion() (e.g. after a motion toggle). */
 refresh():void;
 /** Whether the page's type is drawn into the loop (false: WebGL2 unavailable, the DOM text shows). */
 readonly typeInScene:boolean;
 dispose():void;
};
/** How long the drawn-in loops crossfade (ms). */
const TYPE_FADE_MS=850;

let grainUrl:string|undefined;
function grain(){
 if(grainUrl!==undefined)return grainUrl;
 grainUrl='';
 try{
  const c=document.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');
  if(g){const img=g.createImageData(192,192);let s=0x2f6b1d3;for(let i=0;i<img.data.length;i+=4){s^=s<<13;s^=s>>>17;s^=s<<5;const v=(s>>>0)%256;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;}g.putImageData(img,0,0);grainUrl=c.toDataURL('image/png');}
 }catch{}
 return grainUrl;
}

export function mountMenuLoopBackdrop(host:HTMLElement,options:{loop:MenuLoopId;scrim?:MenuLoopScrim;reducedMotion?:()=>boolean;
 /** Draw the [data-gl] type under this root into the loop (submerged-type.ts). */
 type?:{root:ParentNode}}):MenuLoopHandle{
 const reduced=options.reducedMotion??(()=>!menuMotionEnabled());
 const element=document.createElement('div');element.className='menu-loop-backdrop';element.setAttribute('aria-hidden','true');element.dataset.scrim=options.scrim??'none';
 // Grain sits over everything, type included, as the loops' own film does (its own layer above the page).
 const grainLayer=document.createElement('div');grainLayer.className='menu-loop-grain';grainLayer.setAttribute('aria-hidden','true');const url=grain();if(url)grainLayer.style.backgroundImage=`url(${url})`;
 const scrim=document.createElement('div');scrim.className='menu-loop-scrim';
 element.append(scrim);host.prepend(element);host.append(grainLayer);
 type Shown={id:MenuLoopId;layer:HTMLDivElement;video:HTMLVideoElement;poster:HTMLImageElement;since:number};
 let current:Shown|undefined,previous:Shown|undefined,paused=false,disposed=false;
 const media=(s:Shown|undefined):TypeMedia|undefined=>s&&(s.video.readyState>=2?s.video:s.poster);
 let type:SubmergedTypeHandle|undefined;
 if(options.type){
  type=createSubmergedType(element,{root:options.type.root,frame(){
   // The fade starts once the new loop has a picture (its first frame, or its poster).
   const cur=media(current),now=performance.now();
   if(current&&current.since<0&&cur&&(cur instanceof HTMLVideoElement||cur.complete))current.since=now;
   const fade=!previous||!current||current.since<0?(previous?0:1):Math.min(1,(now-current.since)/TYPE_FADE_MS);
   // (The scrim moves into the pass, under the type: the CSS one would veil the type too.)
   const scrim=element.dataset.scrim;
   return {current:cur,previous:media(previous),fade:fade*fade*(3-2*fade),submerged:current&&SUBMERGED_LOOPS.has(current.id)?1:0,playing:!!current&&!current.video.paused,
    veil:scrim==='strong'?.36:0,vignette:scrim==='strong'?.6:scrim==='soft'?.45:0};
  }});
  if(type){element.insertBefore(type.canvas,scrim);element.classList.add('has-type');}
 }
 const shouldPlay=()=>!disposed&&!paused&&!reduced()&&!document.hidden;
 const sync=()=>{
  if(!current)return;const v=current.video;
  if(shouldPlay()){if(v.paused)void v.play().catch(()=>{});}else if(!v.paused)v.pause();
  document.body.dataset.menuLoop=reduced()?'still':'on';
 };
 function show(id:MenuLoopId){
  if(disposed||current?.id===id)return;
  const {video:src,poster}=menuLoopSources(id);
  const layer=document.createElement('div');layer.className='menu-loop-layer';layer.dataset.loop=id;layer.style.backgroundImage=`url(${poster})`;
  const video=document.createElement('video');
  video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.disablePictureInPicture=true;video.tabIndex=-1;
  video.setAttribute('muted','');video.setAttribute('playsinline','');video.setAttribute('aria-hidden','true');
  video.preload=reduced()?'none':'auto';video.poster=poster;
  if(!reduced()){video.autoplay=true;video.src=src;}
  layer.append(video);element.insertBefore(layer,type?.canvas??scrim);
  const posterImage=new Image();posterImage.decoding='async';posterImage.src=poster;
  const outgoing=current;previous=outgoing;current={id,layer,video,poster:posterImage,since:-1};
  const retire=(s:Shown)=>{s.video.pause();s.video.removeAttribute('src');s.video.load();s.layer.remove();if(previous===s)previous=undefined;};
  const reveal=()=>{
   if(disposed||current?.layer!==layer)return;
   layer.classList.add('is-in');
   // (Drawn in, the old loop stays until the type pass has faded across: its fade waits for the new picture.)
   if(outgoing)window.setTimeout(()=>retire(outgoing),type?TYPE_FADE_MS+1600:900);
  };
  // The poster is a background on the layer, so the fade can start before the video has decoded.
  if(outgoing){posterImage.onload=posterImage.onerror=()=>requestAnimationFrame(reveal);if(posterImage.complete)requestAnimationFrame(reveal);}else reveal();
  video.addEventListener('error',()=>video.remove(),{once:true});
  sync();
 }
 const onVisibility=()=>sync();document.addEventListener('visibilitychange',onVisibility);
 const onMotion=()=>{if(current&&!reduced()&&!current.video.getAttribute('src')){current.video.preload='auto';current.video.src=menuLoopSources(current.id).video;}sync();};
 show(options.loop);
 return {
  get id(){return current!.id;},element,show,
  setScrim(s){element.dataset.scrim=s;},
  setPaused(p){paused=p;sync();},
  refresh(){onMotion();},
  get typeInScene(){return !!type&&document.documentElement.dataset.submergedType==='on';},
  dispose(){
   if(disposed)return;disposed=true;document.removeEventListener('visibilitychange',onVisibility);type?.dispose();
   element.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();});element.remove();grainLayer.remove();delete document.body.dataset.menuLoop;
  },
 };
}
