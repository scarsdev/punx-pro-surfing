/**
 * Looping video backdrops for the front-end screens. The loops are rendered
 * offline (src/menu-loops, tools/menu-loops/capture.mjs) into small seamless
 * MP4s, so a menu costs one hardware video decode instead of a live 3D scene.
 * Film grain is layered on live (baking it in would bloat the video).
 */
export const MENU_LOOP_SETS={
 home:['arch-steps','grotto-falls','lagoon-falls','lazy-river','rainbow-river','teahupoo-reef'],
 tour:['colonnade','sunset-pool','ruins-path'],
 rankings:['sunset-pool','lazy-river','colonnade'],
 standings:['teahupoo-reef-top','teahupoo-reef'],
 eventDraw:['moon-pool','sand-caustics'],
} as const;
export type MenuLoopSet=keyof typeof MENU_LOOP_SETS;
export type MenuLoopId=(typeof MENU_LOOP_SETS)[MenuLoopSet][number];
export type MenuLoopScrim='none'|'soft'|'strong';

const LAST_KEY='breakwater-menu-loop-last:';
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

/** A random loop from the set, never the one this set showed last time
 * (remembered for the browser session) when there is a choice. */
export function pickMenuLoop(set:MenuLoopSet,random=Math.random,storage:Pick<Storage,'getItem'|'setItem'>|undefined=sessionStore(),forced=forcedLoop()):MenuLoopId{
 if(forced)return forced;
 const options:readonly MenuLoopId[]=MENU_LOOP_SETS[set];
 let last:string|null=null;try{last=storage?.getItem(LAST_KEY+set)??null;}catch{}
 const pool=options.length>1?options.filter(id=>id!==last):options;
 const id=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
 try{storage?.setItem(LAST_KEY+set,id);}catch{}
 return id;
}
export const MENU_LOOP_IDS:readonly MenuLoopId[]=[...new Set(Object.values(MENU_LOOP_SETS).flat())];
/** ?menuLoop=<id> shows that loop on every screen (previewing / picking favourites). */
function forcedLoop():MenuLoopId|undefined{
 try{const id=new URLSearchParams(location.search).get('menuLoop');return MENU_LOOP_IDS.find(x=>x===id);}catch{return undefined;}
}
function sessionStore(){try{return typeof sessionStorage==='undefined'?undefined:sessionStorage;}catch{return undefined;}}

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
 dispose():void;
};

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

export function mountMenuLoopBackdrop(host:HTMLElement,options:{loop:MenuLoopId;scrim?:MenuLoopScrim;reducedMotion?:()=>boolean}):MenuLoopHandle{
 const reduced=options.reducedMotion??(()=>!menuMotionEnabled());
 const element=document.createElement('div');element.className='menu-loop-backdrop';element.setAttribute('aria-hidden','true');element.dataset.scrim=options.scrim??'none';
 const grainLayer=document.createElement('div');grainLayer.className='menu-loop-grain';const url=grain();if(url)grainLayer.style.backgroundImage=`url(${url})`;
 const scrim=document.createElement('div');scrim.className='menu-loop-scrim';
 element.append(grainLayer,scrim);host.prepend(element);
 let current:{id:MenuLoopId;layer:HTMLDivElement;video:HTMLVideoElement}|undefined,paused=false,disposed=false;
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
  layer.append(video);element.insertBefore(layer,grainLayer);
  const previous=current;current={id,layer,video};
  const reveal=()=>{
   if(disposed||current?.layer!==layer)return;
   layer.classList.add('is-in');
   if(previous){window.setTimeout(()=>{previous.video.pause();previous.video.removeAttribute('src');previous.video.load();previous.layer.remove();},900);}
  };
  // The poster is a background on the layer, so the fade can start before the video has decoded.
  if(previous){const img=new Image();img.onload=img.onerror=()=>requestAnimationFrame(reveal);img.src=poster;}else reveal();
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
  dispose(){
   if(disposed)return;disposed=true;document.removeEventListener('visibilitychange',onVisibility);
   element.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();});element.remove();delete document.body.dataset.menuLoop;
  },
 };
}
