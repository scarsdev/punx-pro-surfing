import {CONTROL_PLAN_KEY,type ControlPlan,type FlowPump} from './surf-flow';
export const FLOW_GUIDE='Plan B: left stick left/right rail, Down tail stall, Up tube drive · right stick turn intensity / weight · RT pump · LT tuck · Cross / A air · Circle / B + right stick grab · Square / X stall on face, flips in air · Triangle / Y signatures in air · right stick selects air tricks · L1/R1 spin. Keyboard: A/D rail · Down / S stall · Up / W drive · left/right arrows shape turn (Q full snap) · V pump · Z tuck · Shift air · E + arrows grab · X stall · 1–8 flips · Alt+1–8 signatures · F/G spin. W/S paddle during takeoff. L2 + R2 / LT + RT together: next wave (release both to rearm). Keyboard R: next wave.';
export function createFlowControls(parent:HTMLElement,selected:ControlPlan,select:(plan:ControlPlan)=>void,start:()=>void){
 const panel=document.createElement('div');panel.id='flow-control-panel';panel.style.cssText='padding:12px 0;border-bottom:1px solid #bdd1ce;margin-bottom:12px';
 panel.innerHTML='<label for="control-plan"><b>Control scheme</b></label><select id="control-plan" style="width:100%;margin:8px 0"><option value="classic">Plan A · existing controls</option><option value="flow">Plan B · Flow-Combo trial</option></select><p id="control-plan-note" style="font-size:12px;line-height:1.5"></p><button id="control-plan-start" type="button" style="width:100%">Start selected plan · on the face</button>';
 const chooser=panel.querySelector<HTMLSelectElement>('select')!,note=panel.querySelector<HTMLElement>('p')!;chooser.value=selected;
 const update=()=>{note.textContent=chooser.value==='flow'?'Earn speed with RT / V pumps. Down stalls immediately; Up drives out of the tube. LT / Z tucks; Square / X also stalls. In air: Square flips, Triangle signatures, Circle grabs. See Pause → Plan B controls. Applies next start/restart; unbanked flow is lost on a fall.':'Plan A keeps the current controls and scoring. Applies when you start/restart.';};update();
 const selectPlan=(plan:ControlPlan)=>{chooser.value=plan;select(plan);try{localStorage.setItem(CONTROL_PLAN_KEY,plan);}catch{}const url=new URL(location.href);url.searchParams.set('controls',plan);history.replaceState(null,'',url);update();};
 chooser.addEventListener('change',()=>{selectPlan(chooser.value==='flow'?'flow':'classic');chooser.blur();});
 panel.querySelector('button')!.addEventListener('click',()=>{start();(document.activeElement as HTMLElement)?.blur();});parent.prepend(panel);
 const hud=document.createElement('section');hud.id='flow-pump-hud';hud.hidden=true;hud.setAttribute('aria-label','Flow pump timing');
 hud.style.cssText='position:fixed;left:clamp(190px,19vw,360px);top:18px;width:min(330px,30vw);padding:12px 16px;border:1px solid #aef1e3;border-radius:8px;background:#073b46e8;color:#f4fff8;z-index:8;font:600 13px system-ui;pointer-events:none;box-shadow:0 5px 18px #002c3840';
 hud.innerHTML='<small>PLAN B · FLOW-COMBO</small><div class="flow-cue" style="margin:5px 0"></div><div style="position:relative;background:#ffffff22;height:8px;border-radius:8px;overflow:hidden"><span style="position:absolute;left:35%;width:65%;height:100%;background:#9eeccd35"></span><i style="display:block;height:100%;background:#f7e477;width:0"></i></div><div class="flow-meta" style="font-size:11px;margin-top:5px;font-weight:400"></div>';
 document.body.append(hud);const cue=hud.querySelector<HTMLElement>('.flow-cue')!,meta=hud.querySelector<HTMLElement>('.flow-meta')!,fill=hud.querySelector<HTMLElement>('i')!;
 return {selectPlan,update(p:FlowPump,visible:boolean,speed:number,section:string,open:boolean,paused:boolean){
  hud.hidden=!visible;if(!visible)return;
  cue.textContent=paused?'PAUSED':p.feedback;fill.style.width=`${p.progress*100}%`;
  meta.textContent=`${speed.toFixed(1)} m/s · ${section.toUpperCase()}${open?' · SCORE WINDOW':''} · ${p.streak} perfect linked`;
  Object.assign(hud.dataset,{phase:p.phase,cycles:String(p.cycles),quality:p.quality.toFixed(3),speed:speed.toFixed(3),section,window:String(open),streak:String(p.streak)});
 }};
}
