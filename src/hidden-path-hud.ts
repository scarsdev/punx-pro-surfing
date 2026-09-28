import {HIDDEN_RIDE_SECONDS,type HiddenPath} from './surf-hidden-path';
import './hidden-path.css';
export function createHiddenPathHud(){
 const root=document.createElement('section');root.id='hidden-path-hud';root.hidden=true;root.setAttribute('aria-label','Secret wave');
 root.innerHTML='<small></small><strong></strong><span></span><progress max="30" value="30" aria-label="Secret wave time remaining"></progress>';
 document.body.append(root);const title=root.querySelector('strong')!,top=root.querySelector('small')!,hint=root.querySelector('span')!,bar=root.querySelector('progress')!;
 bar.max=HIDDEN_RIDE_SECONDS;bar.value=HIDDEN_RIDE_SECONDS;
 return {update(path:HiddenPath,enabled:boolean,replay:boolean){
  const phase=path.phase;root.hidden=!enabled||phase==='dormant'||phase==='missed'||phase==='complete'&&path.visibility===0;
  Object.assign(root.dataset,{phase,remaining:path.remaining.toFixed(3),entries:String(path.entries),returns:String(path.returns),bonus:String(path.bonus),replay:String(replay)});
  top.textContent=replay?'SCRIPTED ENCOUNTER PREVIEW':phase==='riding'?'12 M SET · ×3 POINTS':'READ THE SPLIT';
  title.textContent=phase==='forming'?'SOMETHING IS RISING':phase==='open'?'AIR OFF THE GOLD LIP':phase==='transfer'?'CATCH THE OTHER SIDE':phase==='riding'?`${Math.ceil(path.remaining)}s ON THE BIG SET`:phase==='returning'?'RETURN AIR':phase==='complete'?'BACK TO THE MAIN LINE':'SECRET LINE MISSED';
  hint.textContent=phase==='forming'||phase==='open'?'Load Cross + Up / Shift + W · release at the gold lip arrows':phase==='transfer'?'Release spin · point the board along your landing':phase==='riding'?(path.remaining<=3?'Get ready to air back to the main wave':'12 metre face · faster board · hold your line'):phase==='returning'?'Back to the main face in under two seconds':phase==='complete'?'Keep the flow going':'Restart for another shot';
  bar.hidden=phase!=='riding';bar.value=path.remaining;
 },dispose(){root.remove();}};
}
