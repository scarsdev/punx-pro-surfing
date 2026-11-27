import {COMBO_LINK_SECONDS,groupComboMoves} from './surf-combo';
import type {SurfScoring,TrickScore} from './surf-scoring';
import './surf-combo-hud.css';
import {reducedMotionQuery} from './motion-preference';

const number=new Intl.NumberFormat('en-US');
/** The move list's aging: full size for `hold` s, then over `fade` s down to `size` and `alpha`; each place behind the
 * newest at most `step` smaller. */
export const COMBO_AGE={hold:.9,fade:5,size:.55,alpha:.35,step:.1};
/** The link timer's arc (px, its SVG's own units): `segments` ring segments on the right side of a circle of `radius` (the
 * inner edge), `thick` deep at the middle tapering to `thin` at its ends, `gap` apart, spanning `height`. */
const TIMER_ARC={width:64,height:300,radius:420,thick:15,thin:6,segments:18,gap:3.2};
/** The timer's segments as SVG paths, bottom first. */
function timerArcSegments(){
 const A=TIMER_ARC,cx=A.width-3-A.thick-A.radius,cy=A.height/2,max=Math.asin((A.height/2-3)/(A.radius+A.thick)),step=2*max/A.segments,gap=A.gap/A.radius;
 const pt=(r:number,t:number)=>`${(cx+r*Math.cos(t)).toFixed(2)} ${(cy+r*Math.sin(t)).toFixed(2)}`;
 const depth=(t:number)=>A.thin+(A.thick-A.thin)*Math.cos(t/max*Math.PI/2);
 const out:string[]=[];
 for(let i=0;i<A.segments;i++){const b=max-i*step,a=b-step+gap,bb=b,r=A.radius,ra=r+depth(a),rb=r+depth(bb);
  out.push(`M${pt(r,a)}A${r} ${r} 0 0 1 ${pt(r,bb)}L${pt(rb,bb)}A${(ra+rb)/2} ${(ra+rb)/2} 0 0 0 ${pt(ra,a)}Z`);}
 return out;
}
/** How many moves the list shows (hud-modern.css hides the older ones). */
const COMBO_SHOWN=5;
/** A move's look in the list (the user, Oct 26 2026: "if a score is 'perfect' make it look special in the hud and if a
 * score is lame make it look badly special ... so not all scores are just boring yellow identical looking scores"):
 * perfect when its hold gauge was timed dead-centre, its execution perfect, or (untimed) its quality in about the top
 * tenth of rides' (`perfect`: 0.96 and up); a Lame shows as its own bar for `lame` s. */
