import {AUDIO_EVENTS,readAudioAssignments,prepareAudioProjectEditor,saveProjectAudioAssignments,assignmentsWithLevels,setLiveAudioLevel,clearLiveAudioLevels,audioEventLevel,clipUrl,uploadedClips,type AudioAssignments,type AudioEvent} from './audio-allocations';
import {BUILTIN_CLIPS} from './audio-library';
import './sfx-mixer.css';

/** This is a mixer overlay on the owning screen, not a second music player. */
export function createSfxMixer(onSaved?:()=>void){
 const root=document.createElement('dialog');root.className='sfx-mixer';root.setAttribute('aria-labelledby','sfx-mixer-title');
 root.innerHTML=`<header><div><small>BREAKWATER / SOUND CHECK</small><h2 id="sfx-mixer-title">SFX <em>MIXER</em></h2></div><button type="button" data-close aria-label="Close SFX mixer">✕</button></header><p class="sfx-mixer-intro">Drag to balance each sound. Changes are live; save to keep your mix.</p><div class="sfx-mixer-filters"><label>Find a sound<input type="search" placeholder="Wind, board, score, voices…" aria-label="Search sound effects"></label><label>Group<select aria-label="Sound effect group"><option value="">All effects</option></select></label><label class="sfx-assigned"><input type="checkbox" checked> With a sound</label></div><div class="sfx-mixer-list"></div><footer><p role="status" aria-live="polite">Loading your mix…</p><div><button type="button" data-stop>Stop preview</button><button type="button" data-revert disabled>Undo changes</button><button type="button" data-save disabled>Save levels ↗</button></div></footer>`;
 document.body.append(root);
 const list=root.querySelector<HTMLElement>('.sfx-mixer-list')!,status=root.querySelector<HTMLElement>('[role=status]')!,search=root.querySelector<HTMLInputElement>('input[type=search]')!,group=root.querySelector<HTMLSelectElement>('select')!,assignedOnly=root.querySelector<HTMLInputElement>('input[type=checkbox]')!,save=root.querySelector<HTMLButtonElement>('[data-save]')!,revert=root.querySelector<HTMLButtonElement>('[data-revert]')!;
 const events=AUDIO_EVENTS.filter(e=>!e.playlist&&e.category!=='Music');
 for(const name of [...new Set(events.map(e=>e.category))]){const option=document.createElement('option');option.value=option.textContent=name;group.append(option);}
 let base:AudioAssignments=readAudioAssignments(),levels=new Map<string,number>(),saving=false,ready=false,disposed=false,preview:HTMLAudioElement|undefined,previewId='',previousFocus:HTMLElement|null=null;
 const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
 const clip=(e:AudioEvent)=>base[e.id]?.clip===null?null:base[e.id]?.clip??e.defaultClip;
 const clipName=(id:string|undefined|null)=>!id?'No sound assigned':uploadedClips().find(c=>c.id===id)?.name??BUILTIN_CLIPS.find(c=>c.id===id)?.name??'Assigned sound';
 function sync(){save.disabled=!ready||saving||!levels.size;revert.disabled=saving||!levels.size;save.textContent=saving?'Saving…':'Save levels ↗';root.dataset.changed=String(levels.size);}
 function stop(){preview?.pause();preview?.remove();preview=undefined;previewId='';list.querySelectorAll<HTMLButtonElement>('[data-preview]').forEach(b=>{b.textContent='▶';b.setAttribute('aria-pressed','false');});}
 function change(e:AudioEvent,value:number,row:HTMLElement){
  if(saving)return;const initial=base[e.id]?.volume??1;
  if(value===initial){levels.delete(e.id);clearLiveAudioLevels([e.id]);}else{levels.set(e.id,value);setLiveAudioLevel(e.id,value);}
  row.querySelector('output')!.textContent=value===0?'MUTED':Math.round(value*100)+'%';row.style.setProperty('--level',`${value*100}%`);
  if(preview&&previewId===e.id)preview.volume=value;
  status.textContent=levels.size?'Live mix • unsaved changes. Save levels to keep it.':'Your saved levels are active.';status.dataset.error='false';sync();
 }
 function render(){
  const q=search.value.trim().toLowerCase(),filtered=events.filter(e=>(!group.value||e.category===group.value)&&(!assignedOnly.checked||!!clip(e))&&`${e.name} ${e.category} ${clipName(clip(e))}`.toLowerCase().includes(q));
  list.innerHTML=filtered.length?filtered.map(e=>{const id=clip(e),enabled=!!id&&!!clipUrl(id),level=levels.get(e.id)??base[e.id]?.volume??1;return `<article class="sfx-mixer-row" data-event="${escape(e.id)}" style="--level:${level*100}%"><div class="sfx-mixer-name"><b>${escape(e.name)}</b><small>${escape(e.category)} · ${escape(clipName(id))}</small></div><button type="button" data-preview aria-label="Preview ${escape(e.name)}" aria-pressed="false" ${enabled?'':'disabled'}>▶</button><input type="range" min="0" max="100" step="1" value="${Math.round(level*100)}" aria-label="${escape(e.name)} volume" ${enabled&&!saving?'':'disabled'}><output>${!enabled?'—':level===0?'MUTED':Math.round(level*100)+'%'}</output><button type="button" data-reset aria-label="Reset ${escape(e.name)} level to 100 percent" ${enabled&&!saving?'':'disabled'}>↺</button></article>`;}).join(''):'<p class="sfx-mixer-empty">No matching sounds. Try another group or search.</p>';
  list.querySelectorAll<HTMLElement>('[data-event]').forEach(row=>{
   const event=events.find(e=>e.id===row.dataset.event)!,slider=row.querySelector<HTMLInputElement>('input')!,button=row.querySelector<HTMLButtonElement>('[data-preview]')!;
   slider.oninput=()=>change(event,Number(slider.value)/100,row);
   row.querySelector<HTMLButtonElement>('[data-reset]')!.onclick=()=>{slider.value='100';change(event,1,row);};
   button.onclick=async()=>{
    if(previewId===event.id){stop();return;}stop();const id=clip(event),url=id&&clipUrl(id);if(!url)return;
    const current=preview=new Audio(url);previewId=event.id;current.volume=audioEventLevel(event.id);current.hidden=true;current.dataset.audioRole='sfx-mixer-preview';current.dataset.audioEvent=event.id;root.append(current);
    button.textContent='■';button.setAttribute('aria-pressed','true');current.onended=()=>{if(preview===current)stop();};
    try{await current.play();}catch{if(preview===current){stop();status.textContent='This sound could not play. Try again.';}}
   };
  });
 }
 function undo(){clearLiveAudioLevels(levels.keys());levels.clear();stop();render();sync();status.textContent='Restored your saved levels.';}
 function close(){stop();if(root.open)root.close();previousFocus?.focus({preventScroll:true});}
 save.onclick=async()=>{
  if(!ready||saving||!levels.size)return;saving=true;sync();render();stop();
  try{const next=assignmentsWithLevels(base,levels);base=await saveProjectAudioAssignments(next,base);clearLiveAudioLevels(levels.keys());levels.clear();status.textContent='Levels saved to the game. Your sound choices are unchanged.';status.dataset.error='false';onSaved?.();}
  catch(error){status.textContent=String(error instanceof Error?error.message:error)+' Your live adjustments are still here; retry saving.';status.dataset.error='true';}
  finally{saving=false;sync();render();}
 };
 revert.onclick=undo;root.querySelector<HTMLButtonElement>('[data-stop]')!.onclick=stop;root.querySelector<HTMLButtonElement>('[data-close]')!.onclick=close;
 search.oninput=()=>{stop();render();};group.onchange=()=>{stop();render();};assignedOnly.onchange=()=>{stop();render();};
 root.addEventListener('cancel',e=>{e.preventDefault();close();});
 root.addEventListener('keydown',e=>{e.stopPropagation();});root.addEventListener('keyup',e=>e.stopPropagation());
 const visibility=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',visibility);
 const unload=(event:BeforeUnloadEvent)=>{if(levels.size||saving){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',unload);
 return {
  async open(){
   if(disposed||root.open)return;previousFocus=document.activeElement as HTMLElement;root.showModal();search.focus();
   if(levels.size){render();sync();return;}
   ready=false;sync();status.textContent='Loading saved sound levels…';
   try{await prepareAudioProjectEditor();if(disposed)return;base=readAudioAssignments();ready=true;status.textContent='100% = original mix. 0% = mute. Preview a sound, then drag its slider.';status.dataset.error='false';}
   catch(error){status.textContent=String(error instanceof Error?error.message:error)+' Levels can be auditioned for this session.';status.dataset.error='true';}
   if(!disposed){render();sync();}
  },
  get active(){return root.open;},
  dispose(){disposed=true;stop();clearLiveAudioLevels(levels.keys());document.removeEventListener('visibilitychange',visibility);window.removeEventListener('beforeunload',unload);root.remove();},
 };
}
