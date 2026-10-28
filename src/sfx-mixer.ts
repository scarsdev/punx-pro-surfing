import {AUDIO_EVENTS,readAudioAssignments,prepareAudioProjectEditor,saveProjectAudioAssignments,assignmentsWithLevels,setLiveAudioLevel,clearLiveAudioLevels,audioEventLevel,clipUrl,uploadedClips,type AudioAssignments,type AudioEvent} from './audio-allocations';
import {BUILTIN_CLIPS} from './audio-library';
import {autoPad,createBrushMenu,ringVisual,type BmRow} from './brush-menu';
import './sfx-mixer.css';

/** This is a mixer overlay on the owning screen, not a second music player. In the settings screens' brush look
 * (brush-menu.ts): SFX MIXER, a plate per sound with its level over a slider (← → on the pad or keyboard, or drag),
 * △ / P previews it; the focused level in brush numerals in the equaliser ring on the right. */
export function createSfxMixer(onSaved?:()=>void){
 const root=document.createElement('dialog');root.className='sfx-mixer';root.setAttribute('aria-label','SFX mixer');
 document.body.append(root);
 const events=AUDIO_EVENTS.filter(e=>!e.playlist&&e.category!=='Music');
 const groups=['',...new Set(events.map(e=>e.category))];
 let base:AudioAssignments=readAudioAssignments(),levels=new Map<string,number>(),saving=false,ready=false,disposed=false,preview:HTMLAudioElement|undefined,previewId='',previousFocus:HTMLElement|null=null;
 let query='',group='',assignedOnly=true,statusText='Loading your mix…',statusError=false;
 const clip=(e:AudioEvent)=>base[e.id]?.clip===null?null:base[e.id]?.clip??e.defaultClip;
 const clipName=(id:string|undefined|null)=>!id?'No sound assigned':uploadedClips().find(c=>c.id===id)?.name??BUILTIN_CLIPS.find(c=>c.id===id)?.name??'Assigned sound';
 const enabled=(e:AudioEvent)=>{const id=clip(e);return !!id&&!!clipUrl(id);};
 const level=(e:AudioEvent)=>levels.get(e.id)??base[e.id]?.volume??1;
 function status(text:string,error=false){statusText=text;statusError=error;const el=root.querySelector<HTMLElement>('.bm-status');if(el){el.textContent=text;el.dataset.error=String(error);}}
 function stop(){preview?.pause();preview?.remove();preview=undefined;previewId='';menu.refresh();}
 function change(e:AudioEvent,value:number){
  if(saving)return;const initial=base[e.id]?.volume??1;
  if(value===initial){levels.delete(e.id);clearLiveAudioLevels([e.id]);}else{levels.set(e.id,value);setLiveAudioLevel(e.id,value);}
  if(preview&&previewId===e.id)preview.volume=value;
  status(levels.size?'Live mix · unsaved changes. Save levels to keep it.':'Your saved levels are active.');
 }
 async function play(e:AudioEvent){
  if(previewId===e.id){stop();return;}stop();const id=clip(e),url=id&&clipUrl(id);if(!url)return;
  const current=preview=new Audio(url);previewId=e.id;current.volume=audioEventLevel(e.id);current.hidden=true;current.dataset.audioRole='sfx-mixer-preview';current.dataset.audioEvent=e.id;root.append(current);
  current.onended=()=>{if(preview===current)stop();};menu.refresh();
  try{await current.play();}catch{if(preview===current){stop();status('This sound could not play. Try again.',true);}}
 }
 // One row per sound, kept across searches so its plate is reused.
 const soundRows=new Map(events.map(e=>[e.id,{kind:'range',id:`sfx-${e.id}`,label:e.name,sub:()=>`${e.category} · ${clipName(clip(e))}`,min:0,max:100,step:5,
  get:()=>Math.round(level(e)*100),set:v=>change(e,v/100),format:v=>!enabled(e)?'—':v===0?'Muted':v+'%',disabled:()=>!enabled(e)||saving,
  alt:{get label(){return previewId===e.id?'■':'▶';},run:()=>void play(e)},help:()=>`${e.category} · ${clipName(clip(e))}. 100% keeps the original mix; 0% mutes it. △ / P previews it.`} satisfies BmRow]));
 const filters:BmRow[]=[
  {kind:'input',id:'sfx-search',label:'Find A Sound',placeholder:'Wind, board, score, voices…',get:()=>query,set:v=>{query=v;stop();list();},help:'Search every sound effect by name, group or clip.'},
  {kind:'choice',id:'sfx-group',label:'Group',options:groups.map(g=>({value:g,label:g||'All Effects'})),get:()=>group,set:v=>{group=String(v);stop();list();},help:'Show one group of effects, or all of them.'},
  {kind:'choice',id:'sfx-assigned',label:'Showing',options:[{value:true,label:'With A Sound'},{value:false,label:'Every Event'}],get:()=>assignedOnly,set:v=>{assignedOnly=!!v;stop();list();},help:'Only the effects that have a sound assigned, or every event.'},
  {kind:'action',id:'sfx-save',label:'Save Levels',mark:'↗',value:()=>saving?'Saving…':levels.size?`${levels.size} changed`:'Saved',disabled:()=>!ready||saving||!levels.size,help:'Keep this mix in the game project. Your sound choices are unchanged.',run:()=>void save()},
  {kind:'action',id:'sfx-undo',label:'Undo Changes',mark:'',disabled:()=>saving||!levels.size,help:'Go back to your saved levels.',run:()=>undo()},
 ];
 const heading:BmRow={kind:'section',label:()=>`Levels · ${shown().length}`};
 const empty:BmRow={kind:'note',text:'No matching sounds. Try another group or search.',hidden:()=>shown().length>0};
 const shown=()=>{const q=query.trim().toLowerCase();return events.filter(e=>(!group||e.category===group)&&(!assignedOnly||!!clip(e))&&`${e.name} ${e.category} ${clipName(clip(e))}`.toLowerCase().includes(q));};
 const menu=createBrushMenu(root,{
  pages:[{id:'mixer',title:'SFX Mixer',subtitle:'Sound Check',tabs:[{id:'mix',label:'Mix',rows:()=>[...filters,heading,empty,...shown().map(e=>soundRows.get(e.id)!)],helpAt:'bottom',
   visual:ringVisual(row=>row?.kind==='range'?{level:row.get()/100,label:row.disabled?.()&&!saving?'—':String(row.get())}:{level:.55,label:''})}],
   reset:false,foot:[{id:'reset-sound',label:'Reset Sound',key:'KeyR',keyLabel:'R',pad:'square',hidden:()=>menu.focusedRow()?.kind!=='range',run:()=>{const row=menu.focusedRow();if(row?.kind==='range'&&!row.disabled?.())row.set(100);}},
    {id:'save',label:'Save Levels',key:'KeyS',keyLabel:'S',pad:'options',disabled:()=>!ready||saving||!levels.size,run:()=>void save()}],back:'Back'}],
  back:()=>close(),
 });
 const pad=autoPad(menu,()=>root.open);
 function list(){menu.rebuild('mixer','mix');}
 function undo(){clearLiveAudioLevels(levels.keys());levels.clear();stop();list();status('Restored your saved levels.');}
 function close(){stop();pad.stop();if(root.open)root.close();document.documentElement.classList.remove('sfx-mixer-open');previousFocus?.focus({preventScroll:true});}
 async function save(){
  if(!ready||saving||!levels.size)return;saving=true;stop();menu.refresh();
  try{const next=assignmentsWithLevels(base,levels);base=await saveProjectAudioAssignments(next,base);clearLiveAudioLevels(levels.keys());levels.clear();status('Levels saved to the game. Your sound choices are unchanged.');onSaved?.();}
  catch(error){status(String(error instanceof Error?error.message:error)+' Your live adjustments are still here; retry saving.',true);}
  finally{saving=false;menu.refresh();}
 }
 root.addEventListener('cancel',e=>{e.preventDefault();close();});
 root.addEventListener('keydown',e=>{if(menu.key(e))e.preventDefault();e.stopPropagation();});root.addEventListener('keyup',e=>e.stopPropagation());
 const visibility=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',visibility);
 const unload=(event:BeforeUnloadEvent)=>{if(levels.size||saving){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',unload);
 return {
  async open(){
   if(disposed||root.open)return;previousFocus=document.activeElement as HTMLElement;root.showModal();document.documentElement.classList.add('sfx-mixer-open');menu.show('mixer','mix','sfx-search');pad.start();status(statusText,statusError);
   if(levels.size){list();return;}
   ready=false;status('Loading saved sound levels…');
   try{await prepareAudioProjectEditor();if(disposed)return;base=readAudioAssignments();ready=true;status('100% = original mix. 0% = mute. Preview a sound, then set its level.');}
   catch(error){status(String(error instanceof Error?error.message:error)+' Levels can be auditioned for this session.',true);}
   if(!disposed)list();
  },
  get active(){return root.open;},
  dispose(){disposed=true;stop();pad.stop();clearLiveAudioLevels(levels.keys());document.removeEventListener('visibilitychange',visibility);window.removeEventListener('beforeunload',unload);document.documentElement.classList.remove('sfx-mixer-open');root.remove();},
 };
}
