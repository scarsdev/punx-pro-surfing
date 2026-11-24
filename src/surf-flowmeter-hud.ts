import {createFlowDrainTiming,createFlowFullCue,createFlowTransferTiming,flowFlightPull,flowFlightVisible,FLOW_SCORE_READ as SCORE_READ,FLOW_MELT_TIME as MELT_TIME,FLOW_PULL_START as PULL_START,FLOW_PULL_TIME as PULL_TIME} from './surf-flowmeter-timing';
import {FLOW_ZONES,type Flowmeter,type FlowZone} from './surf-flowmeter';
import './surf-flowmeter-hud.css';
import {reducedMotionQuery} from './motion-preference';
import {createFlowFx,type FlowCell} from './flow-fx';

let globuleSerial=0;
// A brief score read, then overlapping melt and suction. All timings use the
// HUD clock, so gameplay bullet time cannot turn the collection into a crawl.


/** The liquid's colours in each zone of the flow meter: lagoon teal COLD, gold WARM, orange HOT, red ON FIRE. */
const ZONE_LIQUID:Record<FlowZone,readonly string[]>={
 cold:['#26c7aa','#a3ffe6','#59e0ce','#39b8c6','#c6fff0'],
 warm:['#d9a72a','#ffe7a3','#f2c15a','#e0a03a','#fff3c6'],
 hot:['#ff7a1f','#ffc38a','#ff9b45','#f06a2a','#ffe2c4'],
 fire:['#ff2d3d','#ffb08a','#ff5a3c','#e8263f','#ffd9c4'],
};
/** A fill this size (HUD units, 0-100) makes the biggest globule and the hardest hit. */
const FULL_FLIGHT=25;
/** Smaller fills (HUD units) only raise the gauge: no flight and no orb sound for every bottom turn. */
const MIN_FLIGHT=1.5;
/** The gauge's rise as points pour in: a spring (stiffness, damping: about 10% overshoot, settled in 0.7 s). */
const FILL_SPRING={stiffness:90,damping:11};
/** The gauge's dash (lit 2.9 + gap 0.8 of its 100): one segment, and its lit part. */
const GAUGE_SEGMENT=3.7,GAUGE_LIT=2.9;
/** Explosions per hit: one, plus one per `per` HUD units of fill, at most `most`. */
const FLOW_FX_HITS={per:5,most:4};
/** The bar ticks up a segment at a time for this long (s) after a hit. */
const HIT_BURST={tick:.7};
/** A locked-special notice shows at most this often (seconds). */
const LOCKED_REPEAT=2;

/** Presentation never grants flow: it trails the meter's own fills with a move-to-orb transfer, and shows each demerit
 * as it is taken (surf-flowmeter.ts). */
