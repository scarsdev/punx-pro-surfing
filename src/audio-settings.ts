import {projectAudio} from './audio-project';
import {musicMixOrDefault,validateMusicMix,DEFAULT_MUSIC_MIX,MUSIC_BOOST_LEVELS} from './music-mix';
import {hasAudioTiming,AUDIO_EVENTS,AUDIO_STORAGE_KEY,readAudioAssignments,prepareAudioProjectEditor,saveProjectAudioAssignments,validateAssignments,audioLibraryReady,uploadedClips,storeUploadedClip,clipUrl,type AudioAssignments,type AudioEvent} from './audio-allocations';
import {createScoreAnnouncer,missingScoreVoices,scoreVoiceName,SCORE_VOICE_CATEGORY} from './score-announcer';
import {createSfxMixer} from './sfx-mixer';
import {mountPvmVideoSettings} from './pvm-video-settings';
import {BUILTIN_CLIPS} from './audio-library';
import {audioTiming,playTimedMedia,AUDIO_OFFSET_LIMIT} from './audio-timing';
import {FLOW_ABSORB_AT} from './surf-flowmeter-timing';
import {autoPad,createBrushMenu,ringVisual,type BmRow} from './brush-menu';
import {mountMenuLoopBackdrop,pickMenuLoop} from './menu-loop-backdrop';
import './menu-loop-backdrop.css';
import './audio-settings.css';
const host=document.querySelector<HTMLElement>('#app')!;
host.innerHTML='<p role="status">Loading game audio and recovering saved browser imports…</p>';
let startupMessage='',startupError=false;try{startupMessage=await prepareAudioProjectEditor();}catch(error){startupError=true;startupMessage=String(error instanceof Error?error.message:error);}
let saving=false,uploading=false;
let savedMix=musicMixOrDefault(projectAudio()?.musicMix),draftMix={...savedMix};
let saved=readAudioAssignments(),draft:AudioAssignments=structuredClone(saved),selected=AUDIO_EVENTS.find(e=>e.id==='ui:go-tour')!,category='All events',query='',libraryQuery='',dirty=false,player:HTMLAudioElement|undefined;
let cancelPreview:(()=>void)|undefined;
let scorePreviewContext:AudioContext|undefined,previewScore=6.73,previewGeneration=0;
const scorePreview=createScoreAnnouncer({assignments:()=>draft,resolve:clipUrl,ready:()=>audioLibraryReady,audio:()=>scorePreviewContext?{context:scorePreviewContext,destination:scorePreviewContext.destination}:undefined});
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const clips=()=>[...uploadedClips().map(c=>({id:c.id,name:c.name})),...BUILTIN_CLIPS];
/** Events that take a list of clips: screen playlists, precursor phrases and trick variations. */
const listed=(event:AudioEvent)=>!!event.playlist||!!event.variations;
const playlistIds=()=>draft[selected.id]?.clips??(draft[selected.id]?.clip?[draft[selected.id].clip!]:[]);
const current=(event:AudioEvent)=>draft[event.id]?.clips&&event.variations?`${draft[event.id].clips!.length} variation${draft[event.id].clips!.length===1?'':'s'} · shuffled`:draft[event.id]?.clips?`${draft[event.id].clips!.length} ${event.variants?'phrases':'songs'} · ${draft[event.id].shuffle?'Shuffle':'In order'}`:event.playlist&&!draft[event.id]?(event.variants?'No precursor assigned':'Game default playlist'):draft[event.id]?.clip===null?'Silent':clips().find(c=>c.id===(draft[event.id]?.clip??event.defaultClip))?.name??'No sound assigned';
function message(text:string,error=false){const node=host.querySelector<HTMLElement>('#status')!;node.textContent=text;node.dataset.error=String(error);}
function stop(){cancelPreview?.();cancelPreview=undefined;previewGeneration++;scorePreview.stop();player?.pause();player?.remove();player=undefined;host.querySelectorAll('[data-preview]').forEach(b=>b.textContent='▶ Preview');}
async function preview(id:string,volume=1){
 stop();const url=clipUrl(id);if(!url){message('This uploaded clip is missing. Upload it again or restore your backup.',true);return;}
 const current=player=new Audio(url);current.hidden=true;current.dataset.audioRole='settings-preview';host.append(current);current.volume=volume;
 const offset=hasAudioTiming(selected)?draft[selected.id]?.offsetSeconds??0:0;
 const timing=audioTiming(offset,selected.id==='sfx:orb-filling'?FLOW_ABSORB_AT:0);
 message(timing.delay>0?`Preview starts in ${timing.delay.toFixed(2)}s${selected.id==='sfx:orb-filling'?' after combo bank':''}…`:'Starting preview…');
 cancelPreview=playTimedMedia(current,timing,()=>{if(player===current)message('Playing '+(clips().find(c=>c.id===id)?.name??'clip')+' · preview level '+Math.round(current.volume*100)+'%');},()=>{if(player===current)message('This clip could not play. Try another audio file.',true);});
}
function mark(){dirty=JSON.stringify(saved)!==JSON.stringify(draft)||JSON.stringify(savedMix)!==JSON.stringify(draftMix);host.querySelector<HTMLButtonElement>('#save')!.disabled=!dirty||saving||startupError;host.querySelector('#save-state')!.textContent=saving?'Saving to game…':startupError?'Game storage unavailable':dirty?'Unsaved changes':'Saved to game project';host.querySelector('#custom-count')!.textContent=String(Object.keys(draft).length);renderEvents();}
function assign(clip:string|null){
 if(clip&&selected.variations&&!playlistIds().includes(clip)&&playlistIds().length>=selected.variations){message(`Up to ${selected.variations} variations: remove one before adding another.`,true);return;}
 const previous=draft[selected.id],ids=clip&&listed(selected)?[...new Set([...playlistIds(),clip])]:undefined;draft[selected.id]={clip:ids?.[0]??clip,volume:previous?.volume??1,...(previous?.offsetSeconds!==undefined?{offsetSeconds:previous.offsetSeconds}:{}),...(ids?{clips:ids,shuffle:selected.variations?true:previous?.shuffle??true}:{})};mark();renderDetail();message('Assignment changed. Save changes to use it in the game.');}