export const COMBO_GRADE={perfect:.96,lame:3.6};
export function comboGrade(move:Pick<TrickScore,'timing'|'execution'|'quality'|'lame'>):'perfect'|'lame'|'clean'{
 if(move.lame)return 'lame';
 return move.timing==='perfect'||move.execution==='perfect'||(move.timing===undefined&&move.quality>=COMBO_GRADE.perfect)?'perfect':'clean';
}
const moveStyle=(name:string)=>/air|aerial|superman|snap air/i.test(name)?'air':/barrel|tube/i.test(name)?'tube':/turn|carve|snap|re-entry|reentry|cutback/i.test(name)?'turn':'flow';
export function createSurfComboHud(){
 const root=document.createElement('section');root.id='surf-combo-hud';root.hidden=true;root.setAttribute('aria-label','Linked move combo');
 root.innerHTML=`<div class="combo-heading"><span>LINK YOUR LINE</span><b class="combo-count">COMBO</b></div>
 <div class="combo-tally"><strong class="combo-points">0</strong><b class="combo-multiplier">×1</b></div>
 <div class="combo-track" role="meter" aria-label="Time to link the next move" aria-valuemin="0" aria-valuemax="8"><i></i><span></span></div>
 <div class="combo-footer"><strong class="combo-cue"></strong><b class="combo-time"></b></div>
 <div class="combo-announcement" role="status" aria-live="polite"></div>`;
 const chain=document.createElement('section');chain.id='surf-combo-chain';chain.hidden=true;chain.setAttribute('aria-label','Linked tricks');
 // (The callout: a perfect or a Lame called out big over the list, fighting-game style, hard-cut in and out.)
 chain.innerHTML='<div class="combo-callout" aria-hidden="true"><i class="cc-slab"></i><i class="cc-lines"></i><i class="cc-stripe"></i><i class="cc-flash"></i><span class="cc-move"></span><strong class="cc-word"></strong></div><div class="combo-chain-caption"></div><div class="combo-chain-moves"></div>';
 // The link timer, a HUD of its own (hud-modern.css #surf-combo-timer): a curved gauge bracketing the tricks list on its
 // right, ring segments on the right side of a circle (a ')', the flow meter's '(' mirrored), thickest at its middle.
 const timer=document.createElement('section');timer.id='surf-combo-timer';timer.hidden=true;timer.setAttribute('role','meter');
 timer.setAttribute('aria-label','Time left to link the next move');timer.setAttribute('aria-valuemin','0');timer.setAttribute('aria-valuemax',String(COMBO_LINK_SECONDS));
 timer.innerHTML=`<b class="ct-time"></b><svg class="ct-arc" viewBox="0 0 ${TIMER_ARC.width} ${TIMER_ARC.height}" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${timerArcSegments().map(d=>`<path class="ct-seg" d="${d}"/>`).join('')}</svg><small class="ct-label">LINK</small>`;
 const timerSegs=[...timer.querySelectorAll<SVGPathElement>('.ct-seg')];let timerLit=-1;
 document.body.append(root,chain,timer);
 const get=(s:string)=>root.querySelector<HTMLElement>(s)!;
 const heading=get('.combo-heading span'),count=get('.combo-count'),points=get('.combo-points'),multiplier=get('.combo-multiplier'),track=get('.combo-track'),cue=get('.combo-cue'),time=get('.combo-time'),announcement=get('.combo-announcement');
 const chainCaption=chain.querySelector<HTMLElement>('.combo-chain-caption')!,chainMoves=chain.querySelector<HTMLElement>('.combo-chain-moves')!;
 // How long is left to link the next move (the user, Oct 26 2026: "add a timer gauge to the HUD somewhere that tells user
 // how long they have left to keep a combo alive as right now its purely unknown"; "needs to be vertical and seperate
 // form the tricks list hud"): a vertical gauge draining over the link window, the seconds over it, red in the last two;
 // held (white) while a move is underway.
 const timerTime=timer.querySelector<HTMLElement>('.ct-time')!;
 /** Light the gauge's segments from the bottom up to `fill` (0-1), the top one partly. */
 const lightTimer=(fill:number)=>{const n=timerSegs.length,lit=fill*n,key=Math.round(lit*20);if(key===timerLit)return;timerLit=key;
  timerSegs.forEach((seg,i)=>{const on=Math.max(0,Math.min(1,lit-i));seg.classList.toggle('on',on>0);seg.style.opacity=on>0&&on<1?String(.35+.65*on):'';});};
 // A perfect or a Lame called out big (the user, Oct 26 2026, of the perfect: "still looks cheap look to guilty gear strive
 // PS5 AND KILLER INSTINCT XBOX ONE ... FOR IDEAS ON HOW TO DO ONSCREEN HUD EFFCTS BETTER"): the move's name small over
 // the word, cut in on its plate, held, cut out (hud-modern.css .combo-callout).
 const calloutEl=chain.querySelector<HTMLElement>('.combo-callout')!,calloutMove=calloutEl.querySelector<HTMLElement>('.cc-move')!,calloutWord=calloutEl.querySelector<HTMLElement>('.cc-word')!;
 const callout=(kind:'perfect'|'lame',move:string)=>{const word=kind==='perfect'?'PERFECT':'LAME';
  calloutEl.dataset.kind=kind;calloutMove.textContent=move;calloutWord.textContent=word;calloutWord.dataset.text=word;
  calloutEl.classList.remove('is-live');void calloutEl.offsetWidth;calloutEl.classList.add('is-live');};
 const write=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value;};
 let lastResult='',lastChainKey='',previousCount=0;
 const reduced=reducedMotionQuery;
 let entries=new Map<string,HTMLElement>();
 // REPEAT (judges-note.ts repeatTags): a move whose kind has been done before on this wave, by the list's own key.
 let repeats:ReadonlyMap<string,number>|undefined;
 const tagRepeats=()=>{for(const [key,entry] of entries){const n=repeats?.get(key);if(n)entry.dataset.repeat=`REPEAT ×${n} · ADDS LITTLE`;else delete entry.dataset.repeat;}};
 // How long each move has been on the screen (s, not counting pauses): the newest hits at full size, then it shrinks
 // and fades the longer it stays, making room for the next (the user, Oct 26 2026: "have the newest move hit the screen
 // at current size and the longer it stays on screen the more it reduces and fades in size making room for the nexts
 // moves"). A repeat that powers up its token hits again.
 const ages=new WeakMap<HTMLElement,number>();let lastTick=performance.now();
 // A Lame: its own bar at the bottom of the list (it never joins the combo; it ends it), shown `COMBO_GRADE.lame` s.
 let lameEntry:HTMLElement|undefined,lameAge=0,lastLameId=0;
 const makeEntry=(name:string)=>{
  const entry=document.createElement('span');entry.className='combo-link-entry';
  const plus=document.createElement('b');plus.className='combo-link-plus';plus.textContent='+';plus.setAttribute('aria-hidden','true');
  const word=document.createElement('strong');word.className='combo-link-name';word.append(document.createTextNode(name));
  const exponent=document.createElement('sup');exponent.className='combo-link-exponent';exponent.setAttribute('aria-hidden','true');word.append(exponent);
  const tier=document.createElement('small');tier.className='combo-link-stack';tier.setAttribute('aria-hidden','true');
  const grade=document.createElement('small');grade.className='combo-link-grade';grade.setAttribute('aria-hidden','true');
  const ghost=document.createElement('i');ghost.className='combo-merge-ghost';ghost.setAttribute('aria-hidden','true');
  const ghostTier=document.createElement('b');ghostTier.className='combo-merge-tier';ghost.append(ghostTier);
  const burst=document.createElement('span');burst.className='combo-burst';burst.setAttribute('aria-hidden','true');
  for(const [dx,dy] of [[-42,-24],[-30,20],[-10,-35],[18,-32],[38,-8],[31,27],[2,38]]){const particle=document.createElement('i');particle.style.setProperty('--dx',`${dx}px`);particle.style.setProperty('--dy',`${dy}px`);burst.append(particle);}
  const wordWrap=document.createElement('span');wordWrap.className='combo-link-word-wrap';wordWrap.append(word,tier,grade,ghost,burst);entry.append(plus,wordWrap);
  return entry;};
 return {
  /** The moves to tag REPEAT (none: no tags). */
  setRepeats(tags:ReadonlyMap<string,number>|undefined){repeats=tags?.size?tags:undefined;tagRepeats();},
  update(score:SurfScoring,enabled:boolean,paused=false){
   // The LINK YOUR LINE panel stays off the screen (user, Oct 2026: "remove link your line from the screen to allow flow
   // meter more vertical space"), and with it the room the other HUD kept for it (body.surf-combos); the chain of
   // linked moves still shows.
   root.hidden=true;if(!enabled){chain.hidden=true;timer.hidden=true;lastResult='';lastChainKey='';previousCount=0;entries.clear();return;}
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
   // A new Lame (scoring's last move): its bar, the combo it ended still showing above it.
   const last=score.last;
   if(last?.lame&&last.id!==lastLameId){lastLameId=last.id;lameAge=0;lameEntry?.remove();lameEntry=makeEntry(last.lameOf??'Lame');lameEntry.dataset.grade='lame';lameEntry.classList.add('is-new');ages.set(lameEntry,0);callout('lame',last.lameOf??'');
    // (The move that was lame by name, a LAME tag beside it as a PERFECT tag, no points: the user, Oct 26 2026: "it
    // doesnt say what the move it that was lame ... it must say it beside it like the perfect version"; "dont need the
    // 500 just move name (lame or perfect or nothing if performed good etc)".)
    lameEntry.querySelector<HTMLElement>('.combo-link-plus')!.hidden=true;write(lameEntry.querySelector<HTMLElement>('.combo-link-grade')!,last.lameOf?'LAME':'');}
   if(lameEntry&&(lameAge+=paused?0:Math.min(.25,(performance.now()-lastTick)/1000))>COMBO_GRADE.lame){lameEntry.remove();lameEntry=undefined;}
   chain.hidden=(idle||c.count===0)&&!lameEntry;chain.dataset.phase=c.phase;chain.dataset.paused=String(paused);
   const groups=groupComboMoves(c.moves),lastName=c.moves.at(-1)?.trim().toLocaleLowerCase().replace(/\s+/g,' '),lastStack=groups.find(group=>group.key===lastName)?.count??1;
   chain.dataset.stack=String(lastStack);root.dataset.stack=String(lastStack);
   const stackCaption=lastStack===2?'MOVE SQUARED!':lastStack===3?'MOVE CUBED!':lastStack>3?`MOVE ×${lastStack}!`:'';
   timer.hidden=!live;timer.dataset.paused=String(paused);
   if(live){const left=Math.max(0,c.remaining),fill=(Math.min(COMBO_LINK_SECONDS,left)/COMBO_LINK_SECONDS).toFixed(3);
    lightTimer(Number(fill));
    timer.dataset.urgent=String(!c.holding&&left<2);timer.dataset.holding=String(c.holding);
    write(timerTime,c.holding?'HELD':left.toFixed(1));timer.setAttribute('aria-valuenow',left.toFixed(1));}
   write(chainCaption,lameEntry&&(idle||c.count===0)?'LAME!':lost?'COMBO BROKEN':c.phase==='banked'?'COMBO BANKED!':stackCaption|| (c.count===1?'KEEP IT GOING!':`${c.count} MOVE COMBO!`));
   const chainKey=idle?'':`${c.count}:${c.moves.join('|')}`;
   // Duplicate moves collapse into one token; the newest repeat powers that
   // token up rather than adding another identical label to the row.
   if(chainKey!==lastChainKey){
    if(idle||c.count===1)entries.clear();
    // (A new combo starting puts away the last one's Lame.)
    if(c.count===1&&lameEntry&&lameAge>.3){lameEntry.remove();lameEntry=undefined;}
    const next=new Map<string,HTMLElement>();
    // Each token's grade is its newest move's.
    const grades=new Map<string,string>();for(const m of c.members??[])grades.set(m.name.trim().toLocaleLowerCase().replace(/\s+/g,' '),comboGrade(m));
    groups.forEach((group,i)=>{
     const {name,key,count:stack}=group;
     let entry=entries.get(key),created=!entry;
     if(!entry)entry=makeEntry(name);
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
     const grade=grades.get(key)??'clean';entry.dataset.grade=grade;write(entry.querySelector<HTMLElement>('.combo-link-grade')!,grade==='perfect'?'PERFECT':'');
     const newest=key===lastName;
     entry.classList.remove('is-new','is-merged');
     if(newest&&(created||stack>oldStack)){
      entry.classList.add(created?'is-new':'is-merged');ages.set(entry,0);
      if(grade==='perfect')callout('perfect',name);
      // Replayed keys still need a fresh impact when a duplicate lands.
      void entry.offsetWidth;
     }
     entry.querySelector<HTMLElement>('.combo-link-plus')!.hidden=i===0;
     next.set(key,entry);
    });
    chainMoves.replaceChildren(...next.values(),...(lameEntry?[lameEntry]:[]));entries=next;lastChainKey=chainKey;tagRepeats();
    chain.setAttribute('aria-label',`Linked tricks: ${c.moves.join(' plus ')}`);
   }
   // Each move's size and fade by its age (held at full size for its hit, then down to 55% and 35% over 5 s), and no
   // bigger than its place behind the newest allows when several land close together.
   const now=performance.now(),dt=paused?0:Math.min(.25,(now-lastTick)/1000);lastTick=now;
   if(lameEntry&&lameEntry.parentElement!==chainMoves)chainMoves.append(lameEntry);
   const list=[...entries.values(),...(lameEntry?[lameEntry]:[])],AGE=COMBO_AGE;
   // And their places on an arc, the flow meter's mirrored (the user, Oct 26 2026: "each move ... bending in a curve like
   // a true HUD toward the user like a reverse arc of the flow meter"): --a, how far each shown bar is above the middle
   // of the shown stack (the newest at the bottom), its caption one place above the top.
   const shown=Math.min(COMBO_SHOWN,list.length),pivot=(shown-1)/2;
   chain.style.setProperty('--cap-a',String(shown-pivot));
   list.forEach((entry,i)=>{const a=String(list.length-1-i-pivot);if(entry.style.getPropertyValue('--a')!==a)entry.style.setProperty('--a',a);});
   list.forEach((entry,i)=>{const age=(ages.get(entry)??AGE.hold+AGE.fade)+dt;ages.set(entry,age);
    const u=Math.min(1,Math.max(0,(age-AGE.hold)/AGE.fade)),e=u*u*(3-2*u),rank=list.length-1-i;
    const k=Math.min(1-(1-AGE.size)*e,1-AGE.step*rank),fade=Math.min(1-(1-AGE.alpha)*e,1-AGE.step*1.5*rank);
    const ks=k.toFixed(3),fs=Math.max(AGE.alpha,fade).toFixed(2);
    if(entry.style.getPropertyValue('--k')!==ks)entry.style.setProperty('--k',ks);if(entry.style.getPropertyValue('--fade')!==fs)entry.style.setProperty('--fade',fs);});
   const key=live||idle?'':`${c.phase}:${c.count}:${c.points}`;
   if(key!==lastResult){lastResult=key;write(announcement,key?`${heading.textContent}. ${label}.`:'');}
  },
 dispose(){root.remove();chain.remove();timer.remove();document.body.classList.remove('surf-combos');}
 };
}
