import {boardConfirmEvent,boardSelectEvent,createAssignedCues} from './audio-allocations';
import {FREE_SURF_BOARD_FEEL,freeSurfBoardFit,freeSurfBoardMadeFor,freeSurfBoardName,freeSurfBoardOutline,freeSurfBoardStats,stepFreeSurfBoard} from './free-surf-board';
import {freeSurfHeightName} from './free-surf-height';
import {menuMotionEnabled} from './menu-loop-backdrop';
import {createSelectPadInput} from './player-select-input';
import {QUIVER_ORDER,recommendedBoard,type BoardId} from './surf-quiver';
import {boardItem,lockInfo} from './ownership';
import {paintLock,pressBuy} from './ownership-lock';
import './free-surf-board-modal.css';

/** Free Surf's board select, after the wave height (free-surf-board.ts), in the wave height picker's quiet type
 * (free-surf-height-modal.ts): the location and swell above, the board by name with its length, the board itself seen
 * from above at its true length, its feel, its drive, turn and spin in this swell, and two lines to go on or back. */
const FIT_TAG={made:'MADE FOR THIS SWELL',small:'UNDERGUNNED FOR THIS SWELL',big:'A LOT OF BOARD FOR THIS SWELL',ok:''} as const;
export function createFreeSurfBoardModal(){
 const root=document.createElement('dialog');root.className='board-select-modal';
 root.setAttribute('aria-labelledby','board-select-title');root.setAttribute('aria-describedby','board-select-help');
 root.innerHTML=`<div class="board-select-card"><span class="board-select-kicker">CHOOSE YOUR BOARD  ·  ボード</span><p class="board-select-location"></p><h2 id="board-select-title">BOARD</h2>
  <div class="board-select-picker"><button type="button" data-board-prev aria-label="Smaller board">‹</button><output aria-live="polite" aria-atomic="true"><span class="board-select-fit"></span><b></b><small class="board-select-made"></small></output><button type="button" data-board-next aria-label="Bigger board">›</button></div>
  <div class="board-select-scene" aria-hidden="true"><svg class="board-select-art" viewBox="0 0 600 130"><path class="board-select-shape"/><path class="board-select-stringer"/><path class="board-select-fins"/></svg></div>
  <p class="board-select-feel"></p><div class="board-select-lock" data-own-lock hidden></div>
  <dl class="board-select-stats"><div><dt>DRIVE</dt><dd><i data-stat="drive"></i></dd></div><div><dt>TURN</dt><dd><i data-stat="turn"></i></dd></div><div><dt>AIR SPIN</dt><dd><i data-stat="spin"></i></dd></div></dl>
  <p id="board-select-help">← / →  CHOOSE YOUR BOARD</p><button type="button" class="board-select-confirm">×  PADDLE OUT</button><button type="button" class="board-select-back">○  BACK TO THE SWELL</button></div>`;
 document.body.append(root);
 const prev=root.querySelector<HTMLButtonElement>('[data-board-prev]')!,next=root.querySelector<HTMLButtonElement>('[data-board-next]')!,confirm=root.querySelector<HTMLButtonElement>('.board-select-confirm')!;
 const shape=root.querySelector<SVGPathElement>('.board-select-shape')!,stringer=root.querySelector<SVGPathElement>('.board-select-stringer')!,fins=root.querySelector<SVGPathElement>('.board-select-fins')!;
 // Each board's own call ("Step-up!"), as the swell picker calls each size.
 const boardAudio=createAssignedCues(),navAudio=createAssignedCues();
 const muted=()=>{try{return localStorage.getItem('breakwater-versus-muted')==='true';}catch{return false;}};
 // The confirmed board's name, on its own voice: it plays on after the select has closed.
 const confirmAudio=createAssignedCues();
 const callBoard=()=>{boardAudio.setMuted(muted());boardAudio.setHidden(document.hidden);boardAudio.play(boardSelectEvent(board));};
 const visibility=()=>{boardAudio.setHidden(document.hidden);navAudio.setHidden(document.hidden);};document.addEventListener('visibilitychange',visibility);
 const pad=createSelectPadInput({repeatDirections:false});
 let board:BoardId='shortboard',height=4,unlocked:ReadonlySet<BoardId>=new Set(QUIVER_ORDER),done:((board:BoardId)=>void)|undefined,back:(()=>void)|undefined,previousFocus:HTMLElement|null=null;
 function paint(){
  const fit=freeSurfBoardFit(board,height),art=freeSurfBoardOutline(board,height),stats=freeSurfBoardStats(board,height),locked=!unlocked.has(board);
  root.querySelector('output b')!.textContent=freeSurfBoardName(board,height);
  root.querySelector('.board-select-made')!.textContent=`MADE FOR ${freeSurfBoardMadeFor(board).toUpperCase()}`;
  // A board not yet earned (board-unlocks.ts): shown, but not ridden.
  root.querySelector('.board-select-fit')!.textContent=locked?'LOCKED':FIT_TAG[fit]||'·';root.dataset.fit=fit;root.dataset.board=board;root.dataset.locked=String(locked);
  // (aria-disabled, not disabled: a disabled button drops the focus out of the dialog and its keys with it.)
  confirm.setAttribute('aria-disabled',String(locked));confirm.textContent=locked?'LOCKED':'×  PADDLE OUT';
  root.querySelector('.board-select-feel')!.textContent=FREE_SURF_BOARD_FEEL[board];
  // How it is earned, and the buy line (ownership.ts; a placeholder until there is a store).
  paintLock(root.querySelector<HTMLElement>('.board-select-lock'),locked?lockInfo((()=>{try{return localStorage;}catch{return undefined;}})(),boardItem(board)):undefined);
  shape.setAttribute('d',art.outline);stringer.setAttribute('d',art.stringer);fins.setAttribute('d',art.fins);
  for(const [k,v] of Object.entries(stats))root.querySelector<HTMLElement>(`[data-stat="${k}"]`)!.style.setProperty('--stat',String(v));
  prev.disabled=board===stepFreeSurfBoard(board,-1);next.disabled=board===stepFreeSurfBoard(board,1);
 }
 function step(direction:number){const previous=board;board=stepFreeSurfBoard(board,direction);paint();if(board===previous)return;navAudio.setMuted(muted());navAudio.setHidden(document.hidden);navAudio.play('ui:default');callBoard();}
 function close(){boardAudio.stop();navAudio.stop();if(!root.open)return;root.close();done=undefined;previousFocus?.focus({preventScroll:true});}
 function commit(){if(!root.open)return;if(!unlocked.has(board)){pressBuy(root,boardItem(board));return;}const callback=done,value=board;close();confirmAudio.setMuted(muted());confirmAudio.setHidden(document.hidden);confirmAudio.play(boardConfirmEvent(value));callback?.(value);}
 function goBack(){if(!root.open)return;const callback=back;close();callback?.();}
 prev.onclick=()=>step(-1);next.onclick=()=>step(1);confirm.onclick=commit;root.querySelector<HTMLButtonElement>('.board-select-back')!.onclick=goBack;
 root.addEventListener('cancel',event=>{event.preventDefault();goBack();});
 root.addEventListener('keydown',event=>{
  event.stopPropagation();
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','x','X'].includes(event.key)){
   event.preventDefault();if(event.repeat)return;
   if(event.key==='ArrowLeft')step(-1);else if(event.key==='ArrowRight')step(1);else if(event.key.toLowerCase()==='x')commit();
  }else if(event.key==='Escape'){event.preventDefault();goBack();}
  else if(event.repeat&&['Enter',' '].includes(event.key))event.preventDefault();
 });
 return {
  get active(){return root.open;},
  /** Open for the location and the swell chosen (m): on the board made for it if the player has it, else the shortboard.
   * `onBack`: back to the swell. `has`: the boards the player has (board-unlocks.ts; all by default). */
  start(locationName:string,swell:number,onConfirm:(board:BoardId)=>void,onBack?:()=>void,has:ReadonlySet<BoardId>=new Set(QUIVER_ORDER)){if(root.open)return;height=swell;unlocked=has;const made=recommendedBoard(swell);board=unlocked.has(made)?made:'shortboard';done=onConfirm;back=onBack;
   root.dataset.boardMotion=menuMotionEnabled()?'on':'off';previousFocus=document.activeElement as HTMLElement|null;
   root.querySelector('.board-select-location')!.textContent=`${locationName}  ·  ${freeSurfHeightName(swell)}`;
   // (No swell to go back to without one: the Wave of the Day's is the day's.)
   root.querySelector('.board-select-back')!.textContent=onBack?'○  BACK TO THE SWELL':'○  BACK';paint();pad.reset();root.showModal();confirm.focus({preventScroll:true});callBoard();},
  update(gamepad:Gamepad|undefined,now:number){if(!root.open)return;const intent=pad.read(gamepad,now);if(intent.dx)step(intent.dx);if(intent.back)goBack();else if(intent.confirm)commit();},
  dispose(){close();document.removeEventListener('visibilitychange',visibility);root.remove();},
 };
}
