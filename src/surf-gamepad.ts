import {selectAerialGrab} from './surf-aerial-grabs';
import {createAirChordGate,selectAirTrick} from './surf-air-tricks';
import type {PoseTrickFamily} from './surf-face-trick';
import {puristPadRead} from './purist-controls';
export interface SurfPad {index:number;id:string;connected:boolean;mapping:string;axes:readonly number[];buttons:readonly {pressed:boolean;value:number}[]}
export function stickAxis(value=0){
 if(!Number.isFinite(value))return 0;
 const magnitude=Math.min(1,Math.abs(value));
 return magnitude<=.15?0:Math.sign(value)*Math.pow((magnitude-.15)/.85,1.3);
}
/** `chords`: offer the two-button chord tricks (default: on, unless ?chords=off). */
export function createSurfGamepad(config:{chords?:boolean}={}){
 let previousCross=false,previousOptions=false,previousDpadLeft=false,previousDpadRight=false,identity='',previousL1=false,previousR1=false;
 let restartArmed=false,restartLatched=false;
 // (Two-button chords, ○ + △, ✕ + ○ and □ + △: no button waits for its partner; a lone △ gives way to the chord.)
 const chordGate=createAirChordGate(),now=()=>typeof performance!=='undefined'?performance.now()/1000:0;
 return {read(pads:readonly (SurfPad|null)[],focused=true,airborne=false,plan:'classic'|'flow'|'purist'='classic',inTube=false){
  const pad=pads.find(p=>p?.connected&&p.mapping==='standard');
  const neutral={twist:0,stamp:0,unweight:0,armThrow:0,tubeStance:false,pump:0,turnIntensity:0,weight:0,connected:false,active:false,rail:0,foreAft:0,stall:0,drive:0,armDrag:0,leftDrag:0,rightDrag:0,crouch:0,power:0,grab:0,triangle:0,boost:false,airSpin:0,aerial:false,aerialGrab:null as ReturnType<typeof selectAerialGrab>,trick:selectAirTrick(false,0,0),poseChord:null as {family:PoseTrickFamily;x:number;y:number}|null,restart:false,pause:false,entryLeft:false,entryRight:false,entryConfirm:false};
  if(!pad){identity='';restartArmed=restartLatched=false;previousCross=previousOptions=previousDpadLeft=previousDpadRight=false;return {...neutral,status:pads.some(p=>p?.connected)?'Controller detected, but mapping unsupported. Keyboard remains available.':'Controller: press a button with the wave page focused.'};}
  const key=`${pad.index}:${pad.id}`;
  if(identity!==key){restartArmed=restartLatched=false;previousCross=previousOptions=previousDpadLeft=previousDpadRight=false;identity=key;}
  const cross=!!pad.buttons[0]?.pressed,triangle=!!pad.buttons[3]?.pressed,options=!!pad.buttons[9]?.pressed;
  const dpadLeft=!!pad.buttons[14]?.pressed,dpadRight=!!pad.buttons[15]?.pressed;
  // Both triggers catch the next wave. Release BOTH before another reset, with
  // a low release threshold so trigger jitter cannot discard the next ride.
  const triggerDown=(n:number)=>!!pad.buttons[n]?.pressed||pad.buttons[n]?.value>=.65;
  const triggerReleased=(n:number)=>!pad.buttons[n]?.pressed&&!(pad.buttons[n]?.value>.15);
  const bothTriggers=triggerDown(6)&&triggerDown(7),released=triggerReleased(6)&&triggerReleased(7);
  if(released){restartLatched=false;restartArmed=focused;}
  const restart=focused&&restartArmed&&bothTriggers;
  if(bothTriggers){restartArmed=false;restartLatched=true;}
  if(!focused)restartArmed=false;
  // R3 (a stick click) never discards a ride: it only switches the tube stance (a frontside tuck, a backside
  // no-hands pigdog) while covered.
  const tubeStance=!!pad.buttons[11]?.pressed;
  const pause=focused&&options&&!previousOptions;
  const entryConfirm=focused&&cross&&!previousCross,entryLeft=focused&&dpadLeft&&!previousDpadLeft,entryRight=focused&&dpadRight&&!previousDpadRight;
  previousCross=cross;previousOptions=options;previousDpadLeft=dpadLeft;previousDpadRight=dpadRight;
  if(!focused)return {...neutral,connected:true,status:'Controller connected · focus the wave page to play.'};
  // Consume the chord before its individual pump/compression/tuck actions.
  if(restartLatched)return {...neutral,connected:true,restart,status:restart?'Next wave · release L2 + R2':'Release L2 + R2 to rearm next wave'};
  // Purist mode's Control B (purist-controls.ts): the left stick steers, the right stick is the body.
 if(plan==='purist'){
   // (An arm throw is the press, not the hold: L1 / R1's rising edges.)
   const l1=!!pad.buttons[4]?.pressed,r1=!!pad.buttons[5]?.pressed,armThrow=(r1&&!previousR1?-1:0)+(l1&&!previousL1?1:0);previousL1=l1;previousR1=r1;
   const p=puristPadRead(pad,airborne,now(),inTube,armThrow);
   return {...neutral,connected:true,tubeStance,...p,restart,pause,entryLeft,entryRight,entryConfirm};
  }
  if(plan==='flow'){
   const button=(n:number)=>!!pad.buttons[n]?.pressed,analog=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(pad.buttons[n]?.value)?pad.buttons[n].value:0));
   const x=stickAxis(pad.axes[2]),y=stickAxis(pad.axes[3]),turnIntensity=Math.min(1,Math.hypot(x,y));
   const spin=Number(button(5))-Number(button(4)),rail=airborne?spin*.65:-stickAxis(pad.axes[0])||0;
   const dpadY=Number(button(13))-Number(button(12));
   const foreAft=!airborne&&dpadY!==0?dpadY:stickAxis(pad.axes[1]),pump=analog(7),crouch=analog(6),grab=button(1)?1:0;
   const sector=Math.round(Math.atan2(y,x)/(Math.PI/4)),directed=Math.hypot(x,y)>.25;
   // (A two-button chord picks a chord trick and is not a grab.)
   const family=chordGate(button(2),grab>0,triangle,now(),config.chords,(airborne||inTube)&&cross),chord=family==='circle-triangle'||family==='cross-circle';
   // (Riding, □ + △ is a move chord too: the turn moves, the Chop Hop, the Super Stall; in the air, the exits.)
   const moveChord=!airborne&&family==='square-triangle';
   const aerialGrab=chord?null:selectAerialGrab(grab>0,directed?Math.round(Math.cos(sector*Math.PI/4)):0,directed?Math.round(Math.sin(sector*Math.PI/4)):0);
   const trick=selectAirTrick(airborne&&!!family,x,y,family??'square');
   const poseChord=!airborne&&(chord||moveChord)&&family?{family:family as PoseTrickFamily,x,y}:null;
   return {...neutral,connected:true,tubeStance,active:rail!==0||foreAft!==0||pump>0||crouch>0||grab>0||cross||button(2)||trick.held||turnIntensity>0||tubeStance,
    rail,foreAft,drive:airborne?0:Math.max(0,-foreAft),stall:airborne?0:Math.max(moveChord?0:Number(button(2)),foreAft),pump,crouch,grab:!airborne&&chord?0:grab,triangle:triangle&&!airborne&&!chord&&!moveChord?1:0,aerial:cross,aerialGrab,trick,poseChord,airSpin:spin*.65,turnIntensity,weight:y,restart,pause,entryLeft,entryRight,entryConfirm,
    status:`Plan B · rail ${Math.round(rail*100)}% · turn ${Math.round(turnIntensity*100)}% · pump ${Math.round(pump*100)}% · tuck ${Math.round(crouch*100)}%`};
  }
  const square=!!pad.buttons[2]?.pressed;
  // Physical shoulder buttons own air yaw; selection directions never steer.
  const dpadX=Number(dpadRight)-Number(dpadLeft);
  const dpadY=Number(!!pad.buttons[13]?.pressed)-Number(!!pad.buttons[12]?.pressed);
  const airSpin=Number(!!pad.buttons[5]?.pressed)-Number(!!pad.buttons[4]?.pressed);
  const rail=airborne?airSpin:-stickAxis(pad.axes[0])||0;
  const foreAft=!airborne&&dpadY!==0?dpadY:stickAxis(pad.axes[1]);
  const crouch=cross?1:Math.max(0,stickAxis(pad.buttons[7]?.value));
  const power=square&&!airborne?1:0,grab=pad.buttons[1]?.pressed?1:0;
  const leftDrag=pad.buttons[4]?.pressed?1:0,rightDrag=pad.buttons[5]?.pressed?1:0;
  const boost=!!pad.buttons[10]?.pressed&&!leftDrag&&!rightDrag,aerial=cross;
  // Grounded fore/aft remains available while steering, crouching or holding
  // pigdog. Airborne D-pad directions retain their aerial-grab role.
  const stall=airborne?0:Math.max(0,foreAft),drive=airborne?0:Math.max(0,-foreAft),armDrag=Math.max(leftDrag,rightDrag);
  // Grab directions follow the physical stick, before the rail-axis inversion.
  // Eight angular sectors keep a slightly off-centre cardinal push cardinal.
  const stickX=Number.isFinite(pad.axes[0])?pad.axes[0]:0,stickY=Number.isFinite(pad.axes[1])?pad.axes[1]:0;
  const sector=Math.round(Math.atan2(stickY,stickX)/(Math.PI/4));
  const directional=Math.hypot(stickX,stickY)>.35;
  const grabX=directional?Math.round(Math.cos(sector*Math.PI/4)):0;
  const grabY=directional?Math.round(Math.sin(sector*Math.PI/4)):0;
  // An explicit D-pad direction wins when both controls are being used.
  // (A two-button chord picks a chord trick and is not a grab.)
  const family=chordGate(square,grab>0,triangle,now(),config.chords,(airborne||inTube)&&cross),chord=family==='circle-triangle'||family==='cross-circle';
  // (Riding, □ + △ is a move chord too: the turn moves, the Chop Hop, the Super Stall; in the air, the exits.)
  const moveChord=!airborne&&family==='square-triangle';
  const aerialGrab=chord?null:selectAerialGrab(grab>0,dpadX||dpadY?dpadX:grabX,dpadX||dpadY?dpadY:grabY);
  // Preserve physical directions before takeoff for the short input buffer.
  const trick=selectAirTrick(!!family,dpadX||dpadY?dpadX:stickX,dpadX||dpadY?dpadY:stickY,family??'square');
  // Riding, a chord is a face or tube trick (surf-face-trick.ts; ✕ + ○ only in the tube): no rail grab, cutback or △
  // move with it.
  const poseChord=!airborne&&(chord||moveChord)&&family?{family:family as PoseTrickFamily,x:stickX,y:stickY}:null;
  return {twist:0,stamp:0,unweight:0,armThrow:0,tubeStance,pump:0,turnIntensity:0,weight:0,connected:true,active:tubeStance||rail!==0||foreAft!==0||crouch!==0||power!==0||grab!==0||boost||aerial||armDrag>0||trick.held,rail,foreAft,stall,drive,armDrag,leftDrag,rightDrag,airSpin,crouch,power:moveChord?0:power,grab:!airborne&&chord?0:grab,triangle:triangle&&!airborne&&!chord&&!moveChord?1:0,boost,aerial,aerialGrab,trick,poseChord,restart,pause,entryLeft,entryRight,entryConfirm,
   status:`Controller ready · rail ${Math.round(rail*100)}% · back/front ${Math.round(foreAft*100)}% · compress ${Math.round(crouch*100)}%${stall?' · HOLD BACK: STALL':''}${drive?' · FORWARD: DRIVE':''}${power?' · POWER TURN':''}${triangle&&airborne?' · SIGNATURE AIR':square&&airborne?' · FLIP / SPIN':''}${grab?' · RAIL GRAB':''}${boost?' · BOOST':''}${leftDrag?(airborne?' · SPIN LEFT':' · LEFT WALL'):''}${rightDrag?(airborne?' · SPIN RIGHT':' · RIGHT WALL'):''}${aerial?' · AIR LOADED':''}`};
 }};
}
