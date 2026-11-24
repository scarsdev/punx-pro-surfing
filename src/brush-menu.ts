import './brush-menu.css';

/* The settings screens' look (the pause menu, the SFX mixer, Audio settings; the user, Oct 28 2026: "use this design for
 * all of our settings and sfx and even the pause menu"): a big brush-painted page title, a row of tabs, a column of
 * brushed charcoal plates (a label on the left; on the right a value over its segment bar or slider), the focused plate a
 * ragged blue one with ‹ › arrows; a strip describing the focused option and the page's picture on the right; Reset /
 * Back keycaps bottom right; the live scene dimmed behind. One controller for the pad, the keyboard and the mouse.
 * The brushed edges, rules, flecks and pictures are drawn here (seeded, the same every load); type is Caveat Bold for the
 * titles and Montserrat for the rest (both OFL, public/fonts/brush, tools/fonts/subset-brush-fonts.py). */

import {choiceIndex,stepChoice,stepRange,type BmOption,type BmValue} from './brush-menu-steps';
import {haptics} from './pad-haptics';
export {choiceIndex,stepChoice,stepRange,type BmOption,type BmValue};
type Text=string|(()=>string);
/** A pad button the controller diagram can point at. */
export type PadButton='l1'|'l2'|'r1'|'r2'|'ls'|'rs'|'r3'|'dpad'|'cross'|'circle'|'square'|'triangle'|'options'|'l2r2';
interface RowBase {id?:string;label:Text;/** small line under the label */sub?:Text;help?:Text;hidden?:()=>boolean;disabled?:()=>boolean;
 /** the controller diagram's callout this row explains */pad?:PadButton;
 /** a second action on the focused row (△ / P), e.g. preview a sound */alt?:{label:string;run:()=>void}}
/** A plate that does something when pressed: `mark` › opens a page here, ↗ leaves the screen. */
export interface BmActionRow extends RowBase {kind:'action';value?:Text;mark?:'›'|'↗'|'';run:()=>void}
/** A value stepped with ‹ ›: a segment bar (one segment a choice) or a slider. */
export interface BmChoiceRow extends RowBase {kind:'choice';options:readonly BmOption[]|(()=>readonly BmOption[]);get:()=>BmValue;set:(v:BmValue)=>void;
 /** Reset To Default's value; rows without one keep theirs */def?:BmValue;bar?:'segments'|'slider'}
export interface BmRangeRow extends RowBase {kind:'range';min:number;max:number;step:number;get:()=>number;set:(v:number)=>void;def?:number;format?:(v:number)=>string}
/** A text field on a plate (search). */
export interface BmInputRow extends RowBase {kind:'input';placeholder?:string;get:()=>string;set:(v:string)=>void}
export interface BmSectionRow {kind:'section';id?:string;label:Text;hidden?:()=>boolean}
export interface BmNoteRow {kind:'note';id?:string;text:Text;hidden?:()=>boolean}
/** A button the screen (or another module) built itself, kept as it is: the kit focuses and presses it. */
export interface BmElementRow {kind:'element';id?:string;el:HTMLElement;help?:Text;hidden?:()=>boolean}
export type BmRow=BmActionRow|BmChoiceRow|BmRangeRow|BmInputRow|BmSectionRow|BmNoteRow|BmElementRow;

export interface BmVisualHandle {update(row:BmRow|undefined):void;dispose?():void}
export type BmVisual=(host:HTMLElement)=>BmVisualHandle;
export interface BmTab {id:string;label:string;rows:BmRow[]|(()=>BmRow[]);visual?:BmVisual;
 /** The help strip under the picture (bottom) or, with no picture, at the top right */helpAt?:'top'|'bottom';
 /** The list's element: a labelled nav where another module appends its own buttons (they are adopted as plates) */nav?:string;
 /** What the help strip says when the focused row has nothing to say */intro?:Text}
/** Pad: ✕ 0, ○ 1, □ 2, △ 3, L1 4, R1 5, Options 9. */
export type PadKey='square'|'triangle'|'options';
export interface BmFootButton {id:string;label:Text;key:string;keyLabel:string;pad?:PadKey;run:()=>void;hidden?:()=>boolean;disabled?:()=>boolean}
export interface BmPage {id:string;title:string;subtitle?:Text;tabs:BmTab[];/** the Back keycap's word */back?:string;className?:string;
 /** keycaps before Reset / Back (Save, Preview…) */foot?:BmFootButton[];/** Reset To Default (default: on when the tab has a row with `def`) */reset?:boolean}
export interface BmOptions {pages:BmPage[];back:(page:string)=>void;changed?:(row:BmRow)=>void}

