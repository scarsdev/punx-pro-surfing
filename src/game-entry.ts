// (Remembers ?airspeed= for this tab before the menus take over: surf-carve-time.ts.)
import {showPaidPreviewBadge} from './paid-preview';
import './surf-carve-time';
import {startCloudSave} from './cloud-save';
const query=new URLSearchParams(location.search);
// Existing bookmarked lab URLs remain direct; a clean launch opens the game.
// Reached through the broadcast transition (stage-preload.ts): covered and held from the first moment.
const toGame=!(query.has('screen')||(!query.has('graphics')&&!query.has('surfer')&&!query.has('break')&&!query.has('eventId')));
if(toGame&&query.get('preload')==='1')void import('./broadcast-arrival').then(m=>m.arrive());
// The player's online save first (cloud-save.ts: waited for only briefly, and never in the way), so the game starts
// from the career as it stands on any of their devices.
void startCloudSave().catch(()=>{}).then(()=>{
 if(toGame)void import('./main');
 else import('./game-front-end').catch(error=>{document.querySelector('#app')!.textContent=`The start screen could not load. Please refresh. ${error instanceof Error?error.message:''}`;});
});
showPaidPreviewBadge();
