import type {ControlPlan} from './surf-flow';
import {COMBO_LINK_SECONDS} from './surf-combo';

const controls = [
 ['Board direction / rail', 'Left stick', 'A / D'],
 ['Turn intensity / weight', 'Right stick', 'Arrow keys · Q for full snap'],
 ['Pump / compress', 'R2 / RT · hold, then release', 'V · hold, then release'],
 ['Crouch / tuck', 'L2 / LT', 'Z'],
 ['Tube stance: tuck down (frontside) / no-hands pigdog (backside)', 'R3 · click right stick in the tube, again to switch back', 'N'],
 ['Charge air / pop', 'Cross / A · hold, then release', 'Shift · hold, then release'],
 ['Grab while airborne', 'Hold Circle / B + right stick', 'Hold E + arrow keys'],
 ['Flips / spins in air', 'Square / X + right stick', '1–8'],
 ['Signature tricks in air', 'Triangle / Y + right stick', 'Alt + 1–8'],
 ['Stall on the wave face', 'Square / X', 'X'],
 ['Spin left / right in air', 'L1 / R1 · LB / RB', 'F / G'],
 ['Paddle during takeoff', 'Left stick up / down', 'W / S'],
 ['Catch next wave', 'L2 + R2 / LT + RT · release both to rearm', 'R'],
 ['Pause / resume', 'Options / Menu', 'Esc'],
] as const;

/** Inline help for the active ride; selecting a different plan takes effect on restart. */
export function createPauseFlowGuide(getPlan:()=>ControlPlan){
 const root=document.createElement('section');root.className='pause-flow-guide';
 root.innerHTML=`<button type="button" id="pause-flow-guide-toggle" aria-expanded="false" aria-controls="pause-flow-guide-panel">PLAN B · CONTROLS<i aria-hidden="true">＋</i></button><div id="pause-flow-guide-panel" hidden><p class="pause-flow-intro">FLOW-COMBO · ACTIVE THIS RIDE</p><table aria-label="Plan B controller and keyboard controls"><thead><tr><th scope="col">Action</th><th scope="col">PlayStation / Xbox</th><th scope="col">Keyboard</th></tr></thead><tbody>${controls.map(([action,pad,key])=>`<tr><th scope="row">${action}</th><td>${pad}</td><td>${key}</td></tr>`).join('')}</tbody></table><p><strong>Earn your speed.</strong> Load the pump low or high on the face, then release through the redirect. Follow the timing meter: clean pumps build speed; mistimed releases bleed it.</p><p><strong>Air tricks.</strong> Right stick selects the move. Auto catch completes it; manual catch uses the release meter. Triangle only performs tricks while airborne.</p><p><strong>Keep the line.</strong> Complete a move to refill the ${COMBO_LINK_SECONDS}-second link timer. When it runs out, your combo banks. Stalls freeze multiplier growth, not the timer. Falls lose only the current unbanked chain.</p></div>`;
 const toggle=root.querySelector<HTMLButtonElement>('button')!,panel=root.querySelector<HTMLElement>('#pause-flow-guide-panel')!;
 toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));toggle.querySelector('i')!.textContent=panel.hidden?'＋':'−';if(!panel.hidden)toggle.scrollIntoView({block:'start'});};
 const refresh=()=>{root.hidden=getPlan()!=='flow';if(root.hidden){panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.querySelector('i')!.textContent='＋';}};
 refresh();return {root,refresh};
}
