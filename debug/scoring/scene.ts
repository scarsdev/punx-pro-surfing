import '../../src/style.css';
import {createSurfScoreHud} from '../../src/surf-score-hud';
import {createSurfScoring} from '../../src/surf-scoring';
import {startDynamicRide} from '../../src/surf-dynamics';
import {ridingDefaults} from '../../src/wave';
import type {AerialGrabId} from '../../src/surf-aerial-grabs';
const style=document.createElement('style');style.textContent='body{background:linear-gradient(173deg,#8fd6da 0 18%,#208f9d 19%,#074867 66%,#042942 100%);min-height:100vh}.fixture-wave{position:fixed;top:63%;left:30%;opacity:.35;color:white;font:italic bold 26px Arial}aside button{display:block;margin:8px 0;width:100%}header p{max-width:180px}@media(max-width:650px){aside{max-height:180px;width:calc(100% - 24px);display:grid;grid-template-columns:1fr 1fr;gap:4px}aside h2{grid-column:1/-1}aside button{margin:0;font-size:11px}header small{font-size:8px;letter-spacing:1px}header h1{font-size:20px}header p{font-size:9px;max-width:160px}}';document.head.append(style);
const scoring=createSurfScoring(),hud=createSurfScoreHud(),DT=1/120;
function run(kind:string){
 scoring.reset();hud.update(scoring,0,true);const m=startDynamicRide(10,ridingDefaults);
 if(kind==='reset'){hud.update(scoring,0,true);return;}
 const tick=()=>{m.age+=DT;scoring.step(m,DT);};
 if(kind==='turn'){
  m.u=.23;m.bank=.6;m.pressure=-1;m.power=1;m.speed=12;
  for(let i=0;i<180;i++){m.heading=m.course-=.013;tick();}
  m.pressure=0;for(let i=0;i<20;i++)tick();
 }else if(kind==='barrel'){
  m.barrel.inside=true;m.barrel.danger=.1;m.speed=12;m.course=0;
  for(let i=0;i<750;i++)tick();m.barrel.inside=false;m.barrel.completed++;tick();
 }else{
  m.aerial.phase='flight';m.aerial.height=kind==='straight'?1.5:4.5;
  const special=kind==='perfect'||kind==='building';
  if(special){m.aerial.superAir=true;m.aerial.trick.id='backflip';m.aerial.trick.phase='executing';m.aerial.trick.timing='perfect';}
  const grabs:AerialGrabId[]=kind==='chain'?['nose','mute','indy','stalefish','tail','judo','melon','method']:kind==='straight'||special?[]:['method'];
  for(let i=0;i<(special?480:240);i++){
   const grab=grabs[Math.min(grabs.length-1,Math.floor(i/(240/Math.max(1,grabs.length))))]??null;
   if(m.aerial.grab.id!==grab)m.aerial.grab.heldTime=0;
   m.aerial.grab.id=grab;m.aerial.grab.weight=1;if(grab)m.aerial.grab.heldTime+=DT;
   m.aerial.scoringSpin=kind==='straight'||special?0:i/239*Math.PI*4;tick();
  }
  if(kind==='building'){hud.update(scoring,0,true);document.body.dataset.scenario=kind;return;}
  if(special)m.aerial.trick.phase='caught';
  m.aerial.phase=kind==='fail'?'wipeout':'landing';m.aerial.landingAngle=(kind==='sketchy'?60:4)*Math.PI/180;m.aerial.impact=kind==='sketchy'?11:5;tick();
  if(special){m.aerial.phase='grounded';m.aerial.landingAngle=0;m.course=m.heading=0;m.speed=12;for(let i=0;i<100;i++)tick();}
 }
 hud.update(scoring,0,true);document.body.dataset.scenario=kind;
}
document.querySelectorAll<HTMLButtonElement>('[data-case]').forEach(b=>b.onclick=()=>run(b.dataset.case!));
run(new URLSearchParams(location.search).get('case')??'air');
