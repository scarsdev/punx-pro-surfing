/**
 * "Play as a paid user" on the dev server (user, Nov 2026: "dont make me lose all original dev game music … give dev
 * option to play the game as a paid user"). The dev build keeps the music it is developed with; with this on it
 * plays what a buyer gets instead: the game's own songs (shipped-audio.ts) and none of the saved screen playlists,
 * as the release build and the site's packer (punx-site/tools/make-release.mjs) leave it. Nothing is deleted.
 *
 * Switch: add ?paid=1 to any game URL (it sticks); ?paid=0 or the on-screen badge turns it off.
 */
export const PAID_PREVIEW_KEY='punx-paid-preview';
/** Where a cheat keyed in while playing as a paid user is kept: apart from the dev's own unlocks, and emptied each time
 * paid preview is switched on, so it starts as a new account (user: "she should be locked in a new paid account"). */
export const PAID_CHEATS_KEY='punx-paid-preview-cheats';
/** The dev's ?unlocks= view (ownership.ts' OVERRIDE_KEY): dropped as paid preview is switched on, so it starts as a new
 * account; asked for after that, it is shown. */
const UNLOCKS_VIEW_KEY='punx-unlocks-override';
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
/** Whether this page plays as a paid user: the URL's word first (and it is remembered), else what was remembered.
 * Never on the audio editor, which must show the saved playlists as they are. */
export function readPaidPreview(search:string,path:string,store?:Store){
 if(/^\/settings(\/|$)/.test(path))return false;
 const asked=new URLSearchParams(search).get('paid');
 try{
  if(asked==='1'||asked==='on'){if(store?.getItem(PAID_PREVIEW_KEY)!=='1'){store?.removeItem(PAID_CHEATS_KEY);store?.removeItem(UNLOCKS_VIEW_KEY);}store?.setItem(PAID_PREVIEW_KEY,'1');return true;}
  if(asked==='0'||asked==='off'){store?.removeItem(PAID_PREVIEW_KEY);return false;}
  return store?.getItem(PAID_PREVIEW_KEY)==='1';
 }catch{return asked==='1'||asked==='on';}
}
const on=typeof location==='undefined'||!import.meta.env?.DEV?false:readPaidPreview(location.search,location.pathname,(()=>{try{return localStorage;}catch{return undefined;}})());
export const paidPreview=()=>on;
/** Borrowed files the sold game leaves out (as vite.release.config.ts and the packer name them). */
const DEV_ONLY_AUDIO=/^\/audio\/(music|extra)\/|^\/audio\/arcade\/menu\/(ryu|guile|player-select)-theme/;
type Assignment={clip:string|null;clips?:string[]};
/** The saved sounds a buyer gets: no screen playlists, and nothing pointing at a borrowed file (the packer's rule). */
export function paidAssignments<T extends Assignment>(saved:Record<string,T>):Record<string,T>{
 const kept:Record<string,T>={};
 for(const [event,assignment] of Object.entries(saved)){
  if(event.startsWith('screen:'))continue;
  const next={...assignment};
  if(next.clips)next.clips=next.clips.filter(clip=>!DEV_ONLY_AUDIO.test(clip));
  if(DEV_ONLY_AUDIO.test(next.clip??'')){const replacement=next.clips?.[0];if(!replacement)continue;next.clip=replacement;}
  if(next.clips&&!next.clips.length)delete next.clips;
  kept[event]=next;
 }
 return kept;
}
/** A small badge while it is on, so the dev never mistakes it for the normal build; click to switch it off. */
export function showPaidPreviewBadge(){
 if(!on||typeof document==='undefined'||document.getElementById('paid-preview-badge'))return;
 const badge=document.createElement('button');badge.id='paid-preview-badge';badge.type='button';badge.textContent='PAID PREVIEW · click to exit';
 badge.title='Playing as a paid user: the game\'s own music, no dev playlists. Click to go back to the dev music.';
 Object.assign(badge.style,{position:'fixed',left:'50%',bottom:'6px',transform:'translateX(-50%)',zIndex:'2147483000',font:'600 10px/1 system-ui,sans-serif',letterSpacing:'.14em',padding:'6px 10px',border:'1px solid #ffd84a',borderRadius:'3px',background:'rgba(8,20,48,.86)',color:'#ffd84a',cursor:'pointer',opacity:'.85'});
 badge.onclick=()=>{try{localStorage.removeItem(PAID_PREVIEW_KEY);}catch{}const url=new URL(location.href);url.searchParams.delete('paid');location.href=url.toString();};
 document.body.append(badge);
}
