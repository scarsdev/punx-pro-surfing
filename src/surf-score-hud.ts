import {shouldSmashScoreStamp} from './surf-score-transition';
import type {SurfScoring,TrickScore} from './surf-scoring';
import {dockSurfAirHud} from './surf-air-hud-layout';
import {createSuperAirTitleFire} from './surf-super-air-title-fire';
import {showSuperAirTitle,selectSuperAirDisplay,superAirTitleMarkup} from './surf-super-air-title';
import {placeBalanceHud,placeSurfArcHud,type SurfArcHudAnchor} from './surf-arc-hud-layout';
import './surf-score-hud.css';
import './surf-score-island.css';

export type {SurfArcHudAnchor} from './surf-arc-hud-layout';

const number=new Intl.NumberFormat('en-US');
const write=(element:HTMLElement,text:string)=>{if(element.textContent!==text)element.textContent=text;};
/** A timing grade as shown: the cutback's held-too-long grade reads as what happened. */
const timingText=(timing:string)=>timing==='spun'?'SPUN OUT':timing.toUpperCase();
const timingLabel=(score:TrickScore)=>score.status!=='bailed'&&score.timing&&score.timing!=='clean'?timingText(score.timing):'';
const factIcons={
 air:'M3 17c4-10 12-13 18-8M16 5l5 4-5 3M4 21h6',
 landing:'m5 8 4 4 7-7M3 18c3 2 5-2 8 0s5-2 10 0',
 approaching:'M12 3v10m-4-4 4 4 4-4M3 19c3 2 5-2 8 0s5-2 10 0',
 rough:'m8 4 8 8m0-8-8 8M3 19c3 2 5-2 8 0s5-2 10 0',
 rail:'M4 18C3 8 12 3 20 7m-4-4 4 4-4 4',
 time:'M12 5V2m-3 0h6M12 9v5l3 2M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
 tube:'M3 18c4-1 5-5 7-8 3-4 8-4 10 0 2 5-5 7-5 2M3 21h18',
 reset:'M4 10a8 8 0 1 1 0 6M4 4v6h6',
};
type ScoreFact={value:string;unit?:string;label:string;icon:keyof typeof factIcons;tone:'gold'|'mint'|'blue'|'coral'};
const scoreFacts=(score:TrickScore):ScoreFact[]=>{
 if(score.status==='bailed')return [{value:'Reset',label:'Find your line',icon:'reset',tone:'coral'}];
 if(score.name==='Tail flair')return [{value:score.duration.toFixed(1),unit:'s',label:'Lip slide',icon:'time',tone:'gold'},{value:score.status==='banked'?'Made':'Re-enter',label:'To bank',icon:'landing',tone:'mint'}];
 if(score.kind==='air'){
  const angle=score.landingAngle;
  const facts:ScoreFact[]=[
   {value:score.duration.toFixed(1),unit:'s',label:'Airtime',icon:'air',tone:'gold'},
   {value:angle===null?'—':String(Math.round(angle)),unit:angle===null?'':'°',label:angle===null?'Land to bank':angle<15?'Clean landing':angle<35?'Solid landing':'Sketchy landing',icon:angle===null?'approaching':angle<35?'landing':'rough',tone:angle===null?'blue':angle<15?'mint':angle<35?'gold':'coral'},
  ];
  if(score.held>=.1)facts.push({value:score.held.toFixed(1),unit:'s',label:'Grab held',icon:'time',tone:'blue'});
  return facts;
 }
 if(score.kind==='barrel')return [
  {value:score.duration.toFixed(1),unit:'s',label:'Tube time',icon:'tube',tone:'gold'},
  {value:score.status==='banked'?'Clean':'Exit',label:score.status==='banked'?'Tube exit':'To bank',icon:score.status==='banked'?'landing':'approaching',tone:score.status==='banked'?'mint':'blue'},
 ];
 const facts:ScoreFact[]=[
  {value:String(Math.round(score.rotation)),unit:'°',label:'Turn arc',icon:'rail',tone:'gold'},
  {value:score.duration.toFixed(1),unit:'s',label:'On rail',icon:'time',tone:'mint'},
 ];
 if(score.timing)facts.push({value:timingText(score.timing),label:'Release timing',icon:'time',tone:score.timing==='perfect'?'mint':score.timing==='good'?'gold':'coral'});
 return facts;
};

