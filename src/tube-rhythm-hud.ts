import {BEAT_PHRASE_WORD,BEAT_WORDS,TUBE_RHYTHM,laneSpot,type BeatButton,type BeatEvent,type TubeRhythm,type TubeRhythmSummary} from './tube-rhythm';
import './tube-rhythm-hud.css';

/** The tube rhythm's HUD (tube-rhythm.ts): a lane laid back low along the bottom centre, as the hold gauge is (it never
 * shows in the tube), prompts sliding right to left onto a hit gate on the beat. Drawn button icons, not font glyphs
 * (the user, Nov 4 2026: glyphs came out as specks); navy plates with yellow, aqua, sky and pastel, never red (Nov 13).
 * A balance bar beside the level's name; each hit's grade above the gate in our own words. One canvas, redrawn each
 * frame while it shows; the DOM only changes on events. */

/** Each button's colour: △ aqua, ○ yellow, ✕ sky, □ pastel pink, the d-pad white. */
export const BEAT_COLOURS:Record<BeatButton,string>={triangle:'#6bf4dc',circle:'#ffe45c',cross:'#8fbcf0',square:'#f4a6dc',left:'#ffffff',right:'#ffffff'};
/** The keyboard's keys for them (the face buttons' own keys in the ride: T, E, Shift, Q; the arrows). */
export const BEAT_KEYS:Record<BeatButton,string>={triangle:'T',circle:'E',cross:'⇧',square:'Q',left:'←',right:'→'};
const NAVY='#061c38',INK='#03152f',GRADE_COLOURS:Record<string,string>={perfect:'#fff27a',good:'#6bf4dc',sloppy:'#9fc4ff',miss:'#ffffff',wrong:'#ffffff',dropped:'#ffffff'};
const SEGMENTS=12;

