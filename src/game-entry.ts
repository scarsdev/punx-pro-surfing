// (Remembers ?airspeed= for this tab before the menus take over: surf-carve-time.ts.)
import {showPaidPreviewBadge} from './paid-preview';
import './surf-carve-time';
const query=new URLSearchParams(location.search);
// Existing bookmarked lab URLs remain direct; a clean launch opens the game.
if(query.has('screen')||(!query.has('graphics')&&!query.has('surfer')&&!query.has('break')&&!query.has('eventId'))){
 import('./game-front-end').catch(error=>{document.querySelector('#app')!.textContent=`The start screen could not load. Please refresh. ${error instanceof Error?error.message:''}`;});
}else{
 // Reached through the broadcast transition (stage-preload.ts): covered and held from the first moment.
 if(query.get('preload')==='1')void import('./broadcast-arrival').then(m=>m.arrive());
 import('./main');
}
showPaidPreviewBadge();
