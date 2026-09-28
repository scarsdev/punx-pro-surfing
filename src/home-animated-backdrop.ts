/**
 * Home-screen scene bridge. The debug stage entry owns the actual Three.js
 * renderer, shader animation and actor lifecycle; this module gives the menu
 * one disposable, same-origin mount without maintaining a second copy.
 */
export type HomeBackdropScene='cloudbreak'|'desert-point';
export type HomeBackdropOptions={scene?:HomeBackdropScene;random?:()=>number;reducedMotion?:()=>boolean};
export type HomeAnimatedBackdropHandle={scene:HomeBackdropScene;element?:HTMLDivElement;frame?:HTMLIFrameElement;dispose:()=>void};

export function pickHomeBackdropScene(random=Math.random):HomeBackdropScene{return random()<.5?'cloudbreak':'desert-point';}
export function homeBackdropSceneParam(scene:HomeBackdropScene){return scene==='desert-point'?'ill-v3':'cloudbreak';}
export function homeBackdropUrl(scene:HomeBackdropScene,base='/debug/beach-stage/index.html'){
 const params=new URLSearchParams({scene:homeBackdropSceneParam(scene),presentation:'home'});return `${base}?${params}`;
}

/** Mount one live authored stage behind the menu. The returned handle is
 * intentionally persistent across menu rerenders; dispose it only on leaving
 * Home, page teardown or HMR. */
export function mountHomeAnimatedBackdrop(host:HTMLElement,options:HomeBackdropOptions={}):HomeAnimatedBackdropHandle{
 const scene=options.scene??pickHomeBackdropScene(options.random??Math.random);
 const reduced=options.reducedMotion??(()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 let disposed=false;
 const setPageState=(state:'loading'|'animated'|'static'|undefined)=>{
  if(state){document.body.dataset.homeBackdrop=state;document.body.dataset.homeBackdropScene=scene;}
  else{delete document.body.dataset.homeBackdrop;delete document.body.dataset.homeBackdropScene;}
 };
 if(reduced()){
  setPageState('static');
  return {scene,dispose(){if(disposed)return;disposed=true;setPageState(undefined);}};
 }
 const element=document.createElement('div');element.className='home-animated-backdrop';element.dataset.scene=scene;element.setAttribute('aria-hidden','true');
 const frame=document.createElement('iframe');frame.className='home-animated-backdrop-frame';frame.title=`Animated ${scene==='cloudbreak'?'Cloudbreak':'Desert Point'} scene`;frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.setAttribute('loading','eager');element.append(frame);host.append(element);
 const url=homeBackdropUrl(scene);let active=false,readyTimer=0;
 const hideChildChrome=()=>{
  const child=frame.contentDocument;if(!child)return;
  child.documentElement.dataset.presentation='home';
  if(child.getElementById('home-backdrop-presentation'))return;
  const style=child.createElement('style');style.id='home-backdrop-presentation';style.textContent='html,body{overflow:hidden!important}nav,#status{display:none!important}';
  (child.head??child.documentElement).append(style);
 };
 const unload=()=>{if(disposed)return;if(!active){if(document.body.dataset.homeBackdrop!=='static')setPageState('static');return;}active=false;window.clearInterval(readyTimer);readyTimer=0;frame.src='about:blank';frame.dataset.rendering='false';setPageState('static');};
 const load=()=>{if(disposed)return;if(reduced()){setPageState('static');return;}if(active)return;active=true;setPageState('loading');frame.dataset.rendering='true';frame.src=url;};
 const revealWhenReady=()=>{
  if(disposed||!active)return;
  hideChildChrome();
  window.clearInterval(readyTimer);
  const started=performance.now();
  readyTimer=window.setInterval(()=>{
   if(disposed||!active){window.clearInterval(readyTimer);readyTimer=0;return;}
   const child=frame.contentDocument,stage=child?.querySelector<HTMLElement>('#stage');
   hideChildChrome();
   if(stage?.dataset.ready==='true'||performance.now()-started>5000){setPageState(stage?.dataset.ready==='true'?'animated':'static');window.clearInterval(readyTimer);readyTimer=0;}
  },120);
 };
 const isPlayerSelectOpen=()=>Boolean(document.querySelector('dialog.player-select[open]'));
 frame.addEventListener('load',revealWhenReady);if(!isPlayerSelectOpen()){setPageState('loading');load();}else{setPageState('static');}
 const onVisibility=()=>{if(document.hidden)unload();else if(!isPlayerSelectOpen())load();};document.addEventListener('visibilitychange',onVisibility);
 const onSelectionChange=()=>{if(isPlayerSelectOpen())unload();else if(!document.hidden&&!reduced())load();};
 const selectionObserver=typeof MutationObserver==='function'?new MutationObserver(onSelectionChange):undefined;
 selectionObserver?.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 const media=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):undefined;
 const onMotion=()=>{if(reduced())unload();else if(!disposed)load();};media?.addEventListener?.('change',onMotion);
 return {scene,element,frame,dispose(){if(disposed)return;disposed=true;document.removeEventListener('visibilitychange',onVisibility);selectionObserver?.disconnect();media?.removeEventListener?.('change',onMotion);frame.removeEventListener('load',revealWhenReady);window.clearInterval(readyTimer);active=false;frame.src='about:blank';frame.remove();element.remove();setPageState(undefined);}};
}