const FOCUSABLE=new Set(['action','choice','range','input','element']);
const text=(t:Text|undefined)=>typeof t==='function'?t():t??'';
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const optionsOf=(row:BmChoiceRow)=>typeof row.options==='function'?row.options():row.options;
/* ---------- Brush art: seeded shapes as SVG data URIs on :root, and the title's dry-brush filter ---------- */
const rand=(seed:number)=>{let s=seed>>>0;return ()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;};
const uri=(w:number,h:number,body:string,fit='none')=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="${fit}">${body}</svg>`)}")`;
const f1=(n:number)=>n.toFixed(1);
/** A plate's brushed left end, solid from the ragged edge to the right (w wide, 100 tall); splats are paint flicked off it. */
function plateEnd(seed:number,w:number,amp:number,steps:number,splats=0,fill='#000'){
 const r=rand(seed),pts=[`${w},0`];
 for(let i=0;i<=steps;i++){let x=amp*(.18+r()*.62);if(r()<.2)x+=amp*.35*r();pts.push(`${f1(x)},${f1(i/steps*100)}`);}
 pts.push(`${w},100`);let dots='';
 for(let i=0;i<splats;i++){const y=4+r()*92,x=r()*amp*.55,rx=.6+r()*1.8;dots+=`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx*(1.6+r()*2.2))}"/>`;}
 return `<g fill="${fill}"><polygon points="${pts.join(' ')}"/>${dots}</g>`;
}
const mirror=(w:number,body:string)=>`<g transform="translate(${w} 0) scale(-1 1)">${body}</g>`;
/** The white paint dragged down the focused plate's left end. */
function paintStroke(seed:number){
 const r=rand(seed),left:string[]=[],right:string[]=[];
 for(let i=0;i<=26;i++){const y=f1(i/26*100);left.push(`${f1(1+r()*5)},${y}`);right.unshift(`${f1(9+r()*9+(r()<.15?6:0))},${y}`);}
 let bristles='';for(let i=0;i<5;i++){const x=8+r()*10,y=r()*80;bristles+=`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(.6+r())}" height="${f1(8+r()*20)}"/>`;}
 return `<g fill="#fff"><polygon points="${[...left,...right].join(' ')}"/>${bristles}</g>`;
}
/** The white brush rule under a section header: loaded at the left, dragging thinner and dry to the right. */
function brushRule(seed:number,fill='#fff'){
 const r=rand(seed),top:string[]=[],bottom:string[]=[],N=90;
 for(let i=0;i<=N;i++){const x=i/N*1000,load=Math.min(1,x/26)*(1-.45*x/1000)*(x>960?(1000-x)/40:1),t=3+load*13;
  top.push(`${f1(x)},${f1(15-t*(.55+r()*.12)+Math.sin(x/140)*1.2)}`);bottom.unshift(`${f1(x)},${f1(15+t*(.45+r()*.12)+Math.sin(x/140)*1.2)}`);}
 let dry='';for(let i=0;i<6;i++){const y=9+r()*12,x=760+r()*160;dry+=`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(60+r()*140)}" height="${f1(.5+r()*.9)}" fill="#000" opacity="1"/>`;}
 return `<defs><mask id="m"><rect width="1000" height="30" fill="#fff"/>${dry}</mask></defs><polygon mask="url(#m)" fill="${fill}" points="${[...top,...bottom].join(' ')}"/>`;
}
/** The active tab's blue brush underline. */
function swoosh(seed:number,fill:string){
 const r=rand(seed),top:string[]=[],bottom:string[]=[],N=40;
 for(let i=0;i<=N;i++){const x=i/N*200,load=Math.sin(Math.PI*Math.min(1,(x+8)/212))**.6,t=1+load*8,y=14-x*.035;
  top.push(`${f1(x)},${f1(y-t*(.5+r()*.15))}`);bottom.unshift(`${f1(x)},${f1(y+t*(.5+r()*.15))}`);}
 return `<polygon fill="${fill}" points="${[...top,...bottom].join(' ')}"/>`;
}
/** Paint flecks around the page title. */
function flecks(seed:number){
 const r=rand(seed);let out='';
 for(let i=0;i<46;i++){const side=r()<.55,x=side?r()*70:250+r()*150,y=side?r()*200:r()*200,rx=.5+r()*(r()<.15?3.2:1.6);
  out+=`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx*(.6+r()*.9))}" transform="rotate(${Math.round(r()*180)} ${f1(x)} ${f1(y)})"/>`;}
 return `<g fill="#fff">${out}</g>`;
}
let artInstalled=false;
/** Puts the brush shapes on :root (CSS custom properties) and the dry-brush filter in the document, once. */
export function installBrushArt(){
 if(artInstalled||typeof document==='undefined')return;artInstalled=true;
 const css=`:root{--bm-end-l:${uri(16,100,plateEnd(7,16,7,22))};--bm-end-r:${uri(16,100,mirror(16,plateEnd(19,16,7,22)))};`+
  `--bm-focus-l:${uri(30,100,plateEnd(31,30,16,26,9))};--bm-focus-r:${uri(30,100,mirror(30,plateEnd(43,30,18,24,12)))};`+
  `--bm-paint-l:${uri(28,100,paintStroke(5))};--bm-rule:${uri(1000,30,brushRule(11))};--bm-rule-blue:${uri(1000,30,brushRule(13,'#1f86ff'))};`+
  `--bm-swoosh:${uri(200,24,swoosh(3,'#1f86ff'))};--bm-flecks:${uri(400,200,flecks(23),'xMidYMid meet')}}`;
 const style=document.createElement('style');style.id='bm-art';style.textContent=css;document.head.append(style);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('aria-hidden','true');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.style.position='absolute';
 // Dry brush: thin horizontal streaks knocked out of the paint, its edges roughened a touch.
 svg.innerHTML='<defs><filter id="bm-dry" x="-6%" y="-20%" width="112%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.009 0.34" numOctaves="2" seed="4" result="streak"/><feColorMatrix in="streak" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -19 13.1" result="holes"/><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" result="d"/><feComposite in="d" in2="holes" operator="in"/></filter></defs>';
 document.body.append(svg);
}

/* ---------- Keycaps: keyboard keys, or the pad's buttons once a pad is in use ---------- */
const PAD_GLYPH:Record<string,string>={cross:'✕',circle:'○',square:'□',triangle:'△',l1:'L1',r1:'R1',options:'≡'};
export function keycap(key:string,pad?:string){
 return `<span class="bm-key" aria-hidden="true"><kbd class="bm-kbd">${esc(key)}</kbd>${pad?`<kbd class="bm-pad bm-pad-${pad}">${PAD_GLYPH[pad]??esc(pad)}</kbd>`:''}</span>`;
}

