import type {ExitSave,SaveButton} from './exit-save';
import './exit-save-hud.css';

const GLYPH:Record<SaveButton,string>={triangle:'△',circle:'○',cross:'✕',square:'□'};
const KEY:Record<SaveButton,string>={triangle:'T',circle:'E',cross:'SHIFT',square:'Q'};
/** The exit save's code (exit-save.ts) in the modern HUD's style, as the pull-off prompt's (pull-off-hud.ts): the accent
 * tag SAVE IT, the code's buttons in order (the next one big, those made lit), and its clock running out under them.
 * Made, it flashes SAVED; missed, it greys out and goes. Blue, yellow and white only (no red: the HUD's palette). */
export function createExitSaveHud(parent:HTMLElement=document.body){
 const root=document.createElement('section');root.id='exit-save';root.className='exit-save';root.hidden=true;root.setAttribute('aria-live','polite');
 root.innerHTML='<span class="xs-tag">SAVE IT</span><span class="xs-code"></span><i class="xs-clock"><b></b></i>';
 parent.append(root);
 const tag=root.querySelector<HTMLElement>('.xs-tag')!,code=root.querySelector<HTMLElement>('.xs-code')!,clock=root.querySelector<HTMLElement>('.xs-clock b')!;
 let shown:readonly SaveButton[]|undefined,keys=false,entered=-1,state='',hideAt=0;
 return {
  /** Each frame: the save as it stands, whether he's on the keyboard (its letters shown), and the time (s). */
  frame(save:ExitSave,keyboard:boolean,now:number){
   const status=save.status;
   if(status==='idle'){if(!root.hidden&&(state===''||now>=hideAt||now<hideAt-2)){root.hidden=true;state='';shown=undefined;}return;}
   if(save.code!==shown||keyboard!==keys){
    shown=save.code;keys=keyboard;entered=-1;
    code.innerHTML=save.code.map(b=>`<i data-b="${b}">${keyboard?`<small>${KEY[b]}</small>`:GLYPH[b]}</i>`).join('');
   }
   if(status!==state){
    state=status;root.dataset.state=status;root.hidden=false;hideAt=now+(status==='saved'?.9:.55);
    tag.textContent=status==='saved'?'SAVED!':status==='missed'?'GONE':'SAVE IT';
   }
   if(save.entered!==entered){entered=save.entered;[...code.children].forEach((c,i)=>{c.classList.toggle('on',i<entered);c.classList.toggle('next',i===entered&&status==='live');});}
   clock.style.transform=`scaleX(${status==='live'?save.left.toFixed(3):status==='saved'?1:0})`;
  },
  hide(){root.hidden=true;state='';shown=undefined;},
 };
}