export function createFlowmeterHud(options:{reducedMotion?:boolean;onFull?:()=>void;onSpend?:()=>void;onAbsorb?:(points:number)=>void;onCue?:(points:number)=>void;soundOffset?:()=>number}={}){
 const root=document.createElement('section');root.id='flowmeter-hud';root.hidden=true;
 root.setAttribute('aria-label','Flowmeter');
 root.innerHTML=`<div class="flow-aura"></div><svg class="flow-orb" viewBox="0 0 220 880" aria-hidden="true"><defs>
 <linearGradient id="flow-liquid" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#26c7aa"/><stop offset=".28" stop-color="#a3ffe6"/><stop offset=".55" stop-color="#59e0ce"/><stop offset=".82" stop-color="#39b8c6"/><stop offset="1" stop-color="#c6fff0"/></linearGradient>
 <clipPath id="flow-bowl"><path d="M110 61C130 91 158 108 164 151C174 219 166 274 171 335C177 402 176 475 170 540C164 606 164 670 154 733C148 775 130 803 110 822C90 803 72 775 66 733C56 670 56 606 50 540C44 475 43 402 49 335C54 274 46 219 56 151C62 108 90 91 110 61Z"/></clipPath></defs>
 <g class="flow-drain-stream" aria-hidden="true" fill="none" stroke-linecap="round"><path class="flow-drain-sunset" d="M164 420Q205 393 228 421T289 408"/><path class="flow-drain-lagoon" d="M164 428Q201 449 238 421T289 416"/><path class="flow-drain-core" d="M170 424Q217 416 250 422T289 411"/></g>
 <g clip-path="url(#flow-bowl)"><path class="flow-fluid-back" fill="#aaffdf" opacity=".16"/><path class="flow-fluid" fill="url(#flow-liquid)"/><path class="flow-foam" fill="none" stroke="#e4fff5" stroke-width="3"/>
 <g class="flow-current" fill="none" stroke="#c4fff0" stroke-width="1.5" opacity=".35"><path d="M57 600Q110 582 163 600M57 625Q110 608 163 625M57 650Q110 636 163 650"/></g>
 <g class="flow-bubbles" fill="#effff2">${Array.from({length:11},(_,i)=>`<circle cx="${64+(i*29)%91}" cy="${770-(i*47)%385}" r="${1.3+i%3*.45}"/>`).join('')}</g>
 <g class="flow-orb-swirls" aria-hidden="true">
  <path class="flow-orb-trace flow-orb-trace-a" d="M75 764C151 707 68 661 144 602S67 515 143 452 68 357 145 299 71 207 146 121"/>
  <path class="flow-orb-trace flow-orb-trace-b" d="M145 774C69 713 151 663 76 602S151 514 76 453 150 356 74 298 149 207 74 122"/>
  <path class="flow-orb-vapor" d="M102 758C146 705 78 658 119 603S151 522 105 463 80 363 124 305 145 203 101 130"/>
  <g class="flow-orb-lap flow-orb-lap-a"><circle cx="110" cy="164" r="5"/><circle cx="110" cy="164" r="11" class="flow-orb-halo"/></g>
  <g class="flow-orb-lap flow-orb-lap-b"><circle cx="110" cy="387" r="4"/><circle cx="110" cy="387" r="9" class="flow-orb-halo"/></g>
  <g class="flow-orb-lap flow-orb-lap-c"><circle cx="110" cy="617" r="3.5"/><circle cx="110" cy="617" r="8" class="flow-orb-halo"/></g>
  <circle class="flow-orb-drifter" cx="80" cy="259" r="3"/><circle class="flow-orb-drifter flow-orb-drifter-b" cx="140" cy="505" r="2.6"/><circle class="flow-orb-drifter" cx="86" cy="706" r="2"/>
 </g>
 <g class="flow-ready-energy" aria-hidden="true">${Array.from({length:9},(_,i)=>`<g class="flow-wisp ${i%2?'flow-wisp-lagoon':'flow-wisp-sunset'}" style="--wisp-start:${i*40}deg;--wisp-duration:${3.4+(i%4)*.65}s;--wisp-delay:${-i*.37}s;--wisp-direction:${i%3?'normal':'reverse'}"><path class="flow-wisp-tail" d="M74 ${130+i*73}q36 -32 72 0t-8 27"/><path class="flow-wisp-core" d="M82 ${136+i*73}q30 -25 59 0"/><path class="flow-wisp-thread" d="M88 ${145+i*73}q23 -18 45 0"/><circle cx="145" cy="${130+i*73}" r="2.1"/></g>`).join('')}</g>
 <path d="M58 135V742" fill="none" stroke="#fff" stroke-width="4" opacity=".16" stroke-linecap="round"/>
 </g>
 <g class="flow-orbits" fill="none" stroke="#9affec"><path d="M78 755C156 679 65 604 142 529S65 377 142 302 65 181 142 111" opacity=".36"/><path d="M142 755C64 679 155 604 78 529S155 377 78 302 155 181 78 111" opacity=".2"/><circle class="flow-mote" cx="80" cy="620" r="4" fill="#d5fff2"/><circle cx="143" cy="344" r="3" fill="#ffb4a0"/></g>
 <g class="flow-impact-effects" opacity="0" aria-hidden="true">
 <ellipse class="flow-impact-flash" cx="110" cy="440" rx="58" ry="75" fill="#d8fff2"/>
 <ellipse class="flow-shock-ring" cx="110" cy="440" rx="57" ry="74" fill="none" stroke="#a3fff0" stroke-width="5"/>
 <ellipse class="flow-shock-echo" cx="110" cy="440" rx="52" ry="68" fill="none" stroke="#ffad98" stroke-width="2"/>
 <g class="flow-impact-sparks" stroke="#ecfff8" stroke-linecap="round">${Array.from({length:16},(_,i)=>`<path transform="rotate(${i*22.5+7} 110 440)" d="M110 355v-14" stroke-width="${i%3===0?3:1.5}"/>`).join('')}</g>
 </g><ellipse class="flow-absorption" cx="110" cy="440" rx="45" ry="52" fill="none" stroke="#caffef" stroke-width="3" opacity="0"/><g class="flow-glints" fill="#eafff5"><circle cx="151" cy="91" r="2.4"/><circle cx="155" cy="91" r="5" fill="none" stroke="#eafff5" stroke-width=".8"/><circle cx="49" cy="780" r="1.8"/><circle cx="49" cy="780" r="4" fill="none" stroke="#eafff5" stroke-width=".7"/></g>
 
 <g class="flow-gauge"><defs><linearGradient id="flow-gauge-heat" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#1fd6b8"/><stop offset=".45" stop-color="#8ff5ff"/><stop offset=".8" stop-color="#ffb347"/><stop offset="1" stop-color="#ff4d6d"/></linearGradient><mask id="flow-gauge-level" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="880"><path class="flow-gauge-reach" d="M160 812C42 640 42 242 160 70" pathLength="100" fill="none" stroke="#fff" stroke-width="44" stroke-dasharray="0 200"/></mask></defs><g id="flow-gauge-art"><path class="flow-gauge-bed" d="M160 812C42 640 42 242 160 70" pathLength="100"/><path class="flow-gauge-track" d="M160 812C42 640 42 242 160 70" pathLength="100"/><path class="flow-gauge-lit" d="M160 812C42 640 42 242 160 70" pathLength="100" mask="url(#flow-gauge-level)"/></g></g></svg><div class="flow-caption"><span>FLOW</span><strong>COLD</strong><small>${FLOW_ZONES[0].perk}</small></div><span class="flow-announcement" role="status" aria-live="polite"></span>`;
 document.body.append(root);
 const flights=document.createElement('div');flights.id='flow-point-flights';document.body.append(flights);
 const gaugeReach=root.querySelector('.flow-gauge-reach')!;let gaugeShown='';
 const fluid=root.querySelector('.flow-fluid')!,back=root.querySelector('.flow-fluid-back')!,foam=root.querySelector('.flow-foam')!;
 const value=root.querySelector('strong')!,hint=root.querySelector('small')!,announcement=root.querySelector('.flow-announcement')!;
 const liquidStops=root.querySelectorAll<SVGStopElement>('#flow-liquid stop');let zoneShown:FlowZone|undefined,captionShown='',hintShown='';
 let demeritAge=1,lockedAge=LOCKED_REPEAT;
 root.setAttribute('role','meter');root.setAttribute('aria-valuemin','0');
 const reduced=reducedMotionQuery;
 const reduceMotion=()=>options.reducedMotion??reduced.matches;
 type Flight={id:number;points:number;energy:number;label?:string;age:number;fx?:number;fy?:number;timing:ReturnType<typeof createFlowTransferTiming>;node?:HTMLElement;melt?:HTMLElement;letters?:{node:HTMLElement;x:number;y:number}[];body?:SVGPathElement;shine?:SVGPathElement;drops?:NodeListOf<SVGPathElement>;x:number;y:number;tx:number;ty:number};
 let time=0,shown=0,fillSpeed=0,fillFrom=0,revision=-1,ariaShown='',impact=0,impactAge=1,impactStrength=0;
 const absorption=root.querySelector('.flow-absorption')!;
 const bar=root.querySelector<SVGPathElement>('.flow-gauge-lit')!,gauge=root.querySelector<SVGSVGElement>('svg.flow-orb')!;let barLength=0;
 // The fire: the points fly in as a fireball, hammer the meter where they land and leave its cells smoking (flow-fx.ts).
 const fx=createFlowFx();
 /** Where on screen (CSS px) the bar stands at `share` (0-1) of its length: its centre, direction, and one cell's size. */
 function onScreen(share:number):FlowCell{
  barLength||=bar.getTotalLength();const m=gauge.getScreenCTM();const at=(k:number)=>{const q=bar.getPointAtLength(barLength*Math.max(0,Math.min(1,k)));return m?new DOMPoint(q.x,q.y).matrixTransform(m):new DOMPoint(q.x,q.y);};
  const c=at(share),n=at(share+.01),scale=m?Math.hypot(m.a,m.b):1;
  return {x:c.x,y:c.y,angle:Math.atan2(n.y-c.y,n.x-c.x),length:barLength*GAUGE_LIT/100*scale,width:26*scale};
 }
 /** The cells (their centres' shares of the bar) from `from` to `to` (HUD units), at least the one at `to`. */
 function cellsBetween(from:number,to:number){const a=Math.floor(Math.max(0,from)/GAUGE_SEGMENT),b=Math.max(a,Math.floor(Math.max(0,to-.01)/GAUGE_SEGMENT)),out:number[]=[];
  for(let k=Math.max(0,a);k<=b&&k<27;k++)out.push((k*GAUGE_SEGMENT+GAUGE_LIT/2)/100);return out;}
 const impactEffects=root.querySelector('.flow-impact-effects')!,impactFlash=root.querySelector('.flow-impact-flash')!;
 const shockRing=root.querySelector('.flow-shock-ring')!,shockEcho=root.querySelector('.flow-shock-echo')!,impactSparks=root.querySelector('.flow-impact-sparks')!;
 function resetImpact(){impact=0;impactAge=1;impactStrength=0;fillSpeed=0;root.style.setProperty('--flow-hit-flash','0');impactEffects.setAttribute('opacity','0');fx.clear();}

 const fullCue=createFlowFullCue(),drain=createFlowDrainTiming();
 let drainFrom=0,drainTo=0;
 const queue:Flight[]=[];
 function clear(){queue.forEach(f=>{f.node?.remove();f.melt?.remove();});queue.length=0;}
 /** A word dropping off the orb: a demerit in red, or a special the zone hasn't opened yet. */
 function flash(text:string,locked=false){
  if(root.querySelectorAll('.flow-demerit').length>=3)return;
  const node=document.createElement('span');node.className=locked?'flow-demerit flow-locked':'flow-demerit';node.textContent=text;node.setAttribute('aria-hidden','true');
  node.addEventListener('animationend',()=>node.remove(),{once:true});root.append(node);
 }
 return {
  /** A fill of `points` (0-100): a move's own (its trick stamp melts into the orb) or one with a `label` (LINKED,
   * NEW MOVE…) shown in its place. */
  award(id:number,points:number,label?:string){if(queue.length<16&&points>=MIN_FLIGHT)queue.push({id,points,energy:points,label,age:0,timing:createFlowTransferTiming(options.soundOffset?.()??0,reduceMotion()),x:0,y:0,tx:0,ty:0});},
  /** A demerit: its label drops off the orb in red and the orb flashes. */
  demerit(label:string){flash(`−${label}`);demeritAge=0;announcement.textContent=`Flow demerit: ${label.toLowerCase()}.`;},
  /** A special the zone hasn't opened yet was tried (the tube stall below WARM). */
  locked(label:string){if(lockedAge<LOCKED_REPEAT)return;lockedAge=0;flash(label,true);announcement.textContent=label;},
  reset(points=0){clear();resetImpact();fullCue.reset();drain.reset();root.dataset.draining='false';shown=points;announcement.textContent='';demeritAge=1;root.querySelectorAll('.flow-demerit').forEach(n=>n.remove());},
  update(flow:Flowmeter,dt:number,enabled:boolean,paused:boolean){
   root.hidden=!enabled;flights.hidden=!enabled;document.body.classList.toggle('flowmeter-visible',enabled);root.dataset.paused=String(paused);root.dataset.motion=reduceMotion()?'reduced':'full';
   if(revision!==flow.revision){
    const spent=revision>=0&&flow.change==='spent';revision=flow.revision;clear();resetImpact();drain.reset();
    if(spent){drainFrom=shown;drainTo=flow.points;drain.start();announcement.textContent='Super Air activated. Flow spent.';}
    else shown=flow.points;
    root.dataset.ready='false';
   }
   if(!flow.ready)fullCue.step(false,false);
   if(!enabled)return;
   const step=paused?0:Math.max(0,Math.min(.1,dt));time+=step;impactAge=Math.min(1,impactAge+step);
   demeritAge=Math.min(1,demeritAge+step);lockedAge=Math.min(LOCKED_REPEAT,lockedAge+step);
   const demeriting=demeritAge<.6;if(root.dataset.demerit!==String(demeriting))root.dataset.demerit=String(demeriting);
   for(let i=queue.length-1;i>=0;i--){
    const f=queue[i],event=f.timing.update(step);f.age=f.timing.age;
    if(event.cue)options.onCue?.(f.points);
    if(event.absorb){options.onAbsorb?.(f.points);impactStrength=Math.min(1,.32+.68*Math.sqrt(f.energy/FULL_FLIGHT));impactAge=0;fillFrom=shown;f.node?.remove();f.melt?.remove();
     // The points hammer the meter: explosions run along the cells they fill, which are left sizzling.
     if(!reduceMotion()){const shares=cellsBetween(shown,Math.min(flow.capacity,shown+f.points)),n=Math.min(FLOW_FX_HITS.most,1+Math.floor(f.points/FLOW_FX_HITS.per));
      const hits=Array.from({length:n},(_,k)=>onScreen(shares[Math.round((shares.length-1)*(n===1?1:k/(n-1)))]));
      fx.hammer(hits,impactStrength);fx.heat(shares.map(onScreen));}}
    if(f.timing.done){queue.splice(i,1);continue;}
    if(f.timing.absorbed)continue;
    if(f.age>=SCORE_READ&&!f.node){
     const stamp=f.label?null:document.querySelector<HTMLElement>(`.trick-stamp[data-score-id="${f.id}"]`);
     const source=stamp;
     const a=source?.getBoundingClientRect(),b=root.querySelector('svg')!.getBoundingClientRect();
     f.x=a&&a.width?a.left+a.width/2:innerWidth*.62;f.y=a&&a.width?a.top+a.height/2:innerHeight*.22;
     f.tx=b.left+b.width/2;f.ty=b.top+b.height/2;
     const melt=document.createElement('div');melt.className='flow-melting-score';
     melt.style.left=`${f.x}px`;melt.style.top=`${f.y}px`;
     f.letters=[];
     if(source){
      // Capture each rendered glyph, including the smaller + / PTS styling, so
      // the score dissolves in place rather than jumping to a replacement label.
      const walker=document.createTreeWalker(source,NodeFilter.SHOW_TEXT);
      let textNode:Node|null;
      while((textNode=walker.nextNode())){const text=textNode.textContent||'',style=getComputedStyle(textNode.parentElement!);
       for(let j=0;j<text.length;j++){if(!text[j].trim())continue;
        const range=document.createRange();range.setStart(textNode,j);range.setEnd(textNode,j+1);const box=range.getBoundingClientRect();
        if(!box.width||textNode.parentElement!.closest('svg'))continue;
        const letter=document.createElement('span');letter.textContent=text[j];letter.style.font=style.font;letter.style.letterSpacing=style.letterSpacing;
        const x=box.left+box.width/2-f.x,y=box.top+box.height/2-f.y;
        letter.style.left=`${x}px`;letter.style.top=`${y}px`;melt.append(letter);f.letters.push({node:letter,x,y});
       }
      }
      source.classList.add('flow-collected');
     }else{
      const text=f.label??`+${Math.round(f.energy)}`;
      for(let j=0;j<text.length;j++){const letter=document.createElement('span');letter.textContent=text[j];const x=(j-(text.length-1)/2)*23;letter.style.left=`${x}px`;letter.style.top='0px';melt.append(letter);f.letters.push({node:letter,x,y:0});}
     }
     const furnace=document.createElement('i');furnace.className='flow-melt-furnace';melt.prepend(furnace);
     flights.append(melt);f.melt=melt;
     const n=document.createElement('div');n.className='flow-liquid-packet';
     // Score controls perceived liquid volume; keep even tiny awards visible.
     const size=34+42*Math.sqrt(Math.min(1,f.energy/FULL_FLIGHT));
     n.style.width=`${size}px`;n.style.height=`${size}px`;n.dataset.points=String(f.energy);
     const gid=`flow-globule-${++globuleSerial}`;
     n.innerHTML=`<svg viewBox="-70 -70 140 140" aria-hidden="true"><defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#49ddc3" stop-opacity="0"/><stop offset=".34" stop-color="#56ead0" stop-opacity=".48"/><stop offset=".72" stop-color="#c7fff0"/><stop offset="1" stop-color="#fff8e7"/></linearGradient>
      </defs><path class="flow-globule-body" fill="url(#${gid})"/>
      <path class="flow-globule-shine" fill="none" stroke="#fffef0" stroke-width="3" stroke-linecap="round"/>
      ${Array.from({length:5},()=>`<path class="flow-globule-drop" fill="none" stroke="#a8fff0" stroke-linecap="round"/>`).join('')}
      </svg>`;
     n.style.visibility='hidden'; // (the fireball flies in its place: flow-fx.ts)
     flights.append(n);f.node=n;f.body=n.querySelector<SVGPathElement>('.flow-globule-body')!;f.shine=n.querySelector<SVGPathElement>('.flow-globule-shine')!;f.drops=n.querySelectorAll('.flow-globule-drop');
    }
    if(f.node){
     const meltAge=f.age-SCORE_READ;
     const shortFlight=reduceMotion(),flightStart=shortFlight?0:PULL_START,flightTime=shortFlight?0.24:PULL_TIME;
     const p=Math.max(0,Math.min(1,(meltAge-flightStart)/flightTime));
     // Immediate forward motion, accelerating into the gauge without a pause
     // between melting and flight. A shallow curl straightens on absorption.
     // Homing on the head of the fill, where these points will land.
     if(!shortFlight){const aim=onScreen(Math.min(1,(shown+f.points*.5)/flow.capacity));f.tx=aim.x;f.ty=aim.y;}
     // The fireball's flight (FLOW_FLIGHT): out of sight and fast across the middle of the screen.
     const flight=shortFlight?{pull:p*(.55+.45*p),rate:.55+.9*p}:flowFlightPull(p);
     const pull=flight.pull,dx=f.tx-f.x,dy=f.ty-f.y;
     const distance=Math.max(1,Math.hypot(dx,dy)),nx=-dy/distance,ny=dx/distance;
     const bend=shortFlight?0:Math.min(36,distance*.055)*(f.id%2?1:-1);
     const curl=Math.sin(p*Math.PI)*(1-p)*bend;
     const x=f.x+dx*pull+nx*curl,y=f.y+dy*pull+ny*curl;
     const tangent=(Math.PI*Math.cos(p*Math.PI)*(1-p)-Math.sin(p*Math.PI))*bend;
     const angle=Math.atan2(dy*flight.rate+ny*tangent,dx*flight.rate+nx*tangent)*180/Math.PI;
     // A fireball: its white-hot core and trail of flame, sparks and smoke. It forms on the score as the score melts,
     // leaves in sight, is not drawn across most of the screen, and reappears just before it hits the meter.
     if(!reduceMotion()&&step>0){const power=Math.min(1,f.energy/FULL_FLIGHT);
      if(p<=0)fx.fireball(x,y,x,y,power*(.3+.7*Math.min(1,meltAge/Math.max(.01,flightStart))),step);
      else if(p<1&&flowFlightVisible(p))fx.fireball(x,y,f.fx??x,f.fy??y,power,step);}
     f.fx=x;f.fy=y;
     f.melt?.style.setProperty('--melt-angle',`${angle}deg`);
     f.melt?.style.setProperty('--melt-pull-x',`${x-f.x}px`);
     f.melt?.style.setProperty('--melt-pull-y',`${y-f.y}px`);
     f.melt?.style.setProperty('--melt-heat',String(Math.sin(Math.min(1,meltAge/(MELT_TIME+.08))*Math.PI)));
     // Melt the entire inscription together, pulling its outer letters into
     // one stream rather than sending individual beads across the screen.
     const q=Math.max(0,Math.min(1,meltAge/MELT_TIME)),gather=q*q*(3-2*q),stretch=Math.sin(q*Math.PI);
     f.letters?.forEach(letter=>{
      letter.node.style.transform=`translate(-50%,-50%) translate(${x-f.x-letter.x*gather}px,${y-f.y-letter.y*gather}px) rotate(${angle}deg) scale(${1-.94*q+2.1*stretch},${1-.97*q}) rotate(${-angle}deg)`;
      letter.node.style.opacity=String(1-q*q*q);
      const heat=Math.min(1,meltAge/.07);letter.node.style.color=`rgb(255,${Math.round(174+81*heat)},${Math.round(55+165*heat)})`;
      letter.node.style.textShadow=`0 0 ${3+heat*7}px #fff0a0,0 0 ${8+heat*14}px #ff9800`;
      letter.node.style.filter=`blur(${q*q*1.2}px)`;
     });
     if(meltAge>=MELT_TIME+.08){f.melt?.remove();f.melt=undefined;f.letters=undefined;}
     const merge=Math.max(0,(p-.76)/.24),birth=Math.max(0,Math.min(1,(meltAge-.045)/.13));
     const speed=Math.sin(p*Math.PI),tail=46+220*Math.pow(speed,.65),width=12-5*p;
     f.node.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${angle}deg) scale(${(.2+.8*birth)*(1-.88*merge)})`;
     f.node.style.opacity=String(birth*(1-.45*merge));
     const ripple=Math.sin(meltAge*24+f.id)*2*speed;
     f.body!.setAttribute('d',`M30 0 C19 ${-width} 1 ${-width-3} -18 ${-width+1} C${-tail*.48} ${-6+ripple} ${-tail*.8} -2 ${-tail} 0 C${-tail*.75} 3 ${-tail*.4} ${8+ripple} -18 ${width} C3 ${width+2} 23 ${width} 30 0Z`);
     f.shine!.setAttribute('d',`M${-tail*.64} 0 Q-20 ${-4+ripple} 22 -1`);
     f.shine!.setAttribute('opacity',String(.4+.6*speed));
     f.drops!.forEach((drop,j)=>{
      const lane=(j%2?1:-1)*(14+j*2),back=23+j*27+(shortFlight?0:Math.sin(meltAge*18+j)*7);
      drop.setAttribute('d',`M${-back-12-18*speed} ${lane+ripple} Q${-back} ${lane} ${-back+10} ${lane*.7}`);
      drop.setAttribute('stroke-width',String(j%2?1:2));drop.setAttribute('opacity',String(speed*(1-.13*j)*(1-merge)));
     });
    }


   }
   const pending=queue.reduce((n,f)=>n+(f.timing.absorbed?0:f.points),0),target=Math.max(0,flow.points-pending);
   const draining=drain.active;
   if(drain.update(step,reduceMotion()))options.onSpend?.();
   if(draining){const p=drain.progress;shown=drainTo+(drainFrom-drainTo)*(1-p*p*(3-2*p));}
   else if(reduceMotion()){shown=target;fillSpeed=0;}
   // The points pour in: the liquid surges up to its new level, overshoots a little and settles (a spring, about
   // 0.7 s), rather than snapping there (user, Oct 2026: "make the flowmeter animate the hit it takes from the newly
   // absorbed points filling the meter").
   else if(step>0){fillSpeed+=(FILL_SPRING.stiffness*(target-shown)-FILL_SPRING.damping*fillSpeed)*step;shown+=fillSpeed*step;
    if(Math.abs(shown-target)<.05&&Math.abs(fillSpeed)<.5){shown=target;fillSpeed=0;}}
   root.dataset.draining=String(drain.active);
   root.style.setProperty('--flow-drain-progress',String(drain.progress));
   root.style.setProperty('--flow-drain-glow',String(drain.active&&!reduceMotion()?Math.sin(drain.progress*Math.PI):0));
   // The hit, in the gauge: it stays still (user, Oct 2026: "when points hit the flowmeter theyre causing the whole
   // screen to jolt. please remove that"); the lit bar flares and the new points' segments flash (below). On the frame
   // clock: pause freezes it.
   const hitTime=impactAge,hit=reduceMotion()?0:impactStrength;
   impact=hit*Math.pow(1-hitTime,2);
   root.style.setProperty('--flow-hit-flash',String(hit*Math.max(0,1-hitTime/.19)));
   root.dataset.impact=String(hit>0&&hitTime<.85);
   impactEffects.setAttribute('opacity',String(hitTime<.85?hit:0));
   const ringTravel=1-Math.pow(1-Math.min(1,hitTime/.7),3);
   shockRing.setAttribute('rx',String(57+ringTravel*(45+hit*20)));shockRing.setAttribute('ry',String(74+ringTravel*(58+hit*26)));
   shockRing.setAttribute('opacity',String(Math.pow(Math.max(0,1-hitTime/.7),1.7)));
   shockRing.setAttribute('stroke-width',String(1+5*(1-ringTravel)));
   const echoTime=Math.max(0,(hitTime-.07)/.72);
   shockEcho.setAttribute('rx',String(52+(1-Math.pow(1-Math.min(1,echoTime),2))*52));shockEcho.setAttribute('ry',String(68+(1-Math.pow(1-Math.min(1,echoTime),2))*66));
   shockEcho.setAttribute('opacity',String(hitTime>.07?Math.pow(Math.max(0,1-echoTime),2)*.75:0));
   impactFlash.setAttribute('opacity',String(Math.max(0,1-hitTime/.12)*.7));
   impactSparks.setAttribute('transform',`translate(110 440) scale(${1+ringTravel*.75}) translate(-110 -440)`);
   impactSparks.setAttribute('opacity',String(Math.pow(Math.max(0,1-hitTime/.45),2)));
   absorption.setAttribute('rx',String(45+ringTravel*30));absorption.setAttribute('ry',String(52+ringTravel*42));absorption.setAttribute('opacity',String(impact*.8));
   root.style.setProperty('--flow-impact',String(impact));
   const ratio=Math.max(0,Math.min(1,shown/flow.capacity)),ready=flow.ready&&!drain.active,zone=flow.zone;
   root.dataset.ready=String(ready);root.dataset.points=String(Math.round(flow.points));
   if(fullCue.step(ready,!paused))options.onFull?.();
   root.style.setProperty('--flow-energy',String(.15+.85*ratio));
   if(zone.id!==zoneShown){
    const up=zoneShown!==undefined&&FLOW_ZONES.findIndex(z=>z.id===zone.id)>FLOW_ZONES.findIndex(z=>z.id===zoneShown);
    zoneShown=zone.id;root.dataset.zone=zone.id;liquidStops.forEach((stop,i)=>stop.setAttribute('stop-color',ZONE_LIQUID[zone.id][i]??ZONE_LIQUID[zone.id][0]));
    announcement.textContent=`Flow ${up?'up to':'down to'} ${zone.label.toLowerCase()}. ${zone.perk.toLowerCase()}.`;
   }
   const caption=drain.active?'SUPER AIR':zone.label,perk=drain.active?'SPENDING A ZONE':zone.perk;
   if(caption!==captionShown){captionShown=caption;value.textContent=caption;}
   if(perk!==hintShown){hintShown=perk;hint.textContent=perk;}
   const aria=`${zone.label}, ${Math.round(flow.ratio*100)} percent${flow.ready?'. Next air is a Super Air':''}`;
   if(aria!==ariaShown){ariaShown=aria;root.setAttribute('aria-valuemax',String(flow.capacity));root.setAttribute('aria-valuenow',String(Math.round(flow.points)));root.setAttribute('aria-valuetext',aria);}
   // While the points pour in the bar ticks up a whole segment at a time, arcade style (its dashes: 2.9 lit, 0.8 gap).
   const filling=hit>0&&hitTime<HIT_BURST.tick,level=filling?Math.round(ratio*100/GAUGE_SEGMENT)*GAUGE_SEGMENT:ratio*100;
   const reach=`${level.toFixed(1)} 200`;if(reach!==gaugeShown){gaugeShown=reach;gaugeReach.setAttribute('stroke-dasharray',reach);}
   const y=820-730*ratio,ripple=reduceMotion()?0:(4+impact*12)*Math.sin(time*(3.2+impact*4));
   const wave=`M49 ${y} Q78 ${y+ripple} 110 ${y} T171 ${y}`;
   fluid.setAttribute('d',wave+' V812 H49Z');foam.setAttribute('d',wave);
   back.setAttribute('d',`M49 ${y+4} Q81 ${y-ripple*2} 110 ${y+3} T171 ${y+4} V812H49Z`);
   fx.update(step);
  },
  dispose(){clear();fx.dispose();root.remove();flights.remove();document.body.classList.remove('flowmeter-visible');},
 };
}