/* ---------- Pad reading: d-pad / left stick with repeat, and edge presses ---------- */
export interface BmPadIntent {dx:number;dy:number;confirm:boolean;back:boolean;tab:number;square:boolean;triangle:boolean;options:boolean}
interface MenuPad {axes:readonly number[];buttons:readonly {pressed:boolean;value?:number}[]}
export function createBrushPad(){
 let armed=false,held=new Set<number>(),dir='',repeatAt=0;
 const none:BmPadIntent={dx:0,dy:0,confirm:false,back:false,tab:0,square:false,triangle:false,options:false};
 return {reset(){armed=false;held=new Set();dir='';repeatAt=0;},read(pad:MenuPad|undefined,now:number):BmPadIntent{
  if(!pad){armed=false;dir='';return none;}
  const down=(i:number)=>!!pad.buttons[i]?.pressed,edges=[0,1,2,3,4,5,9].filter(down);
  // Buttons still held from whatever opened the menu don't count until they are let go.
  if(!armed){if(!edges.length)armed=true;held=new Set(edges);return none;}
  const press=(i:number)=>down(i)&&!held.has(i);
  const x=Number(down(15))-Number(down(14))||(Math.abs(pad.axes[0]??0)>.55?Math.sign(pad.axes[0]):0);
  const y=Number(down(13))-Number(down(12))||(Math.abs(pad.axes[1]??0)>.55?Math.sign(pad.axes[1]):0);
  const d=x?`x${x}`:y?`y${y}`:'';let dx=0,dy=0;
  if(d&&(d!==dir||now>=repeatAt)){dx=x;dy=x?0:y;repeatAt=now+(d===dir?110:340);}
  const out={dx,dy,confirm:press(0),back:press(1),square:press(2),triangle:press(3),tab:press(5)?1:press(4)?-1:0,options:press(9)};
  // (A light tick on the pad for a move, a firmer one to confirm: pad-haptics.ts.)
  haptics.menu(out);
  dir=d;held=new Set(edges);return out;
 }};
}

/* ---------- Pictures for the right side ---------- */
/** A ring of equaliser bars with the focused value in brush numerals (Audio, the SFX mixer). */
export function ringVisual(value:(row:BmRow|undefined)=>{level:number;label:string}|undefined):BmVisual{
 return host=>{
  const N=150,r=rand(77),bars=Array.from({length:N},()=>.35+r()*.65);
  const ring=document.createElement('div');ring.className='bm-ring';
  ring.innerHTML=`<svg viewBox="0 0 500 500" aria-hidden="true"><defs><radialGradient id="bm-ring-g" gradientUnits="userSpaceOnUse" cx="250" cy="250" r="250"><stop offset=".5" stop-color="#2a8dff"/><stop offset=".62" stop-color="#3fd0ff"/><stop offset=".74" stop-color="#b7f04a"/><stop offset=".86" stop-color="#ffd52e"/><stop offset="1" stop-color="#ff8a1c"/></radialGradient></defs><g class="bm-ring-bars" stroke="url(#bm-ring-g)" stroke-width="3.2" stroke-linecap="round"></g></svg><b class="bm-ring-value"></b>`;
  const g=ring.querySelector('g')!,label=ring.querySelector('b')!;host.append(ring);
  const lines=bars.map((_,i)=>{const l=document.createElementNS('http://www.w3.org/2000/svg','line');const a=i/N*Math.PI*2;l.dataset.a=String(a);g.append(l);return l;});
  let shown=-1;
  return {update(row){const v=value(row);ring.hidden=!v;if(!v)return;label.textContent=v.label;if(Math.abs(v.level-shown)<1e-4)return;shown=v.level;
   const reach=.25+.75*v.level;lines.forEach((l,i)=>{const a=Number(l.dataset.a),len=8+bars[i]*92*reach,c=Math.cos(a),s=Math.sin(a);l.setAttribute('x1',f1(250+c*150));l.setAttribute('y1',f1(250+s*150));l.setAttribute('x2',f1(250+c*(158+len)));l.setAttribute('y2',f1(250+s*(158+len)));});}};
 };
}
/** Where each pad button sits on the diagram (viewBox 1000 × 600), and which side its callout goes. */
const PAD_SPOTS:Record<PadButton,{x:number;y:number;side:'l'|'r'}>={ // (in the drawing's own 1000-wide frame)
 l2:{x:318,y:118,side:'l'},l1:{x:322,y:150,side:'l'},dpad:{x:322,y:262,side:'l'},ls:{x:410,y:348,side:'l'},
 r2:{x:682,y:118,side:'r'},r1:{x:678,y:150,side:'r'},triangle:{x:678,y:218,side:'r'},circle:{x:718,y:258,side:'r'},cross:{x:678,y:298,side:'r'},square:{x:638,y:258,side:'r'},
 rs:{x:590,y:348,side:'r'},r3:{x:590,y:348,side:'r'},options:{x:602,y:208,side:'r'},l2r2:{x:500,y:110,side:'l'}};