// The live arc is a compact 150° counter-clockwise sweep around a small dial. The
// scorer still reports a physical 0–150° course arc; this geometry only gives
// that value a readable, clock-like presentation near the rider.
const ARC_CENTER_X=110,ARC_CENTER_Y=84,ARC_RADIUS=56,ARC_START_DEG=0,ARC_SWEEP_DEG=150;
const arcPoint=(degrees:number,radius:number)=>{
 const radians=(ARC_START_DEG+degrees*(ARC_SWEEP_DEG/150))*Math.PI/180;
 return {x:ARC_CENTER_X+Math.cos(radians)*radius,y:ARC_CENTER_Y-Math.sin(radians)*radius};
};
const arcPointText=(degrees:number,radius:number)=>{const point=arcPoint(degrees,radius);return `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;};
const ARC_TRACK_PATH=`M ${arcPointText(0,ARC_RADIUS)} A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 0 ${arcPointText(150,ARC_RADIUS)}`;
const ARC_TICKS=Array.from({length:11},(_,index)=>{
 const degrees=index*15,inner=arcPoint(degrees,57),outer=arcPoint(degrees,66);
 return `<line class="square-arc-tick${degrees===90?' square-arc-target':''}" x1="${inner.x.toFixed(2)}" y1="${inner.y.toFixed(2)}" x2="${outer.x.toFixed(2)}" y2="${outer.y.toFixed(2)}"/>`;
}).join('');
const ARC_LABELS=[{degrees:0,text:'0°'},{degrees:150,text:'150°+'}].map(({degrees,text})=>{
 const point=arcPoint(degrees,76);return `<text class="square-arc-label" x="${point.x.toFixed(2)}" y="${point.y.toFixed(2)}" text-anchor="middle">${text}</text>`;
}).join('');
const ARC_PERFECT_LABEL=(()=>{const point=arcPoint(90,68);return `<text class="square-arc-perfect-label" x="${point.x.toFixed(2)}" y="${Math.max(10,point.y-5).toFixed(2)}" text-anchor="middle">PERFECT</text>`;})();
const ARC_NEEDLE_TIP=arcPoint(0,53);

/** Presentation owns only the display lifetime. All points and ratings come
 * from the fixed-step scorer; pause freezes the celebration and live estimate. */
export function createSurfScoreHud(onPopup?:(score:TrickScore)=>void,onReplace?:()=>void){
 const root=document.createElement('section');root.id='surf-score-hud';root.hidden=true;root.setAttribute('aria-label','Surf score');
 root.innerHTML=`<div class="surf-score-total"><span class="score-total-burst" aria-hidden="true">${Array.from({length:10},()=>'<i></i>').join('')}</span><span class="score-total-scan" aria-hidden="true"></span><div class="score-total-topline"><span class="score-total-label">RIDE SCORE</span><span class="score-total-live" aria-hidden="true"><i></i> LIVE / HEAT</span></div><div class="score-total-readout"><strong class="score-total-value" data-score="0">0</strong><span class="score-total-units" aria-hidden="true">PTS</span></div><div class="score-total-footer"><span class="score-total-caption">MAKE YOUR LINE</span><span class="score-total-session" aria-hidden="true">SESSION TOTAL</span></div><div class="score-total-track" aria-hidden="true">${Array.from({length:14},()=>'<i></i>').join('')}</div><span class="score-total-side-stamp" aria-hidden="true">SCORE<br>ATTACK</span></div>
 <div class="trick-stamp" hidden>
 <div class="trick-wake" aria-hidden="true"><i></i><i></i><i></i></div>
 ${superAirTitleMarkup}
 <div class="trick-kicker"><span class="trick-state"></span><b class="trick-bonus" hidden></b></div>
 <div class="trick-award"><span class="trick-plus" aria-hidden="true">+</span><strong class="trick-points"></strong><span class="trick-points-unit">PTS</span></div>
 <span class="trick-name"></span>
 <div class="trick-verdict"><svg class="trick-check" aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg><span class="trick-rating"></span><span class="trick-level" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></div>
 <dl class="trick-detail" aria-label="Move performance">${Array.from({length:3},()=>`<div class="trick-fact" hidden><dt></dt><dd><svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg><strong></strong><span></span></dd></div>`).join('')}</dl></div>
 <div class="trick-next" hidden><span>BUILDING</span><strong></strong><b></b></div>
 <div class="score-announcement" role="status" aria-live="polite" aria-atomic="true"></div>`;
 document.body.append(root);
 const arcRoot=document.createElement('section');arcRoot.id='surf-arc-world-hud';arcRoot.hidden=true;arcRoot.setAttribute('aria-label','Power carve arc');
 arcRoot.innerHTML=`<div class="square-arc-meter" hidden role="meter" aria-label="Square carve arc timing" aria-valuemin="0" aria-valuemax="150" aria-valuenow="0"><div class="square-arc-heading"><span>TURN TIMING</span><b class="square-arc-grade">HOLD</b></div><div class="square-arc-dial"><svg class="square-arc-svg" viewBox="0 0 220 106" focusable="false" aria-hidden="true"><path class="square-arc-track" pathLength="150" d="${ARC_TRACK_PATH}"/><path class="square-arc-perfect" pathLength="150" d="${ARC_TRACK_PATH}"/><path class="square-arc-fill" pathLength="150" d="${ARC_TRACK_PATH}"/>${ARC_TICKS}<g class="square-arc-needle"><line x1="${ARC_CENTER_X}" y1="${ARC_CENTER_Y}" x2="${ARC_NEEDLE_TIP.x.toFixed(2)}" y2="${ARC_NEEDLE_TIP.y.toFixed(2)}"/><circle cx="${ARC_NEEDLE_TIP.x.toFixed(2)}" cy="${ARC_NEEDLE_TIP.y.toFixed(2)}" r="3.3"/></g><circle class="square-arc-hub" cx="${ARC_CENTER_X}" cy="${ARC_CENTER_Y}" r="5"/>${ARC_LABELS}${ARC_PERFECT_LABEL}</svg></div><div class="square-arc-readout"><strong class="square-arc-degrees">0°</strong><span>RELEASE SQUARE</span></div></div>`;
 document.body.append(arcRoot);
 const balancePanel=document.createElement('div');balancePanel.className='flair-balance-meter';balancePanel.hidden=true;
 balancePanel.innerHTML=`<svg class="flair-balance-svg" viewBox="0 0 300 116" role="meter" aria-label="Tail flair balance" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><defs><clipPath id="flair-fluid-clip"><path d="M16 18 Q150 82 284 18 L270 6 Q150 58 30 6 Z"/></clipPath><linearGradient id="flair-fluid-color" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f8ffa3"/><stop offset=".4" stop-color="#50ffe2"/><stop offset="1" stop-color="#009bc0"/></linearGradient></defs><path class="flair-balance-shell" d="M16 18 Q150 82 284 18 L270 6 Q150 58 30 6 Z"/><g clip-path="url(#flair-fluid-clip)"><path class="flair-fluid"/><path class="flair-fluid-foam"/><g class="flair-fluid-bubbles"><circle cx="110" cy="47" r="3"/><circle cx="163" cy="45" r="2"/><circle cx="193" cy="39" r="3"/></g></g><path class="flair-balance-rim" d="M16 18 Q150 82 284 18 M30 6 Q150 58 270 6"/><path class="flair-balance-safe" d="M131 41 Q150 44 169 41"/><path class="flair-balance-centre" d="M150 29 V54"/><circle class="flair-balance-pointer" cx="150" cy="43" r="7"/><text class="flair-balance-grade" x="150" y="18" text-anchor="middle">CENTRE</text><text class="flair-balance-time" x="150" y="79" text-anchor="middle">0.0s</text><text class="flair-balance-hint" x="150" y="101" text-anchor="middle">← BALANCE → · RELEASE ○</text></svg>`;
 arcRoot.append(balancePanel);
 const fluid=balancePanel.querySelector('.flair-fluid')!,foam=balancePanel.querySelector('.flair-fluid-foam')!;
 let fluidTime=0;
 const balanceSvg=balancePanel.querySelector('svg')!,balancePointer=balancePanel.querySelector('.flair-balance-pointer')!,balanceTime=balancePanel.querySelector<HTMLElement>('.flair-balance-time')!,balanceGrade=balancePanel.querySelector<HTMLElement>('.flair-balance-grade')!;

 const get=(name:string)=>root.querySelector<HTMLElement>(name)!;
 const totalPlate=get('.surf-score-total'),total=get('.score-total-value'),label=get('.score-total-label'),caption=get('.score-total-caption');
 const totalBurst=Array.from(totalPlate.querySelectorAll<HTMLElement>('.score-total-burst i'));
 let shownTotal:number|null=null,totalTarget=0,totalFrom=0,totalProgress=1;
 const arcGet=(name:string)=>arcRoot.querySelector<HTMLElement>(name)!;
 const arcMeter=arcGet('.square-arc-meter'),arcFill=arcRoot.querySelector<SVGElement>('.square-arc-fill')!,arcNeedle=arcRoot.querySelector<SVGElement>('.square-arc-needle')!,arcGrade=arcGet('.square-arc-grade'),arcDegrees=arcGet('.square-arc-degrees');
 // The same dial shows the cutback's hold gauge (surf-cutback.ts cutbackHoldMeter): its own titles and readout.
 const arcTitle=arcGet('.square-arc-heading span'),arcPrompt=arcGet('.square-arc-readout span');
 const stamp=get('.trick-stamp'),state=get('.trick-state'),points=get('.trick-points'),name=get('.trick-name'),rating=get('.trick-rating'),detail=get('.trick-detail');
 const bonus=get('.trick-bonus'),plus=get('.trick-plus'),verdict=get('.trick-verdict'),award=get('.trick-award');
 const fireTitle=get('.super-air-title'),titleFire=createSuperAirTitleFire(fireTitle);
 const facts=Array.from(detail.querySelectorAll<HTMLElement>('.trick-fact')).map(el=>({el,label:el.querySelector('dt')!,value:el.querySelector('strong')!,unit:el.querySelector<HTMLElement>('dd span')!,icon:el.querySelector('path')!}));
 const next=get('.trick-next'),nextName=next.querySelector('strong')!,nextPoints=next.querySelector('b')!,announcement=get('.score-announcement');
 const pips=Array.from(root.querySelectorAll<HTMLElement>('.trick-level i'));
 let shown:TrickScore|null=null,life=0,stampKey='';
 let arcEnabled=false,arcPosition:{left:number;top:number}|null=null;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let undock:(()=>void)|undefined;
 return {
  dockAirCue(cue:HTMLElement){undock?.();undock=dockSurfAirHud(root,cue);},
  update(score:SurfScoring,dt:number,enabled:boolean,paused=false,wipeout=false,replay=false){
   root.hidden=!enabled;document.body.classList.toggle('surf-scoring',enabled);arcRoot.dataset.paused=String(paused);
   root.dataset.paused=String(paused);
   if(!enabled){shown=null;life=0;stampKey='';announcement.textContent='';fireTitle.hidden=true;titleFire.update(0,false,paused,reduced.matches);arcMeter.hidden=true;arcEnabled=false;arcRoot.hidden=true;arcPosition=null;delete root.dataset.fireTitle;return;}
   if(!score.last){shown=null;life=0;write(announcement,'');}
   if(score.last&&score.last!==shown){
    shown=score.last;life=0;
    write(announcement,`${shown.name}. ${timingLabel(shown)} ${number.format(shown.points)} points. ${shown.rating}. ${shown.detail}.`);
   }else if(!paused)life+=Math.max(0,dt);
   if(shownTotal===null){shownTotal=score.total;totalTarget=score.total;totalFrom=score.total;}
   else if(score.total!==totalTarget){
    if(score.total>totalTarget){
     totalFrom=shownTotal;totalTarget=score.total;totalProgress=0;
     if(!paused){
      [totalPlate,total,...totalBurst].forEach(el=>el.getAnimations().forEach(animation=>animation.cancel()));
      if(reduced.matches){
       totalPlate.animate([{transform:'rotate(-1.1deg) scale(.97)'},{transform:'rotate(-1.1deg) scale(1.025)',offset:.52},{transform:'rotate(-1.1deg) scale(1)'}],{duration:190,easing:'cubic-bezier(.2,.8,.3,1)'});
       total.animate([{transform:'translateY(3px) scale(.96)'},{transform:'translateY(0) scale(1)'}],{duration:190,easing:'ease-out'});
      }else{
       totalPlate.animate([{transform:'perspective(600px) rotateX(18deg) rotate(-5deg) scale(.76)',filter:'brightness(2.2) saturate(1.7)'},{transform:'perspective(600px) rotateX(-4deg) rotate(1.4deg) scale(1.12)',filter:'brightness(1.6) saturate(1.4)',offset:.42},{transform:'perspective(600px) rotateX(0) rotate(-1.1deg) scale(1)',filter:'brightness(1) saturate(1)'}],{duration:570,easing:'cubic-bezier(.12,.9,.22,1)'});
       total.animate([
        {transform:'translateY(26px) scale(.28,1.38) rotate(-13deg) skewX(-17deg)',opacity:.12,filter:'blur(4px) brightness(1.8) saturate(1.5)'},
        {transform:'translateY(-13px) scale(1.28,.76) rotate(5deg) skewX(8deg)',opacity:1,filter:'blur(0) brightness(1.35) saturate(1.3)',offset:.42},
        {transform:'translateY(4px) scale(.94,1.12) rotate(-2deg) skewX(-2deg)',opacity:1,filter:'blur(0) brightness(1.1)',offset:.72},
        {transform:'translateY(0) scale(1) rotate(0) skewX(0)',opacity:1,filter:'blur(0) brightness(1)'}
       ],{duration:700,easing:'cubic-bezier(.13,.95,.22,1)'});
       totalBurst.forEach((el,index)=>el.animate([{transform:`rotate(${[-48,-34,-20,-7,8,22,37,48,-42,42][index]}deg) translateX(8px) scaleX(.25)`,opacity:0},{transform:`rotate(${[-48,-34,-20,-7,8,22,37,48,-42,42][index]}deg) translateX(${30+(index%3)*8}px) scaleX(1)`,opacity:.95,offset:.38},{transform:`rotate(${[-48,-34,-20,-7,8,22,37,48,-42,42][index]}deg) translateX(${54+(index%3)*9}px) scaleX(.15)`,opacity:0}],{delay:index*14,duration:430,easing:'cubic-bezier(.18,.72,.2,1)'}));
      }
     }
    }else{totalTarget=score.total;totalFrom=score.total;shownTotal=score.total;totalProgress=1;}
   }
   if(!paused&&totalProgress<1){totalProgress=Math.min(1,totalProgress+Math.max(0,dt)/.46);const eased=1-Math.pow(1-totalProgress,3);shownTotal=Math.round(totalFrom+(totalTarget-totalFrom)*eased);}
   const totalText=number.format(shownTotal??score.total);write(total,totalText);total.dataset.score=totalText;write(label,replay?'REPLAY SCORE':score.combo.flowMode?'BANKED SCORE':'RIDE SCORE');
   const pendingMoves=score.combo.flowMode&&score.combo.phase==='linking'?score.combo.count:0,bankedMoves=score.count-pendingMoves;
   write(caption,score.combo.flowMode?(wipeout?`${bankedMoves} BANKED · UNBANKED LINE LOST`:paused?'PAUSED':pendingMoves?`${bankedMoves} BANKED · ${pendingMoves} IN COMBO`:bankedMoves?`${bankedMoves} ${bankedMoves===1?'MOVE':'MOVES'} BANKED`:'MAKE YOUR LINE'):wipeout?`RIDE OVER · ${score.count} BANKED`:paused?'PAUSED':score.count?`${score.count} ${score.count===1?'MOVE':'MOVES'} BANKED`:'MAKE YOUR LINE');
   const arc=score.arcMeter,flair=score.balanceMeter,showBalance=!!flair&&!wipeout,showArc=!!arc?.active&&!wipeout&&!showBalance;
   arcEnabled=showArc||showBalance;arcRoot.hidden=!arcEnabled||!arcPosition;
   balancePanel.hidden=!showBalance;arcRoot.setAttribute('aria-label',showBalance?'Tail flair balance':'Power carve timing');
   if(showBalance&&flair){
    const v=Math.max(-1,Math.min(1,flair.balance)),t=(v+1)/2;
    balancePointer.setAttribute('cx',String(23+254*t));balancePointer.setAttribute('cy',String(12+124*t*(1-t)));
    if(!paused&&!reduced.matches)fluidTime+=Math.max(0,dt)*(1+flair.difficulty*.22);
    const ripple=5*Math.sin(fluidTime*5),slope=v*.22+Math.sin(fluidTime*3)*.018;
    const y=(x:number)=>35+(x-150)*slope;
    const wave=`M-30 ${y(-30)} Q15 ${y(15)+ripple} 60 ${y(60)} T150 ${y(150)} T240 ${y(240)} T330 ${y(330)}`;
    fluid.setAttribute('d',wave+' V150 H-30 Z');foam.setAttribute('d',wave);
    balanceSvg.setAttribute('aria-valuenow',String(Math.round(v*100)));balanceSvg.setAttribute('aria-valuetext',`${Math.round(Math.abs(v)*100)}% ${v<0?'left':'right'} of centre`);
    balancePanel.dataset.danger=String(Math.abs(v)>.72);balancePanel.dataset.phase=flair.phase;
    write(balanceTime,`${flair.slideTime.toFixed(1)}s`);write(balanceGrade,flair.phase==='pivot'?'FINS OUT':flair.phase==='reentry'?'RE-ENTRY':Math.abs(v)>.72?'CORRECT!':flair.slideTime>1.5?'HOLD STEADY':'CENTRE');
   }
   arcMeter.hidden=!showArc;
   if(showArc){
    arcFill.style.setProperty('--arc-progress',String((arc.progress*150).toFixed(2)));
    arcNeedle.style.setProperty('--arc-needle-angle',`${-Math.min(150,Math.max(0,arc.degrees))*(ARC_SWEEP_DEG/150)}deg`);
    arcMeter.style.setProperty('--arc-target',`${arc.targetProgress*100}%`);
    arcMeter.dataset.timing=arc.timing??'hold';
    const cutback=arc.kind==='cutback',kind=cutback?'cutback':'square';
    if(arcMeter.dataset.kind!==kind){arcMeter.dataset.kind=kind;arcMeter.setAttribute('aria-label',cutback?'Cutback hold timing':'Square carve arc timing');}
    write(arcTitle,cutback?'CUTBACK HOLD':'TURN TIMING');write(arcPrompt,cutback?'RELEASE CIRCLE':'RELEASE SQUARE');
    arcMeter.setAttribute('aria-valuenow',String(Math.min(150,Math.max(0,Math.round(arc.degrees)))));
    arcMeter.setAttribute('aria-valuetext',`${arc.readout??`${Math.round(arc.degrees)} degrees`}${arc.timing?`, ${arc.timing==='spun'?'spun out':`${arc.timing} release`}`:', hold'}`);
    write(arcDegrees,arc.readout??`${Math.round(arc.degrees)}°`);
    write(arcGrade,arc.timing?timingText(arc.timing):'HOLD');
   }else{delete arcMeter.dataset.timing;if(!showBalance){arcRoot.hidden=true;arcPosition=null;}}
   const celebrating=!!shown&&life<3.6;
   const displayed=selectSuperAirDisplay(score.active,celebrating?shown:null);
   const wasVisible=!stamp.hidden;
   stamp.hidden=!displayed||wipeout;
   fireTitle.hidden=!showSuperAirTitle(displayed,!stamp.hidden);
   root.dataset.fireTitle=String(!fireTitle.hidden);
   titleFire.update(dt,!fireTitle.hidden,paused||document.hidden,reduced.matches);
   if(stamp.hidden)stampKey='';
   next.hidden=displayed===score.active||!celebrating||!score.active||wipeout;
   if(wipeout&&shown&&!score.combo.flowMode)write(caption,`${shown.rating.toUpperCase()} · ${shown.points===0?'MOVE LOST':`${number.format(shown.points)} PTS`}`);
   if(displayed){
    const pending=displayed.status==='building';
    root.dataset.kind=displayed.kind;root.dataset.phase=displayed.status;root.dataset.tier=String(displayed.tier);
    root.dataset.superAir=String(!!displayed.superAir);root.dataset.multiplier=String(displayed.multiplier??1);
    root.dataset.timing=displayed.status==='banked'?displayed.timing??'':'';
    write(state,displayed.status==='bailed'?'MOVE LOST':pending?(displayed.kind==='air'?(displayed.landingAngle===null?'IN THE AIR':'RIDE IT OUT'):displayed.kind==='barrel'?'IN THE TUBE':'ON THE RAIL'):score.combo.flowMode&&displayed.points===0?'NO SECTION WINDOW':displayed.provisional?'FLOW · UNBANKED':displayed.hiddenPath?'SECRET WAVE':displayed.superAir?'SUPER AIR':displayed.kind==='air'?'AIR LANDED':displayed.kind==='barrel'?'BARREL BANKED':'TURN BANKED');
    bonus.hidden=displayed.status==='bailed'||(displayed.multiplier??1)<=1;
    write(bonus,`×${displayed.multiplier??1}${pending?' PENDING':''}`);
    plus.hidden=displayed.status!=='banked';write(points,number.format(displayed.points));
    root.dataset.wideScore=String(number.format(displayed.points).length>=7);
    const trickName=displayed.name.replace(/^Super air · /,'');
    root.dataset.longName=String(trickName.length>36);
    write(name,trickName);write(rating,pending?'MAKE IT COUNT':displayed.rideOutBonus?`SMOOTH RIDE-OUT +${displayed.rideOutBonus}`:timingLabel(displayed)||displayed.rating.toUpperCase());
    const performance=scoreFacts(displayed);detail.title=displayed.detail;
    facts.forEach((fact,i)=>{
     const value=performance[i];fact.el.hidden=!value;if(!value)return;
     fact.el.dataset.tone=value.tone;
     write(fact.label,value.label);write(fact.value,value.value);write(fact.unit,value.unit??'');
     fact.unit.dataset.angle=String(value.unit==='°');
     if(fact.icon.getAttribute('d')!==factIcons[value.icon])fact.icon.setAttribute('d',factIcons[value.icon]);
    });
    pips.forEach((pip,i)=>pip.classList.toggle('lit',!pending&&i<=displayed.tier));
    const key=pending?`live-${displayed.kind}`:`${displayed.id}-${displayed.status}`;
    if(!stamp.hidden&&(key!==stampKey||!wasVisible)){
     const replacement=shouldSmashScoreStamp(stampKey,key,wasVisible);
     stampKey=key;stamp.dataset.scoreId=String(displayed.id);award.classList.remove('flow-collected');stamp.classList.remove('flow-collected');
     [stamp,award,verdict,...facts.map(fact=>fact.el),...Array.from(stamp.querySelectorAll<HTMLElement>('.trick-wake i'))].forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
     if(!reduced.matches&&!pending){
      stamp.animate([{transform:'translateY(14px)',opacity:0},{transform:'translateY(0)',opacity:1}],{duration:240,easing:'ease-out'});
      award.animate([{transform:'scale(.78)'},{transform:'scale(1.08)',offset:.55},{transform:'scale(1)'}],{duration:430,easing:'cubic-bezier(.16,.8,.3,1)'});
      verdict.animate([{transform:'translateX(-18px)',opacity:0},{transform:'translateX(0)',opacity:1}],{delay:140,duration:280,fill:'backwards',easing:'ease-out'});
      facts.filter(fact=>!fact.el.hidden).forEach((fact,i)=>fact.el.animate([{transform:'translateY(9px)',opacity:0},{transform:'translateY(0)',opacity:1}],{delay:230+i*75,duration:270,fill:'backwards',easing:'ease-out'}));
      stamp.querySelectorAll<HTMLElement>('.trick-wake i').forEach((el,i)=>el.animate([{transform:'translateX(-14px) scaleX(.45)',opacity:0},{transform:'translateX(8px) scaleX(1)',opacity:.85,offset:.45},{transform:'translateX(24px) scaleX(1.15)',opacity:0}],{delay:i*65,duration:700,easing:'ease-out'}));
     }
     onPopup?.(displayed);
     if(replacement)onReplace?.();
    }
   }else{delete root.dataset.kind;delete root.dataset.phase;delete root.dataset.tier;delete root.dataset.superAir;delete root.dataset.multiplier;delete root.dataset.timing;}
   if(score.active){write(nextName,score.active.name);write(nextPoints,number.format(score.active.points));}
   Object.assign(root.dataset,{total:String(score.total),count:String(score.count),lastName:score.last?.name??'',lastPoints:String(score.last?.points??0),lastRating:score.last?.rating??'',activeName:score.active?.name??'',activePoints:String(score.active?.points??0)});
  },
  positionArc(anchor:SurfArcHudAnchor,dt:number,paused=false){
   const placement=placeSurfArcHud(anchor);
   const bowl=!balancePanel.hidden?placeBalanceHud(anchor):undefined;
   if(bowl&&placement.visible){placement.left=bowl.left;placement.top=bowl.top;}
   balancePanel.style.transform=`rotate(${bowl?.angle??0}rad)`;
   arcRoot.dataset.paused=String(paused);
   if(!arcEnabled||!placement.visible){arcRoot.hidden=true;arcPosition=null;return placement;}
   if(!arcPosition||!balancePanel.hidden)arcPosition={left:placement.left,top:placement.top};
   else if(!paused&&Number.isFinite(dt)&&dt>0){const blend=1-Math.exp(-Math.min(dt,.25)/.09);arcPosition.left+=(placement.left-arcPosition.left)*blend;arcPosition.top+=(placement.top-arcPosition.top)*blend;}
   arcRoot.style.transform=`translate3d(${Math.round(arcPosition.left)}px,${Math.round(arcPosition.top)}px,0)`;
   arcRoot.hidden=false;return placement;
  },
  dispose(){undock?.();titleFire.dispose();root.remove();arcRoot.remove();document.body.classList.remove('surf-scoring');}
 };
}
