import {createPlayerSelect} from '../../src/player-select';
import {createHeatVersus} from '../../src/heat-versus';
import {newSurfHeat} from '../../src/surf-heat';
import {readSelectedSurfer,saveSelectedSurfer,surferProfile} from '../../src/surf-roster';
const select=createPlayerSelect(),versus=createHeatVersus();
function choose(){select.start(readSelectedSurfer(),'cloudbreak',id=>{saveSelectedSurfer(id);document.querySelector('#choice')!.textContent=surferProfile(id).name;versus.start(newSurfHeat('cloudbreak',1,42,id),()=>{});});}
document.querySelector<HTMLButtonElement>('#choose')!.onclick=choose;choose();
if(import.meta.hot)import.meta.hot.dispose(()=>{select.dispose();versus.dispose();});