export function createTubeRhythmHud(){
 const root=document.createElement('section');root.id='tube-rhythm';root.hidden=true;root.setAttribute('aria-hidden','true');
 root.innerHTML=`<div class="tr-head"><span class="tr-tag">TUBE RHYTHM</span><span class="tr-level">EASE IN</span><span class="tr-tempo">92 BPM</span>
  <span class="tr-balance"><b>BALANCE</b><span class="tr-segs">${'<i></i>'.repeat(SEGMENTS)}</span></span></div>
  <div class="tr-lane"><canvas></canvas><span class="tr-grade"><b></b><small></small></span><span class="tr-call"></span></div>`;
 document.body.append(root);
 const level=root.querySelector<HTMLElement>('.tr-level')!,tempo=root.querySelector<HTMLElement>('.tr-tempo')!,balanceBox=root.querySelector<HTMLElement>('.tr-balance')!;
 const segs=[...root.querySelectorAll<HTMLElement>('.tr-segs i')],lane=root.querySelector<HTMLElement>('.tr-lane')!;
 const canvas=root.querySelector('canvas')!,g=canvas.getContext('2d');
 const grade=root.querySelector<HTMLElement>('.tr-grade')!,gradeWord=grade.querySelector('b')!,gradeNote=grade.querySelector('small')!,call=root.querySelector<HTMLElement>('.tr-call')!;
 let fill:CanvasGradient|undefined,w=0,h=0,dpr=1,shownLevel=-1,shownSegs=-1,lastBeat=-9,hideAt=Infinity,lastNow=0;
 /** Hit bursts at the gate: when, and in what colour. */
 const bursts:{at:number;colour:string;size:number}[]=[];
 const wall=()=>performance.now()/1000;
 function size(){
  const cw=lane.clientWidth,ch=lane.clientHeight;if(!cw||!ch)return false;
  const d=Math.min(2,globalThis.devicePixelRatio||1);
  if(cw!==w||ch!==h||d!==dpr){w=cw;h=ch;dpr=d;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   if(g){fill=g.createLinearGradient(0,0,w,0);fill.addColorStop(0,'rgba(6,28,56,.92)');fill.addColorStop(.75,'rgba(6,28,56,.78)');fill.addColorStop(1,'rgba(6,28,56,.2)');}}
  return true;
 }
 addEventListener('resize',()=>{w=h=0;});
 function restart(el:HTMLElement,cls:string){el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);}
 function say(word:string,note='',colour='#fff'){gradeWord.textContent=word;gradeNote.textContent=note;grade.style.color=colour;restart(grade,'pop');}
 function shout(text:string,kind:string){call.textContent=text;call.dataset.kind=kind;restart(call,'pop');}
 function setLevel(r:TubeRhythm){
  if(r.level.level===shownLevel)return;shownLevel=r.level.level;
  level.textContent=r.level.name;tempo.textContent=`${r.level.bpm} BPM`;root.dataset.level=String(shownLevel);
 }
 function setBalance(b:number){
  const n=Math.ceil(Math.max(0,Math.min(1,b))*SEGMENTS-1e-6);if(n===shownSegs)return;shownSegs=n;
  segs.forEach((s,i)=>s.classList.toggle('on',i<n));
  balanceBox.dataset.state=b<=.25?'low':b<=.5?'mid':'ok';
 }
 // ---- Drawing (no allocations per frame) ----
 function plate(x:number,y:number,r:number,square:boolean){
  if(!g)return;g.beginPath();
  if(square){const k=r*.86,c=r*.32;g.moveTo(x-k+c,y-k);g.lineTo(x+k-c,y-k);g.quadraticCurveTo(x+k,y-k,x+k,y-k+c);g.lineTo(x+k,y+k-c);g.quadraticCurveTo(x+k,y+k,x+k-c,y+k);
   g.lineTo(x-k+c,y+k);g.quadraticCurveTo(x-k,y+k,x-k,y+k-c);g.lineTo(x-k,y-k+c);g.quadraticCurveTo(x-k,y-k,x-k+c,y-k);g.closePath();}
  else g.arc(x,y,r,0,Math.PI*2);
  g.fillStyle=NAVY;g.fill();g.lineWidth=Math.max(2,r*.12);g.strokeStyle='#ffffff';g.stroke();
 }
 function icon(b:BeatButton,x:number,y:number,r:number,alpha:number){
  if(!g)return;g.globalAlpha=alpha;
  const dpad=b==='left'||b==='right';plate(x,y,r,dpad);
  const c=BEAT_COLOURS[b],s=r*.5;g.lineWidth=Math.max(3,r*.2);g.lineJoin='round';g.lineCap='round';g.strokeStyle=c;g.fillStyle=c;g.beginPath();
  if(b==='triangle'){g.moveTo(x,y-s*1.05);g.lineTo(x+s*1.05,y+s*.75);g.lineTo(x-s*1.05,y+s*.75);g.closePath();g.stroke();}
  else if(b==='circle'){g.arc(x,y,s*.92,0,Math.PI*2);g.stroke();}
  else if(b==='cross'){g.moveTo(x-s*.85,y-s*.85);g.lineTo(x+s*.85,y+s*.85);g.moveTo(x+s*.85,y-s*.85);g.lineTo(x-s*.85,y+s*.85);g.stroke();}
  else if(b==='square'){g.rect(x-s*.8,y-s*.8,s*1.6,s*1.6);g.stroke();}
  else{const d=b==='left'?-1:1;g.moveTo(x+d*s*1.05,y);g.lineTo(x-d*s*.35,y-s*.95);g.lineTo(x-d*s*.35,y+s*.95);g.closePath();g.fill();
   g.fillRect(d<0?x-s*.35:x-s*.95,y-s*.32,s*.6,s*.64);}
  g.globalAlpha=1;
 }
 function keycap(b:BeatButton,x:number,y:number,alpha:number){
  if(!g)return;g.globalAlpha=alpha;g.font=`800 ${Math.round(h*.16)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='top';
  g.fillStyle=INK;g.fillText(BEAT_KEYS[b],x+1,y+1);g.fillStyle='#fffbd0';g.fillText(BEAT_KEYS[b],x,y);g.globalAlpha=1;
 }
 function draw(r:TubeRhythm,now:number,keyboard:boolean){
  if(!g||!size())return;
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  // (Prompts a tad bigger, the user Nov 21 2026: the plate's radius ~.28 of the lane, which grew 82 → 96 px.)
  const mid=h*.5,band=h*.64,slant=band*.32,gate=w*.13,end=w-slant-8,span=end-gate,rad=Math.min(band*.44,h*.3);
  // The lane: a slanted navy band, aqua edge on top.
  g.beginPath();g.moveTo(slant+2,mid-band/2);g.lineTo(w-2,mid-band/2);g.lineTo(w-2-slant,mid+band/2);g.lineTo(2,mid+band/2);g.closePath();
  g.fillStyle=fill??'rgba(6,28,56,.85)';g.fill();
  g.lineWidth=2;g.strokeStyle='rgba(107,244,220,.85)';g.beginPath();g.moveTo(slant+2,mid-band/2);g.lineTo(w-2,mid-band/2);g.stroke();
  // (Over, made or fallen: the lane empties; only the tally and any last burst stay.)
  const live=r.active&&!r.fallen;
  // The beat: a slanted tick on the lane for each beat to come, brighter at a phrase's first.
  if(live)for(const t of r.ticks){
   const lead=TUBE_RHYTHM.lead*t.beat,spot=(t.at-now)/lead;if(spot>1.05||spot<-.05)continue;
   const x=gate+spot*span;g.strokeStyle=t.accent?'rgba(255,228,92,.7)':'rgba(255,255,255,.28)';g.lineWidth=t.accent?3:2;
   g.beginPath();g.moveTo(x+slant*.5,mid-band/2+3);g.lineTo(x-slant*.5,mid+band/2-3);g.stroke();
  }
  // The gate: a white ring that thumps on every beat.
  const thump=Math.exp(-Math.max(0,now-lastBeat)*9);
  g.lineWidth=3+2*thump;g.strokeStyle='#ffffff';g.globalAlpha=.75+.25*thump;g.beginPath();g.arc(gate,mid,rad*(1.12+.14*thump),0,Math.PI*2);g.stroke();g.globalAlpha=1;
  g.fillStyle='rgba(255,255,255,.08)';g.beginPath();g.arc(gate,mid,rad*1.1,0,Math.PI*2);g.fill();
  // Prompts, last first so the next one due is on top.
  for(let i=live?r.notes.length-1:-1;i>=0;i--){
   const n=r.notes[i];
   const spot=laneSpot(n,now);if(spot>1.08)continue;
   if(n.state==='hit')continue; // (Gone into its burst at the gate.)
   const missed=n.state==='missed',held=n.state==='held';
   const x=held?gate:Math.max(4+rad,gate+spot*span),fade=missed?Math.max(0,.45-(now-n.resolvedAt)*.6):spot<0?Math.max(0,1+spot*4):1;
   if(fade<=0)continue;
   const y=mid+(missed?Math.min(14,(now-n.resolvedAt)*40):0);
   // A held prompt's tail out to its end.
   if(n.hold>0&&(n.state==='open'||held)){
    const tail=gate+(n.at+n.hold-now)/(TUBE_RHYTHM.lead*60/TUBE_RHYTHM.levels[n.level].bpm)*span;
    g.strokeStyle=BEAT_COLOURS[n.buttons[0]];g.globalAlpha=.55*fade;g.lineCap='round';g.lineWidth=rad*.7;g.beginPath();g.moveTo(x,y);g.lineTo(Math.min(end,Math.max(x,tail)),y);g.stroke();g.globalAlpha=1;
   }
   if(n.buttons.length===2){
    const off=rad*.6,small=rad*.74;
    g.strokeStyle='#ffffff';g.lineWidth=2;g.globalAlpha=fade;g.beginPath();g.moveTo(x,y-off);g.lineTo(x,y+off);g.stroke();
    icon(n.buttons[0],x,y-off,small,fade);icon(n.buttons[1],x,y+off,small,fade);
    if(keyboard){keycap(n.buttons[0],x+small*1.45,y-off-h*.09,fade);keycap(n.buttons[1],x+small*1.45,y+off-h*.09,fade);}
   }else{icon(n.buttons[0],x,y,rad,fade);if(keyboard)keycap(n.buttons[0],x,mid+band/2+2,fade);}
  }
  // Hit bursts at the gate.
  for(let i=bursts.length-1;i>=0;i--){
   const b=bursts[i],k=(now-b.at)/.28;if(k>=1||k<0){bursts.splice(i,1);continue;}
   g.globalAlpha=1-k;g.strokeStyle=b.colour;g.lineWidth=5*(1-k)+1;g.beginPath();g.arc(gate,mid,rad*(1+k*b.size),0,Math.PI*2);g.stroke();
   if(k<.35){g.fillStyle='#ffffff';g.globalAlpha=(1-k/.35)*.5;g.beginPath();g.arc(gate,mid,rad*.95,0,Math.PI*2);g.fill();}
   g.globalAlpha=1;
  }
 }
 return {
  get visible(){return !root.hidden;},
  /** A tube's rhythm begins. */
  start(r:TubeRhythm){
   root.hidden=false;hideAt=Infinity;shownLevel=shownSegs=-1;setLevel(r);setBalance(r.balance);bursts.length=0;lastBeat=-9;
   root.classList.remove('out','fallen');gradeWord.textContent=gradeNote.textContent=call.textContent='';
   restart(root,'in');
  },
  /** Each render frame (ride time `now`); `keyboard`: show the keys under the prompts. */
  frame(r:TubeRhythm,now:number,keyboard:boolean){
   if(root.hidden)return;lastNow=now;
   // (Gone once its moment is over: on the wall clock, as the ride's may stop under a wipeout.)
   if(hideAt<Infinity&&wall()>=hideAt){root.hidden=true;hideAt=Infinity;return;}
   setLevel(r);setBalance(r.balance);draw(r,now,keyboard);
  },
  event(e:BeatEvent,now:number){
   if(root.hidden)return;
   if(e.kind==='beat'){lastBeat=e.at;return;}
   if(e.kind==='grade'){
    const hit=e.grade==='perfect'||e.grade==='good',sloppy=e.grade==='sloppy',side=e.note.offset>.02?'LATE':e.note.offset<-.02?'EARLY':'';
    say(BEAT_WORDS[e.grade],hit?e.streak>=4?`×${e.streak}`:side:sloppy?side:'',GRADE_COLOURS[e.grade]);
    if(hit)bursts.push({at:now,colour:e.grade==='perfect'?'#fff27a':'#6bf4dc',size:e.grade==='perfect'?1.3:.8});
    else if(sloppy)bursts.push({at:now,colour:'#9fc4ff',size:.4});
    if(!hit)restart(balanceBox,'shake');
    return;
   }
   if(e.kind==='hold'){bursts.push({at:now,colour:'#a0ffb1',size:1});return;}
   if(e.kind==='phrase'){shout(`${BEAT_PHRASE_WORD} +${e.points.toLocaleString('en-US')}`,'pocket');return;}
   if(e.kind==='level'){restart(level,'pop');return;}
   if(e.kind==='fall'){root.classList.add('fallen');shout('BALANCE GONE','fall');hideAt=wall()+1.1;}
  },
  /** The tube is over: its tally for a moment, then away. `banked`: made it out with a score. */
  end(s:TubeRhythmSummary,banked:boolean,now:number){
   if(root.hidden)return;
   if(s.fallen){hideAt=Math.min(hideAt,wall()+1.1);return;}
   if(s.judged)shout(`${s.hits}/${s.judged} ON THE BEAT${banked&&s.points?` · +${s.points.toLocaleString('en-US')}`:''}`,'tally');
   root.classList.add('out');hideAt=wall()+(s.judged?1.6:.3);void now;
  },
  hide(){root.hidden=true;hideAt=Infinity;},
  /** Dev: what it shows. */
  get state(){return {visible:!root.hidden,level:level.textContent,tempo:tempo.textContent,grade:gradeWord.textContent,call:call.textContent,segments:shownSegs,now:lastNow};},
 };
}
export type TubeRhythmHud=ReturnType<typeof createTubeRhythmHud>;
