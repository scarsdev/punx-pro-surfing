import './replay-studio.css';
import {createSessionReplay,sampleSessionReplay,type SessionReplayFrame,type SessionReplaySample,type ReplayHighlight,type ReplayCapture} from './session-replay';
import {createClipStore,makeStoredClip,addStoredClip,createEditProject,normalizeShot,projectDuration,resolveProjectTime,shotDuration,clipReferenced,replayId,libraryBytes,LIBRARY_BYTE_LIMIT,PROJECT_LIMIT,DEFAULT_REPLAY_CAMERA,type ClipLibrary,type StoredClip,type EditProject,type EditShot,type ReplayCameraOptions} from './clip-store';
import {exportReplayFilm,replayExportExtension,replayExportSupport} from './replay-studio-export';
import {gameSoundFor,markGameSound} from './game-audio-tape';
import {clipSoundSegment,createReplaySoundPlayer,projectSoundSegments} from './replay-sound';
import {PerspectiveCamera,Vector3} from 'three';
import {createFlyControls,stick,type FlyPose} from './fly-camera';
import {applyStudioCamera,flyPoseAt,flyPoseOf,studioFocus} from './replay-studio-camera';
import {CLIP_HASHTAG,PLAYER_TAG_MAX,cleanPlayerTag,drawPlayerTag,readPlayerTag,savePlayerTag} from './player-tag';
export type {SessionReplayFrame,SessionReplaySample,ReplayHighlight} from './session-replay';
export type {ReplayCameraOptions} from './clip-store';
export {applyStudioCamera} from './replay-studio-camera';
export interface ReplayStudioOptions {
 canvas:HTMLCanvasElement;
 /** Re-render just before copying a WebGL canvas with a disposable backbuffer. */
 beforeThumbnail?:()=>void;
 /** Save the live pose, camera and settings; pause all simulation/scoring before preview starts. */
 beginPreview:()=>void;
 /** Apply pose a/b, evaluate recorded water settings/time, camera and render only. */
 render:(sample:SessionReplaySample,camera:ReplayCameraOptions,rig?:readonly string[])=>void;
 /** The names of the surfer's parts the tape is being recorded on, kept with each clip saved from it. */
 rig?:()=>readonly string[]|undefined;
 /** Whether a saved clip can still be played on today's surfer (one saved before clips kept their rig may not). */
 playable?:(clip:StoredClip)=>boolean;
 /** Restore the live scene and previous paused state on close. Called once for each begin. */
 endPreview:()=>void;
 onScreenActive?:(active:boolean)=>void;
 onMusicActive?:(active:boolean)=>void;
 onNotice?:(message:string)=>void;
}
const esc=(value:unknown)=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const seconds=(n:number)=>`${Math.floor(Math.max(0,n)/60)}:${(Math.max(0,n)%60).toFixed(1).padStart(4,'0')}`;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
/** When a clip was saved, as its roll entry and its file say it: "25 Nov 2026, 3:54 pm". */
export const clipDate=(created:number)=>new Date(created).toLocaleString('en-AU',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true});
export function createReplayStudio(options:ReplayStudioOptions){
 const store=createClipStore();let library:ClipLibrary={clips:[],projects:[]},loaded=false,storageError='',writeQueue=Promise.resolve();
 let active=false,disposed=false,playing=false,exporting=false,raf=0,lastNow=0,position=0,mode:'clip'|'edit'='clip';
 let selectedClip='',selectedShot='',projectId='',previousFocus:HTMLElement|null=null,openRequest=0;
 let camera:ReplayCameraOptions=structuredClone(DEFAULT_REPLAY_CAMERA),exportAbort:AbortController|undefined;
 let music:HTMLAudioElement|undefined,musicUrl:string|undefined,musicProject='',musicActive=false,lastFilmUrl:string|undefined;
 // The clips' own game sound (game-audio-tape.ts records it with the tape): played with the preview, mixed into the film.
 const sound=createReplaySoundPlayer();
 const root=document.createElement('section');root.id='replay-studio';root.hidden=true;root.tabIndex=-1;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Surf edit studio');
 root.innerHTML=`<header class="studio-header"><div><span class="studio-kicker">PUNX / THE CUTTING ROOM</span><h1>YOUR SURF EDIT.</h1></div><div class="studio-header-actions"><button data-action="save-15">Save last 15s</button><button data-action="save-30">Save last 30s</button><button data-action="save-45">Save last 45s</button><button data-action="close">Back to wave <span>↗</span></button></div></header>
 <div class="studio-workspace"><aside class="studio-library"><div class="studio-section-heading"><h2>CLIP ROLL</h2><output data-role="storage"></output></div><p class="studio-library-help">Nothing saves by itself. Pause and save the last 15, 30 or 45 seconds.</p><button data-action="clear-old" class="studio-subtle" hidden></button><div data-role="clips"></div><p data-role="empty">Catch a wave first, then pause and save the last 15, 30 or 45 seconds.</p></aside>
 <div class="studio-view" data-role="viewport" aria-label="Replay camera. Drag to orbit; shift-drag to pan; scroll to move closer." tabindex="0"><div class="studio-view-label"><span data-role="view-label">NO CLIP SELECTED</span><span data-role="view-speed">1×</span></div><p class="studio-camera-tip" data-role="camera-tip">DRAG TO ORBIT · SHIFT + DRAG TO PAN · SCROLL TO DOLLY</p><p class="studio-clean-hint" data-role="clean-hint" hidden>PANELS HIDDEN · H / ○ OR ESC TO BRING THEM BACK</p><div class="studio-crosshair" aria-hidden="true"></div></div>
 <aside class="studio-inspector"><span class="studio-kicker">SHOT DIRECTION</span><label>Your username<input data-field="tag" maxlength="${PLAYER_TAG_MAX}" placeholder="shown on every clip you post" autocomplete="off" spellcheck="false"></label><label>Clip name<input data-field="clip-name" maxlength="80"></label><label>Camera<select data-field="camera"><option value="jetski">Jetski tracking</option><option value="drone">Drone follow</option><option value="water">Water-level POV</option><option value="free">Free camera</option><option value="fly">Fly camera</option></select></label><div class="studio-fly" data-role="fly" hidden><label class="studio-check"><input type="checkbox" data-field="track">Track the rider <kbd>T</kbd></label><button data-action="record-fly" class="studio-record">● Record move <kbd>R</kbd></button><button data-action="clear-fly" class="studio-subtle">Clear recorded move</button><button data-action="clean-view" class="studio-subtle">Hide panels <kbd>H</kbd></button><p data-role="fly-status" aria-live="polite"></p></div><label>Lens <output data-role="lens">48°</output><input data-field="lens" aria-label="Lens angle" type="range" min="22" max="95" value="48"></label><label>Camera shake<input data-field="shake" type="range" min="0" max="1" value="0" step=".05"></label><label class="studio-check"><input type="checkbox" data-field="dof" checked>Depth of field</label><label>Shot speed<select data-field="speed"><option value="0.25">¼ speed</option><option value="0.5">½ speed</option><option value="1" selected>Normal speed</option><option value="2">2× speed</option></select></label><div class="studio-trim"><label>In / seconds<input data-field="in" type="number" step=".1" min="0"></label><label>Out / seconds<input data-field="out" type="number" step=".1" min=".1"></label></div><button data-action="add-shot" class="studio-primary">＋ Add to edit</button><button data-action="download-clip">Download clip ↓</button><button data-action="post-ig">Post to Instagram ↗</button><button data-action="delete-clip" class="studio-subtle">Delete clip</button></aside></div>
 <footer class="studio-editor"><div class="studio-transport"><button data-action="play" aria-label="Play replay">▶</button><input data-role="scrub" aria-label="Replay timeline" type="range" min="0" max="1" value="0" step=".01"><output data-role="time">0:00.0 / 0:00.0</output><button data-action="play-edit">Play edit</button></div><div class="studio-project-bar"><label class="studio-project-picker">EDIT PROJECT<select data-field="project" aria-label="Edit project"></select></label><input data-field="project-name" aria-label="Project name" maxlength="80" placeholder="Name your surf edit"><button data-action="new-project">New edit</button><button data-action="save-project">Save</button><button data-action="delete-project" class="studio-subtle">Delete edit</button><button data-action="export" class="studio-primary">Export film ↗</button></div><div class="studio-timeline" data-role="shots"></div><div class="studio-soundtrack"><label class="studio-file">＋ Soundtrack<input data-field="music-file" type="file" accept="audio/*"></label><span data-role="music-name">No soundtrack</span><label>Start <input data-field="music-offset" type="number" min="0" max="3600" step=".1" value="0">s</label><label>Level<input data-field="music-volume" type="range" min="0" max="1" step=".05" value=".7"></label><button data-action="remove-music" class="studio-subtle">Remove music</button><label title="The waves, spray, crowd and calls recorded with each clip">Game sound<input data-field="sound-volume" aria-label="Game sound level" type="range" min="0" max="1" step=".05" value="1"></label></div><div class="studio-status-row"><output data-role="status" role="status">Loading saved clips…</output><a data-role="download" hidden>DOWNLOAD FILM ↗</a><a data-role="instagram" href="https://www.instagram.com/" target="_blank" rel="noopener" hidden>OPEN INSTAGRAM ↗</a><button data-action="share-film" hidden>SHARE… ↗</button><button data-action="cancel-export" hidden>Cancel export</button></div></footer>`;
 document.body.append(root);
 const field=<T extends HTMLElement=HTMLInputElement>(name:string)=>root.querySelector<T>(`[data-field="${name}"]`)!;
 const role=<T extends HTMLElement=HTMLElement>(name:string)=>root.querySelector<T>(`[data-role="${name}"]`)!;
 const button=(name:string)=>root.querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!;
 const notice=(text:string,toast=false)=>{role('status').textContent=text;if(toast||!active)options.onNotice?.(text);};
 const project=()=>library.projects.find(p=>p.id===projectId);
 const clip=()=>library.clips.find(c=>c.id===selectedClip);
 const shot=()=>project()?.shots.find(s=>s.id===selectedShot);
 let clipSpeed=1,failedPreviewClip='';
 const playable=(c:StoredClip)=>options.playable?.(c)??true;
 /** Clips saved on an older surfer model that can no longer be played. */
 const oldClips=()=>library.clips.filter(c=>!playable(c));
 /** A delete asks twice on its own button, never in a browser dialog (the user, Nov 25 2026: "trying to delete old clips
  * but not working": the app's browser pane shows no confirm box, so every delete was refused). True on the second press. */
 let armed='',armedTimer=0;
 function sure(name:string,ask:string){
  const b=button(name);
  if(armed===name){armed='';clearTimeout(armedTimer);delete b.dataset.armed;return true;}
  if(armed)delete button(armed).dataset.armed;
  armed=name;b.dataset.armed='true';notice(`${ask} Press the button again to delete.`);
  clearTimeout(armedTimer);armedTimer=window.setTimeout(()=>{if(armed===name){armed='';delete b.dataset.armed;notice('Nothing was deleted.');}},7000);
  return false;
 }
 /** Takes clips off the roll, and any shot cut from them out of the edits. */
 function dropClips(ids:ReadonlySet<string>){
  library.clips=library.clips.filter(c=>!ids.has(c.id));for(const p of library.projects)p.shots=p.shots.filter(v=>!ids.has(v.clipId));for(const id of ids)sound.forget(id);
  if(ids.has(selectedClip)){selectedClip=library.clips[0]?.id??'';selectedShot='';mode='clip';position=0;playing=false;failedPreviewClip='';}
 }
 const duration=()=>mode==='edit'?project()?projectDuration(project()!):0:clip()?Math.max(0,clip()!.out-clip()!.in)/clipSpeed:0;
 const snapshot=()=>structuredClone(library);
 function persist(message='Edit saved on this device.'){
  if(!loaded)return;
  const state=snapshot();writeQueue=writeQueue.catch(()=>{}).then(()=>store.save(state)).then(()=>{storageError='';if(!exporting)notice(message);}).catch(error=>{storageError=error instanceof Error?error.message:String(error);notice(`Not saved: ${storageError}`,true);});
  return writeQueue;
 }
 const ready=store.load().then(saved=>{library=saved;loaded=true;projectId=library.projects[0]?.id??'';selectedClip=library.clips[0]?.id??'';notice('Choose a clip or start a new edit.');}).catch(error=>{loaded=true;storageError=String(error);notice('Saved storage is unavailable. Clips can be previewed this session; export before leaving.',true);});
 function thumbnail(){try{options.beforeThumbnail?.();const c=document.createElement('canvas');c.width=320;c.height=Math.round(320*options.canvas.height/options.canvas.width);c.getContext('2d')!.drawImage(options.canvas,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.65);}catch{return undefined;}}
 async function saveCapture(capture:ReplayCapture){
  const thumb=thumbnail(),rig=options.rig?.();
  // (Its sound: the last of it is still on its way from the audio thread, so a beat first; cut off the main thread.)
  await new Promise(resolve=>setTimeout(resolve,SOUND_SETTLE_MS));
  const clipSound=await gameSoundFor(capture.frames[0].time,capture.frames[capture.frames.length-1].time).catch(()=>undefined);
  await ready;if(disposed)return;
  try{const stored=makeStoredClip(capture.frames,capture.label,capture.kind,thumb,clipSound,rig);library=addStoredClip(library,stored);selectedClip||=library.clips[0].id;persist(`${capture.label} saved to your clip roll.`);if(active)renderLists();options.onNotice?.(`${capture.label} captured.`);return stored.id;}catch(error){notice(error instanceof Error?error.message:String(error),true);return undefined;}
 }
 const SOUND_SETTLE_MS=250;
 /** The latest capture's save: its clip's id once it is on the roll (none: it couldn't be saved). */
 let saving:Promise<string|undefined>=Promise.resolve(undefined);
 // (Recorded at 60 a second like the live game, the byte cap doubled so it still holds the same 45 s.)
 const tape=createSessionReplay({fps:60,maxBytes:64*1024*1024,onCapture:capture=>{saving=saveCapture(capture);}});
 function renderLists(){
  role('storage').textContent=`${library.clips.length}/30 · ${Math.round(libraryBytes(library)/1024/1024)} MB`;
  role('empty').hidden=library.clips.length>0;
  const old=oldClips();button('clear-old').hidden=!old.length;button('clear-old').textContent=`Delete ${old.length} old clip${old.length===1?'':'s'} that can’t play`;
  role('clips').innerHTML=library.clips.map(c=>`<button class="studio-clip ${selectedClip===c.id?'selected':''}" data-clip="${c.id}" data-old="${!playable(c)}" aria-pressed="${selectedClip===c.id}">${c.thumbnail?`<img src="${c.thumbnail}" alt="" loading="lazy">`:'<span class="studio-no-thumb">≈</span>'}<span class="studio-clip-caption"><b>${esc(c.label)}</b><time>${esc(clipDate(c.created))}</time><span>${playable(c)?esc(c.kind.replaceAll('-',' ')):'old version · can’t play'}${c.sound?' · <em title="Game sound recorded">♪</em>':''} <em>${seconds(c.out-c.in)}</em></span></span></button>`).join('');
  field<HTMLSelectElement>('project').innerHTML=library.projects.length?library.projects.map(p=>`<option value="${p.id}" ${p.id===projectId?'selected':''}>${esc(p.name)}</option>`).join(''):'<option value="">No saved edits</option>';
  const p=project();field('project-name').value=p?.name??'';
  role('shots').innerHTML=p?.shots.length?p.shots.map((s,i)=>`<div class="studio-shot ${selectedShot===s.id?'selected':''}"><button data-shot="${s.id}"><span>0${i+1} / ${esc(s.camera.mode)}</span><b>${esc(library.clips.find(c=>c.id===s.clipId)?.label??'Missing clip')}</b><small>${seconds(shotDuration(s))} · ${s.speed}×</small></button><div><button data-move="${s.id}" data-direction="-1" aria-label="Move shot ${i+1} earlier" ${i===0?'disabled':''}>←</button><button data-move="${s.id}" data-direction="1" aria-label="Move shot ${i+1} later" ${i===p.shots.length-1?'disabled':''}>→</button><button data-remove="${s.id}" aria-label="Remove shot ${i+1}">×</button></div></div>`).join(''):'<p class="studio-timeline-empty">BUILD YOUR SPONSOR-ME TAPE. Add a clip, trim the moment, choose your angle.</p>';
  role('music-name').textContent=p?.musicName??'No soundtrack';field('music-offset').value=String(p?.musicOffset??0);field('music-volume').value=String(p?.musicVolume??.7);field('sound-volume').value=String(p?.soundVolume??1);
  button('export').disabled=!p?.shots.length||exporting;button('play-edit').disabled=!p?.shots.length;button('delete-project').disabled=!p;button('save-project').disabled=!p;
  syncInspector();
 }
 function syncInspector(){
  const c=clip(),s=shot();if(s)camera=structuredClone(s.camera);
  field('clip-name').value=c?.label??'';field('clip-name').disabled=!c;if(document.activeElement!==field('tag'))field('tag').value=tag();
  const base=c?.frames[0].time??0;field('in').value=((s?.in??c?.in??0)-base).toFixed(2);field('out').value=((s?.out??c?.out??0)-base).toFixed(2);
  for(const key of ['in','out'])field(key).disabled=!c;
  field<HTMLSelectElement>('camera').value=camera.mode;
  const flying=camera.mode==='fly'&&!!camera.fly;role('fly').hidden=!flying;role('camera-tip').textContent=flying?FLY_TIP:ORBIT_TIP;root.dataset.fly=String(flying);
  if(flying){field('track').checked=!!camera.fly!.track;button('record-fly').innerHTML=recording?'■ Stop recording <kbd>R</kbd>':'● Record move <kbd>R</kbd>';button('clear-fly').disabled=!camera.fly!.path||recording;}
  field('lens').value=String(camera.fov);role('lens').textContent=`${camera.fov}°`;field('shake').value=String(camera.shake);field('dof').checked=camera.dof!==false;field<HTMLSelectElement>('speed').value=String(s?.speed??clipSpeed);
  button('add-shot').disabled=!c;button('delete-clip').disabled=!c;
  role('view-label').textContent=c?`${c.label.toUpperCase()} / ${camera.mode.toUpperCase()}`:'NO CLIP SELECTED';
 }
 function changeProject(){const p=project();if(p){p.updated=Date.now();persist();}renderLists();}
 function selectClip(id:string){stopRecording();failedPreviewClip='';playing=false;selectedClip=id;selectedShot='';mode='clip';position=0;clipSpeed=1;camera=structuredClone(DEFAULT_REPLAY_CAMERA);renderLists();syncMusic(true);renderFrame();}
 function selectShot(id:string){stopRecording();failedPreviewClip='';const p=project(),s=p?.shots.find(v=>v.id===id);if(!p||!s)return;playing=false;selectedShot=id;selectedClip=s.clipId;mode='edit';position=p.shots.slice(0,p.shots.indexOf(s)).reduce((sum,v)=>sum+shotDuration(v),0);camera=structuredClone(s.camera);syncFlyPose();renderLists();syncMusic(true);renderFrame();}
 function currentSample(t=position){
  if(mode==='edit'){const p=project(),resolved=p&&resolveProjectTime(p,library.clips,t);return resolved?{clipId:resolved.clip.id,sample:sampleSessionReplay(resolved.clip.frames,resolved.time),camera:resolved.shot.camera,speed:resolved.shot.speed,label:resolved.clip.label,rig:resolved.clip.rig}:undefined;}
  const c=clip();return c?{clipId:c.id,sample:sampleSessionReplay(c.frames,Math.min(c.out,c.in+t*clipSpeed)),camera,speed:clipSpeed,label:c.label,rig:c.rig}:undefined;
 }
 function renderFrame(t=position){
  const value=currentSample(t);if(value?.sample&&(exporting||failedPreviewClip!==value.clipId)){try{options.render(value.sample,value.camera,value.rig);}catch(error){if(exporting)throw error;playing=false;failedPreviewClip=value.clipId;notice(`This clip can’t be played: ${error instanceof Error?error.message:String(error)}`);}}
  const total=duration();role<HTMLInputElement>('scrub').max=String(total||1);role<HTMLInputElement>('scrub').value=String(t);role('time').textContent=`${seconds(t)} / ${seconds(total)}`;
  role('view-speed').textContent=`${value?.speed??1}×`;if(value)role('view-label').textContent=`${recording?'● REC · ':''}${value.label.toUpperCase()} / ${value.camera.mode.toUpperCase()}`;
  button('play').textContent=playing?'Ⅱ':'▶';button('play').setAttribute('aria-label',playing?'Pause replay':'Play replay');root.dataset.previewTime=String(value?.sample?.worldTime??0);
 }
 function setMusicActive(value:boolean){if(musicActive!==value){musicActive=value;options.onMusicActive?.(value);}}
 function clearMusic(){music?.pause();if(music){music.removeAttribute('src');music.load();}music=undefined;if(musicUrl)URL.revokeObjectURL(musicUrl);musicUrl=undefined;musicProject='';setMusicActive(false);}
 const soundLevel=()=>mode==='edit'?project()?.soundVolume??1:1;
 function soundSegments(){
  if(mode==='edit'){const p=project();return p?projectSoundSegments(p,library.clips):[];}
  const c=clip(),segment=c&&clipSoundSegment(c,c.in,c.out,clipSpeed);return segment?[segment]:[];
 }
 /** The clips' game sound follows the playhead: started from it on play or a seek, stopped with the picture. */
 function syncSound(seek:boolean){
  if(!active||!playing||exporting||document.hidden){sound.stop();return;}
  if(seek||!sound.active)sound.play(soundSegments(),library.clips,()=>position,soundLevel());
 }
 function syncMusic(seek=false){
  syncSound(seek);
  const p=mode==='edit'?project():undefined;
  if(!active||!playing||!p?.music||exporting||document.hidden){music?.pause();setMusicActive(false);return;}
  const key=`${p.id}:${p.musicName}:${p.music.size}`;
  if(key!==musicProject){clearMusic();music=new Audio();musicUrl=URL.createObjectURL(p.music);music.src=musicUrl;music.loop=true;music.onerror=()=>{clearMusic();notice('This browser cannot decode that soundtrack. Choose another audio file.');};musicProject=key;seek=true;}
  music!.volume=p.musicVolume;
  const target=p.musicOffset+position;
  if(seek&&music!.readyState>=1){try{music!.currentTime=Number.isFinite(music!.duration)&&music!.duration>0?target%music!.duration:target;}catch{/* Metadata may still be loading. */}}
  else if(seek)music!.onloadedmetadata=()=>{if(music&&project()?.id===p.id){music.currentTime=music.duration>0?target%music.duration:0;}};
  setMusicActive(true);void music!.play().catch(()=>{setMusicActive(false);notice('Click Play again to enable the uploaded soundtrack.');});
 }
 // The fly camera (the player, Oct 2026: "make the fly around work in replay mode so i can capture the most amazing
 // angles of tricks"): fly it through the replay as it plays (slow it down with the shot speed), keep the rider
 // framed (T), record the move (R) for the edit and its export, and hide the panels (H) for a clean frame.
 const flyControls=createFlyControls(),flyPose:FlyPose={position:new Vector3(),velocity:new Vector3(),yaw:0,pitch:0},scratch=new PerspectiveCamera(),aim=new Vector3();
 let recording=false,recordKeys:number[]=[],following=false,flyIdle=0,flyDirty=false;
 const FLY_TIP='W A S D / L-STICK FLY · DRAG / R-STICK LOOK · E Q / R2 L2 UP DOWN · SHIFT / R1 FAST · T / △ TRACK · R / □ RECORD · SPACE / ✕ PLAY · H / ○ PANELS';
 const ORBIT_TIP='DRAG / R-STICK ORBIT · SHIFT + DRAG PAN · SCROLL / L2 R2 DOLLY · ← → / D-PAD REWIND · ↑ ↓ / D-PAD CAMERA · SPACE / ✕ PLAY · H / ○ PANELS';
 const gamepad=()=>typeof navigator!=='undefined'&&navigator.getGamepads?Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard')??undefined:undefined;
 /** Starts the fly camera where the shot's camera stands now, looking where it looks. */
 function beginFly(from:ReplayCameraOptions){
  if(!camera.fly){const value=currentSample();let pose:[number,number,number,number,number]=[0,6,0,0,-.2];
   if(value?.sample){applyStudioCamera(scratch,value.sample,from.mode==='fly'?{...from,mode:DEFAULT_REPLAY_CAMERA.mode}:from);pose=flyPoseOf(scratch);}
   camera.fly={pose,track:false};}
  flyControls.hold(gamepad());syncFlyPose();
 }
 /** The live fly camera to the shot's: its recorded move at the playhead when it has one, else where it stands. */
 function syncFlyPose(){
  const f=camera.fly;if(camera.mode!=='fly'||!f)return;const value=currentSample();
  const [x,y,z,yaw,pitch]=value?.sample?flyPoseAt(f,value.sample.time):f.pose;flyPose.position.set(x,y,z);flyPose.velocity.set(0,0,0);flyPose.yaw=yaw;flyPose.pitch=pitch;following=!!f.path;
 }
 function saveFlyCamera(){const s=shot();if(s&&mode==='edit'){s.camera=structuredClone(camera);changeProject();}else syncInspector();}
 function setTrack(on:boolean){const f=camera.fly;if(!f)return;f.track=on;field('track').checked=on;saveFlyCamera();}
 let cleanHint:ReturnType<typeof setTimeout>|undefined;
 function setClean(on:boolean){root.dataset.clean=String(on);clearTimeout(cleanHint);role('clean-hint').hidden=!on;if(on)cleanHint=setTimeout(()=>{role('clean-hint').hidden=true;},2600);}
 function toggleRecording(){
  if(recording){stopRecording();return;}
  const f=camera.fly;if(camera.mode!=='fly'||!f||!duration()||exporting)return;
  recording=true;recordKeys=[];following=false;delete f.path;root.dataset.recording='true';
  if(position>=duration()-.05)position=0;playing=true;syncMusic(true);syncInspector();
  notice('Recording your camera move: fly it! R, □ or Space stops it.');
 }
 function stopRecording(){
  if(!recording)return;recording=false;root.dataset.recording='false';const f=camera.fly;
  if(f&&recordKeys.length>=12){f.path=recordKeys;following=true;notice(`Camera move recorded (${seconds(recordKeys[recordKeys.length-6]-recordKeys[0])} of the clip). Play to watch it; Add to edit and Export film keep it.`);}
  else notice('Too short to keep: fly for a moment while the clip plays.');
  recordKeys=[];saveFlyCamera();
 }
 /** Each studio frame while the fly camera is chosen: the pad and keys fly it, and it is kept (and recorded). */
 function flyStep(dt:number){
  if(camera.mode!=='fly'||!camera.fly)return;
  // In an edit the shot under the playhead is the one being flown.
  if(mode==='edit'&&!recording){const before=selectedShot;cameraAtPlayhead();if(selectedShot!==before)syncFlyPose();if(camera.mode!=='fly'||!camera.fly)return;}
  const f=camera.fly,pad=gamepad();
  if(flyControls.pressed(pad,0))actions.play();
  if(flyControls.pressed(pad,2))toggleRecording();
  if(flyControls.pressed(pad,3))setTrack(!f.track);
  if(flyControls.pressed(pad,1))setClean(root.dataset.clean!=='true');
  if(camera.mode!=='fly'||camera.fly!==f)return;
  const flown=flyControls.fly(flyPose,dt,pad,!f.track);
  if(flown.asked&&!recording)following=false;
  const value=currentSample();
  if(following&&f.path&&value?.sample){const [x,y,z,yaw,pitch]=flyPoseAt(f,value.sample.time);flyPose.position.set(x,y,z);flyPose.yaw=yaw;flyPose.pitch=pitch;}
  else{
   // Tracking: whatever the lens flies, it turns to keep the rider in the middle of the frame.
   if(f.track&&value?.sample){const d=studioFocus(value.sample,camera,aim).sub(flyPose.position);flyPose.yaw=Math.atan2(-d.x,-d.z);flyPose.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));}
   f.pose=[flyPose.position.x,flyPose.position.y,flyPose.position.z,flyPose.yaw,flyPose.pitch];
   if(flown.asked){flyDirty=true;flyIdle=0;}else if(flyDirty&&!recording&&(flyIdle+=dt)>.4){flyDirty=false;saveFlyCamera();}
  }
  if(recording&&playing&&value?.sample){const t=value.sample.time,last=recordKeys.length?recordKeys[recordKeys.length-6]:-Infinity;
   if(t>last+1/240)recordKeys.push(t,flyPose.position.x,flyPose.position.y,flyPose.position.z,flyPose.yaw,flyPose.pitch);}
  // The selected shot plays what is being flown.
  const s=shot();if(s&&mode==='edit'&&s.camera!==camera)s.camera=camera;
  role('fly-status').textContent=recording?`● RECORDING · ${seconds(recordKeys.length?recordKeys[recordKeys.length-6]-recordKeys[0]:0)}`
   :`${f.path?`Recorded move · ${seconds(f.path[f.path.length-6]-f.path[0])}${following?'':' · flying live'}`:'Live: fly to frame the shot'} · ${Math.round(flown.speed)} m/s · ${Math.round(flyPose.position.y)} m up`;
 }
 const CAMERAS:readonly ReplayCameraOptions['mode'][]=['jetski','drone','water','free','fly'];
 /** The shot's camera changed to `mode` (the list, the D-pad, the arrow keys): flying starts where the last one stood. */
 function setCameraMode(mode:ReplayCameraOptions['mode']){
  const before=structuredClone(camera);stopRecording();camera.mode=mode;field<HTMLSelectElement>('camera').value=mode;
  // Flying starts where the last camera stood; the keys then fly it, not the list.
  if(camera.mode==='fly'){beginFly(before);role('viewport').focus({preventScroll:true});}setShotCamera();
 }
 const cycleCamera=(step:number)=>setCameraMode(CAMERAS[(CAMERAS.indexOf(camera.mode)+step+CAMERAS.length)%CAMERAS.length]);
 /** Run the playhead by `seconds` (back: negative), paused: the D-pad's and the arrow keys' rewind. */
 function nudge(seconds:number){if(!duration())return;stopRecording();playing=false;position=clamp(position+seconds,0,duration());if(camera.fly?.path)syncFlyPose();syncMusic(true);renderFrame();}
 /** The pad for every camera (the fly camera's sticks and buttons are its own, flyStep): ✕ plays and pauses, the
  * D-pad's ← → rewind and run on through the replay while held, its ↑ ↓ change the camera, the right stick orbits it
  * and L2 / R2 pull it back and in, ○ the panels, OPTIONS back to the wave. */
 function padStep(dt:number){
  const pad=gamepad();if(!pad)return;
  if(flyControls.pressed(pad,9)){close();return;}
  const flying=camera.mode==='fly'&&!!camera.fly;
  if(!flying){if(flyControls.pressed(pad,0))actions.play();if(flyControls.pressed(pad,1))setClean(root.dataset.clean!=='true');}
  if(flyControls.pressed(pad,12))cycleCamera(-1);else if(flyControls.pressed(pad,13))cycleCamera(1);
  const run=(pad.buttons[15]?.pressed?1:0)-(pad.buttons[14]?.pressed?1:0);if(run)nudge(run*dt);
  if(camera.mode==='fly')return;
  const x=stick(pad.axes[2]??0),y=stick(pad.axes[3]??0),zoom=(pad.buttons[6]?.value??0)-(pad.buttons[7]?.value??0);
  if(!x&&!y&&Math.abs(zoom)<.05)return;
  cameraAtPlayhead();camera.mode='free';field<HTMLSelectElement>('camera').value='free';
  camera.yaw-=x*dt*2.2;camera.pitch=clamp(camera.pitch+y*dt*1.6,-1.2,1.35);camera.distance=clamp(camera.distance*Math.exp(zoom*dt*1.4),2,65);
  const s=shot();if(s){s.camera=structuredClone(camera);clearTimeout(cameraSaveTimer);cameraSaveTimer=setTimeout(()=>changeProject(),250);}else syncInspector();
  renderFrame();
 }
 function tick(now:number){if(!active||disposed)return;const dt=Math.min(.1,Math.max(0,(now-lastNow)/1000));lastNow=now;
  if(!exporting&&!document.hidden){padStep(dt);if(!active)return;if(playing){position=Math.min(duration(),sound.position()??position+dt);if(position>=duration()){playing=false;stopRecording();syncMusic();}}else if(sound.active)sound.stop();flyStep(dt);try{renderFrame();}catch(error){notice(`Replay could not render: ${String(error)}`,true);close();return;}}
  raf=requestAnimationFrame(tick);
 }
 function ensureProject(){let p=project();if(!p){if(library.projects.length>=PROJECT_LIMIT)throw new Error('Delete an old edit before creating another.');p=createEditProject();library.projects.unshift(p);projectId=p.id;}return p;}
 function commitInspector(){
  const c=clip(),p=project();
  if(p)p.name=field('project-name').value.trim()||p.name;
  if(!c)return;
  c.label=field('clip-name').value.trim()||c.label;
  const base=c.frames[0].time,s=shot();
  const normalized=normalizeShot({id:s?.id??'',clipId:c.id,in:base+Number(field('in').value),out:base+Number(field('out').value),speed:s?.speed??clipSpeed,camera},c);
  if(s){s.in=normalized.in;s.out=normalized.out;}else{c.in=normalized.in;c.out=normalized.out;}
 }
 function addShot(){commitInspector();const c=clip();if(!c)return;const source=shot();const p=ensureProject();if(p.shots.length>=30){notice('An edit can contain up to 30 shots.');return;}const s=normalizeShot({id:replayId(),clipId:c.id,in:source?.in??c.in,out:source?.out??c.out,speed:source?.speed??clipSpeed,camera:structuredClone(camera)},c);p.shots.push(s);selectedShot=s.id;changeProject();selectShot(s.id);}
 function setShotCamera(){const s=shot();if(s){s.camera=structuredClone(camera);changeProject();}else syncInspector();renderFrame();}
 async function open(){const request=++openRequest;tape.flush();await ready;if(disposed||active||request!==openRequest)return;previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
  options.beginPreview();active=true;flyControls.hold(gamepad());root.hidden=false;document.body.classList.add('replay-studio-active');options.onScreenActive?.(true);selectedClip||=library.clips[0]?.id??'';position=0;playing=false;renderLists();root.focus({preventScroll:true});lastNow=performance.now();raf=requestAnimationFrame(tick);
  if(storageError)notice('Saved storage is unavailable. Export clips before leaving this session.');
  else if(!tag())notice('Create your username (under SHOT DIRECTION): it is shown in the corner of every clip you post.');
 }
 function close(){openRequest++;if(!active)return;stopRecording();setClean(false);flyControls.clear();exportAbort?.abort();playing=false;cancelAnimationFrame(raf);clearMusic();sound.stop();active=false;root.hidden=true;document.body.classList.remove('replay-studio-active');options.endPreview();options.onScreenActive?.(false);if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});}
 /** Records a film off the canvas (an edit, or one clip as it is framed) and offers it as a download. */
 async function recordFilm(film:{name:string;duration:number;segments:()=>ReturnType<typeof projectSoundSegments>;music?:Blob;musicOffset?:number;musicVolume?:number;soundVolume:number;start:()=>void;download?:boolean;/** For Instagram: the caption is copied and its link shown. */instagram?:string}){
  if(exporting)return;const supported=replayExportSupport();if(!supported){notice('Film export needs a browser with canvas recording, such as Chrome or Edge. Your clips and edits are saved.');return;}
  await persist();film.start();position=0;playing=false;clearMusic();sound.stop();exporting=true;root.dataset.exporting='true';button('cancel-export').hidden=false;exportAbort=new AbortController();setMusicActive(true);
  for(const control of Array.from(root.querySelectorAll<HTMLInputElement|HTMLButtonElement|HTMLSelectElement>('input,select,button')))if(control!==button('cancel-export')&&control!==button('close'))control.disabled=true;
  try{const segments=await sound.resolve(film.segments(),library.clips);
   const blob=await exportReplayFilm({canvas:options.canvas,duration:film.duration,render:t=>{position=t;renderFrame(t);},music:film.music,musicOffset:film.musicOffset??0,musicVolume:film.musicVolume??0,sound:segments.length?{segments,volume:film.soundVolume}:undefined,overlay:tag()?(ctx,w,h)=>drawPlayerTag(ctx,w,h,tag()):undefined,signal:exportAbort.signal,progress:t=>notice(`Recording ${seconds(t)} / ${seconds(film.duration)} · keep this tab visible.`)});
   if(lastFilmUrl)URL.revokeObjectURL(lastFilmUrl);lastFilmUrl=URL.createObjectURL(blob);const link=role<HTMLAnchorElement>('download');link.href=lastFilmUrl;const ext=replayExportExtension(blob.type||supported);link.download=`${film.name.replace(/[^a-z0-9 _.-]/gi,' ').replace(/\s+/g,' ').trim()||'PUNX Pro Surfing'}.${ext}`;link.textContent=`DOWNLOAD ${ext.toUpperCase()} ↗`;link.hidden=false;root.dataset.exportBytes=String(blob.size);root.dataset.exportType=blob.type;
   // (A single clip goes straight to the Downloads folder, ready to AirDrop; the link stays for another copy.)
   if(film.download)link.click();
   // (Kept for the share sheet, where the browser has one that takes a video file.)
   lastFilm=new File([blob],link.download,{type:blob.type||supported});lastCaption=film.instagram??CLIP_HASHTAG;
   role('instagram').hidden=!film.instagram;button('share-film').hidden=!canShareFilm();
   notice(film.instagram?`${ext.toUpperCase()} saved to your downloads${copied?` and the caption “${film.instagram}” is copied`:''}. Open Instagram, start a new post, choose the file${copied?' and paste the caption':` and add ${CLIP_HASHTAG}`}.`
    :film.download?`${ext.toUpperCase()} saved to your downloads: AirDrop it to your phone to post it.`:`Film ready. Download your ${ext.toUpperCase()}; the saved edit remains editable.`);
  }catch(error){notice(error instanceof DOMException&&error.name==='AbortError'?'Export cancelled. Nothing was changed.':`Export failed: ${error instanceof Error?error.message:String(error)}`,true);close();}
  finally{exporting=false;exportAbort=undefined;root.dataset.exporting='false';setMusicActive(false);button('cancel-export').hidden=true;for(const control of Array.from(root.querySelectorAll<HTMLInputElement|HTMLButtonElement|HTMLSelectElement>('input,select,button')))control.disabled=false;position=0;renderLists();renderFrame();}
 }
 let lastFilm:File|undefined,lastCaption='',copied=false;
 const tag=()=>readPlayerTag();
 const canShareFilm=()=>{try{return !!lastFilm&&!!navigator.canShare?.({files:[lastFilm]});}catch{return false;}};
 /** A clip goes out under the player's username: asked for here the first time (the user, Nov 25 2026: "Ask each user to
  * create a username"). False while there is none. */
 function needTag(){
  if(tag())return true;
  notice('Create your username first: it is shown in the corner of every clip you post.');field('tag').focus();return false;
 }
 async function exportFilm(){stopRecording();setClean(false);commitInspector();const p=project();if(!p?.shots.length)return;
  await recordFilm({name:p.name||'PUNX Pro Surfing edit',duration:projectDuration(p),segments:()=>projectSoundSegments(p,library.clips),music:p.music,musicOffset:p.musicOffset,musicVolume:p.musicVolume,soundVolume:p.soundVolume??1,start:()=>{mode='edit';}});
 }
 /** The selected clip as a video file, as it is framed here: its camera, its speed and its own game sound (the user,
  * Nov 25 2026: "users can download said saved clip so they can airdrop it to their phone and post to socials"). */
 async function downloadClip(instagram=false){stopRecording();setClean(false);commitInspector();const c=clip();if(!c||!needTag())return;
  if(!playable(c)){notice('This clip was saved with an older version of the game and can no longer be played or downloaded.');return;}
  const speed=shot()?.speed??clipSpeed,from=c.in,to=c.out;
  // (The caption is copied on the press itself: a browser allows that only in answer to one.)
  copied=false;if(instagram){try{await navigator.clipboard.writeText(CLIP_HASHTAG);copied=true;}catch{/* typed by hand instead */}}
  await recordFilm({name:`PUNX ${c.label} ${clipDate(c.created)}`,duration:Math.max(.1,to-from)/speed,segments:()=>{const segment=clipSoundSegment(c,from,to,speed);return segment?[segment]:[];},soundVolume:1,download:true,...(instagram?{instagram:CLIP_HASHTAG}:{}),
   start:()=>{const held=structuredClone(camera);selectedShot='';mode='clip';clipSpeed=speed;camera=held;}});
 }
 const actions:Record<string,()=>void|Promise<void>>={
  close,
  ...Object.fromEntries([15,30,45].map(n=>[`save-${n}`,()=>{if(!tape.captureRecent('Free surf',n))notice('Surf for at least a moment before saving a clip.');}])),
  'download-clip':()=>downloadClip(),
  // Instagram takes posts only from its own app and site, so the clip is made ready for it: saved as a file, the
  // caption copied, and Instagram a click away (or the share sheet, where the browser has one).
  'post-ig':()=>downloadClip(true),
  'share-film':async()=>{if(!canShareFilm())return;try{await navigator.share({files:[lastFilm!],text:lastCaption});}catch{/* closed without sharing */}},
  'clear-old':()=>{const old=oldClips();if(!old.length||!sure('clear-old',`Delete ${old.length} old clip${old.length===1?'':'s'} from this device? They were saved with an older version of the game and can no longer be played.`))return;dropClips(new Set(old.map(c=>c.id)));persist(`${old.length} old clip${old.length===1?'':'s'} deleted.`);renderLists();renderFrame();},
  play:()=>{if(!duration())return;if(recording){stopRecording();playing=false;syncMusic();renderFrame();return;}if(position>=duration())position=0;playing=!playing;
   // Played again, a recorded move takes the camera back.
   if(playing&&camera.mode==='fly'&&camera.fly?.path)syncFlyPose();syncMusic(true);renderFrame();},
  'record-fly':()=>toggleRecording(),
  'clear-fly':()=>{const f=camera.fly;if(!f?.path)return;stopRecording();delete f.path;following=false;saveFlyCamera();notice('Recorded move cleared. The fly camera stands where you leave it.');},
  'clean-view':()=>setClean(true),
  'play-edit':()=>{const first=project()?.shots[0];if(!first)return;selectShot(first.id);playing=true;syncMusic(true);},'add-shot':addShot,
  'new-project':()=>{if(library.projects.length>=PROJECT_LIMIT){notice('You have 12 saved edits. Delete an old edit to create another.');return;}const p=createEditProject(`Surf edit ${library.projects.length+1}`);library.projects.unshift(p);projectId=p.id;selectedShot='';mode='clip';position=0;playing=false;clearMusic();changeProject();},
  'save-project':()=>{commitInspector();persist();renderLists();},'delete-project':()=>{const p=project();if(!p)return;if(!sure('delete-project',`Delete “${p.name}”? Your original clips will remain.`))return;library.projects=library.projects.filter(v=>v.id!==p.id);projectId=library.projects[0]?.id??'';selectedShot='';playing=false;mode='clip';position=0;clearMusic();persist('Edit deleted. Original clips kept.');renderLists();},
  'delete-clip':()=>{const c=clip();if(!c)return;if(playable(c)&&clipReferenced(library,c.id)){notice('This clip is used in an edit. Remove its shots from your edits before deleting the original.');return;}if(!sure('delete-clip',`Delete “${c.label}” from this device?`))return;dropClips(new Set([c.id]));persist('Clip deleted.');renderLists();renderFrame();},
  'remove-music':()=>{const p=project();if(p){p.music=undefined;p.musicName=undefined;clearMusic();changeProject();}}, export:exportFilm,'cancel-export':()=>exportAbort?.abort(),
 };
 root.addEventListener('click',event=>{const target=event.target instanceof Element?event.target.closest<HTMLElement>('button'):null;if(!target)return;
  if(target.dataset.clip){selectClip(target.dataset.clip);return;}if(target.dataset.shot){selectShot(target.dataset.shot);return;}
  const p=project();if(p&&target.dataset.move){const i=p.shots.findIndex(s=>s.id===target.dataset.move),j=i+Number(target.dataset.direction);if(i>=0&&j>=0&&j<p.shots.length){[p.shots[i],p.shots[j]]=[p.shots[j],p.shots[i]];playing=false;position=0;changeProject();}return;}
  if(p&&target.dataset.remove){p.shots=p.shots.filter(s=>s.id!==target.dataset.remove);if(selectedShot===target.dataset.remove)selectedShot='';playing=false;position=0;changeProject();return;}
  const action=target.dataset.action;if(action)void actions[action]?.();
 });
 field('clip-name').addEventListener('change',()=>{const c=clip();if(c){c.label=field('clip-name').value.trim()||'Untitled clip';persist();renderLists();}});
 field('project-name').addEventListener('change',()=>{const p=project();if(p){p.name=field('project-name').value.trim()||'Untitled edit';changeProject();}});
 field('project').addEventListener('change',()=>{projectId=field<HTMLSelectElement>('project').value;selectedShot='';playing=false;position=0;mode='edit';clearMusic();const first=project()?.shots[0];if(first)selectShot(first.id);else renderLists();});
 field('camera').addEventListener('change',()=>setCameraMode(field<HTMLSelectElement>('camera').value as ReplayCameraOptions['mode']));
 field('track').addEventListener('change',()=>setTrack(field('track').checked));
 field('lens').addEventListener('input',()=>{camera.fov=Number(field('lens').value);role('lens').textContent=`${camera.fov}°`;const s=shot();if(s)s.camera.fov=camera.fov;renderFrame();});field('lens').addEventListener('change',()=>setShotCamera());
 field('tag').addEventListener('input',()=>{const clean=cleanPlayerTag(field('tag').value);if(clean!==field('tag').value)field('tag').value=clean;});
 field('tag').addEventListener('change',()=>{const saved=savePlayerTag(field('tag').value);field('tag').value=saved;notice(saved?`You post as @${saved}. It rides in the corner of every clip.`:'No username: clips cannot be downloaded or posted without one.');});
 field('dof').addEventListener('change',()=>{camera.dof=field('dof').checked;const s=shot();if(s)s.camera.dof=camera.dof;setShotCamera();renderFrame();});
 field('shake').addEventListener('input',()=>{camera.shake=Number(field('shake').value);const s=shot();if(s)s.camera.shake=camera.shake;renderFrame();});field('shake').addEventListener('change',()=>setShotCamera());
 field('speed').addEventListener('change',()=>{const s=shot();if(s){s.speed=Number(field<HTMLSelectElement>('speed').value);changeProject();}else clipSpeed=Number(field<HTMLSelectElement>('speed').value);playing=false;position=0;syncMusic();renderFrame();});
 const trim=()=>{const c=clip();if(!c)return;const base=c.frames[0].time,start=base+Number(field('in').value),end=base+Number(field('out').value),s=shot();const normalized=normalizeShot({id:s?.id??'',clipId:c.id,in:start,out:end,speed:s?.speed??1,camera},c);if(s){s.in=normalized.in;s.out=normalized.out;changeProject();}else{c.in=normalized.in;c.out=normalized.out;persist();renderLists();}playing=false;position=0;syncMusic();renderFrame();};field('in').addEventListener('change',trim);field('out').addEventListener('change',trim);
 role('scrub').addEventListener('input',()=>{stopRecording();position=Number(role<HTMLInputElement>('scrub').value);playing=false;if(camera.fly?.path)syncFlyPose();syncMusic(true);renderFrame();});
 field('music-file').addEventListener('change',async()=>{const file=field('music-file').files?.[0];if(!file)return;try{if(file.size>40*1024*1024)throw new Error('Choose a soundtrack smaller than 40 MB.');const p=ensureProject();if(libraryBytes(library)-(p.music?.size??0)+file.size>LIBRARY_BYTE_LIMIT)throw new Error('Delete unused clips to make room for this soundtrack.');p.music=file;p.musicName=file.name;p.musicOffset=0;clearMusic();changeProject();}catch(error){notice(String(error));}finally{field('music-file').value='';}});
 field('music-offset').addEventListener('change',()=>{const p=project();if(p){p.musicOffset=clamp(Number(field('music-offset').value)||0,0,3600);changeProject();syncMusic(true);}});
 field('music-volume').addEventListener('input',()=>{const p=project();if(p){p.musicVolume=Number(field('music-volume').value);if(music)music.volume=p.musicVolume;}});field('music-volume').addEventListener('change',()=>changeProject());
 field('sound-volume').addEventListener('input',()=>{const p=project();if(p){p.soundVolume=Number(field('sound-volume').value);if(mode==='edit')sound.setVolume(p.soundVolume);}});field('sound-volume').addEventListener('change',()=>changeProject());
 let pointer:{id:number;x:number;y:number;pan:boolean}|undefined,cameraSaveTimer:ReturnType<typeof setTimeout>|undefined;
 const cameraAtPlayhead=()=>{if(mode==='edit'){const p=project(),resolved=p&&resolveProjectTime(p,library.clips,position);if(resolved&&selectedShot!==resolved.shot.id){selectedShot=resolved.shot.id;selectedClip=resolved.clip.id;camera=structuredClone(resolved.shot.camera);syncInspector();}}};
 role('viewport').addEventListener('pointerdown',event=>{if(exporting||event.button!==0)return;cameraAtPlayhead();pointer={id:event.pointerId,x:event.clientX,y:event.clientY,pan:event.shiftKey};role('viewport').setPointerCapture(event.pointerId);role('viewport').focus({preventScroll:true});
  // Flying looks round as it plays; the orbit camera holds the frame still to be placed.
  if(camera.mode!=='fly'){playing=false;syncMusic();}});
 role('viewport').addEventListener('pointermove',event=>{if(!pointer||pointer.id!==event.pointerId)return;const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;pointer.x=event.clientX;pointer.y=event.clientY;if(camera.mode==='fly'){flyControls.drag(dx,dy);return;}camera.mode='free';if(pointer.pan){const scale=camera.distance*.0015;camera.pan[0]-=dx*scale*Math.cos(camera.yaw);camera.pan[2]+=dx*scale*Math.sin(camera.yaw);camera.pan[1]+=dy*scale;}else{camera.yaw-=dx*.008;camera.pitch=clamp(camera.pitch+dy*.006,-1.2,1.35);}const s=shot();if(s)s.camera=structuredClone(camera);field<HTMLSelectElement>('camera').value='free';renderFrame();});
 const endPointer=()=>{if(pointer){pointer=undefined;if(camera.mode!=='fly')setShotCamera();}};role('viewport').addEventListener('pointerup',endPointer);role('viewport').addEventListener('pointercancel',endPointer);role('viewport').addEventListener('lostpointercapture',endPointer);
 role('viewport').addEventListener('wheel',event=>{if(exporting)return;event.preventDefault();if(camera.mode==='fly'){flyControls.wheel(event.deltaY);return;}cameraAtPlayhead();camera.distance=clamp(camera.distance*Math.exp(event.deltaY*.001),2,65);const s=shot();if(s){s.camera=structuredClone(camera);clearTimeout(cameraSaveTimer);cameraSaveTimer=setTimeout(()=>changeProject(),250);}renderFrame();},{passive:false});
 const key=(event:KeyboardEvent)=>{if(!active)return;event.stopImmediatePropagation();const input=event.target instanceof Element&&!!event.target.closest('input,select,textarea');
  // (Typing a name keeps its keys; the fly camera takes the rest, even from a focused list or slider.)
  const typing=event.target instanceof Element&&!!event.target.closest('textarea,input:not([type=range]):not([type=checkbox]):not([type=file])');
  if(event.code==='Escape'){event.preventDefault();if(root.dataset.clean==='true')setClean(false);else close();}else if(event.code==='Space'&&!input){event.preventDefault();actions.play();}
  else if(event.code==='KeyH'&&!typing&&!exporting){event.preventDefault();if(!event.repeat)setClean(root.dataset.clean!=='true');}
  else if(camera.mode!=='fly'&&!input&&!exporting&&['ArrowLeft','ArrowRight'].includes(event.code)){event.preventDefault();nudge((event.code==='ArrowLeft'?-1:1)*(event.shiftKey?1:1/30));}
  else if(camera.mode!=='fly'&&!input&&!exporting&&['ArrowUp','ArrowDown'].includes(event.code)){event.preventDefault();if(!event.repeat)cycleCamera(event.code==='ArrowUp'?-1:1);}
  else if(camera.mode==='fly'&&!typing&&!exporting&&['KeyR','KeyT'].includes(event.code)){event.preventDefault();if(!event.repeat){if(event.code==='KeyR')toggleRecording();else setTrack(!camera.fly?.track);}}
  else if(camera.mode==='fly'&&!typing&&!exporting&&event.code!=='Space'&&flyControls.keydown(event.code)){event.preventDefault();}
  else if(event.code==='Tab'){const focusable=Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(e=>!e.hidden&&e.offsetParent!==null),first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===root)){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}};
 const keyup=(event:KeyboardEvent)=>{if(active)event.stopImmediatePropagation();flyControls.keyup(event.code);};window.addEventListener('keydown',key,true);window.addEventListener('keyup',keyup,true);
 const blur=()=>flyControls.clear();window.addEventListener('blur',blur);
 const visibility=()=>{if(document.hidden){playing=false;syncMusic();if(exporting){notice('Export stopped because the tab was hidden. Your saved edit is unchanged.',true);close();}}lastNow=performance.now();};document.addEventListener('visibilitychange',visibility);
 return {
  root,open,close,get active(){return active;},get exporting(){return exporting;},get recordingSeconds(){return tape.duration;},
  record(frame:SessionReplayFrame){if(!active&&!disposed&&tape.record(frame))markGameSound(frame.time);},
  /** A moment worth keeping (a tube PB, a big air). Nothing is saved for it: a clip is saved only when the player
   * pauses and asks for one (the user, Nov 25 2026: "make it so the game doesnt autosave anything"). */
  highlight(_signal:ReplayHighlight){return false;},
  /** Saves the last `duration` seconds as a clip. Resolves 'saved', 'empty' (nothing surfed yet) or 'full' (it could not
   * be kept: the roll or its storage is full). */
  async captureRecent(label='Free surf',duration=15):Promise<'saved'|'empty'|'full'>{if(disposed)return 'empty';const result=tape.captureRecent(label,duration);if(!result){notice('Surf for at least a moment before saving a clip.',true);return 'empty';}return await saving?'saved':'full';},
  /** The last `seconds` saved as a clip and opened here, paused on its frame nearest `worldTime` (the instant replay's
   * PAUSE · EDIT ANGLES). False when it couldn't be saved or opened. */
  async editRecent(label:string,seconds:number,worldTime?:number){
   if(disposed||active||!tape.captureRecent(label,seconds))return false;
   const id=await saving;if(!id||disposed)return false;
   await open();if(!active)return false;
   selectClip(id);const c=clip();
   if(c&&worldTime!==undefined){const near=c.frames.reduce((best,f)=>Math.abs(f.worldTime-worldTime)<Math.abs(best.worldTime-worldTime)?f:best);position=clamp(near.time-c.in,0,duration());renderFrame();}
   notice('Paused on your replay. ← → or the D-pad rewinds, ↑ ↓ changes the camera, drag or the right stick moves it, Space or ✕ plays.');
   return true;
  },
  resetRecording(){tape.reset();},flush(){tape.flush();},
  async dispose(){if(lastFilmUrl)URL.revokeObjectURL(lastFilmUrl);disposed=true;clearTimeout(cameraSaveTimer);close();window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',keyup,true);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);root.remove();await sound.dispose();await writeQueue;await store.close();},
 };
}
