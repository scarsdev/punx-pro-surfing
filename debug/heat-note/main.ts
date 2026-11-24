// Debug only (untracked): the heat bug with a sample heat and the contest's live note docked on it, as contest-scene.ts
// builds it. ?note=passing|next|live|nobug
import '../../src/front-menus.css';
import {createHeatBug} from '../../src/heat-bug';
import {newSurfHeat} from '../../src/surf-heat';
const q=new URLSearchParams(location.search),mode=q.get('note')??'passing';
const heat=newSurfHeat('snapper',1,1);
heat.entrants[0].waves.push({id:'p1',number:1,score:6.4,cards:[6.4,6.4,6.4,6.4,6.4],dropped:[0,4]} as never);
heat.entrants[1].waves.push({id:'c1',number:1,score:4.2,cards:[4.2,4.2,4.2,4.2,4.2],dropped:[0,4]} as never,{id:'c2',number:2,score:3.1,cards:[3,3,3,3,3],dropped:[0,4]} as never,{id:'c3',number:3,score:5.11,cards:[5,5,5,5,5],dropped:[0,4]} as never);
heat.elapsed=600;
const bug=createHeatBug();
if(mode!=='nobug')bug.update(heat,true,false);
const hud=document.createElement('section');hud.id='contest-pressure';
const label=mode==='next'?'Next set 12s':mode==='live'?'LIVE':'Set passing';
const items=mode==='live'?[{who:'Cletus Rawlins',what:'Bottom turn'}]:[{who:'Cletus Rawlins',what:'5.11\u0000Wave 3'}];
const tag=document.createElement('b');tag.className='cp-label';tag.textContent=label;hud.append(tag);
for(const item of items){const line=document.createElement('span');line.className='cp-item';const who=document.createElement('strong');who.textContent=item.who;line.append(who);
 const [score,wave]=item.what.split('\u0000');if(wave){const value=document.createElement('em');value.textContent=score;const tail=document.createElement('small');tail.textContent=wave;line.append(value,tail);}else{const what=document.createElement('small');what.textContent=score;line.append(what);}hud.append(line);}
document.body.append(hud);
requestAnimationFrame(()=>{const slot=document.querySelector('#heat-bug:not([hidden]) .bug-live');if(slot)slot.append(hud);});
