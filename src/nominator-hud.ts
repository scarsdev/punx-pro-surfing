import type {NominatorCall,NominatorRecord,NominatorSummary} from './nominator';
import {installBrushArt} from './brush-menu';
import {hintParts} from './objectives';
import {createSelectPadInput} from './player-select-input';
import {createConfiguredScreenMusic} from './screen-music';
import './nominator-hud.css';

export interface NominatorHudView {
 visible:boolean;round:number;survived:number;
 /** The session's calls (its last the finale). */of:number;
 /** Seconds left on the call, and what it started with. */clock:number;limit:number;
 /** Counting down (up and riding); a call open but not running waits for you to be on your feet. */running:boolean;
 /** The call open now; none between calls. */call?:NominatorCall;
}
export interface NominatorResultsActions {again:()=>void;freeSurf:()=>void;menu:()=>void}

const esc=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!));
/** Whole seconds down to 10, tenths under it. */
const clockText=(s:number)=>s>=10?String(Math.ceil(s)):Math.max(0,s).toFixed(1);
const two=(n:number)=>String(n).padStart(2,'0');
/** 'INDY 360' → 'Indy 360' for the plates, which set their own case. */
const plain=(s:string)=>s.toLowerCase().replace(/(^|[\s-])([a-z])/g,(_,a:string,b:string)=>a+b.toUpperCase());
/** The call's banner holds this long (s); ELIMINATED until the results. */
const CALL_SECONDS=2.8;

/** The pad's buttons drawn, not typed (a font's □ and △ come out as specks): a dark disc with the face's shape stroked
 * thick in its colour (the objectives HUD's colours), and the stick as a cap with a bold arrow turned to its direction. */
