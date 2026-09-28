import type {MermaidRewards} from './surf-mermaid-reward';
import './mermaid-kiss.css';
export function createMermaidKissHud(){
 const root=document.createElement('section');root.id='mermaid-kiss';root.hidden=true;root.setAttribute('aria-live','polite');
 root.innerHTML='<i aria-hidden="true">♥</i><small></small><strong>MERMAID KISS!</strong><b>+1,000</b><span></span>';document.body.append(root);
 const small=root.querySelector('small')!,detail=root.querySelector('span')!;
 let shown:unknown=null;
 return {update(rewards:MermaidRewards,time:number,enabled:boolean){
  const last=rewards.last;root.hidden=!enabled||!last||time-last.time>4.8||time<last.time;
  Object.assign(root.dataset,{unlocked:String(rewards.unlocked),preview:String(last?.preview??false),moveId:String(last?.moveId??0)});
  if(last&&last!==shown){shown=last;small.textContent=last.preview?'SCRIPTED PREVIEW · UNLOCK NOT SAVED':'A HUGE MOVE DESERVES A KISS';detail.textContent=last.preview?'MERMAID’S GRACE PREVIEW · Bigger meter · 10% slower special tricks':last.newSkill?'MERMAID’S GRACE UNLOCKED · Bigger meter · 10% slower special tricks':'MERMAID’S GRACE · Bigger meter · 10% slower special tricks';
   root.getAnimations().forEach(a=>a.cancel());if(!matchMedia('(prefers-reduced-motion: reduce)').matches)root.animate([{opacity:0,transform:'translateX(-50%) rotate(-4deg) scale(.7)'},{opacity:1,transform:'translateX(-50%) rotate(-4deg) scale(1.07)',offset:.65},{opacity:1,transform:'translateX(-50%) rotate(-4deg) scale(1)'}],{duration:380,easing:'ease-out'});
  }
 },dispose(){root.remove();}};
}
