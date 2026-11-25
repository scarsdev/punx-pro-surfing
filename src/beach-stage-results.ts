import * as T from 'three';
import {stabLogoMarkup} from './stab-logo';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide} from './humanoid-ride';
import {createSurfBoard} from './surf-board-visual';
import {readSelectedSurfer,isSurferId,surferProfile} from './surf-roster';
import {readCareer} from './tour-career';
import {heatStandings,restoreSurfHeat,type HeatState} from './surf-heat';
import {BREAK_NAMES} from './break-profile';
import {FINISH_SOUNDS} from './ride-finish-audio';
import './beach-stage-results.css';
import {resultReaction,sampleStageReaction,type StageReaction} from './beach-stage-reaction';
import {resolveBeachStagePreview,sampleBeachStageHeat} from './beach-stage-preview';

/** Read-only stage presentation: previews never write scores or advance a draw. */
function stageHeat(){
 const params=new URLSearchParams(location.search),requested=params.get('surferId');
 const id=isSurferId(requested)?requested:readSelectedSurfer();
 const preview=resolveBeachStagePreview(location.search,id);if(preview)return {id,...preview,event:undefined};
 let storage:Storage|undefined;try{storage=localStorage;}catch{}
 const {career}=readCareer(storage,id);
 const event=career.events.find(e=>e.id===params.get('eventId'));
 let heat:HeatState|undefined=event?.matches.find(m=>m.id===params.get('matchId')&&m.surfers.includes(id))?.heat;
 let source='Saved heat';
 if(!heat){try{const current=restoreSurfHeat(sessionStorage.getItem('breakwater-competition-heat-v2'));if(current?.entrants[0].surferId===id){heat=current;source=current.finished?'Latest heat':'Current heat';}}catch{}}
 if(!heat)heat=career.heats.at(-1);
 if(!heat){source='Sample heat';heat=sampleBeachStageHeat(id,'desert-point');}
 return {id,heat,source,event};
}
export function createBeachStageResults(host:HTMLElement,position:T.Vector3){
 const {id,heat,source,event}=stageHeat(),profile=surferProfile(id),snapshot=heatStandings(heat);
 const player=snapshot.standings.find(e=>e.surferId===id)!;
 const tied=snapshot.standings.filter(e=>e.total===player.total).length>1;
 const outcome=tied?'Tied heat':player.rank===1?(heat.finished?'Heat winner':'Leading'):`Position ${player.rank}`;
 const panel=document.createElement('section');panel.className='stage-results';panel.setAttribute('aria-label','Surfer heat results');panel.dataset.source=source;
 // Identity and labels come from the fixed roster; all stored content uses textContent.
 function el<K extends keyof HTMLElementTagNameMap>(tag:K,text:string,parent:HTMLElement,className=''){const n=document.createElement(tag);n.textContent=text;n.className=className;parent.append(n);return n;}
 const top=el('div','',panel,'stage-results-top');el('b','',top).innerHTML=`${stabLogoMarkup()}  /  PRO TOUR`;el('span',source,top,'stage-results-source');
 el('p',heat.runs?'Wave Pool · California':BREAK_NAMES[heat.breakId],panel,'stage-results-venue');
 const identity=el('div','',panel,'stage-results-identity');const flag=el('img','',identity);flag.src=`/flags/${profile.flag}.svg`;flag.alt=profile.country;
 el('h1',profile.name,identity);el('p',outcome.toUpperCase(),panel,'stage-results-outcome');
 const score=el('div','',panel,'stage-results-scores');const total=el('div','',score);el('small','HEAT TOTAL',total);el('strong',player.total.toFixed(2),total);el('span',' / 20',total);
 for(let i=0;i<2;i++){const best=el('div','',score,'stage-results-best');el('small',i?'SECOND WAVE':'BEST WAVE',best);el('b',player.best[i]?.score.toFixed(2)??'—',best);}
 const rivals=el('div','',panel,'stage-results-rivals');for(const e of snapshot.standings.filter(e=>e.surferId!==id)){const row=el('div','',rivals);el('span',`${e.rank}  ${e.name}`,row);el('b',e.total.toFixed(2),row);}
 const detail=el('details','',panel);el('summary',`Your ${player.waves.length} waves · best two count`,detail);
 const waves=el('div','',detail,'stage-results-waves');for(const w of player.waves){const cell=el('span',`W${w.number}  ${w.score.toFixed(2)}${player.best.some(b=>b.id===w.id)?' ★':''}`,waves);}
 const links=el('div','',panel,'stage-results-links');const query=new URLSearchParams({surferId:id});if(event)query.set('eventId',event.id);
 el('a','Event draw ↗',links).href=`/results/event/?${query}`;el('a','Season standings ↗',links).href=`/results/?surferId=${id}`;
 const sound=el('div','',panel,'stage-results-music');const button=el('button','Play music',sound);button.type='button';button.setAttribute('aria-pressed','false');
 const volume=el('input','',sound);volume.type='range';volume.min='0';volume.max='100';volume.value='60';volume.setAttribute('aria-label','Results music volume');
 const music=el('audio','',panel);music.id='stage-results-music';music.hidden=true;music.src=FINISH_SOUNDS.island.url;music.loop=true;music.preload='auto';
 let wanted=true,disposed=false;
 try{wanted=localStorage.getItem('breakwater-results-muted')!=='true';const saved=localStorage.getItem('breakwater-results-volume');if(saved!==null&&Number.isFinite(Number(saved)))volume.value=String(T.MathUtils.clamp(Number(saved),0,1)*100);}catch{}
 const sync=()=>{button.textContent=music.paused?'Play music':'Music on';button.setAttribute('aria-pressed',String(!music.paused));};
 const play=()=>{if(!disposed&&!document.hidden&&wanted)void music.play().then(sync).catch(sync);};
 music.volume=Number(volume.value)/100*FINISH_SOUNDS.island.gain;
 button.onclick=()=>{wanted=music.paused;if(wanted)play();else{music.pause();sync();}try{localStorage.setItem('breakwater-results-muted',String(!wanted));}catch{}};
 volume.oninput=()=>{music.volume=Number(volume.value)/100*FINISH_SOUNDS.island.gain;try{localStorage.setItem('breakwater-results-volume',String(Number(volume.value)/100));}catch{}};
 music.onerror=()=>{button.textContent='Music unavailable';button.disabled=true;};
 const visibility=()=>{if(document.hidden){music.pause();sync();}else play();};document.addEventListener('visibilitychange',visibility);
 host.classList.add('has-stage-results');host.append(panel);play();
 const root=new T.Group();root.name=`Result surfer: ${profile.name}`;root.position.copy(position);
 const figure=new T.Group();root.add(figure);
 const board=createSurfBoard();board.root.position.set(.8,1.04,.15);board.root.rotation.set(0,Math.PI/2,1.35,'YXZ');figure.add(board.root);
 let rig:ReturnType<typeof createHumanoidPopup>|undefined,ride:ReturnType<typeof createHumanoidRide>|undefined;
 const loading=el('p','Loading surfer…',host,'stage-surfer-label');
 const automatic=resultReaction(snapshot);
 let preview:'auto'|StageReaction='auto',reactionStart:number|undefined,lastTime=0;
 const reactionButton=el('button','Reaction: heat result',document.querySelector('nav')!);reactionButton.id='stage-reaction';
 reactionButton.title='Preview win or loss animation without changing heat scores';
 reactionButton.onclick=()=>{preview=preview==='auto'?'win':preview==='win'?'lose':'auto';reactionStart=lastTime;reactionButton.textContent=preview==='auto'?'Reaction: heat result':`Preview: ${preview}`;loading.textContent=profile.name+(preview==='auto'?'':` · ${preview} preview`);};
 new GLTFLoader().loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf').then(gltf=>{
  const loaded=createHumanoidPopup(gltf.scene);if(disposed){loaded.dispose();return;}rig=loaded;ride=createHumanoidRide(loaded);
  ride.update({lean:0,compression:.035,rearLoad:.5,finishStand:1});
  loaded.root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(loaded.root);loaded.root.position.y-=box.min.y;
  figure.add(loaded.root);host.dataset.surferReady='true';loading.textContent=profile.name;
 }).catch(()=>{if(!disposed)loading.textContent='Surfer model unavailable';});
 // Soft painted contact, matching the stage actors rather than casting onto the plate.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d')!,g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(30,25,52,.5)');g.addColorStop(1,'rgba(30,25,52,0)');c.fillStyle=g;c.fillRect(0,0,64,64);
 const map=new T.CanvasTexture(canvas),geo=new T.PlaneGeometry(1.6,.23),mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});const shadow=new T.Mesh(geo,mat);shadow.position.set(.14,.015,-.03);root.add(shadow);
 return {root,update(time:number){lastTime=time;if(ride){reactionStart??=time;const active=preview==='auto'?automatic:preview,elapsed=time-reactionStart;
   const metrics=ride.update({lean:0,compression:.035,rearLoad:.5,finishStand:1,finishReaction:sampleStageReaction(active,elapsed)});
   // Board and feet stay fixed while the spine, head and arms express the result.
   figure.rotation.y=.06;
   host.dataset.reaction=active;host.dataset.reactionTime=elapsed.toFixed(2);host.dataset.reactionFootError=metrics.maxFootError.toFixed(5);
  }},dispose(){disposed=true;music.pause();music.removeAttribute('src');music.load();document.removeEventListener('visibilitychange',visibility);panel.remove();loading.remove();reactionButton.remove();rig?.dispose();board.dispose();geo.dispose();mat.dispose();map.dispose();root.removeFromParent();}};
}
