/** Fit the scoring stack above the bottom-right air controls. Observe natural
 * layout sizes so a fifth trick, a small window or the lab sidebar cannot
 * reintroduce the overlap. Scaling doesn't change observed layout dimensions.
 */
export function dockSurfAirHud(score:HTMLElement,cue:HTMLElement){
 const fit=()=>{
  const cueBox=cue.getBoundingClientRect();
  const available=cueBox.top-score.getBoundingClientRect().top-18;
  const scale=cueBox.height&&score.offsetHeight?Math.min(1,Math.max(0,available)/score.offsetHeight):1;
  score.style.scale=scale<1?String(scale):'';
  score.style.transformOrigin='top right';
 };
 const observer=new ResizeObserver(fit);observer.observe(score);observer.observe(cue);
 window.addEventListener('resize',fit);fit();
 return ()=>{observer.disconnect();window.removeEventListener('resize',fit);score.style.scale='';score.style.transformOrigin='';};
}
