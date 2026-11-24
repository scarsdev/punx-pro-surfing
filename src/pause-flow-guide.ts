import {COMBO_LINK_SECONDS} from './surf-combo';
import type {PadButton} from './brush-menu';

/** Plan B's controls: the action, the pad and keyboard bindings, and the button the controller diagram points at. */
export const PLAN_B_CONTROLS:readonly {action:string;pad:string;key:string;button:PadButton}[]=[
 {action:'Board direction / rail',pad:'Left stick',key:'A / D',button:'ls'},
 {action:'Turn intensity / weight',pad:'Right stick',key:'Arrow keys · Q for full snap',button:'rs'},
 {action:'Pump / compress',pad:'R2 / RT · hold, then release',key:'V · hold, then release',button:'r2'},
 {action:'Crouch / tuck',pad:'L2 / LT',key:'Z',button:'l2'},
 {action:'Tube stance: tuck down (frontside) / no-hands pigdog (backside)',pad:'R3 · click right stick in the tube, again to switch back',key:'N',button:'r3'},
 {action:'Charge air / pop',pad:'Cross / A · hold, then release',key:'Shift · hold, then release',button:'cross'},
 {action:'Grab while airborne',pad:'Hold Circle / B + right stick',key:'Hold E + arrow keys',button:'circle'},
 {action:'Flips / spins in air',pad:'Square / X + right stick',key:'1–8',button:'square'},
 {action:'Signature tricks in air',pad:'Triangle / Y + right stick',key:'Alt + 1–8',button:'triangle'},
 {action:'Stall on the wave face',pad:'Square / X',key:'X',button:'square'},
 {action:'Spin left / right in air',pad:'L1 / R1 · LB / RB',key:'F / G',button:'l1'},
 {action:'Paddle during takeoff',pad:'Left stick up / down',key:'W / S',button:'ls'},
 {action:'Catch next wave',pad:'L2 + R2 / LT + RT · release both to rearm',key:'R',button:'l2r2'},
 {action:'Pause / resume',pad:'Options / Menu',key:'Esc',button:'options'},
];
/** Short callouts for the controller diagram, one per button. */
export const PLAN_B_CALLOUTS:readonly {pad:PadButton;text:string}[]=[
 {pad:'l2',text:'Crouch / tuck'},{pad:'l1',text:'Spin left / R1 right'},{pad:'ls',text:'Rail · paddle'},{pad:'dpad',text:'Menus'},
 {pad:'r2',text:'Pump · hold, release'},{pad:'triangle',text:'Signature tricks'},{pad:'circle',text:'Grab'},{pad:'cross',text:'Charge air / pop'},
 {pad:'square',text:'Flips · stall'},{pad:'rs',text:'Turn weight · R3 tube'},{pad:'options',text:'Pause'},
];
/** The notes under Plan B's bindings. */
export const PLAN_B_NOTES=['Earn your speed. Load the pump low or high on the face, then release through the redirect. Follow the timing meter: clean pumps build speed; mistimed releases bleed it.',
 'Air tricks. Right stick selects the move. Auto catch completes it; manual catch uses the release meter. Triangle only performs tricks while airborne.',
 `Keep the line. Complete a move to refill the ${COMBO_LINK_SECONDS}-second link timer. When it runs out, your combo banks. Stalls freeze multiplier growth, not the timer. Falls lose only the current unbanked chain.`];
