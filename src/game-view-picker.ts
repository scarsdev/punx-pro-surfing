import {keycap,type BmPadIntent} from './brush-menu';
import {GAME_VIEW_COLUMNS,groupGameViews,type GameViewOption} from './game-view-groups';
import './game-view-picker.css';

/* The pause menu's Game View picker (game-view-groups.ts): pressing the CAMERA tab's Game View row lists every view
 * at once, in families, down the left of the screen; the rest of the screen is the game itself, filmed through the
 * view you are on in the list. Resting on a view switches the camera to it there and then (the game is paused, the
 * frame still draws), with its name and a line on where it films from as a lower third. ✕ / Enter / a click keeps
 * it; ○ / Esc (or leaving the picker any other way) puts back the view you had. (The user, Oct 28 2026, of the first
 * version's small pictures: "far too small you cant tell what they are".) */

/** How long focus rests on a view before the camera cuts to it (ms): holding the stick down the list doesn't cut
 * the scene at every step. */
export const GAME_VIEW_PREVIEW_DELAY=160;
export interface GameViewPickerControl {get:()=>string;set:(view:string)=>void;options:()=>readonly GameViewOption[]}
export interface GameViewPickerHost {
 /** where the list goes (the tab's body, which it covers) */body:HTMLElement;
 /** the element flagged data-game-view="open" while it shows (the pause dialog) */stage:HTMLElement;
 /** after it closes (focus back to the row) */closed:()=>void;
}
export function createGameViewPicker(control:GameViewPickerControl,o:GameViewPickerHost){
 const el=document.createElement('div');el.className='gvp';el.hidden=true;el.setAttribute('role','group');el.setAttribute('aria-label','Every game view');
 el.innerHTML=`<div class="gvp-list"></div><div class="gvp-third" aria-live="polite"><p class="gvp-kicker"><i class="gvp-tally" aria-hidden="true"></i><span></span></p><h2 class="gvp-name"></h2><p class="gvp-line"></p><p class="gvp-keys"><span>${keycap('Enter','cross')}<b>Keep This View</b></span><span>${keycap('Esc','circle')}<b class="gvp-back"></b></span></p></div>`;
 o.body.append(el);
 const list=el.querySelector<HTMLElement>('.gvp-list')!,kicker=el.querySelector<HTMLElement>('.gvp-kicker span')!,nameEl=el.querySelector<HTMLElement>('.gvp-name')!,lineEl=el.querySelector<HTMLElement>('.gvp-line')!,backEl=el.querySelector<HTMLElement>('.gvp-back')!;
 let open=false,focusView='',kept='',tiles:HTMLButtonElement[]=[],info=new Map<string,{name:string;line:string}>(),timer=0;

 function build(){
  const groups=groupGameViews(control.options()),byId=new Map(groups.map(g=>[g.id,g]));
  // Columns as GAME_VIEW_COLUMNS stacks the families; one it doesn't place joins the shorter column.
  const columns=GAME_VIEW_COLUMNS.map(ids=>ids.flatMap(id=>byId.get(id)??[]));
  for(const g of groups)if(!GAME_VIEW_COLUMNS.some(ids=>ids.includes(g.id)))columns.reduce((a,b)=>a.length<=b.length?a:b).push(g);
  info=new Map(groups.flatMap(g=>g.views.map(v=>[v.value,{name:v.name,line:v.line}] as const)));
  list.replaceChildren(...columns.filter(c=>c.length).map(col=>{
   const c=document.createElement('div');c.className='gvp-col';
   for(const g of col){
    const head=document.createElement('h2');head.className='gvp-head';head.textContent=g.label;c.append(head);
    for(const v of g.views){
     const b=document.createElement('button');b.type='button';b.className='gvp-tile';b.dataset.view=v.value;
     b.innerHTML='<i class="gvp-dot" aria-hidden="true"></i><b></b>';b.querySelector('b')!.textContent=v.name;b.setAttribute('aria-label',`${v.name}: ${v.line}`);
     b.onclick=()=>pick(v.value);
     b.onpointermove=e=>{if(e.pointerType==='mouse'&&focusView!==v.value)focus(v.value,false);};
     b.onfocus=()=>{if(focusView!==v.value)focus(v.value,false);};
     c.append(b);
    }
   }
   return c;
  }));
  tiles=Array.from(list.querySelectorAll<HTMLButtonElement>('.gvp-tile'));
 }
 function paint(){
  const shown=control.get();
  for(const t of tiles){const v=t.dataset.view!;t.dataset.kept=String(v===kept);t.dataset.focus=String(v===focusView);t.dataset.live=String(v===shown);}
  const f=info.get(focusView);nameEl.textContent=f?.name??'';lineEl.textContent=f?.line??'';
  kicker.textContent=focusView===kept?'Your View':focusView===shown?'Preview':'Cutting To';
  el.dataset.preview=String(focusView!==kept);backEl.textContent=`Back To ${info.get(kept)?.name??'Your View'}`;
 }
 /** Focus a view; once focus rests there, cut the camera to it. */
 function focus(view:string,scroll=true){
  const t=tiles.find(x=>x.dataset.view===view);if(!t)return;focusView=view;
  if(document.activeElement!==t)t.focus({preventScroll:true});if(scroll)t.scrollIntoView({block:'nearest'});
  clearTimeout(timer);if(view!==control.get())timer=window.setTimeout(()=>{if(open&&focusView===view&&control.get()!==view){control.set(view);paint();}},GAME_VIEW_PREVIEW_DELAY);
  paint();
 }
 /** Moves along the list as it is drawn: ↑ ↓ within a column (holding at its ends), ← → to the nearest name in the
  * next column over. */
 function move(dx:number,dy:number){
  const at=tiles.find(t=>t.dataset.view===focusView);if(!at){if(tiles[0])focus(tiles[0].dataset.view!);return;}
  const a=at.getBoundingClientRect(),ax=(a.left+a.right)/2,ay=(a.top+a.bottom)/2;
  const rects=tiles.filter(t=>t!==at).map(t=>{const r=t.getBoundingClientRect();return {t,r,x:(r.left+r.right)/2,y:(r.top+r.bottom)/2};});
  let best:typeof rects[number]|undefined;
  if(dy){const same=rects.filter(c=>c.r.left<a.right-1&&c.r.right>a.left+1&&(dy>0?c.y>ay+1:c.y<ay-1));
   best=same.sort((p,q)=>Math.abs(p.y-ay)-Math.abs(q.y-ay))[0];}
  else if(dx){const ahead=rects.filter(c=>dx>0?c.r.left>=a.right-1:c.r.right<=a.left+1);
   const near=Math.min(...ahead.map(c=>Math.abs(c.x-ax)));
   best=ahead.filter(c=>Math.abs(c.x-ax)<=near+4).sort((p,q)=>Math.abs(p.y-ay)-Math.abs(q.y-ay))[0];}
  if(best)focus(best.t.dataset.view!);
 }
 /** ✕ / Enter / a click: watch from this view, back to the rows. */
 function pick(view:string){clearTimeout(timer);if(control.get()!==view)control.set(view);kept=view;close();}
 /** Closes; unless a view was picked, the one from before comes back. */
 function close(){
  if(!open)return;open=false;clearTimeout(timer);
  if(control.get()!==kept)control.set(kept);
  el.hidden=true;delete o.stage.dataset.gameView;o.closed();
 }
 return {
  get open(){return open;},
  show(){
   if(open)return;open=true;kept=control.get();build();el.hidden=false;o.stage.dataset.gameView='open';list.scrollTop=0;
   focus(kept);if(!tiles.some(t=>t.dataset.view===focusView)&&tiles[0])focus(tiles[0].dataset.view!);
  },
  close,
  /** Keyboard: true when the key was the picker's (Q / E close it and still change the tab). */
  key(e:KeyboardEvent){
   if(!open)return false;
   switch(e.code){
    case 'ArrowUp':case 'ArrowDown':move(0,e.code==='ArrowDown'?1:-1);return true;
    case 'ArrowLeft':case 'ArrowRight':move(e.code==='ArrowRight'?1:-1,0);return true;
    case 'Enter':case 'NumpadEnter':if(focusView)pick(focusView);return true;
    case 'Escape':close();return true;
    case 'Backspace':case 'Delete':return true;
    case 'KeyQ':case 'KeyE':close();return false;
   }
   return false;
  },
  /** Pad: what is left for the menu (a tab change, which closes the picker first). */
  pad(intent:BmPadIntent):BmPadIntent|undefined{
   if(!open)return intent;
   if(intent.dy)move(0,intent.dy);else if(intent.dx)move(intent.dx,0);
   if(intent.confirm&&focusView){pick(focusView);return undefined;}
   if(intent.back){close();return undefined;}
   if(intent.tab){close();return {dx:0,dy:0,confirm:false,back:false,tab:intent.tab,square:false,triangle:false,options:false};}
   return undefined;
  },
 };
}
export type GameViewPicker=ReturnType<typeof createGameViewPicker>;