/** An original line drawing of a dual-stick pad with a callout to each button's action (the pause menu's CONTROLS). */
export function padVisual(callouts:()=>{pad:PadButton;text:string}[],caption?:()=>string):BmVisual{
 return host=>{
  const wrap=document.createElement('div');wrap.className='bm-padmap';host.append(wrap);let last='';
  const body='M362 168C410 150 590 150 638 168L676 184C742 210 790 330 796 420C801 492 742 520 704 476C676 444 650 404 612 404H388C350 404 324 444 296 476C258 520 199 492 204 420C210 330 258 210 324 184Z';
  const draw=()=>{
   const list=callouts();const key=JSON.stringify(list)+(caption?.()??'');if(key===last)return;last=key;
   const sides={l:list.filter(c=>PAD_SPOTS[c.pad].side==='l'),r:list.filter(c=>PAD_SPOTS[c.pad].side==='r')};
   let lines='',labels='';
   for(const side of ['l','r'] as const){const items=sides[side].sort((a,b)=>PAD_SPOTS[a.pad].y-PAD_SPOTS[b.pad].y),n=items.length;
    items.forEach((c,i)=>{const s={...PAD_SPOTS[c.pad],x:PAD_SPOTS[c.pad].x+100},y=n<2?s.y:40+i*(520/(n-1)),x=side==='l'?300:900,elbow=side==='l'?335:865;
     lines+=`<polyline data-callout="${c.pad}" points="${x},${f1(y)} ${elbow},${f1(y)} ${s.x},${s.y}"/><circle data-callout="${c.pad}" cx="${s.x}" cy="${s.y}" r="5"/>`;
     labels+=`<span class="bm-callout bm-callout-${side}" data-callout="${c.pad}" style="top:${f1(y/6)}%">${esc(c.text)}</span>`;});}
   wrap.innerHTML=`<svg viewBox="0 0 1200 600" aria-hidden="true"><g class="bm-pad-body" transform="translate(100 0)"><path d="${body}"/><rect x="286" y="104" width="70" height="26" rx="12"/><rect x="644" y="104" width="70" height="26" rx="12"/><rect x="292" y="140" width="62" height="18" rx="8"/><rect x="646" y="140" width="62" height="18" rx="8"/><rect x="430" y="186" width="140" height="84" rx="14"/><circle cx="410" cy="348" r="40"/><circle cx="410" cy="348" r="24"/><circle cx="590" cy="348" r="40"/><circle cx="590" cy="348" r="24"/><path d="M310 230h24v20h20v24h-20v20h-24v-20h-20v-24h20z"/><circle cx="678" cy="218" r="17"/><circle cx="718" cy="258" r="17"/><circle cx="678" cy="298" r="17"/><circle cx="638" cy="258" r="17"/><path d="M670 224l8-13 8 13z"/><circle cx="718" cy="258" r="7"/><path d="M672 292l12 12M684 292l-12 12"/><rect x="632" y="252" width="12" height="12"/><rect x="396" y="204" width="20" height="9" rx="4"/><rect x="592" y="204" width="20" height="9" rx="4"/></g><g class="bm-pad-lines">${lines}</g></svg>${labels}${caption?`<p class="bm-pad-caption">${esc(caption())}</p>`:''}`;
  };
  draw();
  return {update(row){draw();const pad=row&&'pad' in row?row.pad:undefined;wrap.querySelectorAll<Element>('[data-callout]').forEach(el=>el.classList.toggle('on',!!pad&&el.getAttribute('data-callout')===pad));}};
 };
}

