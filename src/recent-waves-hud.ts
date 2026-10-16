import type {HeatState} from './surf-heat';
import {recentWaves,RECENT_WAVES_SHOWN,type RecentWave} from './recent-waves';
import './recent-waves-hud.css';

const STORAGE_KEY='breakwater-free-surf-recent-waves';

/** The last three waves across the top of the play HUD (recent-waves.ts), in Free Surf and in heats. */
export function createRecentWavesHud(storage:Pick<Storage,'getItem'|'setItem'>|undefined=(()=>{try{return sessionStorage;}catch{return undefined;}})()){
 const root=document.createElement('section');root.id='recent-waves-hud';root.hidden=true;root.setAttribute('aria-label','Last three waves');
 root.innerHTML='<small>LAST 3 WAVES</small><ol></ol>';
 const list=root.querySelector('ol')!;
 let free:RecentWave[]=[];
 try{const saved=JSON.parse(storage?.getItem(STORAGE_KEY)??'[]');if(Array.isArray(saved))free=saved.filter(w=>Number.isInteger(w?.number)&&Number.isFinite(w?.score)&&w.score>=0&&w.score<=10).slice(-RECENT_WAVES_SHOWN);}catch{}
 // Frame loop hygiene: rebuild only when what is shown can have changed.
 let revision=0,shown={visible:false,heat:undefined as HeatState|undefined,count:-1,hold:false,revision:-1};
 document.body.append(root);
 return {
  /** A judged Free Surf wave (heats read their own record). */
  record(score:number){
   if(!Number.isFinite(score))return;
   free=[...free,{number:(free.at(-1)?.number??0)+1,score:Math.max(0,Math.min(10,score))}].slice(-RECENT_WAVES_SHOWN);revision++;
   try{storage?.setItem(STORAGE_KEY,JSON.stringify(free));}catch{}
  },
  update(options:{visible:boolean;heat?:HeatState;holdNewest:boolean}){
   const count=options.heat?options.heat.entrants[0].waves.length:free.length;
   if(shown.visible===options.visible&&shown.heat===options.heat&&shown.count===count&&shown.hold===options.holdNewest&&shown.revision===revision)return;
   shown={visible:options.visible,heat:options.heat,count,hold:options.holdNewest,revision};
   const waves=options.visible?recentWaves(free,options.heat,options.holdNewest):[];
   root.hidden=!waves.length;if(root.hidden)return;
   root.dataset.mode=options.heat?'heat':'free';
   list.replaceChildren(...waves.map((w,i)=>{
    const item=document.createElement('li'),label=document.createElement('small'),value=document.createElement('b');
    label.textContent=`W${String(w.number).padStart(2,'0')}${w.counting?' ★':''}`;value.textContent=w.score.toFixed(2);
    item.classList.toggle('is-newest',i===waves.length-1);item.classList.toggle('is-counting',!!w.counting);
    item.dataset.tier=w.score>=8?'excellent':w.score>=6?'good':w.score>=4?'average':'low';
    item.setAttribute('aria-label',`Wave ${w.number}: ${w.score.toFixed(2)} out of 10${w.counting?', counting':''}`);
    item.append(label,value);return item;
   }));
  },
  dispose(){root.remove();},
 };
}
export type RecentWavesHud=ReturnType<typeof createRecentWavesHud>;
