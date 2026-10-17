import {COMBO_LINK_SECONDS,groupComboMoves} from './surf-combo';
import type {SurfScoring} from './surf-scoring';
import './surf-combo-hud.css';
import {reducedMotionQuery} from './motion-preference';

const number=new Intl.NumberFormat('en-US');
const moveStyle=(name:string)=>/air|aerial|superman|snap air/i.test(name)?'air':/barrel|tube/i.test(name)?'tube':/turn|carve|snap|re-entry|reentry|cutback/i.test(name)?'turn':'flow';
export function createSurfComboHud(){
 const root=document.createElement('section');root.id='surf-combo-hud';root.hidden=true;root.setAttribute('aria-label','Linked move combo');
 root.innerHTML=`<div class="combo-heading"><span>LINK YOUR LINE</span><b class="combo-count">COMBO</b></div>
 <div class="combo-tally"><strong class="combo-points">0</strong><b class="combo-multiplier">×1</b></div>
 <div class="combo-track" role="meter" aria-label="Time to link the next move" aria-valuemin="0" aria-valuemax="8"><i></i><span></span></div>
 <div class="combo-footer"><strong class="combo-cue"></strong><b class="combo-time"></b></div>
 <div class="combo-announcement" role="status" aria-live="polite"></div>`;
 const chain=document.createElement('section');chain.id='surf-combo-chain';chain.hidden=true;chain.setAttribute('aria-label','Linked tricks');
 chain.innerHTML='<div class="combo-chain-caption"></div><div class="combo-chain-moves"></div>';
 document.body.append(root,chain);
 const get=(s:string)=>root.querySelector<HTMLElement>(s)!;
 const heading=get('.combo-heading span'),count=get('.combo-count'),points=get('.combo-points'),multiplier=get('.combo-multiplier'),track=get('.combo-track'),cue=get('.combo-cue'),time=get('.combo-time'),announcement=get('.combo-announcement');
 const chainCaption=chain.querySelector<HTMLElement>('.combo-chain-caption')!,chainMoves=chain.querySelector<HTMLElement>('.combo-chain-moves')!;
 const write=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value;};
 let lastResult='',lastChainKey='',previousCount=0;
 const reduced=reducedMotionQuery;
 let entries=new Map<string,HTMLElement>();
 return {
  update(score:SurfScoring,enabled:boolean,paused=false){
   // The LINK YOUR LINE panel stays off the screen (user, Oct 2026: "remove link your line from the screen to allow flow
   // meter more vertical space"), and with it the room the other HUD kept for it (body.surf-combos); the chain of
   // linked moves still shows.
   root.hidden=true;if(!enabled){chain.hidden=true;lastResult='';lastChainKey='';previousCount=0;entries.clear();return;}
   const c=score.combo;
   if(c.count>previousCount&&!paused&&!reduced.matches){
    [root,multiplier].forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
    root.animate([{translate:'-8px 4px'},{translate:'3px -2px',offset:.45},{translate:'0 0'}],{duration:270,easing:'ease-out'});
    multiplier.animate([{transform:'rotate(-12deg) scale(.72)'},{transform:'rotate(13deg) scale(1.2)',offset:.5},{transform:'rotate(7deg) scale(1)'}],{duration:380,easing:'cubic-bezier(.15,.85,.3,1)'});
   }
   previousCount=c.count;
   const flow=c.flowMode;
   const live=c.phase==='linking',idle=c.phase==='idle',lost=c.phase==='broken';
   root.dataset.plan=flow?'flow':'classic';root.dataset.frozen=String(c.frozen);root.dataset.phase=c.phase;root.dataset.urgent=String(live&&!c.holding&&c.remaining<2);root.dataset.paused=String(paused);
   Object.assign(root.dataset,{count:String(c.count),points:String(c.points),bonus:String(c.bonus),multiplier:String(c.multiplier),remaining:c.remaining.toFixed(3),holding:String(c.holding),bankedBonus:String(score.comboBonus)});
   write(heading,lost?'COMBO BROKEN':c.phase==='banked'?'LINE BANKED!':flow?'FLOW COMBO · PLAN B':'LINK YOUR LINE');
   write(count,idle?'COMBO':`${c.count} ${c.count===1?'MOVE':'LINKED'}`);
   // (Idle it says nothing: the user, Oct 2026, "Remove Make it flow text its not required".)
   write(points,idle?'':number.format(c.points));
   write(multiplier,`×${c.multiplier.toFixed(c.multiplier%1?1:0)}`);
   const fill=live?c.remaining/COMBO_LINK_SECONDS:c.phase==='banked'?1:0;
   track.setAttribute('aria-label','Time to link the next move');
   track.style.setProperty('--combo-fill',`${fill*100}%`);track.setAttribute('aria-valuenow',live?c.remaining.toFixed(1):'0');
   const label=flow?(idle?'Enter a section with speed':lost?'Unbanked flow lost':c.phase==='banked'?`${number.format(c.points)} points banked`:paused?'Paused':c.frozen?'MULTIPLIER FROZEN · timer still running':c.holding?'Finish the move to keep linking':`${number.format(c.points)} at stake · banks at timeout`):idle?'Turn → air → barrel':lost?'Bonus lost · move points kept':c.phase==='banked'?`+${number.format(c.bonus)} combo bonus`:paused?'Paused':c.holding?'Finish the move to keep linking':c.count===1?'Link another move for ×1.5':`+${number.format(c.bonus)} bonus at stake`;
   write(cue,label);write(time,live?`${c.remaining.toFixed(1)}s`:idle?`${COMBO_LINK_SECONDS}s TO LINK`:'');
   track.setAttribute('aria-valuetext',live?`${c.remaining.toFixed(1)} seconds${c.holding?' — held while performing a move':''}`:label);
   chain.hidden=idle||c.count===0;chain.dataset.phase=c.phase;chain.dataset.paused=String(paused);
   const groups=groupComboMoves(c.moves),lastName=c.moves.at(-1)?.trim().toLocaleLowerCase().replace(/\s+/g,' '),lastStack=groups.find(group=>group.key===lastName)?.count??1;
   chain.dataset.stack=String(lastStack);root.dataset.stack=String(lastStack);
   const stackCaption=lastStack===2?'MOVE SQUARED!':lastStack===3?'MOVE CUBED!':lastStack>3?`MOVE ×${lastStack}!`:'';
   write(chainCaption,lost?'COMBO BROKEN':c.phase==='banked'?'COMBO BANKED!':stackCaption|| (c.count===1?'KEEP IT GOING!':`${c.count} MOVE COMBO!`));
   const chainKey=idle?'':`${c.count}:${c.moves.join('|')}`;
   // Duplicate moves collapse into one token; the newest repeat powers that
   // token up rather than adding another identical label to the row.
   if(chainKey!==lastChainKey){
    if(idle||c.count===1)entries.clear();
    const next=new Map<string,HTMLElement>();
    groups.forEach((group,i)=>{
     const {name,key,count:stack}=group;
     let entry=entries.get(key),created=!entry;
     if(!entry){
      entry=document.createElement('span');entry.className='combo-link-entry';
     const plus=document.createElement('b');plus.className='combo-link-plus';plus.textContent='+';plus.setAttribute('aria-hidden','true');
      const word=document.createElement('strong');word.className='combo-link-name';word.append(document.createTextNode(name));
      const exponent=document.createElement('sup');exponent.className='combo-link-exponent';exponent.setAttribute('aria-hidden','true');word.append(exponent);
      const tier=document.createElement('small');tier.className='combo-link-stack';tier.setAttribute('aria-hidden','true');
      const ghost=document.createElement('i');ghost.className='combo-merge-ghost';ghost.setAttribute('aria-hidden','true');
      const ghostTier=document.createElement('b');ghostTier.className='combo-merge-tier';ghost.append(ghostTier);
      const burst=document.createElement('span');burst.className='combo-burst';burst.setAttribute('aria-hidden','true');
      for(const [dx,dy] of [[-42,-24],[-30,20],[-10,-35],[18,-32],[38,-8],[31,27],[2,38]]){const particle=document.createElement('i');particle.style.setProperty('--dx',`${dx}px`);particle.style.setProperty('--dy',`${dy}px`);burst.append(particle);}
      const wordWrap=document.createElement('span');wordWrap.className='combo-link-word-wrap';wordWrap.append(word,tier,ghost,burst);entry.append(plus,wordWrap);
     }
     const oldStack=Number(entry.dataset.stack??0);
     entry.dataset.move=name;entry.dataset.stack=String(stack);entry.dataset.tier=stack===2?'squared':stack===3?'cubed':stack>3?'overdrive':'single';
     entry.querySelector<HTMLElement>('.combo-link-word-wrap')!.dataset.style=moveStyle(name);
     entry.style.setProperty('--entry-index',String(i));
     const exponent=entry.querySelector<HTMLElement>('.combo-link-exponent')!;
     write(entry.querySelector<HTMLElement>('.combo-link-name')!,name);
     const moveName=entry.querySelector<HTMLElement>('.combo-link-name')!;moveName.dataset.move=name;moveName.append(exponent);
     exponent.textContent=stack===2?'2':stack===3?'3':stack>3?String(stack):'';
     write(entry.querySelector<HTMLElement>('.combo-link-stack')!,stack===2?'SQUARED':stack===3?'CUBED':stack>3?`×${stack}`:'');
     const ghost=entry.querySelector<HTMLElement>('.combo-merge-ghost')!;
     write(ghost.querySelector<HTMLElement>('.combo-merge-tier')!,stack===2?'×2':stack===3?'×3':`×${stack}`);
     const newest=key===lastName;
     entry.classList.remove('is-new','is-merged');
     if(newest&&(created||stack>oldStack)){
      entry.classList.add(created?'is-new':'is-merged');
      // Replayed keys still need a fresh impact when a duplicate lands.
      void entry.offsetWidth;
     }
     entry.querySelector<HTMLElement>('.combo-link-plus')!.hidden=i===0;
     next.set(key,entry);
    });
    chainMoves.replaceChildren(...next.values());entries=next;lastChainKey=chainKey;
    chain.setAttribute('aria-label',`Linked tricks: ${c.moves.join(' plus ')}`);
   }
   const key=live||idle?'':`${c.phase}:${c.count}:${c.points}`;
   if(key!==lastResult){lastResult=key;write(announcement,key?`${heading.textContent}. ${label}.`:'');}
  },
 dispose(){root.remove();chain.remove();document.body.classList.remove('surf-combos');}
 };
}