/* ---------- The screen ---------- */
interface Entry {row:BmRow;el:HTMLElement}
interface PageState {spec:BmPage;el:HTMLElement;tab:number;lists:HTMLElement[];entries:Entry[][];visuals:(BmVisualHandle|undefined)[];focus:number[];built:boolean[]}
/** Builds every page into `host` (shown one at a time) and runs them: focus, values, tabs, reset, back. */
export function createBrushMenu(host:HTMLElement,o:BmOptions){
 installBrushArt();
 host.classList.add('bm');
 const pages=new Map<string,PageState>(),rowEls=new WeakMap<BmRow,HTMLElement>();let current:PageState|undefined,input:'keys'|'pad'='keys',enterTimer=0;
 const setInput=(next:'keys'|'pad')=>{if(input!==next){input=next;host.dataset.input=next;}};host.dataset.input=input;
 for(const spec of o.pages){
  const el=document.createElement('section');el.className=`bm-page ${spec.className??''}`;el.dataset.page=spec.id;el.hidden=true;
  const tabs=spec.tabs.length>1?`<div class="bm-tabs" role="tablist">${keycap('Q','l1').replace('bm-key"','bm-key" data-tab-step="-1"')}${spec.tabs.map((t,i)=>`<button type="button" role="tab" class="bm-tab" data-tab="${i}">${esc(t.label)}</button>`).join('')}${keycap('E','r1').replace('bm-key"','bm-key" data-tab-step="1"')}</div>`:'';
  el.innerHTML=`<div class="bm-head"><h1 class="bm-title"><span class="bm-title-ink">${esc(spec.title)}</span></h1><p class="bm-subtitle"></p>${tabs}</div><div class="bm-body"><div class="bm-column"><div class="bm-lists"></div><div class="bm-scroll" aria-hidden="true"><i></i></div></div><div class="bm-side"><p class="bm-help"></p><div class="bm-visual"></div><p class="bm-status" role="status" aria-live="polite"></p></div></div><div class="bm-foot">${(spec.foot??[]).map(f=>`<button type="button" class="bm-foot-btn" data-foot="${esc(f.id)}">${keycap(f.keyLabel,f.pad)}<span></span></button>`).join('')}<button type="button" class="bm-foot-btn" data-foot="reset">${keycap('⌫','triangle')}<span>Reset To Default</span></button><button type="button" class="bm-foot-btn" data-foot="back">${keycap('Esc','circle')}<span>${esc(spec.back??'Back')}</span></button></div>`;
  const listsHost=el.querySelector<HTMLElement>('.bm-lists')!;
  const lists=spec.tabs.map((t,i)=>{const l=document.createElement(t.nav?'nav':'div');l.className='bm-list';l.dataset.tab=String(i);if(t.nav)l.setAttribute('aria-label',t.nav);else l.setAttribute('role','list');l.hidden=true;listsHost.append(l);return l;});
  host.append(el);
  const state:PageState={spec,el,tab:0,lists,entries:spec.tabs.map(()=>[]),visuals:[],focus:spec.tabs.map(()=>-1),built:spec.tabs.map(()=>false)};pages.set(spec.id,state);
  // Buttons another module appends to a list become plates too (main.ts's SESSION / EDIT, the stats page's ratings).
  lists.forEach((list,i)=>new MutationObserver(()=>{if(state.built[i])adopt(state,i);if(current===state&&state.tab===i)paint();}).observe(list,{childList:true}));
  el.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b=>b.onclick=()=>{setTab(state,Number(b.dataset.tab));});
  el.querySelectorAll<HTMLElement>('[data-tab-step]').forEach(k=>k.onclick=()=>step(Number(k.dataset.tabStep)));
  el.querySelectorAll<HTMLButtonElement>('[data-foot]').forEach(b=>b.onclick=()=>foot(b.dataset.foot!));
  const scrollList=()=>{if(current===state)scrollbar();};lists.forEach(l=>l.addEventListener('scroll',scrollList,{passive:true}));
  el.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')setInput('keys');const row=(e.target as HTMLElement).closest<HTMLElement>('.bm-row');if(!row||!current||row.dataset.focus==='true')return;const i=visible().findIndex(x=>x.el===row);if(i>=0)focus(i,false);});
  el.addEventListener('click',e=>click(e));
  el.addEventListener('focusin',e=>{el.dataset.zone=el.querySelector('.bm-side')!.contains(e.target as Node)?'side':'list';});
  el.addEventListener('pointerdown',e=>drag(e));
 }
 function rowsOf(t:BmTab){return typeof t.rows==='function'?t.rows():t.rows;}
 /** Renders a tab's rows. A row object seen before keeps its element (so a search field keeps focus while the list
  * under it changes); buttons other modules appended stay after the rows. */
 function build(state:PageState,i:number){
  const list=state.lists[i],rows=rowsOf(state.spec.tabs[i]);
  const els=rows.map(row=>{let el=rowEls.get(row);if(!el){el=render(row);rowEls.set(row,el);}return el;}),keep=new Set<Element>(els);
  for(const child of Array.from(list.children) as HTMLElement[])if(!keep.has(child)&&child.dataset.bmOwn)child.remove();
  const anchor=Array.from(list.children).find(c=>!(c as HTMLElement).dataset.bmOwn)??null;
  els.forEach((el,k)=>{el.dataset.bmOwn='1';if(list.children[k]!==el)list.insertBefore(el,list.children[k]??anchor);});
  state.entries[i]=rows.map((row,k)=>({row,el:els[k]}));
  state.built[i]=true;adopt(state,i);
 }
 function adopt(state:PageState,i:number){
  const known=new Set(state.entries[i].map(e=>e.el));
  for(const child of Array.from(state.lists[i].children) as HTMLElement[])if(!known.has(child)&&child.matches('button,a')){
   child.classList.add('bm-row','bm-adopted');child.dataset.kind='element';
   // "SESSION · QUIVER, CONDITIONS & SHARED SWELL": the name on the plate, the rest as its help.
   if(!child.children.length&&child.textContent!.includes(' · ')){const [name,...rest]=child.textContent!.split(' · ');child.innerHTML=`<span class="bm-label">${esc(name)}</span><span class="bm-mark">${child.matches('a')?'↗':'›'}</span>`;child.dataset.help=rest.join(' · ');}
   state.entries[i].push({row:{kind:'element',el:child,help:()=>child.dataset.help??child.title??''},el:child});
  }
 }
 function render(row:BmRow):HTMLElement{
  if(row.kind==='section'){const h=document.createElement('h2');h.className='bm-section';if(row.id)h.id=row.id;return h;}
  if(row.kind==='note'){const p=document.createElement('p');p.className='bm-note';if(row.id)p.id=row.id;return p;}
  if(row.kind==='element'){row.el.classList.add('bm-row');row.el.dataset.kind='element';if(row.id)row.el.id=row.id;return row.el;}
  const el=document.createElement(row.kind==='input'?'label':'button');el.className='bm-row';el.dataset.kind=row.kind;if(row.id)el.id=row.id;
  if(el instanceof HTMLButtonElement)el.type='button';
  const head=`<span class="bm-label"><b></b><small></small></span>`;
  if(row.kind==='action')el.innerHTML=`${head}<span class="bm-ctl"><span class="bm-aval"></span><span class="bm-mark"></span></span>`;
  else if(row.kind==='input')el.innerHTML=`${head}<span class="bm-ctl"><input type="search" class="bm-input" placeholder="${esc(row.placeholder??'')}"></span>`;
  else el.innerHTML=`${head}<span class="bm-ctl">${row.alt?`<span class="bm-alt" data-alt>${esc(row.alt.label)}</span>`:''}<span class="bm-val"><i class="bm-arr" data-step="-1"></i><b></b><i class="bm-arr" data-step="1"></i></span>${row.kind==='range'||row.bar==='slider'?'<span class="bm-slider"><i class="bm-fill"></i><i class="bm-knob"></i></span>':'<span class="bm-bar"></span>'}</span>`;
  if(row.kind==='input'){const field=el.querySelector('input')!;field.oninput=()=>row.set(field.value);}
  return el;
 }
 function paintRow({row,el}:Entry){
  el.hidden=!!row.hidden?.();if(el.hidden)return;
  if(row.kind==='section'){el.textContent=text(row.label);return;}
  if(row.kind==='note'){el.textContent=text(row.text);return;}
  if(row.kind==='element')return;
  const label=text(row.label),sub=text(row.sub);el.querySelector('.bm-label b')!.textContent=label;el.querySelector('.bm-label small')!.textContent=sub;
  const disabled=!!row.disabled?.();el.toggleAttribute('aria-disabled',disabled);el.dataset.disabled=String(disabled);
  if(row.kind==='action'){const v=text(row.value);el.querySelector('.bm-aval')!.textContent=v;el.querySelector('.bm-mark')!.textContent=row.mark??'';el.setAttribute('aria-label',v?`${label}: ${v}`:label);return;}
  if(row.kind==='input'){const field=el.querySelector('input')!;if(document.activeElement!==field&&field.value!==row.get())field.value=row.get();field.setAttribute('aria-label',label);return;}
  let shown:string,frac:number;
  if(row.kind==='range'){const v=row.get();shown=row.format?row.format(v):String(v);frac=(v-row.min)/(row.max-row.min||1);}
  else{const opts=optionsOf(row),i=choiceIndex(opts,row.get());shown=opts[i]?.label??'—';frac=opts.length>1?Math.max(0,i)/(opts.length-1):1;
   const bar=el.querySelector<HTMLElement>('.bm-bar');if(bar){if(bar.childElementCount!==opts.length)bar.innerHTML=opts.map((_,k)=>`<i data-i="${k}"></i>`).join('');bar.querySelectorAll('i').forEach((s,k)=>s.classList.toggle('on',k===i));}}
  el.querySelector('.bm-val b')!.textContent=shown;el.style.setProperty('--p',String(Math.max(0,Math.min(1,frac))));
  const altEl=el.querySelector('[data-alt]');if(altEl&&row.alt)altEl.textContent=row.alt.label;
  el.setAttribute('aria-label',`${label}: ${shown}. Left or right to change.`);
 }
 function paint(){
  if(!current)return;const s=current,entries=s.entries[s.tab];entries.forEach(paintRow);
  if(s.spec.subtitle!==undefined){const sub=text(s.spec.subtitle),subEl=s.el.querySelector<HTMLElement>('.bm-subtitle')!;subEl.textContent=sub;subEl.hidden=!sub;}
  const tab=s.spec.tabs[s.tab],resettable=s.spec.reset??entries.some(e=>(e.row.kind==='choice'||e.row.kind==='range')&&e.row.def!==undefined&&!e.el.hidden);
  s.el.querySelector<HTMLElement>('[data-foot="reset"]')!.hidden=!resettable;
  for(const f of s.spec.foot??[]){const b=s.el.querySelector<HTMLButtonElement>(`[data-foot="${CSS.escape(f.id)}"]`)!;b.hidden=!!f.hidden?.();b.disabled=!!f.disabled?.();b.querySelector(':scope>span:last-child')!.textContent=text(f.label);}
  const row=focused();
  const alt=row&&'alt' in row.row&&row.row.alt;s.el.dataset.alt=alt?'true':'false';
  const help=text((row?.row as {help?:Text}|undefined)?.help)||text(tab.intro);const helpEl=s.el.querySelector<HTMLElement>('.bm-help')!;helpEl.textContent=help;helpEl.hidden=!help;
  s.el.dataset.helpAt=tab.helpAt??(tab.visual?'bottom':'top');
  s.visuals[s.tab]?.update(row?.row);
  scrollbar();
 }
 function visible(){if(!current)return [];return current.entries[current.tab].filter(e=>FOCUSABLE.has(e.row.kind)&&!e.el.hidden&&e.el.dataset.disabled!=='true'&&!(e.el as HTMLButtonElement).disabled);}
 function focused(){if(!current)return undefined;const all=current.entries[current.tab],i=current.focus[current.tab];return all.find(e=>e.el.dataset.focus==='true')??(i>=0?visible()[i]:undefined);}
 function focus(i:number,scroll=true){
  if(!current)return;const rows=visible();if(!rows.length){current.el.tabIndex=-1;current.el.focus({preventScroll:true});paint();return;}i=Math.max(0,Math.min(rows.length-1,i));current.focus[current.tab]=i;
  current.entries[current.tab].forEach(e=>{if(e.el.dataset.focus)delete e.el.dataset.focus;});
  const e=rows[i];e.el.dataset.focus='true';
  const target=e.row.kind==='input'?e.el.querySelector('input')!:e.el;if(document.activeElement!==target)target.focus({preventScroll:true});
  if(scroll)e.el.scrollIntoView({block:'nearest'});
  paint();
 }
 function focusEl(el:HTMLElement){const i=visible().findIndex(e=>e.el===el||e.row.id===el.id);if(i>=0)focus(i);}
 function setTab(state:PageState,i:number,focusId?:string){
  if(!state.built[i])build(state,i);
  state.tab=i;state.lists.forEach((l,k)=>l.hidden=k!==i);
  state.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b,k)=>{b.setAttribute('aria-selected',String(k===i));b.tabIndex=k===i?0:-1;});
  const vis=state.el.querySelector<HTMLElement>('.bm-visual')!,tab=state.spec.tabs[i];
  if(tab.visual&&!state.visuals[i]){const slot=document.createElement('div');slot.className='bm-visual-slot';slot.dataset.tab=String(i);vis.append(slot);state.visuals[i]=tab.visual(slot);}
  vis.querySelectorAll<HTMLElement>(':scope>.bm-visual-slot').forEach(n=>n.hidden=n.dataset.tab!==String(i));
  vis.hidden=!tab.visual;
  if(current!==state)return;
  state.entries[i].forEach(paintRow);
  const rows=visible(),want=focusId?rows.findIndex(e=>e.row.id===focusId||e.el.id===focusId):state.focus[i];
  focus(want>=0?want:0);
  state.lists[i].scrollTop=state.focus[i]<=0?0:state.lists[i].scrollTop;
 }
 function step(d:number){if(!current||current.spec.tabs.length<2)return;const n=current.spec.tabs.length;setTab(current,(current.tab+d+n)%n);}
 function change(dx:number,wrap=false){
  const e=focused();if(!e)return false;const row=e.row;
  if(row.kind==='choice'){const next=stepChoice(optionsOf(row),row.get(),dx,wrap);if(next!==row.get()){row.set(next);changed(row);}return true;}
  if(row.kind==='range'){const next=stepRange(row,row.get(),dx);if(next!==row.get()){row.set(next);changed(row);}return true;}
  if(row.kind==='element'){const range=e.el.querySelector<HTMLInputElement>('input[type=range]');if(range){range.value=String(Number(range.value)+dx*Number(range.step||1));range.dispatchEvent(new Event('input',{bubbles:true}));return true;}}
  return false;
 }
 function changed(row:BmRow){o.changed?.(row);paint();}
 function activate(){
  const e=focused();if(!e)return;const row=e.row;
  if(row.kind==='action'){if(!row.disabled?.())row.run();paint();}
  else if(row.kind==='element')e.el.click();
  else if(row.kind==='choice')change(1,true);
  else if(row.kind==='input')e.el.querySelector('input')!.focus();
 }
 function reset(){
  if(!current)return;let any=false;
  for(const {row,el} of current.entries[current.tab])if((row.kind==='choice'||row.kind==='range')&&row.def!==undefined&&!el.hidden&&row.get()!==row.def){(row.set as (v:BmValue)=>void)(row.def);o.changed?.(row);any=true;}
  if(any){paint();current.el.dataset.reset='true';setTimeout(()=>{if(current)delete current.el.dataset.reset;},420);}
 }
 function foot(id:string){
  if(!current)return;if(id==='back'){o.back(current.spec.id);return;}if(id==='reset'){reset();return;}
  const f=current.spec.foot?.find(f=>f.id===id);if(f&&!f.hidden?.()&&!f.disabled?.())f.run();paint();
 }
 function click(e:MouseEvent){
  const t=e.target as HTMLElement,row=t.closest<HTMLElement>('.bm-row');if(!row||!current)return;
  const entry=current.entries[current.tab].find(x=>x.el===row);if(!entry||entry.row.kind==='element'||entry.row.kind==='input')return;
  e.preventDefault();if(row.dataset.focus!=='true')focusEl(row);
  const stepEl=t.closest<HTMLElement>('[data-step]'),seg=t.closest<HTMLElement>('.bm-bar [data-i]'),alt=t.closest('[data-alt]');
  if(alt&&'alt' in entry.row&&entry.row.alt){entry.row.alt.run();paint();return;}
  if(stepEl){change(Number(stepEl.dataset.step));return;}
  if(seg&&entry.row.kind==='choice'){const v=optionsOf(entry.row)[Number(seg.dataset.i)]?.value;if(v!==undefined&&v!==entry.row.get()){entry.row.set(v);changed(entry.row);}return;}
  if(t.closest('.bm-slider'))return;
  activate();
 }
 function drag(e:PointerEvent){
  const track=(e.target as HTMLElement).closest<HTMLElement>('.bm-slider');if(!track||!current)return;
  const rowEl=track.closest<HTMLElement>('.bm-row')!,entry=current.entries[current.tab].find(x=>x.el===rowEl);if(!entry||(entry.row.kind!=='range'&&entry.row.kind!=='choice'))return;
  const row=entry.row;e.preventDefault();track.setPointerCapture(e.pointerId);
  const set=(x:number)=>{const b=track.getBoundingClientRect(),f=Math.max(0,Math.min(1,(x-b.left)/b.width));
   if(row.kind==='range'){const v=stepRange(row,row.min+f*(row.max-row.min),0);if(v!==row.get()){row.set(v);changed(row);}}
   else{const opts=optionsOf(row),v=opts[Math.round(f*(opts.length-1))]?.value;if(v!==undefined&&v!==row.get()){row.set(v);changed(row);}}};
  set(e.clientX);const move=(m:PointerEvent)=>set(m.clientX),up=()=>{track.removeEventListener('pointermove',move);track.removeEventListener('pointerup',up);track.removeEventListener('pointercancel',up);};
  track.addEventListener('pointermove',move);track.addEventListener('pointerup',up);track.addEventListener('pointercancel',up);
 }
 function scrollbar(){
  if(!current)return;const list=current.lists[current.tab],bar=current.el.querySelector<HTMLElement>('.bm-scroll')!,grip=bar.firstElementChild as HTMLElement;
  const over=list.scrollHeight-list.clientHeight;bar.hidden=over<=2;if(bar.hidden)return;
  const track=bar.clientHeight,h=Math.max(36,track*list.clientHeight/list.scrollHeight);grip.style.height=`${h}px`;grip.style.transform=`translateY(${(track-h)*list.scrollTop/over}px)`;
 }
 /* The side panel can hold controls of its own (Audio settings' event editor): ✕ / Enter on a row may send focus there;
  * ↑ ↓ then walk its controls, ← → step a slider, ○ / Esc come back to the list. */
 function sideFocusables(){if(!current)return [];return Array.from(current.el.querySelectorAll<HTMLElement>('.bm-side :is(button,a[href],input:not([type=hidden]),select,textarea,summary)')).filter(el=>!(el as HTMLButtonElement).disabled&&el.tabIndex>=0&&el.getClientRects().length>0);}
 function inSide(){const a=document.activeElement;return !!current&&!!a&&current.el.querySelector('.bm-side')!.contains(a);}
 function sideMove(dy:number){const items=sideFocusables();if(!items.length)return;const i=items.indexOf(document.activeElement as HTMLElement),next=items[Math.max(0,Math.min(items.length-1,i<0?0:i+dy))];next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});}
 function sideBack(){if(!current)return;focus(Math.max(0,current.focus[current.tab]));}
 function move(dy:number){const rows=visible();if(!rows.length||!current)return;const i=rows.findIndex(e=>e.el.dataset.focus==='true');focus(((i<0?0:i+dy)+rows.length)%rows.length);}
 const typing=(t:EventTarget|null)=>t instanceof HTMLElement&&t.matches('input:not([type=range]):not([type=checkbox]),textarea,select');
 return {
  get page(){return current?.spec.id;},get tab(){return current?current.spec.tabs[current.tab].id:undefined;},
  /** The page's root element (for screens that put their own parts in it). */
  el(page:string){return pages.get(page)!.el;},
  show(page:string,tab?:string,focusId?:string){
   const state=pages.get(page)!;if(current&&current!==state)current.el.hidden=true;current=state;state.el.hidden=false;
   const i=tab?Math.max(0,state.spec.tabs.findIndex(t=>t.id===tab)):state.tab;
   clearTimeout(enterTimer);state.el.dataset.enter='true';enterTimer=window.setTimeout(()=>delete state.el.dataset.enter,700);
   setTab(state,i,focusId);
  },
  hide(){if(current)current.el.hidden=true;current=undefined;},
  /** Values changed elsewhere: repaint the shown tab. */
  refresh(){paint();},
  /** Rebuild a tab's rows (when its list of rows changes). */
  rebuild(page:string,tab:string){const s=pages.get(page)!,i=s.spec.tabs.findIndex(t=>t.id===tab);if(i>=0&&s.built[i]){build(s,i);if(current===s&&s.tab===i){s.entries[i].forEach(paintRow);focus(Math.max(0,Math.min(s.focus[i],visible().length-1)),false);}}},
  focus(id:string){const rows=visible(),i=rows.findIndex(e=>e.row.id===id||e.el.id===id);if(i>=0)focus(i);},
  focusedRow(){return focused()?.row;},
  /** Send focus into the side panel's own controls (its first, or `selector`). */
  enterSide(selector?:string){const items=sideFocusables(),el=selector?items.find(x=>x.matches(selector)):items[0];el?.focus({preventScroll:true});el?.scrollIntoView({block:'nearest'});},
  /** Keyboard: true when the key was the menu's. */
  key(e:KeyboardEvent){
   if(!current)return false;setInput('keys');const inField=typing(e.target);
   if(inSide()){const t=e.target as HTMLElement;
    if((e.code==='ArrowUp'||e.code==='ArrowDown')&&!t.matches('select,input[type=number]')){sideMove(e.code==='ArrowDown'?1:-1);return true;}
    if(e.code==='Escape'&&!(inField&&(t as HTMLInputElement).value)){sideBack();return true;}
    if(e.code!=='Escape')return false;}
   switch(e.code){
    case 'ArrowUp':case 'ArrowDown':move(e.code==='ArrowDown'?1:-1);return true;
    case 'ArrowLeft':case 'ArrowRight':if(inField)return false;return change(e.code==='ArrowRight'?1:-1);
    case 'KeyQ':case 'KeyE':if(inField||e.metaKey||e.ctrlKey)return false;step(e.code==='KeyE'?1:-1);return true;
    case 'Backspace':case 'Delete':if(inField)return false;reset();return true;
    case 'Escape':if(inField&&(e.target as HTMLInputElement).value){(e.target as HTMLInputElement).value='';e.target!.dispatchEvent(new Event('input',{bubbles:true}));return true;}o.back(current.spec.id);return true;
    case 'Enter':case 'NumpadEnter':case 'Space':{if(inField)return false;if(e.code==='Space'&&(e.target as HTMLElement).matches?.('video'))return false;const t=e.target as HTMLElement;
     if(t.closest('.bm-foot,.bm-tabs,.bm-side'))return false;activate();return true;}
    case 'KeyP':{if(inField)return false;const f=focused()?.row;if(f&&'alt' in f&&f.alt){f.alt.run();paint();return true;}return false;}
   }
   for(const f of current.spec.foot??[])if(e.code===f.key&&!inField&&!f.hidden?.()&&!f.disabled?.()){f.run();paint();return true;}
   return false;
  },
  /** Pad: the intents from createBrushPad. */
  pad(intent:BmPadIntent){
   if(!current)return;const any=intent.dx||intent.dy||intent.confirm||intent.back||intent.tab||intent.square||intent.triangle||intent.options;if(!any)return;setInput('pad');
   if(inSide()&&!intent.tab){const a=document.activeElement as HTMLElement;
    if(intent.dy)sideMove(intent.dy);
    if(intent.dx&&a instanceof HTMLInputElement&&a.type==='range'){a.value=String(Number(a.value)+intent.dx*Number(a.step||1)*(a.max&&Number(a.max)-Number(a.min)>20?5:1));a.dispatchEvent(new Event('input',{bubbles:true}));}
    if(intent.confirm)a.click();
    if(intent.back){sideBack();return;}
    if(!intent.triangle&&!intent.square&&!intent.options)return;}
   if(intent.dy)move(intent.dy);if(intent.dx)change(intent.dx);if(intent.tab)step(intent.tab);
   if(intent.confirm)activate();
   const f=focused()?.row;
   if(intent.triangle){if(f&&'alt' in f&&f.alt){f.alt.run();paint();}else reset();}
   for(const b of current.spec.foot??[])if((b.pad==='square'&&intent.square||b.pad==='options'&&intent.options)&&!b.hidden?.()&&!b.disabled?.()){b.run();paint();}
   if(intent.back)o.back(current.spec.id);
  },
  setInput,
 };
}
export type BrushMenu=ReturnType<typeof createBrushMenu>;

/** Reads the first standard pad each frame while `active()` and feeds the menu (screens main.ts doesn't drive). */
export function autoPad(menu:BrushMenu,active:()=>boolean){
 const reader=createBrushPad();let raf=0;
 const tick=(now:number)=>{raf=0;if(!active()){reader.reset();return;}
  const pad=navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined;
  menu.pad(reader.read(pad,now));raf=requestAnimationFrame(tick);};
 return {start(){if(!raf){reader.reset();
  // A pad already plugged in shows its buttons on the keycaps from the start.
  if(navigator.getGamepads&&Array.from(navigator.getGamepads()).some(p=>p?.connected))menu.setInput('pad');raf=requestAnimationFrame(tick);}},stop(){cancelAnimationFrame(raf);raf=0;}};
}
