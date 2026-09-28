import {heatStandings,type HeatState} from './surf-heat';
/** Compact wave handoff for locations without an arrival cinematic. */
export function showContestResult(heat:HeatState,score:number,next:()=>void){
 document.getElementById('contest-wave-result')?.remove();
 const root=document.createElement('section');root.id='contest-wave-result';root.setAttribute('role','dialog');root.setAttribute('aria-modal','false');root.setAttribute('aria-label',heat.finished?'Heat result':'Wave result');
 root.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(360px,80vw);padding:28px;background:#082e40f5;color:white;border-top:4px solid #59b4ed;font:16px/1.5 system-ui;z-index:90;box-shadow:0 16px 70px #001b2c88';
 const title=document.createElement('h2');title.textContent=heat.finished?'Heat complete':'Wave judged';title.style.margin='0 0 8px';
 const mark=document.createElement('p');mark.textContent=`Your wave: ${score.toFixed(2)} / 10`;
 const table=document.createElement('div');for(const e of heatStandings(heat).standings){const row=document.createElement('p');row.textContent=`${e.rank}. ${e.name} · ${e.total.toFixed(2)} / 20`;table.append(row);}
 const button=document.createElement('button');button.textContent=heat.finished?'View event draw':'Take the next wave';button.style.cssText='padding:12px 18px;border:0;background:#72ede2;color:#062831;font:700 15px system-ui;cursor:pointer';button.onclick=()=>{root.remove();next();};root.append(title,mark,table,button);document.body.append(root);button.focus();
}
