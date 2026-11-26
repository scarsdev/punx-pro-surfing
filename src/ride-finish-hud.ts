import {FINISH_VENUES} from './finish-venue-profile';
import {FINISH_REVEAL_START,FINISH_CARD_INTERVAL,FINISH_RESULTS_SECONDS,type RideFinish} from './ride-finish';
import {judgePanelForHeat,judgeSpread} from './surf-judge-panel';
import {createRideFinishAudio,finishHeatOutcome,FINISH_SOUNDS} from './ride-finish-audio';
import './ride-finish.css';
import {heatSurferColor} from './surf-heat-hud';
import {createHeatWaveLedger} from './heat-wave-ledger';
import {interferencePenalty} from './surf-heat';
import {surferProfile} from './surf-roster';
import {EXTRA_AUDIO} from './extra-audio';
// Heat results in the menus' type system (front-menus.css supplies the fonts and colours; ride-finish.css): small
// wide-tracked cream type over a veil on the finish scene, hairlines instead of panels, katakana under the titles.
// Only the chevrons of these glyphs still show; labels keep their native button/link semantics and the artwork
// stays out of the accessible name.
const finishGlyphs={
 spark:'M14 2 4 14h7l-1 8 10-13h-7l1-7Z',
 highlights:'m12 2 2.8 6 6.6.8-4.8 4.6 1.3 6.5-5.9-3.2-5.9 3.2 1.3-6.5L2.6 8.8l6.6-.8L12 2Z',
 draw:'M3 3v5h6V3M3 16v5h6v-5M6 8v8m3-11h6v14H9m6-7h6m-3-3 3 3-3 3',
 trophy:'M7 3h10v5c0 4-2 6-5 6s-5-2-5-6V3Zm0 2H3v3c0 3 3 4 5 3m9-6h4v3c0 3-3 4-5 3m-4 3v5m-4 2h8m-10 0h12',
 sheet:'M5 3h14v18H5V3Zm4 5h6m-6 4h6m-6 4h6',
 forward:'m5 5 7 7-7 7m7-14 7 7-7 7',
 back:'m15 5-7 7 7 7',
 plus:'M5 12h14M12 5v14',
} as const;
const finishIcon=(kind:keyof typeof finishGlyphs)=>`<svg class="finish-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${finishGlyphs[kind]}"/></svg>`;
export function createRideFinishHud(restart:()=>void,careerLinks?:()=>{draw:string;season:string;nextLabel?:string},options:{worldTour?:()=>boolean}={}){
 const root=document.createElement('section');root.id='ride-finish';root.hidden=true;root.setAttribute('aria-label','Wave judging and heat standings');
 root.innerHTML=`<div class="finish-heading"><div class="finish-event"><span class="finish-brand">PUNX</span><span class="finish-kicker"></span></div><div class="finish-title-line"><div class="finish-title"><h1></h1><span class="finish-kana" lang="ja"></span></div><span class="finish-session"></span></div></div>
 <div class="finish-report-body"><div id="finish-summary-panel">
 <div class="finish-wave-rider"><span class="finish-rider-name"></span><span class="finish-wave-number">LAST WAVE</span></div>
 <div class="finish-score-strip"><div class="finish-wave"><span>WAVE SCORE</span><div><strong>—</strong><small>/10</small></div><em>AWAITING JUDGES</em></div><div class="finish-judges" aria-label="Five judges">${Array.from({length:5},(_,i)=>`<div aria-label="Judge ${i+1}"><span class="finish-judge-nation"><img width="30" height="20" alt=""><small></small></span><strong>—</strong><em></em></div>`).join('')}</div></div><div class="finish-calculation">5 JUDGES <span>Highest + lowest dropped</span> AVERAGE OF 3</div>
 <div class="finish-heat"><div class="finish-heat-heading"><div><b>HEAT STANDINGS</b><i class="finish-kana" lang="ja">ヒート順位</i></div><span>BEST TWO WAVES COUNT</span></div><table aria-label="Heat standings"><thead><tr><th scope="col">SURFER</th><th scope="col">BEST <small>/10</small></th><th scope="col">2ND <small>/10</small></th><th scope="col">TOTAL <small>/20</small></th></tr></thead><tbody></tbody></table><details class="finish-highlight-details"><summary>${finishIcon('highlights')}<span>Heat highlights</span><i class="finish-expand">${finishIcon('plus')}</i></summary><div class="finish-highlights" aria-label="Your heat highlights"></div></details></div>
 </div></div>
 <div class="finish-arcade"><div class="finish-total"><span class="finish-score-emblem">${finishIcon('spark')}</span><div class="finish-points-label"><small>LAST WAVE</small><span>ARCADE POINTS</span></div><div class="finish-points-value"><b></b><span>PTS</span></div></div><p class="finish-best"></p></div>
 <div class="finish-actions"><button class="finish-next"><span class="finish-next-label">Next wave</span>${finishIcon('forward')}</button></div>`;
 const careerNav=document.createElement('nav');careerNav.className='finish-career';careerNav.hidden=true;careerNav.setAttribute('aria-label','Continue your tour');careerNav.innerHTML=`<a class="finish-draw">${finishIcon('draw')}<span>Event draw</span>${finishIcon('forward')}</a><a class="finish-season">${finishIcon('trophy')}<span>Season standings</span>${finishIcon('forward')}</a>`;root.append(careerNav);
 const layout=document.createElement('div');layout.id='finish-hud-layout';layout.hidden=true;
 const wavePanel=document.createElement('section');wavePanel.id='heat-waves-hud';wavePanel.hidden=true;wavePanel.setAttribute('aria-label','All scored waves in the heat');
 wavePanel.innerHTML=`<div class="finish-heading"><div class="finish-event"><span class="finish-sheet-label">HEAT SCORE SHEET</span><span class="finish-sheet-status"></span></div><div class="finish-title-line"><div class="finish-title"><h2>All wave scores</h2><span class="finish-kana" lang="ja">ウェーブスコア</span></div><span class="finish-sheet-count"></span></div></div><div class="finish-ledger-body"></div>`;
 const ledger=createHeatWaveLedger(wavePanel.querySelector<HTMLElement>('.finish-ledger-body')!);
 layout.append(root,wavePanel);
 let showWaves=false,viewActive=false,sheetReady=false;
 const sheetToggle=document.createElement('button');sheetToggle.className='finish-sheet-toggle';sheetToggle.innerHTML=`${finishIcon('sheet')}<span>All wave scores</span>${finishIcon('forward')}`;sheetToggle.setAttribute('aria-controls','heat-waves-hud');root.querySelector('.finish-heading')!.append(sheetToggle);
 const sheetBack=document.createElement('button');sheetBack.className='finish-sheet-toggle';sheetBack.innerHTML=`${finishIcon('back')}<span>Back to results</span>`;wavePanel.querySelector('.finish-heading')!.prepend(sheetBack);
 function displayView(){root.hidden=!viewActive||showWaves;wavePanel.hidden=!viewActive||!sheetReady||!showWaves;sheetToggle.hidden=!sheetReady;sheetToggle.setAttribute('aria-expanded',String(showWaves));layout.dataset.panels='1';}
 sheetToggle.onclick=()=>{showWaves=true;displayView();sheetBack.focus();};
 const closeSheet=()=>{showWaves=false;displayView();sheetToggle.focus();};sheetBack.onclick=closeSheet;
 const onEscape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&showWaves){e.preventDefault();closeSheet();}};layout.addEventListener('keydown',onEscape);
 const cut=document.createElement('div');cut.id='ride-finish-cut';cut.hidden=true;cut.setAttribute('aria-hidden','true');document.body.append(cut,layout);
 root.querySelector<HTMLButtonElement>('.finish-next')!.onclick=restart;let lastSummary:RideFinish['summary'];
 const audio=createRideFinishAudio(Math.random,{resultsIslandUrls:options.worldTour?.()?[FINISH_SOUNDS.island.url,EXTRA_AUDIO.resultsWorldTour]:undefined});
 try{const volume=localStorage.getItem('breakwater-results-volume');if(volume!==null)audio.setVolume(Number(volume));audio.setMuted(localStorage.getItem('breakwater-results-muted')==='true');}catch{}
 const unlockAudio=()=>{if(!audio.status.ready||!audio.status.unlocked||audio.status.error)void audio.unlock();};
 const visibility=()=>{audio.setHidden(document.hidden);};
 window.addEventListener('pointerdown',unlockAudio);window.addEventListener('keydown',unlockAudio);document.addEventListener('visibilitychange',visibility);visibility();
 let audioFrame=0,audioSignature='';
 function tickAudio(time:number){
  audio.tick(time/1000);const status=audio.status;
  const signature=JSON.stringify({ready:status.ready,playing:status.playing,starts:status.starts,error:status.error,muted:status.muted});
  if(signature!==audioSignature){audioSignature=signature;Object.assign(root.dataset,{audioReady:String(status.ready),audioPlaying:status.playing.join(','),judgeSounds:String(status.starts.judge),panelSounds:String(status.starts.panel),crashSounds:String(status.starts.crash),loopStarts:String(status.starts.loop),crowdSounds:String(status.starts.crowd),crowdClip:status.crowdClip,winSounds:String(status.starts.win),loseSounds:String(status.starts.lose),islandSounds:String(status.starts.island),audioError:status.error});}
  audioFrame=requestAnimationFrame(tickAudio);
 }
 audioFrame=requestAnimationFrame(tickAudio);
 const judgeEls=Array.from(root.querySelectorAll<HTMLElement>('.finish-score-strip .finish-judges > div'));
 let spreadFor:object|undefined,spread:number[]=[0,0,0,0,0];
 function renderStandings(f:RideFinish){
  const heat=f.summary?.heat,container=root.querySelector<HTMLElement>('.finish-heat')!;container.hidden=!heat;if(!heat)return;
  ledger.update(heat);
  const count=heat.standings.reduce((sum,e)=>sum+e.waves.length,0);wavePanel.querySelector('.finish-sheet-count')!.textContent=`${count} SCORED RIDES`;wavePanel.querySelector('.finish-sheet-status')!.textContent=heat.complete?'FINAL':'IN PROGRESS';
  const tbody=root.querySelector('.finish-heat tbody')!,highlights=root.querySelector('.finish-highlights')!;tbody.replaceChildren();highlights.replaceChildren();
  for(const e of heat.standings){
   const row=document.createElement('tr');row.className=e.computer?'':'is-player';row.style.setProperty('--surfer-color',heatSurferColor(e.id));
   const label=document.createElement('th');label.scope='row';const line=document.createElement('div');line.className='finish-surfer';const rank=document.createElement('i');rank.textContent=String(e.rank);const nameLabel=document.createElement('b');nameLabel.textContent=e.name;const role=document.createElement('small');role.textContent=e.computer?'CPU':e.name.toLowerCase()==='you'?'':'YOU';const flag=document.createElement('img');const surfer=surferProfile(e.surferId);flag.src=`/flags/${surfer.flag}.svg`;flag.alt=surfer.country;line.append(rank,flag,nameLabel,role);label.append(line);row.append(label);
   const penalty=interferencePenalty(e.best[1],e.interferences);
   for(const [i,value] of [e.best[0]?.score.toFixed(2)??'—',e.best[1]?.score.toFixed(2)??'—',e.total.toFixed(2)].entries()){const cell=document.createElement('td');cell.textContent=value;
    // An interference: the second wave struck through, what of it counts beside it.
    if(i===1&&penalty){cell.textContent='';const was=document.createElement('s');was.textContent=value;const now=document.createElement('b');now.textContent=penalty.counts.toFixed(2);cell.append(was,now);cell.classList.add('is-penalised');}
    row.append(cell);}
   tbody.append(row);
   if(penalty){const note=document.createElement('tr');note.className='finish-penalty';const cell=document.createElement('td');cell.colSpan=4;cell.textContent=`${e.name.toUpperCase()} · ${penalty.note}`;note.append(cell);tbody.append(note);}
  }
  const player=heat.standings.find(e=>!e.computer)!;
  for(const [label,value,detail] of [
   ['BEST MOVE',heat.bestMove?.name??'No banked move',heat.bestMove?`${heat.bestMove.points.toLocaleString()} pts`:'—'],
   ['BEST COMBO',heat.bestCombo?.name??'No banked combo',heat.bestCombo?`${heat.bestCombo.points.toLocaleString()} pts`:'—'],
   ['BEST WAVE',player.best[0]?`Wave ${player.best[0].number}`:'No scored wave',player.best[0]?`${player.best[0].score.toFixed(2)} / 10`:'—'],
   ['HEAT POSITION',`${player.rank} / ${heat.standings.length}`,heat.complete?'FINAL':'CURRENT'],
  ]){const item=document.createElement('div'),small=document.createElement('small'),name=document.createElement('b'),score=document.createElement('span');small.textContent=label;name.textContent=value;score.textContent=detail;item.append(small,name,score);highlights.append(item);}
 }
 return {audio,update(f:RideFinish){
  const revealed=Math.max(0,Math.min(5,Math.floor((f.age-FINISH_REVEAL_START+.00001)/FINISH_CARD_INTERVAL)+1));
  const worldTourResults=!!options.worldTour?.()&&f.active&&f.phase!=='cut'&&f.age>=FINISH_RESULTS_SECONDS&&!!f.summary?.heat;
  const stage=!f.active||f.phase==='cut'?'off':f.age>=FINISH_RESULTS_SECONDS&&f.summary?.heat?'results':'judges';
  audio.setView({session:f.active?f.summary??null:null,stage,revealed,outcome:finishHeatOutcome(f.summary?.heat,f.summary?.preview),worldTour:worldTourResults,score:f.summary?.preview?undefined:f.summary?.judging.score,confirmed:f.age>=FINISH_RESULTS_SECONDS},performance.now()/1000);
  root.dataset.worldTourResults=String(worldTourResults);
  root.dataset.scoreVoicePlaying=String(audio.status.scoreVoice.playing);root.dataset.scoreVoiceError=audio.status.scoreVoice.error;
  if(f.summary!==lastSummary)showWaves=false;viewActive=f.active;sheetReady=f.age>=FINISH_RESULTS_SECONDS&&!!f.summary?.heat;layout.hidden=!f.active;displayView();root.dataset.phase=f.phase;root.dataset.age=f.age.toFixed(2);root.dataset.break=f.id;
  const pose=f.sample();root.dataset.onFoot=String(pose.onFoot);cut.hidden=!f.active||pose.cutOpacity<=0;cut.style.opacity=String(pose.cutOpacity);
  if(!f.active||!f.summary){lastSummary=undefined;return;}const s=f.summary,allIn=f.age>=FINISH_RESULTS_SECONDS;
  if(s!==lastSummary){
   const panel=s.heat?.judges??judgePanelForHeat(f.id==='cloudbreak'?42:1);
   judgeEls.forEach((el,i)=>{const country=panel[i],flag=el.querySelector('img')!;flag.src=country.flag;flag.alt=country.name;el.querySelector('.finish-judge-nation small')!.textContent=country.code;el.setAttribute('aria-label',`Judge ${i+1} · ${country.name}`);});
   renderStandings(f);lastSummary=s;
  }
  root.querySelector('.finish-kicker')!.textContent=`${s.preview?'SCENE PREVIEW · ':''}${FINISH_VENUES[f.id].title}`;
  root.querySelector('h1')!.textContent=f.phase==='cut'?'Ride complete':s.heat?.complete?'Heat results':'Wave score';
  root.querySelector('.finish-title .finish-kana')!.textContent=f.phase==='cut'?'ライド':s.heat?.complete?'ヒートリザルト':'ウェーブスコア';
  const player=s.heat?.standings.find(e=>!e.computer),seconds=Math.ceil(s.heat?.remaining??0);
  root.querySelector('.finish-session')!.textContent=s.heat?(s.heat.complete?'FINAL RESULT':`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')} REMAINING`):'JUDGES PANEL';
  root.querySelector('.finish-rider-name')!.textContent=player?`${player.name} · YOU`:'YOUR RIDE';
  root.querySelector('.finish-wave-number')!.textContent=player?.waves.length?`WAVE ${String(player.waves[player.waves.length-1].number).padStart(2,'0')}`:'LAST WAVE';
  root.style.setProperty('--rider-color',player?heatSurferColor(player.id):'#80d9e8');
  root.querySelector('.finish-wave em')!.textContent=allIn?'CONFIRMED':'AWAITING JUDGES';
  root.dataset.complete=String(!!s.heat?.complete);
  // The five scores as a panel gives them (surf-judge-panel.ts judgeSpread: each within 15% of the wave's, the same five
  // for this wave every frame); the high and the low are the dropped ones.
  if(spreadFor!==s){spreadFor=s;spread=judgeSpread(s.judging.score,Math.round(s.total),s.count);}
  const high=spread.indexOf(Math.max(...spread)),low=spread.lastIndexOf(Math.min(...spread));
  judgeEls.forEach((el,i)=>{el.querySelector('strong')!.textContent=f.age>=FINISH_REVEAL_START+i*FINISH_CARD_INTERVAL?spread[i].toFixed(1):'—';const dropped=allIn&&(i===high||i===low);el.classList.toggle('is-dropped',dropped);el.classList.toggle('is-revealed',f.age>=FINISH_REVEAL_START+i*FINISH_CARD_INTERVAL);el.querySelector('em')!.textContent=allIn?(dropped?'DROP':'COUNT'):'';});
  root.querySelector('.finish-wave strong')!.textContent=allIn?s.judging.score.toFixed(2):'—';
  root.querySelector<HTMLElement>('.finish-heat')!.hidden=!allIn||!s.heat;
  const pointsText=s.total.toLocaleString();root.querySelector('.finish-total b')!.textContent=pointsText;root.querySelector('.finish-points-value')!.classList.toggle('is-long',pointsText.length>8);const best=root.querySelector<HTMLElement>('.finish-best')!;best.textContent=s.best;best.hidden=!!s.heat||!s.best;
  careerNav.hidden=!(allIn&&s.heat?.complete&&!s.preview&&careerLinks);if(careerLinks){const urls=careerLinks();root.querySelector<HTMLAnchorElement>('.finish-draw')!.href=urls.draw;root.querySelector<HTMLAnchorElement>('.finish-season')!.href=urls.season;}
  const button=root.querySelector<HTMLButtonElement>('.finish-next')!;button.hidden=!allIn;button.querySelector('.finish-next-label')!.textContent=(s.preview?'Start heat':s.heat?.complete?(careerLinks?.().nextLabel??'New heat'):'Next wave').replace(/\s*↗/g,'');
 },dispose(){cancelAnimationFrame(audioFrame);window.removeEventListener('pointerdown',unlockAudio);window.removeEventListener('keydown',unlockAudio);document.removeEventListener('visibilitychange',visibility);audio.dispose();layout.remove();cut.remove();}};
}