const FACE_COLOUR={cross:'#8fbcf0',circle:'#ff6b6b',square:'#f4a6dc',triangle:'#45e0a6'} as const;
const FACE_NAME={cross:'Cross',circle:'Circle',square:'Square',triangle:'Triangle'} as const;
const FACE_SHAPE={
 cross:'<path d="M10.6 10.6 21.4 21.4M21.4 10.6 10.6 21.4" stroke-linecap="round"/>',
 circle:'<circle cx="16" cy="16" r="6.4"/>',
 square:'<rect x="10.2" y="10.2" width="11.6" height="11.6" rx="1"/>',
 triangle:'<path d="M16 9.4 22.8 21.2H9.2Z" stroke-linejoin="round"/>',
} as const;
const DISC='<circle cx="16" cy="16" r="15" fill="#0e1013" stroke="rgba(255,255,255,.42)" stroke-width="1.4"/>';
const faceIcon=(face:keyof typeof FACE_SHAPE)=>`<svg viewBox="0 0 32 32" aria-hidden="true">${DISC}<g fill="none" stroke="${FACE_COLOUR[face]}" stroke-width="3.1">${FACE_SHAPE[face]}</g></svg>`;
/** The stick's directions, as the arrow's turn from straight up. */
const STICK_TURN:Record<string,number>={'↑':0,'↗':45,'→':90,'↘':135,'↓':180,'↙':225,'←':270,'↖':315};
const STICK_NAME:Record<string,string>={'↑':'up','↗':'up and forward','→':'forward','↘':'down and forward','↓':'down','↙':'down and back','←':'back','↖':'up and back'};
const stickIcon=(arrow:string)=>`<svg viewBox="0 0 32 32" aria-hidden="true">${DISC}<circle cx="16" cy="16" r="10" fill="#262a31" stroke="rgba(255,255,255,.22)" stroke-width="1"/>`
 +`<path transform="rotate(${STICK_TURN[arrow]} 16 16)" d="M16 23V9.4M10.6 14.6 16 9.2l5.4 5.4" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** How to do a call: one group per step ('✕ off the lip · ○ ↗ · L1 / R1 to spin'), the face buttons and the stick as
 * drawn icons, the shoulder buttons as pills, '+' and '/' as operators between them, the words after. */
function hintInto(el:HTMLElement,hint:string){
 const word=(text:string)=>{const s=document.createElement('span');s.textContent=text;if(text==='+'||text==='/')s.className='nom-op';return s;};
 el.replaceChildren(...hint.split(' · ').filter(Boolean).map(step=>{
  const group=document.createElement('span');group.className='nom-step';
  group.append(...hintParts(step).flatMap(p=>{
   if('text' in p)return p.text.split(/([←-↙])/).map(bit=>bit.trim()).filter(Boolean).flatMap(bit=>{
    if(!(bit in STICK_TURN))return [word(bit)];
    const stick=document.createElement('kbd');stick.className='stick';stick.innerHTML=stickIcon(bit);stick.setAttribute('aria-label',`stick ${STICK_NAME[bit]}`);return [stick];
   });
   const chip=document.createElement('kbd');chip.className=p.kind;
   if(p.face){chip.dataset.face=p.face;chip.innerHTML=faceIcon(p.face);chip.setAttribute('aria-label',FACE_NAME[p.face]);}else chip.textContent=p.glyph;
   return [chip];
  }));
  return group;
 }));
}

/** The Nominator on screen (nominator.ts), in the pause menu's brush kit (brush-menu.ts / .css), refined for play: a
 * charcoal plate at the top centre (the call number, the seconds, the calls survived) over the kit's segment bar, one
 * segment per second, with the call docked under it in brush-painted caps over the blue swoosh; the call painted on as
 * the voice says it, like a page title (flecks, dry brush), its buttons on the blue focus plate, and when it follows a
 * call just made (it comes at once) a SURVIVED tab with the seconds spared; ELIMINATED on a red plate over a world
 * drained of colour; and the results as a brush page (title, action plates, the
 * calls made as plates under a brush rule, the calls survived painted large). */
export function createNominatorHud(){
 installBrushArt();
 const root=document.createElement('section');root.id='nominator-hud';root.className='bm';root.hidden=true;root.setAttribute('aria-label','The Nominator');
 root.innerHTML=`<div class="nom-tab"><div class="nom-side"><span>Call</span><strong><b class="nom-round">00</b><small class="nom-of"></small></strong></div>`
  +`<div class="nom-time"><strong class="nom-clock">—</strong><span>Sec</span></div>`
  +`<div class="nom-side"><span>Survived</span><strong class="nom-alive">00</strong></div></div>`
  +`<div class="nom-segs" aria-hidden="true"></div><span class="nom-wait"></span>`
  +`<div class="nom-plate"><strong class="nom-call-name"></strong><span class="nom-call-hint"></span></div>`;
 const banner=document.createElement('div');banner.id='nominator-call';banner.className='bm';banner.setAttribute('role','status');banner.setAttribute('aria-live','assertive');
 banner.innerHTML='<div class="nc-stack"><p class="nc-kicker"><i class="nc-made"></i><b></b><em></em><span class="nc-kana"></span></p>'
  +'<h2 class="nc-title"><span class="nc-ink"></span></h2>'
  +'<div class="nc-foot"><span class="nc-hint"></span><span class="nc-clock"></span></div></div>';
 const out=document.createElement('div');out.id='nominator-out';out.setAttribute('aria-hidden','true');
 const results=document.createElement('section');results.id='nominator-results';results.className='bm';results.hidden=true;results.setAttribute('aria-label','Nominator results');
 document.body.append(out,root,banner,results);
 const $=<T extends HTMLElement>(el:HTMLElement,q:string)=>el.querySelector<T>(q)!;
 const roundEl=$(root,'.nom-round'),ofEl=$(root,'.nom-of'),clockEl=$(root,'.nom-clock'),segs=$(root,'.nom-segs'),plate=$(root,'.nom-plate'),waitEl=$(root,'.nom-wait'),nameEl=$(root,'.nom-call-name'),hintEl=$(root,'.nom-call-hint'),aliveEl=$(root,'.nom-alive');
 const bMade=$(banner,'.nc-made'),bIndex=$(banner,'.nc-kicker b'),bKicker=$(banner,'.nc-kicker em'),bKana=$(banner,'.nc-kana'),bTitle=$(banner,'.nc-ink'),bHint=$(banner,'.nc-hint'),bClock=$(banner,'.nc-clock');
 const shown:Record<string,string>={};let shownHidden=true,segFill:number[]=[],lastLimit=0,lastRound=0;
 let bannerAge=Infinity,bannerHold=CALL_SECONDS,bannerSticky=false,cleared:number|undefined;
 const pad=createSelectPadInput();let music:ReturnType<typeof createConfiguredScreenMusic>,buttons:HTMLButtonElement[]=[];
 function showBanner(tone:'call'|'complete'|'eliminated',index:string,kicker:string,kana:string,title:string,hint:string,clock:string,hold:number,sticky=false,made=''){
  bMade.innerHTML=made;bIndex.textContent=index;bKicker.textContent=kicker;bKana.textContent=kana;bTitle.textContent=title;bClock.innerHTML=clock;banner.dataset.tone=tone;
  if(tone==='call')hintInto(bHint,hint);else bHint.textContent=hint;
  // A long trick ('VARIAL SEXCHANGE') on a narrow screen: the painted title shrinks to fit the width.
  banner.style.setProperty('--fit','1');
  const room=innerWidth-banner.getBoundingClientRect().left-24,wide=bTitle.getBoundingClientRect().width;
  if(wide>room&&room>0)banner.style.setProperty('--fit',(room/wide).toFixed(3));
  banner.classList.remove('nc-on','nc-off');void banner.offsetWidth;banner.classList.add('nc-on');bannerAge=0;bannerHold=hold;bannerSticky=sticky;
 }
 function clearBanner(){banner.classList.remove('nc-on','nc-off');bannerAge=Infinity;bannerSticky=false;}
 /** The world drained of colour, from ELIMINATED until the results close. */
 const drain=(on:boolean)=>out.classList.toggle('on',on);
 function hideResults(){results.hidden=true;results.innerHTML='';buttons=[];music?.reset();drain(false);}
 const set=(key:string,value:string,apply:()=>void)=>{if(shown[key]!==value){shown[key]=value;apply();}};
 /** One segment per second of the call, each lit by what is left of its second. */
 function paintSegments(clock:number,limit:number){
  const n=Math.max(0,Math.round(limit));
  if(segs.childElementCount!==n){segs.replaceChildren(...Array.from({length:n},()=>document.createElement('i')));segFill=[];}
  for(let i=0;i<n;i++){
   const f=Math.round(Math.max(0,Math.min(1,clock-i))*20)/20;
   if(segFill[i]!==f){segFill[i]=f;(segs.children[i] as HTMLElement).style.setProperty('--f',String(f));}
  }
 }
 /** The results' focused plate is the kit's blue focus plate. */
 const focusPlate=(b:HTMLButtonElement|undefined)=>{for(const x of buttons)x.dataset.focus=String(x===b);};
 return {
  get resultsOpen(){return !results.hidden;},
  update(view:NominatorHudView,dt:number){
   const hidden=!view.visible;
   if(hidden!==shownHidden){shownHidden=hidden;root.hidden=hidden;banner.hidden=hidden&&!bannerSticky;}
   bannerAge+=Math.max(0,Math.min(.1,dt));
   if(!bannerSticky&&bannerAge>=bannerHold&&banner.classList.contains('nc-on')){banner.classList.remove('nc-on');banner.classList.add('nc-off');}
   if(hidden)return;
   const call=view.call,cutIn=banner.dataset.tone==='call'&&banner.classList.contains('nc-on');
   set('round',two(view.round),()=>{roundEl.textContent=shown.round;});
   set('of',view.of?`/${view.of}`:'',()=>{ofEl.textContent=shown.of;});
   set('clock',call?clockText(view.clock):'—',()=>{clockEl.textContent=shown.clock;});
   if(call)lastLimit=view.limit;
   lastRound=view.round;paintSegments(call?view.clock:0,lastLimit);
   set('wait',!call?'Next call':view.running?'':'Clock held · on your feet',()=>{waitEl.textContent=shown.wait;});
   set('name',call?call.title:'',()=>{nameEl.textContent=shown.name;});
   set('hint',call?call.hint:'',()=>{hintInto(hintEl,shown.hint);});
   set('alive',two(view.survived),()=>{aliveEl.textContent=shown.alive;});
   set('state',!call?'between':!view.running?'held':view.clock<=5?'urgent':'running',()=>{root.dataset.state=shown.state;});
   // (Already riding when a call comes: its banner doesn't say the clock starts on your feet.)
   set('running',String(view.running),()=>{banner.dataset.running=shown.running;});
   // The call docks under the clock once its banner has gone.
   set('docked',String(!!call&&!cutIn),()=>{plate.dataset.docked=shown.docked;});
  },
  /** The call, as the voice says it: painted on like a page title, then docked under the clock. Straight after a call
   * made, it carries the SURVIVED tab. The session's last is the Final call. */
  call(call:NominatorCall,round:number,clock:number){
   const spare=cleared;cleared=undefined;lastRound=round;banner.dataset.finale=String(!!call.finale);
   showBanner('call',call.finale?'Final call':`Call ${two(round)}`,call.verb,call.finale?'ファイナル':'コール',call.title,call.hint,`<b>${Math.round(clock)}</b><span>sec</span><small>Clock starts on your feet</small>`,CALL_SECONDS,false,
    spare===undefined?'':`Survived <b>${spare.toFixed(1)}</b> sec to spare`);
  },
  /** The call made: the survived count bumps, and the next call (which comes at once) carries the SURVIVED tab. */
  survived(_call:NominatorCall,spare:number){cleared=spare;aliveEl.classList.remove('bump');void aliveEl.offsetWidth;aliveEl.classList.add('bump');},
  /** The finale made (its exit air recognised in the air): the session complete, painted as he goes into the water. */
  complete(call:NominatorCall,spare:number,calls:number){
   cleared=undefined;showBanner('complete','Final call','Session complete','コンプリート','Complete',`${plain(call.title)} · ${calls} calls`,`<b>${spare.toFixed(1)}</b><span>sec to spare</span>`,Infinity,true);
  },
  eliminated(call:NominatorCall,cause:'time'|'wipeout'){
   cleared=undefined;showBanner('eliminated',`Call ${two(lastRound)}`,cause==='time'?'Out of time':'Wiped out','アウト','Eliminated',plain(call.title),'',Infinity,true);drain(true);
  },
  clearBanner,
  /** The run is over, as a brush page: what next, the calls made, the calls survived and the break's record. Complete
   * (every call made, the finale too) keeps the world's colour and has no call that put you out. */
  showResults(summary:NominatorSummary,record:NominatorRecord,newBest:boolean,where:string,actions:NominatorResultsActions){
   const complete=!!summary.complete;clearBanner();drain(!complete);
   const action=(act:string,label:string,note:string)=>`<button type="button" class="bm-row" data-kind="action" data-act="${act}"><span class="bm-label"><b>${label}</b><small>${note}</small></span><span class="bm-ctl"><span class="bm-mark">›</span></span></button>`;
   const plateRow=(n:number,title:string,value:string,tone='')=>`<div class="bm-row nr-call" data-kind="action"${tone?` data-tone="${tone}"`:''}><span class="bm-label"><b>${esc(plain(title))}</b><small>${n===summary.round&&complete?'Final call':`Call ${two(n)}`}</small></span><span class="bm-ctl"><span class="bm-aval">${value}</span></span></div>`;
   const made=summary.made.map((m,i)=>plateRow(i+1,m.call.title,`${m.spare.toFixed(1)} sec left`)).join('')
    +(summary.call&&!complete?plateRow(summary.round,summary.call.title,summary.cause==='wipeout'?'Wiped out':'Out of time','out'):'');
   results.innerHTML=`<div class="bm-page nr-page"><div class="bm-head"><h1 class="bm-title"><span class="bm-title-ink">${complete?'Complete':'Eliminated'}</span></h1>`
    +`<p class="bm-subtitle">The Nominator · ${esc(where)} <span class="nr-kana">ノミネーター</span></p></div>`
    +`<div class="bm-body"><div class="bm-column"><div class="bm-list nr-list">`
    +action('again','Go Again','Same break, a fresh set of calls')+action('free','Free Surf Here','Stay on this break, no calls')+action('menu','Main Menu','Back to the front end')
    +(made?`<div class="bm-section">Calls</div>${made}`:'')
    +`</div></div><div class="bm-side nr-side"><div class="nr-score"><strong>${summary.survived}</strong><span>${complete?'Every call made':`Call${summary.survived===1?'':'s'} survived`}</span>`
    +(newBest?'<em class="nr-best">New best</em>':`<em>Best · ${record.best}</em>`)+`</div></div></div></div>`;
   buttons=[...results.querySelectorAll<HTMLButtonElement>('button')];
   const act={again:actions.again,free:actions.freeSurf,menu:actions.menu} as Record<string,()=>void>;
   buttons.forEach(b=>{
    b.addEventListener('click',()=>{const run=act[b.dataset.act??''];if(run){hideResults();run();}});
    b.addEventListener('focus',()=>focusPlate(b));b.addEventListener('pointerenter',()=>b.focus());
   });
   results.hidden=false;pad.reset();buttons[0]?.focus();focusPlate(buttons[0]);
   music??=createConfiguredScreenMusic('screen:nominator-results',.62);music?.update(true,document.hidden);void music?.unlock();
  },
  hideResults,
  /** Gamepad on the results: up/down picks, ✕ chooses. */
  updateResults(gamepad:Gamepad|undefined,now:number){
   if(results.hidden)return;
   music?.update(true,document.hidden);
   const intent=pad.read(gamepad,now),i=buttons.findIndex(b=>b.dataset.focus==='true');
   if(intent.dy||intent.dx){const next=buttons[((i<0?0:i)+(intent.dy||intent.dx)+buttons.length)%buttons.length];next?.focus();focusPlate(next);}
   else if(intent.confirm)(i>=0?buttons[i]:buttons[0])?.click();
  },
  dispose(){music?.dispose();out.remove();root.remove();banner.remove();results.remove();},
 };
}
export type NominatorHud=ReturnType<typeof createNominatorHud>;
