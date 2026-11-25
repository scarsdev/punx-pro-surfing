import {BUY_LABEL,requestPurchase,type LockInfo,type OwnItem} from './ownership';
import './ownership-lock.css';

/**
 * A locked item's panel (ownership.ts), the same on the surfer select, both board selects and Free Surf's map: LOCKED,
 * how it is earned with how far along the save is, and the buy line. The buy line is a PLACEHOLDER: no store is
 * connected, so pressing it only says so (requestPurchase).
 */
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const earnLine=(info:LockInfo)=>`EARN IT  ·  ${info.how.toUpperCase()}${info.progress?`  ·  ${info.progress}`:''}`;
export function lockMarkup(info:LockInfo){
 if(info.owned)return '';
 return `<span class="own-lock" data-own-item="${info.item}"><b class="own-lock-tag">LOCKED</b><span class="own-lock-how">EARN IT  ·  ${esc(info.how.toUpperCase())}${info.progress?`  ·  <b>${info.progress}</b>`:''}</span>`
  +`<button type="button" class="own-lock-buy" data-own-buy="${info.item}" tabindex="-1">${BUY_LABEL}  ·  <i>STORE COMING SOON</i></button></span>`;
}
/** The buy line pressed (a click, or the screen's own confirm on a locked item): the placeholder's answer, shown on the
 * line for a moment. Returns the answer. */
export function pressBuy(root:ParentNode,item:OwnItem){
 const answer=requestPurchase(item),line=root.querySelector<HTMLElement>(`[data-own-buy="${item}"]`);
 if(line){line.dataset.answer=answer.status;line.innerHTML=`<i>${esc(answer.message)}</i>`;line.animate?.([{opacity:.2},{opacity:1}],{duration:260});}
 return answer;
}
/** Paints a lock's panel into its place (emptied for an owned item, or none) and makes its buy line answer a click. */
export function paintLock(host:HTMLElement|null|undefined,info:LockInfo|undefined){
 if(!host)return;const locked=!!info&&!info.owned;host.innerHTML=locked?lockMarkup(info):'';host.hidden=!locked;
 if(locked)host.querySelector<HTMLButtonElement>('[data-own-buy]')?.addEventListener('click',event=>{event.stopPropagation();pressBuy(host,info.item);});
}