/** The EVENTS tab's plates: every event the search and category leave, the selected one marked. */
const eventRows=new Map<string,BmRow>();
const eventRow=(e:AudioEvent)=>{let row=eventRows.get(e.id);if(!row){row={kind:'action',id:'event-'+e.id,label:e.name,sub:()=>current(e),value:()=>draft[e.id]?'Custom':'',mark:'›',
 run:()=>{stop();selected=e;renderEvents();renderDetail();menu.enterSide('#preview-assigned:not(:disabled),#gain');}};eventRows.set(e.id,row);}return row;};
const filteredEvents=()=>AUDIO_EVENTS.filter(e=>(category==='All events'||e.category===category)&&`${e.name} ${e.category} ${current(e)}`.toLowerCase().includes(query.toLowerCase()));
function renderEvents(){
 menu.rebuild('audio','events');
 host.querySelectorAll('.bm-row[aria-current]').forEach(n=>n.removeAttribute('aria-current'));document.getElementById('event-'+selected.id)?.setAttribute('aria-current','true');
}
function renderLibrary(){const list=clips().filter(c=>c.name.toLowerCase().includes(libraryQuery.toLowerCase()));const active=draft[selected.id]?.clip===null?null:draft[selected.id]?.clip??selected.defaultClip;
 host.querySelector('#library-count')!.textContent=String(list.length);
 host.querySelector('#library-list')!.innerHTML=list.length?list.map(c=>`<div class="clip ${active===c.id?'active':''}"><span><b>${escape(c.name)}</b><small>${c.id.startsWith('upload:')?'YOUR UPLOAD':c.id.includes('/music/')?'MUSIC':'GAME LIBRARY'}</small></span><button data-preview="${escape(c.id)}" aria-label="Preview ${escape(c.name)}">▶ Preview</button><button class="use" data-use="${escape(c.id)}" aria-label="Assign ${escape(c.name)} to ${escape(selected.name)}">${listed(selected)?(playlistIds().includes(c.id)?'Added':selected.variations?'Add variation':selected.variants?'Add precursor':'Add to playlist'):(active===c.id?'Assigned':'Use clip')}</button></div>`).join(''):'<p class="empty">No matching clips. Try another search or upload your own.</p>';
 host.querySelectorAll<HTMLButtonElement>('[data-preview]').forEach(b=>b.onclick=()=>void preview(b.dataset.preview!,draft[selected.id]?.volume??1));
 host.querySelectorAll<HTMLButtonElement>('[data-use]').forEach(b=>b.onclick=()=>assign(b.dataset.use!));
}
function renderDetail(){const a=draft[selected.id],chosen=a?.clip===null?null:a?.clip??selected.defaultClip;
 host.querySelector('#detail')!.innerHTML=`<div class="detail-top"><div><p class="eyebrow">${escape(selected.category)}</p><h2>${escape(selected.name)}</h2></div><span class="tag">${a?'CUSTOM':'DEFAULT'}</span></div><p class="trigger">${escape(selected.note??'Existing game audio cue.')}</p><div class="assignment"><span class="disc" aria-hidden="true">♫</span><div><small>ASSIGNED SOUND</small><strong>${escape(current(selected))}</strong></div><button id="preview-assigned" ${chosen?'':'disabled'}>▶ Preview</button></div><div class="adjustments"><label for="gain">Volume trim <output id="gain-value">${Math.round((a?.volume??1)*100)}%</output><input id="gain" type="range" min="0" max="100" value="${Math.round((a?.volume??1)*100)}"></label><button id="silence">Make silent</button><button id="reset-event">Use game default</button></div><p class="volume-note">100% keeps the game’s original mixing level. Preview plays the clip on its own.</p>`;
 host.querySelector<HTMLButtonElement>('#preview-assigned')!.onclick=()=>{if(chosen)void preview(chosen,draft[selected.id]?.volume??1);};
 host.querySelector<HTMLButtonElement>('#silence')!.onclick=()=>assign(null);
 host.querySelector<HTMLButtonElement>('#reset-event')!.onclick=()=>{delete draft[selected.id];mark();renderDetail();message('Game default restored. Save to apply.');};
 host.querySelector<HTMLInputElement>('#gain')!.oninput=e=>{const value=Number((e.target as HTMLInputElement).value)/100;draft[selected.id]={...draft[selected.id],clip:chosen??null,volume:value};host.querySelector('#gain-value')!.textContent=Math.round(value*100)+'%';if(player)player.volume=value;mark();};
 if(hasAudioTiming(selected)){
  const offset=a?.offsetSeconds??0,orb=selected.id==='sfx:orb-filling';
  host.querySelector('#detail')!.insertAdjacentHTML('beforeend',`<section class="timing-adjustment"><div><label for="start-offset">SFX start offset <output id="offset-value">${offset>0?'+':''}${offset.toFixed(1)}s</output><input id="start-offset" type="range" min="-${AUDIO_OFFSET_LIMIT}" max="${AUDIO_OFFSET_LIMIT}" step="0.1" value="${offset}" ${chosen?'':'disabled'}></label><label class="sr-only" for="offset-seconds">Start offset in seconds</label><input id="offset-seconds" type="number" min="-${AUDIO_OFFSET_LIMIT}" max="${AUDIO_OFFSET_LIMIT}" step="0.1" value="${offset.toFixed(1)}" ${chosen?'':'disabled'}><button id="offset-reset" ${chosen?'':'disabled'}>Reset timing</button></div><p>${orb?'Relative to the energy hitting the gauge. Negative plays the full sound earlier; positive plays it later. Earliest start is when the combo banks (−1.2s). Preview includes the transfer timing.':'Negative skips that many seconds of clip lead-in; positive delays the effect. Instant actions cannot play before you perform them. Preview includes this offset.'}</p><small>← Earlier / skip lead-in <span>Later →</span></small></section>`);
  const slider=host.querySelector<HTMLInputElement>('#start-offset')!,number=host.querySelector<HTMLInputElement>('#offset-seconds')!;
  const change=(value:number,format=true)=>{if(!chosen||!Number.isFinite(value))return;stop();value=Math.round(Math.max(-AUDIO_OFFSET_LIMIT,Math.min(AUDIO_OFFSET_LIMIT,value))*10)/10;draft[selected.id]={...draft[selected.id],clip:chosen,volume:draft[selected.id]?.volume??1,offsetSeconds:value};slider.value=String(value);if(format)number.value=value.toFixed(1);host.querySelector('#offset-value')!.textContent=(value>0?'+':'')+value.toFixed(1)+'s';mark();message('Timing changed. Preview to audition; save to apply in the game.');};
  slider.oninput=()=>change(slider.valueAsNumber);number.oninput=()=>change(number.valueAsNumber,false);number.onchange=()=>change(number.valueAsNumber);
  host.querySelector<HTMLButtonElement>('#offset-reset')!.onclick=()=>change(0);
 }
 if(listed(selected)){
  const ids=playlistIds(),variations=selected.variations;
  host.querySelector('#detail')!.insertAdjacentHTML('beforeend',`<section class="playlist-editor"><h3>${variations?`Variations · ${ids.length} of ${variations}`:selected.variants?'Precursor variations':'Screen playlist'}</h3><p>${variations?`Add up to ${variations} recordings of this call from the library below. One plays each time, shuffled through every take before any repeats and never the same one twice running, so a move done over and over isn't always the same line.`:selected.variants?'Add introductory recordings below. Exactly one phrase plays before each score. Shuffle uses every phrase before repeating and avoids back-to-back repeats.':'Add songs from the library below. Songs repeat in order, or shuffle through every track before repeating.'}</p><label ${variations?'hidden':''}><input id="shuffle" type="checkbox" ${a?.shuffle?'checked':''} ${ids.length?'':'disabled'}> ${selected.variants?'Shuffle precursors':'Shuffle songs'}</label><ol>${ids.map((id,i)=>`<li><span>${escape(clips().find(c=>c.id===id)?.name??'Missing upload')}</span><button data-track-preview="${i}" aria-label="Preview playlist track ${i+1}">▶</button><button data-track-up="${i}" aria-label="Move track ${i+1} up" ${i===0?'disabled':''}>↑</button><button data-track-remove="${i}" aria-label="Remove track ${i+1}">Remove</button></li>`).join('')}</ol>${!ids.length?`<p>${variations?(a?.clip===null?'This call is silent.':'No variations yet: add recordings from the library below. The first plays alone until there are more.'):selected.variants?'No precursor: read the score only. Add one or more introductory recordings.':(a?.clip===null?'This screen is silent.':'Using the game default.')+' Add a song to create your own playlist.'}</p>`:''}</section>`);
  const saveTracks=(next:string[])=>{const offset=draft[selected.id]?.offsetSeconds;draft[selected.id]={clip:next[0]??null,volume:draft[selected.id]?.volume??1,...(offset!==undefined?{offsetSeconds:offset}:{}),...(next.length?{clips:next,shuffle:variations?true:draft[selected.id]?.shuffle??true}:{})};mark();renderDetail();};
  host.querySelector<HTMLInputElement>('#shuffle')!.onchange=e=>{draft[selected.id]={...draft[selected.id],shuffle:(e.target as HTMLInputElement).checked};mark();renderDetail();};
  host.querySelectorAll<HTMLButtonElement>('[data-track-remove]').forEach(b=>b.onclick=()=>saveTracks(ids.filter((_,i)=>i!==Number(b.dataset.trackRemove))));
  host.querySelectorAll<HTMLButtonElement>('[data-track-up]').forEach(b=>b.onclick=()=>{const next=[...ids],i=Number(b.dataset.trackUp);[next[i-1],next[i]]=[next[i],next[i-1]];saveTracks(next);});
  host.querySelectorAll<HTMLButtonElement>('[data-track-preview]').forEach(b=>b.onclick=()=>void preview(ids[Number(b.dataset.trackPreview)],draft[selected.id]?.volume??1));
 }
 if(selected.category===SCORE_VOICE_CATEGORY){
  host.querySelector('#detail')!.insertAdjacentHTML('beforeend',`<section class="playlist-editor"><h3>Preview a full wave score</h3><p>Plays one precursor, the score digits, then your optional “out of ten” recording. Uses your current edits before saving. Zero is needed for scores such as 8.03.</p><label>Wave score <input id="score-preview-value" type="number" min="0" max="10" step="0.01" value="${previewScore}"></label> <button id="score-preview-play">▶ Preview score</button><p id="score-preview-needs"></p></section>`);
  const input=host.querySelector<HTMLInputElement>('#score-preview-value')!,button=host.querySelector<HTMLButtonElement>('#score-preview-play')!,needs=host.querySelector<HTMLElement>('#score-preview-needs')!;
  const update=()=>{previewScore=input.valueAsNumber;try{const missing=missingScoreVoices(previewScore,draft,clipUrl);button.disabled=!!missing.length;needs.textContent=missing.length?'Assign audible clips for: '+missing.map(scoreVoiceName).join(', ')+'.':`Ready to read ${previewScore.toFixed(2)}.`;}catch(error){button.disabled=true;needs.textContent=String(error instanceof Error?error.message:error);}};
  input.oninput=update;update();button.onclick=async()=>{stop();const token=previewGeneration;try{scorePreviewContext??=new AudioContext();await scorePreviewContext.resume();if(token!==previewGeneration)return;message('Preparing score announcement…');const played=await scorePreview.play(previewScore);if(token!==previewGeneration)return;message(played?'Playing score '+previewScore.toFixed(2)+' with your current assignments.':scorePreview.error,!played);}catch{message('Could not start score audio. Try preview again.',true);}};
 }
 renderLibrary();
}
/** Music balance lives on the MUSIC tab's rows; they read draftMix, so a repaint shows it. */
function renderMusicMix(){menu.refresh();}
function studioInert(on:boolean){host.querySelectorAll<HTMLElement>('[data-tab="1"].bm-list,.as-editor').forEach(n=>n.inert=on);}
function render(){
 host.classList.add('audio-settings');host.querySelector(':scope>p[role=status]')?.remove();
 menu.show('audio','events');menu.show('audio','music');
 const page=menu.el('audio'),sub=page.querySelector<HTMLElement>('.bm-subtitle')!;
 sub.innerHTML=`<span id="save-state">Saved to game project</span> · <span id="custom-count">${Object.keys(draft).length}</span> custom`;
 page.querySelector('.bm-status')!.id='status';page.querySelector('[data-foot="save"]')!.id='save';
 page.insertAdjacentHTML('beforeend','<input hidden id="import" type="file" accept="application/json,.json">');
 host.querySelector<HTMLButtonElement>('#upload-trigger')!.onclick=()=>host.querySelector<HTMLInputElement>('#upload')!.click();
 host.querySelector<HTMLInputElement>('#clip-search')!.oninput=e=>{libraryQuery=(e.target as HTMLInputElement).value;renderLibrary();};
 host.querySelector<HTMLButtonElement>('#stop')!.onclick=()=>{stop();message('Preview stopped.');};
 renderEvents();renderDetail();renderMusicMix();
 host.querySelector<HTMLInputElement>('#upload')!.onchange=async e=>{const input=e.target as HTMLInputElement,files=Array.from(input.files??[]);uploading=true;try{for(const file of files){if(!/^audio\//.test(file.type)&&! /\.(mp3|wav|ogg|m4a)$/i.test(file.name))throw new Error('Choose MP3, WAV, OGG or M4A audio.');await storeUploadedClip({id:'upload:'+crypto.randomUUID(),name:file.name,blob:new Blob([file],{type:file.type.startsWith('audio/')?file.type:({wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4'}[file.name.split('.').pop()!.toLowerCase()]??'audio/mpeg')})});}renderLibrary();message(`${files.length} clip${files.length===1?'':'s'} saved to game project. Choose Use clip to assign one.`);}catch(error){renderLibrary();message(String(error),true);}uploading=false;input.value='';};
 host.querySelector<HTMLInputElement>('#import')!.onchange=async e=>{const input=e.target as HTMLInputElement,file=input.files?.[0];if(!file)return;uploading=true;try{if(file.size>150*1024*1024)throw new Error('Backup exceeds 150 MB.');const bundle=JSON.parse(await file.text());if(bundle.format!=='breakwater-audio'||bundle.version!==1)throw new Error('This is not a PUNX Pro Surfing audio backup.');const next=validateAssignments(bundle.assignments),nextMix=bundle.musicMix===undefined?{...draftMix}:validateMusicMix(bundle.musicMix);if(!Array.isArray(bundle.uploads))throw new Error('Invalid upload list.');
 const incoming=await Promise.all(bundle.uploads.map(async(c:{id:string;name:string;data:string})=>{if(typeof c.name!=='string'||typeof c.data!=='string'||!/^data:audio\/[\w.+-]+;base64,/.test(c.data))throw new Error('Invalid audio file in backup.');return {id:c.id,name:c.name,blob:await (await fetch(c.data)).blob()};}));
 const available=new Set([...BUILTIN_CLIPS.map(c=>c.id),...uploadedClips().map(c=>c.id),...incoming.map(c=>c.id)]);if(Object.values(next).some(a=>(a.clips??(a.clip?[a.clip]:[])).some(id=>!available.has(id))))throw new Error('Backup is missing an assigned clip.');
 for(const c of incoming){const replacement='upload:'+crypto.randomUUID();await storeUploadedClip({...c,id:replacement});for(const a of Object.values(next)){if(a.clip===c.id)a.clip=replacement;if(a.clips)a.clips=a.clips.map(id=>id===c.id?replacement:id);}}draft=next;draftMix=nextMix;mark();renderDetail();renderMusicMix();message('Backup loaded for review. Save changes to apply these assignments.');
 }catch(error){message('Import failed: '+String(error),true);}uploading=false;input.value='';};
}
async function exportBackup(){try{const data=await Promise.all(uploadedClips().map(async c=>({id:c.id,name:c.name,data:await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);void (async()=>{const blob=c.blob??await (await fetch(clipUrl(c.id)!)).blob();r.readAsDataURL(blob.type?blob:new Blob([blob],{type:'audio/mpeg'}));})().catch(reject);})})));const blob=new Blob([JSON.stringify({format:'breakwater-audio',version:1,assignments:draft,musicMix:draftMix,uploads:data})],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='breakwater-audio-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Backup exported, including uploaded clips and current assignments.');}catch{message('Could not export the backup. Try again.',true);}}
window.addEventListener('beforeunload',event=>{if(dirty||saving||uploading){event.preventDefault();event.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
window.addEventListener('pagehide',stop);
window.addEventListener('storage',e=>{if(e.key===AUDIO_STORAGE_KEY)message('Assignments changed in another tab. Export any unsaved edits, then reload before saving.',true);});
/* The page in the settings screens' brush look (brush-menu.ts): AUDIO with MUSIC · EVENTS · PVM · BACKUP over a menu loop.
 * EVENTS keeps the whole editor: the events as plates on the left; the chosen one's sound, trims, timing, playlist and the
 * clip library on the right (✕ / Enter on an event takes the pad or keyboard there; ○ / Esc comes back). */
const editor=document.createElement('div');editor.className='as-editor';
editor.innerHTML=`<div id="detail"></div><section class="library"><div class="library-heading"><div><p class="eyebrow">FIND THE RIGHT SOUND</p><h2>Clip library <span id="library-count"></span></h2></div><button id="upload-trigger">＋ Upload audio</button><input id="upload" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" multiple hidden></div><label class="sr-only" for="clip-search">Search audio clips</label><input id="clip-search" type="search" placeholder="Search the library…"><div id="library-list"></div><button id="stop">■ Stop preview</button></section>`;
const pvmHost=document.createElement('section');pvmHost.id='pvm-video-settings-host';
const categories=['All events',...new Set(AUDIO_EVENTS.map(e=>e.category))];
const pvmName=(n:number)=>pvmHost.querySelector(`[data-channel="${n}"] .pvm-slot-name`)?.textContent??'';
const busy=()=>saving||startupError;
const menu=createBrushMenu(host,{
 pages:[{id:'audio',title:'Audio',tabs:[
  {id:'music',label:'Music',helpAt:'bottom',rows:[
   {kind:'section',label:'Background Music'},
   {kind:'choice',id:'music-boost',label:'Music Boost',options:MUSIC_BOOST_LEVELS.map(level=>({value:level,label:level?'+'+level+'%':'Off'})),get:()=>draftMix.boost,set:v=>{draftMix.boost=Number(v);mark();},def:DEFAULT_MUSIC_MIX.boost,disabled:busy,
    help:'Bring screen playlists forward: raises all screen music, up to full volume. Your playlist trims still apply.'},
   {kind:'range',id:'air-music-level',label:'Air Trick Music',min:0,max:100,step:5,get:()=>Math.round(draftMix.airLevel*100),set:v=>{draftMix.airLevel=v/100;mark();},def:Math.round(DEFAULT_MUSIC_MIX.airLevel*100),format:v=>v+'%',disabled:busy,
    help:'How much music stays during launch and flight, as a share of its normal volume. 0% = silent · 100% = no dip. Music returns smoothly after landing.'},
   {kind:'section',label:'Sound Effects'},
   {kind:'action',id:'open-sfx-mixer',label:'SFX Mixer',value:'All Volumes',mark:'›',help:'Balance every sound effect: preview each one and set its level.',run:()=>{if(dirty||saving||uploading){message('Save your assignment changes before opening the mixer.',true);return;}stop();void sfxMixer.open();}},
   {kind:'note',text:'Use Save To Game to keep these settings, then reload open game pages. Clip previews audition the individual recording.'},
  ],visual:ringVisual(row=>row?.kind==='range'?{level:row.get()/100,label:String(row.get())}:row?.kind==='choice'?{level:.3+Number(row.get())/72,label:row.get()?'+'+row.get():'0'}:{level:.55,label:'♪'})},
  {id:'events',label:'Events',helpAt:'top',rows:()=>[
   {kind:'input',id:'event-search',label:'Find An Event',placeholder:'Tricks, menus, effects…',get:()=>query,set:v=>{query=v;renderEvents();}},
   {kind:'choice',id:'category',label:'Category',options:categories.map(c=>({value:c,label:c})),get:()=>category,set:v=>{category=String(v);renderEvents();}},
   eventsHeading,eventsEmpty,...filteredEvents().map(eventRow)],visual:slot=>{slot.append(editor);return {update(){}};}},
  {id:'pvm',label:'PVM',helpAt:'bottom',rows:[1,2,3].map(n=>({kind:'action',id:`pvm-channel-${n}`,label:`Channel ${n}`,value:()=>pvmName(n),mark:'↗',help:`Choose the movie for button ${n} on the pause menu’s PVM. It saves into the game project and is shared across browsers and ports.`,
   run:()=>pvmHost.querySelector<HTMLButtonElement>(`[data-video-upload="${n}"]`)?.click()}) satisfies BmRow),visual:slot=>{slot.append(pvmHost);return {update(){menu&&pvmHost.querySelector('details')?.setAttribute('open','');}};}},
  {id:'backup',label:'Backup',helpAt:'top',rows:[
   {kind:'action',id:'export',label:'Export Backup',mark:'↗',help:'A portable copy of your assignments, music mix and uploaded clips (movies are not included).',run:()=>void exportBackup()},
   {kind:'action',id:'import-trigger',label:'Import Backup',mark:'↗',disabled:()=>saving||uploading,help:'Load an audio backup for review. Save To Game applies it.',run:()=>host.querySelector<HTMLInputElement>('#import')!.click()},
   {kind:'note',text:'Imported audio and saved assignments live in the game project, under public/audio/user-library. Each save also keeps a previous-settings backup. Export Backup makes a portable copy. Continue and game-over slots are marked where their screens are still pending.'},
  ]},
 ],foot:[{id:'save',label:()=>saving?'Saving…':'Save To Game',key:'KeyS',keyLabel:'S',pad:'options',disabled:()=>!dirty||saving||startupError,run:()=>void saveToGame()}],back:'Main Menu'}],
 back:()=>location.assign('/?screen=home'),
});
const eventsHeading:BmRow={kind:'section',label:()=>`Game Events · ${filteredEvents().length}`};
const eventsEmpty:BmRow={kind:'note',text:'No events match. Try a different search.',hidden:()=>filteredEvents().length>0};
const pad=autoPad(menu,()=>!sfxMixer.active);
window.addEventListener('keydown',e=>{if(sfxMixer.active)return;if(menu.key(e))e.preventDefault();});
const loop=mountMenuLoopBackdrop(document.body,{loop:pickMenuLoop('home'),scrim:'soft'});
async function saveToGame(){if(saving||uploading||!dirty||startupError)return;saving=true;renderMusicMix();studioInert(true);mark();try{saved=await saveProjectAudioAssignments(draft,saved,{musicMix:draftMix,baseMusicMix:savedMix});savedMix=musicMixOrDefault(projectAudio()?.musicMix);draftMix={...savedMix};draft=structuredClone(saved);renderDetail();message('Saved to game project. Reload open game pages to hear the new assignments.');}catch(error){message(String(error instanceof Error?error.message:error)+' Your edits are still here.',true);}finally{saving=false;renderMusicMix();studioInert(false);mark();}}
const sfxMixer=createSfxMixer(()=>{saved=readAudioAssignments();draft=structuredClone(saved);mark();renderDetail();});if(import.meta.hot)import.meta.hot.dispose(()=>{sfxMixer.dispose();stop();scorePreview.dispose();void scorePreviewContext?.close();});
render();mark();message(startupMessage,startupError);host.querySelector<HTMLButtonElement>('#upload-trigger')!.disabled=startupError;const disposePvmSettings=mountPvmVideoSettings(pvmHost);pad.start();if(import.meta.hot)import.meta.hot.dispose(()=>{pad.stop();loop.dispose();});if(import.meta.hot)import.meta.hot.dispose(disposePvmSettings);void audioLibraryReady.then(()=>{renderEvents();renderDetail();});
