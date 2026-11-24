import './ride-call.css';

export type RideCallTone='friend'|'hazard'|'rule'|'gap';
/** A call on the ride (wildlife.ts, a drop-in): a big line and a small one high on the screen, teal for a friend, red for
 * a hazard, amber for a rule, gold for a beach park's gap (park-gaps.ts). A newer call replaces one still
 * showing. */
export function createRideCall(){
 const el=document.createElement('div');el.id='ride-call';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.append(el);
 const big=document.createElement('b'),small=document.createElement('span');el.append(big,small);
 return {
  show(text:string,detail:string,tone:RideCallTone){big.textContent=text;small.textContent=detail;el.dataset.tone=tone;el.classList.remove('ride-call-on');void el.offsetWidth;el.classList.add('ride-call-on');},
  dispose(){el.remove();},
 };
}
