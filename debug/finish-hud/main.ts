// Debug only (untracked): the heat results screen with a sample finished heat, for styling. ?state=judging|results|sheet
import '../../src/front-menus.css';
import {createRideFinishHud} from '../../src/ride-finish-hud';
import {judgePanelForHeat} from '../../src/surf-judge-panel';
import {SURFERS} from '../../src/surf-roster';
const q=new URLSearchParams(location.search),state=q.get('state')??'results';
const s=(i:number)=>SURFERS[i].id;
const wave=(id:string,number:number,score:number)=>({id,number,score,cards:[score-.1,score,score+.05,score-.02,score+.2],dropped:[0,4]});
const jimmy={id:'cpu-1',surferId:s(3),name:'Cletus Rawlins',computer:true,waves:[wave('j1',1,7.25),wave('j2',2,4.35),wave('j3',3,4.87)],rank:1,total:12.12};
const you={id:'player',surferId:s(5),name:'Tico Navalha',computer:false,waves:[wave('p1',1,2.16),wave('p2',2,6.91)],rank:2,total:9.07};
const heat={judges:judgePanelForHeat(42),remaining:0,complete:true,bestMove:{name:'McTwist + Indy',points:41200},bestCombo:{name:'Snap · Re-entry · Air',points:63500},
 standings:[{...jimmy,best:[jimmy.waves[0],jimmy.waves[2]]},{...you,best:[you.waves[1],you.waves[0]]}]};
const summary={total:97816,count:7,cards:[6.9,6.9,6.9,6.9,6.9],judging:{score:6.91,cards:[6.9,6.9,6.9,6.9,6.9],dropped:[0,4]},best:'',preview:false,heat};
const hud=createRideFinishHud(()=>console.log('next'),()=>({draw:'#draw',season:'#season',nextLabel:'Return to tour hub'}),{worldTour:()=>true});
hud.audio.setMuted(true);
const age=state==='judging'?1.6:6;
const f={active:true,phase:state==='judging'?'judging':'results',age,id:'cloudbreak',summary,sample:()=>({onFoot:true,cutOpacity:0})};
hud.update(f as never);
if(state==='sheet')document.querySelector<HTMLButtonElement>('.finish-sheet-toggle')!.click();
if(q.get('chip'))document.querySelectorAll<HTMLButtonElement>('.finish-wave-chip')[Number(q.get('chip'))]?.click();
if(q.get('open'))document.querySelector<HTMLDetailsElement>('.finish-highlight-details')!.open=true;
