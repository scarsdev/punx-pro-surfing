import {ensurePovClip,povClipRadius,POV_CLIP_RADIUS} from './pov-body-clip';
import {boardLength} from './surf-quiver';
import {FACE_TRICK_HANDOFF,faceTrickClipTime,faceTrickHandoff} from './surf-face-trick';
import {arcMoveFan} from './surf-arc-moves';
import {takeoffClock,takeoffApexGap,calmTakeoffMiss,paddleBoardContact,popupPlaningShare} from './surf-takeoff';
import {travellingBoardForward} from './surf-travelling-line';
import {createWipeoutEquipment,createWipeoutJoints} from './surf-wipeout-physics';
import {createWipeoutUpset,wipeoutBoardSink,wipeoutSettle} from './wipeout-upset';
import {createTailStallPose} from './surf-tail-stall-pose';
import {createTakeoffPose} from './surf-takeoff-pose';
import {PADDLE_DRAFT,createPaddlePose,paddleBoardDraft,paddleDrive,paddlePoseWeight} from './surf-paddle-pose';
import {createPopupPose} from './surf-popup-pose';
import {FRONT_FOOT} from './surf-v4-contact';
import {createPaddleSplash} from './paddle-splash';
import {createBottomTurnPose} from './surf-bottom-turn-pose';
import {createSurferSecondaryPose} from './surf-secondary-motion';
import {createAirWindupPose} from './surf-air-windup-pose';
import {airWindupPoseAmount} from './surf-air-windup';
import {loadSurferAsset} from './surfer-asset-load';
import {surferFlutterLevel,readSurferOutfit,type SurferOutfit} from './surfer-clothing';
import {isLipBlast,isShapedLipMove,tailFlairActive,tailBlastProgress} from './surf-tail-flair';
import {backsideReoClip,backsideReoCloud,backsideReoFan,REO_SPRAY} from './surf-backside-reo';
import {backsideReoFrameWeight,backsideReoRail,lipMoveFrame,lipTopWeight,REO_BODY,reoUprightShare} from './surf-backside-reo-frame';
/** Share of the way the torso bends back to world up on a near-vertical climb into the lip (surfer-lab.ts). */
const CLIMB_UPRIGHT=.7;
/** Scratch: the board's nose in world space (reoUprightShare). */
const reoNose=new T.Vector3();
/** A fan thrown at someone arcs up before it comes down on them. */
const SPRAY_AIM_LIFT=new T.Vector3(0,.65,0);
/** Covered in the tube, the rear of the board churns the wall's water up and flings it back off the tail (`load`, thrown
 * at up to `speed` m/s): the user's reference clip from deep in a Teahupoʻo tube (Nov 1 2026, "teahupoo wake idea": a
 * lacy, churning band of foam and drops flying back off the board toward the lens). It was .42 at 3.5 m/s, a rail-hugging
 * froth hardly seen from behind; still low over the wall, never a tower of spray. */
export const TUBE_CHURN={load:.7,speed:6} as const;
/** A face-plant pitches him head down about the board's side axis (finishFaceplant). */
const FACEPLANT_AXIS=new T.Vector3(0,0,1);
import {CUTBACK,cutbackClip,cutbackFrameWeight,cutbackRail,cutbackSprayLoad,CUTBACK_SPRAY} from './surf-cutback';
import {floaterClip,floaterFan,floaterFrame} from './surf-floater';
import {closeoutClimbing,closeoutClip,closeoutFan,closeoutFrame} from './surf-closeout-turn';
import {snapReleaseClip,snapReleaseMoveClip,snapReleaseSinceHit,snapReleaseFan,snapReleaseFrameWeight,snapReleaseRail,snapReleaseStand,snapReleaseTop,SNAP_RELEASE_SPRAY} from './surf-frontside-snap';
import {tailFlairFrame} from './surf-tail-flair-frame';
import {createTailFlairPose} from './surf-tail-flair-pose';
import {CALM,type WindVector} from './wind';
import {attachNativeSurfer,disposeNativeSurfer,nativeJoint} from './surf-native-retarget';
import {createSurfWipeout,createWipeoutSplash} from './surf-wipeout';
import {createSurfArmDrag} from './surf-arm-drag';
import {authoredRideOrientation} from './surf-authored-frame';
import * as T from 'three';
import {faceContact,projectToFace} from './surf-contact';
import {sampleTravellingWave,peelPosition,waveLifecycle,oceanSwell,type WaveSettings} from './wave';
import {createFaceProfile} from './surf-spray-landing';
import type {SurfMotion} from './surf-motion';
import {surferPose} from './surf-pose';
import {BOARD,boardRocker} from './surf-board';
import {planingBoardContact} from './surf-planing-contact';
import {createSuperAirFlames} from './surf-super-air-effects';
import {airFireEarned} from './air-drama';
import {createAirSmoke} from './air-smoke';
import {createSuperAirSlipstream} from './surf-super-air-slipstream';
import {createSuperAirBodyPose} from './surf-super-air-body';
import {createSurfBoard} from './surf-board-visual';
import {isDynamic} from './surf-dynamics';
import {isAirborne,wavePointVelocity} from './surf-aerial';
import {renderedBoardSupport,renderedSurfaceContact} from './surf-water-contact';
import {createAerialSplash} from './surf-aerial-effects';
import {createLipPierceEffect} from './surf-lip-pierce-effect';
import {createSurfWake} from './surf-wake';
import {createHandWake,HAND_WAKE,type HandTouch} from './surf-hand-wake';
import {createCarveSpray,type CarveSprayEmit} from './surf-carve-spray';
import {createSprayCloud} from './surf-spray-cloud';
import {createSprayWall} from './surf-spray-wall';
import {createSprayCurtain} from './surf-spray-curtain';
import {createTurnPhase} from './surf-turn-phase';
import {KIMODO_CARVE,type TrackFrame} from './kimodo-carve-track';
import {createSkinnedSurfer} from './surf-skin';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createHumanoidRide,type HumanoidRideInput} from './humanoid-ride';
import type {BodyMotion} from './surf-body-motion';
import {createV4RailGrab} from './surf-v4-grab';
import {createV4AirGrab} from './surf-v4-air-grab';
import {createV4FootContact} from './surf-v4-contact';
import {createV4Animation} from './surf-v4-animation';
import {captureMotionRequested,loadCaptureClips,mergeCaptureClips,MOVE_CLIPS_URL,TRICK_CLIPS_URL} from './capture-motion';
import {createV4DrivePose} from './surf-v4-drive-pose';
import {createPoseHandoff} from './surf-pose-handoff';
import {createPowerCarvePose,blastGesture} from './surf-power-carve-pose';
import {carveRollGain} from './surf-carve-roll';
/** Share of the board's rail roll the rider counter-balances (0 = rigid cargo). */
const smoothstep01=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const RIDER_BALANCE=.55;
/** The layered turn-body experiment (the classic console surf game matching: carve
 * gesture, Kimodo track, roll amplification, torso balance) made the rider's
 * style far worse in play (1 Oct). Off by default: the rider uses the authored
 * clips exactly as before. ?body=new to compare. */
const NEW_BODY=typeof location!=='undefined'&&new URLSearchParams(location.search).get('body')==='new';
/** The Kimodo carve body track at this turn moment: LOAD plays up to the peak,
 * DRIVE holds it, RELEASE plays out the rest (linear between 30 fps frames). */
function carveTrackFrame(stage:string,time:number):TrackFrame|undefined{
 const {frames,peak}=KIMODO_CARVE,last=frames.length-1;
 const at=stage==='load'?peak*Math.min(1,time/.35):stage==='drive'?peak:stage==='release'?peak+(last-peak)*Math.min(1,time/.45):-1;
 if(at<0)return undefined;
 const i=Math.floor(at),j=Math.min(last,i+1),k=at-i;
 return frames[i].map((v,n)=>v.map((x,c)=>x+(frames[j][n][c]-x)*k)) as TrackFrame;
}
/** Board roll at the peak of a driven turn (rad, ~110 deg: past vertical). */
/** Between turns the rider keeps a crouched, arms-wide stance (the reference's trim). */
const RIDE_STANCE=.85;
const DRIVE_ROLL=1.3; // top turns only: tail and feet come up above the hips
let spineBalance:{bone:T.Object3D;q:T.Quaternion}|undefined;
import {createSurfBacksideTurn} from './surf-backside-turn';
import {createSurfTurnGaze} from './surf-turn-gaze';
import {createAirTrickPose,airTrickPoseAmount,airReversePoseAmount} from './surf-air-trick-pose';
import {createAirLipPiercePose} from './surf-lip-pierce-pose';
import {deformLipSurface} from './surf-lip-deformation';
import {airTrickBoardRotation,airTrickVisualAngle} from './surf-air-trick-transform';
import {AIR_TRICKS,type AirTrickState} from './surf-air-tricks';
import {createV4CarveContact} from './surf-v4-carve-contact';
import {placeV4Stance} from './surf-v4-stance';
import type {FaceplantPose} from './beach-faceplant';
import {surferStanceSign,stanceRideInput,type SurferStance} from './surfer-stance';
import {applySurferLighting} from './surfer-lighting';
import {printBoardshortPanel} from './select-boardshorts';
import {playerShorts} from './shorts-colour';
import {PLAIN_PANEL,createLookHair,createLookMullet,createLookStubble,loadLookHair,surferLook,tintLookHair,type SurferLook} from './surfer-looks';
import {riderProfile,type RiderId} from './surf-roster';

export type SurferVisual='imported'|'procedural'|'authored';

/** Kinematic contact laboratory, intentionally not a force or surfing solver. */
/** Carving 360: how far (rad) the shoulders lead the board round the loop. */
const SHOULDER_LEAD=.65;

/** Heavy reef breaks (waves of consequence) where backside riders take the
 * late drop folded on the outside rail. Temae is the Moorea break. */
export const CONSEQUENCE_REEFS=new Set<string>(['hts','macaronis','teahupoo','cloudbreak','desert-point','pipeline','sunset','skeleton-bay','temae','g-land','beran',
 // Angourie's boulder shelf: a late drop off the end of the rock is a wave of consequence.
 'angourie']);

/** Metres ahead of the lip's throw (takeoffApexGap) still counted as a late
 * drop under the pitching lip; further out on the shoulder it is an easy drop. */
export const LATE_DROP_MARGIN=4;
/** Weight of the backside late-drop rail grab (0..1): only for a pop-up taken
 * under the throwing lip (entry gap <= lateGap); grips from the feet plant
 * through the drop and lets go by the start of the bottom turn. */
export function backsideDropGrab(entry:{phase:string;popupTime:number;plantedAge:number;entryGap?:number;early?:boolean}|undefined,age:number,lateGap=Infinity){
 if(!entry||(entry.phase!=='popup'&&entry.phase!=='riding'))return 0;
 if(!((entry.entryGap??Infinity)<=lateGap))return 0;
 // (Feet planted by .46 s and riding by .8, surf-takeoff TAKEOFF_DURATION: the user, Nov 14 2026, "its a very fast process
 // irl". It gripped .6-1 s in, let go 1.75-2.25 s.)
 const time=takeoffClock({...entry,phase:entry.phase==='popup'?'popup':'riding'},age);
 return T.MathUtils.smoothstep(time,.46,.7)*(1-T.MathUtils.smoothstep(time,1.3,1.8));
}

/** Roll `up` about `forward` (in place) so the deck faces `toViewer` (both in the
 * same frame) by at least `min` (cosine), e.g. the camera low in a tube. */
export function deckTowardViewer(up:T.Vector3,forward:T.Vector3,toViewer:T.Vector3,min=.25){
 const f=forward.clone().normalize(),t=toViewer.clone().addScaledVector(f,-toViewer.dot(f));
 if(t.lengthSq()<1e-6)return up;t.normalize();
 const side=new T.Vector3().crossVectors(f,t),cur=Math.atan2(up.dot(side),up.dot(t)),lim=Math.acos(min);
 if(Math.abs(cur)<=lim)return up;
 const a=Math.sign(cur)*lim;return up.copy(t).multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a)).normalize();
}
/** Largest board tilt from level while covered in a tube (radians). */
const TUBE_MAX_TILT=Math.PI/4; // on its rail, never showing the base unless it's a wipeout
/** Roll `up` about `forward` (in place) so its angle from world up is at most `max`. */
export function capBoardTilt(up:T.Vector3,forward:T.Vector3,max:number){
 if(up.y>=Math.cos(max))return up;
 const level=new T.Vector3(0,1,0).addScaledVector(forward,-forward.y);const reach=level.length();
 if(reach<1e-4)return up;level.divideScalar(reach);
 const limit=Math.cos(max)/reach;if(limit>=1)return up;
 const side=new T.Vector3().crossVectors(forward,level);
 const angle=Math.atan2(up.dot(side),up.dot(level)),capped=Math.sign(angle)*Math.min(Math.abs(angle),Math.acos(limit));
 return up.copy(level).multiplyScalar(Math.cos(capped)).addScaledVector(side,Math.sin(capped)).normalize();
}

/** An air trick under way, for its own body clip: id, progress through the current revolution of a
 * spinning one (0-1), seconds held. Spins count while turning, held tricks while posed. */
function trickTurn(t:AirTrickState|null|undefined){
 if(!t?.id||t.phase==='caught'||t.phase==='failed')return undefined;
 if(AIR_TRICKS[t.id].rate>0){const angle=airTrickVisualAngle(t);return angle===0?undefined:{id:t.id,turn:Math.abs(angle)/(Math.PI*2),held:t.heldTime};}
 return t.weight>.01?{id:t.id,held:t.heldTime}:undefined;
}
export function createSurferLab(nativeModelUrl?:string){
 const baseNativeUrl=nativeModelUrl;let nativeTicket=0;
 const root=new T.Group(),boardGroup=new T.Group(),debug=new T.Group(),rider=createSkinnedSurfer();root.add(boardGroup,rider.root,debug);
 /** Where a lip move's fan is thrown at (world space; none: its own way). */
 let sprayTarget:T.Vector3|undefined;const kayakAim=new T.Vector3();
 const wipeout=createSurfWipeout(),wipeoutSplash=createWipeoutSplash();root.add(wipeoutSplash.mesh);let wipeoutAge=0;
 const wake=createSurfWake();root.add(wake.mesh);
 // Kicks and strokes splashing as he paddles in (paddle-splash.ts, thrown by surf-paddle-pose.ts).
 const paddleSplash=createPaddleSplash();root.add(paddleSplash.mesh);const splashAt=new T.Vector3(),splashUp=new T.Vector3(),splashBack=new T.Vector3(),splashSide=new T.Vector3(),splashInverse=new T.Matrix4(),splashCarry=new T.Vector3(),splashFoam=new T.Vector3(),splashBoard=new T.Vector3();let splashAge=NaN;
 const handWake=createHandWake();root.add(handWake.mesh);const handWakePoint=new T.Vector3();let handWakeBone:T.Object3D|undefined,handWakeModel:T.Object3D|undefined;
 // The face where a cutback's spray comes back down (surf-spray-landing.ts): sampled while it can land.
 const sprayFace=createFaceProfile();let sprayFaceHold=0;
 const carveSpray=createCarveSpray(sprayFace);root.add(carveSpray.mesh);
 const sprayCurtain=createSprayCurtain(sprayFace);root.add(sprayCurtain.mesh);
 // The continuous wall a hard lip move throws (surf-spray-wall.ts).
 const sprayWall=createSprayWall();root.add(sprayWall.mesh);
 const sprayCloud=createSprayCloud();root.add(sprayCloud.mesh);
 const cloudEmit={point:new T.Vector3(),sweep:new T.Vector3(),carry:new T.Vector3(),out:new T.Vector3(),strength:0},cloudAcross=new T.Vector3();
 const reoCloudEmit={point:new T.Vector3(),sweep:new T.Vector3(),carry:new T.Vector3(),out:new T.Vector3(),strength:0,density:1};
 /** The tail's world velocity (wave travel and all), smoothed: spray leaves the rail carrying it. */
 const cloudPrev=new T.Vector3(),cloudVel=new T.Vector3(),cloudStep=new T.Vector3();let cloudTracked=false;
 const wallEmit={point:new T.Vector3(),across:new T.Vector3(),up:new T.Vector3(0,1,0),out:new T.Vector3(),strength:0};
 // Dev check (?curtain=0): hide the carve curtain to tell it apart from the wave surface.
 if(import.meta.env?.DEV&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('curtain')==='0')sprayCurtain.mesh.layers.disableAll();
 const turnPhase=createTurnPhase();let sprayAge=NaN;const aerialSplash=createAerialSplash();root.add(aerialSplash.mesh);const lipPierceEffect=createLipPierceEffect();root.add(lipPierceEffect.root);
 const superAirFlames=createSuperAirFlames();root.add(superAirFlames.mesh);
 const airSmoke=createAirSmoke();root.add(airSmoke.mesh);
 const superAirSlipstream=createSuperAirSlipstream();root.add(superAirSlipstream.mesh);
 const firePosition=new T.Vector3(),fireOrientation=new T.Quaternion(),boardSpin=new T.Quaternion(),spinAxis=new T.Vector3(0,1,0);
 const shapes:T.BufferGeometry[]=[];
 const boardVisual=createSurfBoard();boardGroup.add(boardVisual.root);const wipeoutEquipment=createWipeoutEquipment(boardVisual.root);root.add(wipeoutEquipment.root);wipeoutEquipment.root.visible=false;let wipeoutJoints:ReturnType<typeof createWipeoutJoints>|undefined;
 // Back on his board after it, upset (wipeout-upset.ts): seconds since (-1: not yet; its clock runs only while the
 // world does, the hold-down's lens up with him).
 let wipeoutUpset:ReturnType<typeof createWipeoutUpset>|undefined,upsetAge=-1;
 const probeGeom=new T.SphereGeometry(.045,8,6);shapes.push(probeGeom);
 const probeMaterial=new T.MeshBasicMaterial({color:0x2bffbd,depthTest:false});
 const probes=Array.from({length:5},()=>{const m=new T.Mesh(probeGeom,probeMaterial);m.renderOrder=20;debug.add(m);return m;});
 const lineGeo=new T.BufferGeometry(),lineData=new Float32Array(5*2*3);shapes.push(lineGeo);lineGeo.setAttribute('position',new T.BufferAttribute(lineData,3));
 const lineMat=new T.LineBasicMaterial({color:0xffbf3f,depthTest:false});const lines=new T.LineSegments(lineGeo,lineMat);lines.frustumCulled=false;lines.renderOrder=20;debug.add(lines);
 const offsets=[[BOARD.nose-.07,0],[BOARD.tail+.07,0],[0,.23],[0,-.23],[0,0]];
 const basis=new T.Matrix4();
 const position=new T.Vector3();
 const cameraJoint=new T.Vector3(),cameraLocal=new T.Matrix4();
 const trailGeo=new T.BufferGeometry(),trailData=new Float32Array(128*3),trailColors=new Float32Array(128*3);
 trailGeo.setAttribute('position',new T.BufferAttribute(trailData,3));trailGeo.setAttribute('color',new T.BufferAttribute(trailColors,3));shapes.push(trailGeo);
 const trailMat=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.65});
 const trail=new T.Line(trailGeo,trailMat);trail.frustumCulled=false;root.add(trail);
 let enabled=false,disposed=false,visual:SurferVisual='imported';
 let enhancedLighting=false,effectWind:WindVector=CALM;
 let kitColor:number|undefined;
 // The picked surfer's own look (surfer-looks.ts): his hair and his boardshorts' side panel, as at player select.
 let look:SurferLook|undefined,lookPrint:ReturnType<typeof printBoardshortPanel>|undefined,lookHair:T.Mesh|undefined,lookRequest=0;
 const browColours=new Map<T.Material,T.Color>();
 let outfit=readSurferOutfit(),clothTime=0,clothSpeed=0,clothAir=0;
 let clothMotion:SurfMotion|undefined;
 const clothFlow=new T.Vector3(),clothLocalFlow=new T.Vector3(),clothRotation=new T.Quaternion();
 let waterSurface:Parameters<typeof planingBoardContact>[5];
 let reoBoard:{tail:number;centre:number;nose:number;weight:number;up?:number[]}|undefined;
let closeoutUp:number[]|undefined;
 let clipInspect:{name:string;time:number}|undefined;
 const reoUp=new T.Vector3(),reoInverse=new T.Quaternion();
 const lipFanAim=new T.Vector3(),faceUp=new T.Vector3(),faceCarry=new T.Vector3();
 /** Strength of the continuous spray wall for a shaped lip move (0 = none). */
 const P_WALL=(f:{mode?:string})=>f.mode==='release'?SNAP_RELEASE_SPRAY.wall:REO_SPRAY.wall;
 let workingRailGap:number|undefined;
 let stance:SurferStance='natural',handedness=1,lastStanceSign=0;
 let human:ReturnType<typeof createHumanoidPopup>|undefined;
 let nativeBody:ReturnType<typeof attachNativeSurfer>|undefined;
 let nativeAppearance=true,nativeHead:T.Object3D|undefined;
 const povMaterials:T.Material[]=[];let povMaterialsFor=-1;const povRest=new T.Quaternion();
 let nativeLoad:'idle'|'loading'|'ready'|'failed'='idle';
 let humanRide:ReturnType<typeof createHumanoidRide>|undefined;
 let armDragPose:ReturnType<typeof createSurfArmDrag>|undefined;
 let railGrab:ReturnType<typeof createV4RailGrab>|undefined;
 let flairPose:ReturnType<typeof createTailFlairPose>|undefined;
 let superAirBody:ReturnType<typeof createSuperAirBodyPose>|undefined;
 let airGrab:ReturnType<typeof createV4AirGrab>|undefined;
 let footContact:ReturnType<typeof createV4FootContact>|undefined;
 let takeoffPose:ReturnType<typeof createTakeoffPose>|undefined;
 let paddlePose:ReturnType<typeof createPaddlePose>|undefined;
 let popupPose:ReturnType<typeof createPopupPose>|undefined;
 let tailStallPose:ReturnType<typeof createTailStallPose>|undefined;
 let bottomTurnPose:ReturnType<typeof createBottomTurnPose>|undefined;
 let drivePose:ReturnType<typeof createV4DrivePose>|undefined;
 let poseHandoff:ReturnType<typeof createPoseHandoff>|undefined,handoffClip='',handoffAge=NaN,faceHandingOver=false;
 let powerCarvePose:ReturnType<typeof createPowerCarvePose>|undefined;
 let secondaryEnabled=true;
 // ?motion=capture: mocap-retargeted clips replace authored clips of the same name.
 const captureMotion=captureMotionRequested();let capturedClips=new Set<string>(),frontsideOnlyClips=new Set<string>();
 let secondaryPose:ReturnType<typeof createSurferSecondaryPose>|undefined;
 let windupPose:ReturnType<typeof createAirWindupPose>|undefined;
 let backsideTurn:ReturnType<typeof createSurfBacksideTurn>|undefined,backsideAge=0;
 let turnGaze:ReturnType<typeof createSurfTurnGaze>|undefined,gazeAge=0;
 let airTrickPose:ReturnType<typeof createAirTrickPose>|undefined;
 let lipPiercePose:ReturnType<typeof createAirLipPiercePose>|undefined;
 let carveContact:ReturnType<typeof createV4CarveContact>|undefined,carveContactAge=0;
 let v4:ReturnType<typeof createV4Animation>|undefined,v4Clips:T.AnimationClip[]|undefined;
 let v4Load:'idle'|'loading'|'ready'|'failed'='idle',entry=false,lastAge=0;
 // The front foot's riding spot, FRONT_FOOT.forward nose-ward on the water in a ride, eased back to RIDER_STANCE's
 // through an air (its grabs are set there) and out of a ride (the previews).
 let footForward=0;
 const authoredTilt=new T.Quaternion(),clipSpin=new T.Quaternion();
 let bodyInput:HumanoidRideInput={lean:0,compression:.25,rearLoad:.5};
 const bodyPreview:HumanoidRideInput={lean:0,compression:.25,rearLoad:.5};
 const bodyKeys=['lean','compression','rearLoad','power','grab','yawRate','balanceRoll','grabRail','armDrag'] as const;
 const actionKeys=['load','drive','follow','look','side'] as const;
 let viewer:T.Vector3|undefined;
 let reefBreak=false,lateDropGap=0,tubeShade=1,lastShadeTime=0;
 /** Face first into the sand (finishFaceplant): each arm thrown out ahead to break the fall, `weight` of the way: the
  * upper arm out ahead, a little down and out, then the forearm on along the sand. In the body's own unmirrored frame
  * (before the stance mirror). */
 function braceArms(weight:number){
  if(!human)return;
  const body=human.root;body.updateMatrixWorld(true);
  // Turns `bone` so the line from it to `tip` points along `want` (body frame), `weight` of the way.
  const aim=(bone:T.Object3D,tip:T.Object3D,want:T.Vector3)=>{
   const from=body.worldToLocal(bone.getWorldPosition(new T.Vector3())),dir=body.worldToLocal(tip.getWorldPosition(new T.Vector3())).sub(from).normalize();
   // The parent's turn relative to the body, so a swing in the body's frame becomes the bone's own.
   const parent=new T.Quaternion();for(let o:T.Object3D|null=bone.parent;o&&o!==body;o=o.parent)parent.premultiply(o.quaternion);
   const swing=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(dir,want.clone().normalize()),weight);
   bone.quaternion.premultiply(parent.clone().invert().multiply(swing).multiply(parent));
   bone.updateMatrixWorld(true);
  };
  for(const side of ['l','r']){
   const upper=human.model.getObjectByName('upperarm_'+side),lower=human.model.getObjectByName('lowerarm_'+side),hand=human.model.getObjectByName('hand_'+side);
   if(!upper?.parent||!hand)continue;
   const out=Math.sign(body.worldToLocal(upper.getWorldPosition(new T.Vector3())).z||(side==='l'?1:-1));
   if(lower?.parent){aim(upper,lower,new T.Vector3(1,-.55,out*.35));aim(lower,hand,new T.Vector3(1,-.2,out*.12));}
   else aim(upper,hand,new T.Vector3(1,-.4,out*.3));
  }
 }
 /** After the ride (finishPose, finishFaceplant): the board at `at` turned to `heading`, the ride's effects off. */
 const finishPitch=new T.Quaternion(),FINISH_PITCH_AXIS=new T.Vector3(0,0,1);
 // (`pitch`: the board's nose up, rad: pulling off up the face, pull-off.ts.)
 function finishScene(at:T.Vector3,heading:number,pitch=0){
  secondaryPose?.clear();
  clothMotion=undefined;clothAir=0;clothSpeed=0;
  root.visible=true;position.copy(at);boardGroup.position.copy(at);boardGroup.position.y+=.055;boardGroup.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),heading);if(pitch)boardGroup.quaternion.multiply(finishPitch.setFromAxisAngle(FINISH_PITCH_AXIS,pitch));boardVisual.root.position.set(0,0,0);boardVisual.root.quaternion.identity();
  lipPiercePose?.clear();lipPierceEffect.clear();
  wake.mesh.visible=false;aerialSplash.mesh.visible=false;wipeoutSplash.mesh.visible=false;paddleSplash.reset();superAirFlames.mesh.visible=false;airSmoke.reset();superAirSlipstream.reset();superAirBody?.clear();debug.visible=false;trail.visible=false;
 }
 let balanceRoll=0,pigdogWeight=0,spinPoseWeight=0,lastBoardFwd:T.Vector3|undefined,shoulderLeadSign=1;
 const gravityUp:[number,number,number]=[0,1,0],lastGravity=[NaN,NaN,NaN];
 const lastBody=bodyKeys.map(()=>NaN);
 const lastAction=actionKeys.map(()=>NaN);
 let lastReference:HumanoidRideInput['reference'];
 let bodyContact:ReturnType<ReturnType<typeof createHumanoidRide>['update']>|undefined;
 let dragContact=0,dragGap=Infinity,curtainContact=0,curtainGap=Infinity,dragAge=-1;
 function animateBody(motion?:SurfMotion,action?:BodyMotion,grabRail=-1){
  poseHandoff?.restore();tailStallPose?.restore();lipPiercePose?.restore();
  if(!enabled)return;
  if(spineBalance){spineBalance.bone.quaternion.copy(spineBalance.q);spineBalance=undefined;}
  flairPose?.restore();powerCarvePose?.restore();
  turnGaze?.restore();if(wipeout.active)turnGaze?.clear();
  armDragPose?.restore();
  carveContact?.restore();
  windupPose?.restore();
  airTrickPose?.restore();
  airGrab?.restore();railGrab?.restore();superAirBody?.restore();takeoffPose?.restore();bottomTurnPose?.restore();secondaryPose?.restore();backsideTurn?.restore();drivePose?.restore();popupPose?.restore();paddlePose?.restore();
  const dynamic=motion&&isDynamic(motion)?motion:undefined;
  const calmEntryMiss=calmTakeoffMiss(motion?.takeoff);
  // A tail blast is an over-committed power carve, not the balanced flair:
  // the body stays in the loaded carve instead of the perched flair pose.
  // (Carving up to a closeout's lip before its hit, the body is the ride's own bottom turn: surf-closeout-turn.ts.)
  const closeoutClimb=!!dynamic&&closeoutClimbing(dynamic.tailFlair);
  const blast=!!dynamic&&tailFlairActive(dynamic.tailFlair)&&isLipBlast(dynamic.tailFlair.mode)&&!closeoutClimb;
  // (A face trick, surf-face-trick.ts, is no fins-out flair: its pose is its own clip.)
  const flairLive=!!dynamic&&tailFlairActive(dynamic.tailFlair)&&!blast&&!closeoutClimb&&dynamic.tailFlair.mode!=='face';
  bodyInput=motion?{lean:motion.lean,compression:motion.compression,rearLoad:dynamic?.rearLoad??.5,power:dynamic?.power??0,grab:dynamic?.grab??0,yawRate:motion.yawRate,balanceRoll,gravityUp,action,grabRail,reference:action?.reference}:{...bodyPreview,balanceRoll};
  // Wall drag is an upper-body overlay, never the old whole-body squat solve.
  bodyInput.armDrag=0;
  const stanceSign=surferStanceSign(stance,handedness);
  const turnDt=Math.max(0,(motion?.age??0)-backsideAge);backsideAge=motion?.age??0;
  const pigdogEligible=visual==='authored'&&!!dynamic&&dynamic.aerial.phase==='grounded'&&!wipeout.active&&stanceSign===1;
  pigdogWeight=pigdogEligible?pigdogWeight+((dynamic.pigdog?1:0)-pigdogWeight)*(1-Math.exp(-turnDt/.14)):0;
  const applyBackside=(clip?:string)=>backsideTurn?.update({dt:turnDt,enabled:!!motion&&!wipeout.active,grounded:!dynamic||dynamic.aerial.phase==='grounded',stanceSign,
   bottomTurn:motion&&motion.pressure>0?T.MathUtils.clamp(Math.abs(motion.lean)/.65,0,1)*(1-T.MathUtils.smoothstep(motion.u,.215,.25)):0,
   compression:bodyInput.compression,extension:dynamic?.drive.extension??0,grab:bodyInput.grab??0,clip,
   boardBank:visual==='authored'&&v4?new T.Euler().setFromQuaternion(v4.boardTilt,'YXZ').x:0});
  // World-space contact, swing and retarget solves require an unreflected
  // driver frame. Apply the bilateral mirror only after all pose solvers have
  // finished, immediately before the hierarchy is rendered.
  if(human){human.root.scale.z=1;if(stanceSign!==lastStanceSign){takeoffPose?.clear();popupPose?.clear();paddlePose?.clear();bottomTurnPose?.clear();secondaryPose?.clear();backsideTurn?.clear();lastBody.fill(NaN);lastStanceSign=stanceSign;}}
  if(human&&visual==='authored'&&v4){
   human.root.position.y=-.017; // Retain 1.78m appearance; align source soles to the game deck.
   const age=motion?.age??0,dt=Math.max(0,age-lastAge);lastAge=age;
   if(wipeout.active){
    lipPiercePose?.update(null);secondaryPose?.clear();
    airGrab?.restore();railGrab?.restore();drivePose?.restore();
    v4.update({dt,age,lean:0,compression:0,power:0,grab:0,u:motion?.u??.2,yawRate:0,stanceSign,aerial:{phase:'wipeout',time:wipeout.clipTime,progress:0,impact:0,spin:0}});
    // Back on his board, his weight comes down on it: lying along the deck as he does to paddle, the clip's arms left
    // trailing in the water (wipeout-upset.ts; the paddle pose on the unmirrored rig, as it is paddling).
    if(upsetAge>=0)paddlePose?.update(wipeoutSettle(upsetAge));
    bodyContact=undefined;human.root.scale.z=stanceSign;return;
   }
   airGrab?.restore();railGrab?.restore();drivePose?.restore();
   // A face, tube or □ + △ move's clip: its backside one (_bs, leaning and reaching the other way) when he rides backside.
   const trickClip=(id:string|undefined,backside?:boolean)=>backside&&capturedClips.has(`FaceTrick_${id}_bs`)?`FaceTrick_${id}_bs`:`FaceTrick_${id}`;
   v4.update({dt,age,lean:NEW_BODY&&blast?0:bodyInput.lean,compression:NEW_BODY&&blast?.8:bodyInput.compression,power:NEW_BODY&&blast?0:bodyInput.power??0,grab:bodyInput.grab??0,u:motion?.u??.2,yawRate:bodyInput.yawRate??0,stanceSign,entry,tailFlair:dynamic&&tailFlairActive(dynamic.tailFlair)&&!closeoutClimb?{phase:dynamic.tailFlair.phase as 'pivot'|'slide'|'reentry',time:dynamic.tailFlair.time,balance:dynamic.tailFlair.balance,carve360:dynamic.tailFlair.mode==='carve360',move:dynamic.tailFlair.mode==='reo'?{clip:'BacksideReo',hold:'BacksideReoSlide',...backsideReoClip(dynamic.tailFlair)}:dynamic.tailFlair.mode==='release'?(snapReleaseMoveClip(dynamic.tailFlair)?{clip:snapReleaseMoveClip(dynamic.tailFlair)!,hold:'FrontsideSnapReleaseSlide',...snapReleaseClip(dynamic.tailFlair)}:undefined):dynamic.tailFlair.mode==='cutback'?{clip:dynamic.tailFlair.backside?'BacksideCutback':'FrontsideCutback',hold:dynamic.tailFlair.backside?'BacksideCutback':'FrontsideCutback',...cutbackClip(dynamic.tailFlair)}:dynamic.tailFlair.mode==='floater'?{clip:dynamic.tailFlair.backside?'BacksideFloater':'FrontsideFloater',hold:dynamic.tailFlair.backside?'BacksideFloater':'FrontsideFloater',...floaterClip(dynamic.tailFlair)}:dynamic.tailFlair.mode==='closeout'?{clip:'FrontsideCloseout',hold:'FrontsideCloseout',...closeoutClip(dynamic.tailFlair)}:dynamic.tailFlair.mode==='face'?{clip:trickClip(dynamic.tailFlair.faceTrick,dynamic.tailFlair.backside),hold:trickClip(dynamic.tailFlair.faceTrick,dynamic.tailFlair.backside),time:faceTrickClipTime(dynamic.tailFlair),slide:0,handoff:dynamic.tailFlair.faceTrick?FACE_TRICK_HANDOFF[dynamic.tailFlair.faceTrick]:undefined}:dynamic.tailFlair.mode==='arc'?{clip:trickClip(dynamic.tailFlair.arcMove,dynamic.tailFlair.backside),hold:trickClip(dynamic.tailFlair.arcMove,dynamic.tailFlair.backside),time:dynamic.tailFlair.time,slide:0}:undefined}:undefined,paddle:motion?.takeoff&&(motion.takeoff.phase==='paddling'||motion.takeoff.phase==='popup'||calmEntryMiss)?{phase:motion.takeoff.phase==='popup'?'popup':'paddling',time:motion.takeoff.phase==='popup'?motion.takeoff.popupTime:motion.takeoff.strokeTime,pumps:motion.takeoff.phase==='popup'?motion.takeoff.pumps:undefined}:undefined,barrel:dynamic?{inside:dynamic.barrel.inside,drag:dynamic.barrel.dragRequest,tall:dynamic.barrel.headClearance>.6,stance:dynamic.tubeStance}:undefined,flow:dynamic?{bank:dynamic.bank,releasing:dynamic.drive.releasing,extension:dynamic.drive.extension,push:dynamic.drive.push,recovery:dynamic.recovery,lip:dynamic.lipCarve}:undefined,aerial:dynamic&&dynamic.aerial.phase==='grounded'&&dynamic.aerial.armed&&(dynamic.aerial.charge>.03||dynamic.aerial.releaseBuffer>0)&&dynamic.u>.19?{phase:'load',time:0,progress:0,impact:0,spin:0}:dynamic&&dynamic.aerial.phase!=='grounded'?{phase:dynamic.aerial.phase,time:dynamic.aerial.phase==='launch'?dynamic.aerial.flightTime:dynamic.aerial.time,progress:dynamic.aerial.progress,impact:dynamic.aerial.impact,spin:dynamic.aerial.spin,plain:!dynamic.aerial.trick?.id&&!dynamic.aerial.grab.id&&Math.abs(dynamic.aerial.spin)<.6,trick:trickTurn(dynamic.aerial.trick),grab:dynamic.aerial.grab.id&&dynamic.aerial.grab.weight>.01?{id:dynamic.aerial.grab.id,held:dynamic.aerial.grab.heldTime}:undefined}:undefined});
   // Dev: hold one clip's pose at a time (V4Animation.sample) to inspect it on the real rider, board and wave.
   if(clipInspect)v4.sample(clipInspect.name,clipInspect.time,stanceSign);
   placeV4Stance(human.root,human.model,v4.clipName,v4.poseTime);
   // Lying flat on the deck to paddle (surf-paddle-pose.ts), handing over to the pop-up as it starts.
   // (Stroked by the paddle-in's own clock: long, deep and harder as he paddles flat out, kicking as the wave arrives.)
   paddlePose?.update(['Paddle','PaddleToStand','Pump'].includes(v4.clipName)?paddlePoseWeight(motion?.takeoff):0,paddleDrive(motion?.takeoff,dt));
   // Then up off the deck the way pros pop (surf-popup-pose.ts): press, both feet under at once, low with the hands on the rails.
   popupPose?.update(['PaddleToStand','Pump'].includes(v4.clipName)?motion?.takeoff:undefined,stanceSign<0);
   // (A clip's exit subclip, BottomTurnExit say, belongs to it: no procedural styling over the end of a captured clip.)
   const ownClip=v4.clipName.endsWith('Exit')&&capturedClips.has(v4.clipName.slice(0,-4))?v4.clipName.slice(0,-4):v4.clipName;
   const captureDriven=capturedClips.has(ownClip)&&!(frontsideOnlyClips.has(ownClip)&&stanceSign===1);
   drivePose?.update(dt,bodyInput.lean,bodyInput.yawRate??0,stanceSign,!captureDriven&&!!dynamic&&dynamic.aerial.phase==='grounded'&&dynamic.grab<.01&&['Trim','Pump','BottomTurn','BottomTurnHeel','TopTurnToe','TopTurnToeHack','TopTurnToeCarve','TopTurnToeVert','TopCarve','PowerCarve','PowerCarveExit'].includes(v4.clipName),v4.clipName,v4.poseTime);
   // Deep, exerted power-carve body (classic-surf-game-style): crouch, chest
   // rotation and thrown arms, on the live carve clip and through a tail blast.
   // Bottom turns and ordinary carves get the same low, loaded stance scaled by
   // how hard the rider leans (rear arm trailing low, front arm leading).
   // One turn, one move: LOAD (deep crouch), DRIVE (thrown in, arms wide),
   // RELEASE (unwind), from the rider's actual lean (surf-turn-phase.ts).
   // Stance, turn phases and arm styling are for riding only: never while
   // paddling, popping up or taking off (it knelt the paddler up, arms out).
   const riding=!!dynamic&&dynamic.aerial.phase==='grounded'&&(!dynamic.takeoff||dynamic.takeoff.phase==='riding')&&!['Paddle','PaddleToStand','PopUp','TakeOff','Wipeout'].includes(v4.clipName);
   const stages=turnPhase.update(bodyInput.lean,dt,riding&&!flairLive&&!blast);
   const staged=Math.max(stages.load,stages.drive,stages.release);
   powerCarvePose?.update(dt,v4.clipName,v4.poseTime,NEW_BODY&&!captureDriven&&riding&&!flairLive,
    blast&&dynamic!.tailFlair.mode==='snap'?{weight:RIDE_STANCE,extension:0,recoil:1}:blast?blastGesture(dynamic!.tailFlair):staged>.02?{weight:Math.min(1,Math.max(staged*1.1,RIDE_STANCE)),extension:stages.drive,recoil:Math.max(stages.release,RIDE_STANCE*(1-stages.drive))}:{weight:RIDE_STANCE,extension:0,recoil:1},
    !blast&&staged>.02?carveTrackFrame(turnPhase.stage,turnPhase.time):undefined);
   const flairFootAdvance=dynamic&&flairLive?.1524*dynamic.tailFlair.weight:0;
   {const up=!!dynamic&&(dynamic.aerial.phase==='grounded'||dynamic.aerial.phase==='landing');footForward+=((up?FRONT_FOOT.forward:0)-footForward)*(1-Math.exp(-dt/.08));}
   // Fit the soles first: the backside pelvis/leg reach solve must preserve
   // the real deck targets, not the old wider source-clip ankle positions.
   // (A clip that moves the board under the rider lifts the feet off the deck, and a face trick walks them about it
   // (hang ten, sitter, head stand): no deck contact then.)
   const clipFeetFree=capturedClips.has(v4.clipName)&&(v4.clipName.startsWith('FaceTrick_')||/^(AirTrick_|AirGrab_)/.test(v4.clipName)&&v4.boardSpinWeight>.5);
   if((stanceSign===1||(motion?.pressure??0)>0)&&(!dynamic||dynamic.aerial.phase==='grounded')&&(bodyInput.grab??0)<.001&&!clipFeetFree)
    footContact?.update(v4.clipName,0,v4.poseTime,flairFootAdvance,FRONT_FOOT.square,footForward);
   if(!captureDriven)applyBackside(v4.clipName);
   {// Carving 360: the shoulders lead the loop. The upper body twists ahead of
    // the board in the direction it is actually turning on screen, most at the
    // start of the circle, unwinding as he comes round and drops.
    const tf=dynamic?.tailFlair,c360=!!tf&&tf.mode==='carve360'&&tailFlairActive(tf);
    const fwd=new T.Vector3(1,0,0).applyQuaternion(boardGroup.getWorldQuaternion(new T.Quaternion())),up=new T.Vector3(0,1,0).applyQuaternion(boardGroup.getWorldQuaternion(new T.Quaternion()));
    if(c360&&lastBoardFwd){
     const turnSign=Math.sign(new T.Vector3().crossVectors(lastBoardFwd,fwd).dot(up))||shoulderLeadSign;shoulderLeadSign=turnSign;
     const g=tailBlastProgress(tf!),lead=SHOULDER_LEAD*Math.sin(Math.PI*Math.min(1,g/.7))*turnSign;
     for(const [name,share] of [['spine_02',.4],['spine_03',.6]] as const){
      const b=human.model.getObjectByName(name);if(!b)continue;
      const wq=b.getWorldQuaternion(new T.Quaternion()),pq=b.parent!.getWorldQuaternion(new T.Quaternion());
      b.quaternion.copy(pq.invert().multiply(new T.Quaternion().setFromAxisAngle(up,lead*share).multiply(wq)));b.updateMatrixWorld(true);
     }
    }
    lastBoardFwd=fwd;
   }
   const phase=dynamic?.aerial.phase,windup=dynamic?airWindupPoseAmount(dynamic.aerial.windup,phase!,dynamic.aerial.flightTime):0;
   const secondaryAllowed=!captureDriven&&secondaryEnabled&&!!dynamic&&(bodyInput.grab??0)<.01&&!tailFlairActive(dynamic.tailFlair)&&!dynamic.pigdog
    &&!['Paddle','PaddleToStand','PopUp','Wipeout'].includes(v4.clipName)
    &&(dynamic.aerial.grab.weight??0)<.001&&(dynamic.aerial.trick.weight??0)<.001
    &&!['executing','recovering','retry','failed'].includes(dynamic.aerial.trick.phase);
   secondaryPose?.update({time:age,enabled:secondaryAllowed,stanceSign,lean:bodyInput.lean,compression:bodyInput.compression,
    extension:dynamic?.drive.extension??0,speed:motion?.speed??0,yawRate:bodyInput.yawRate??0,power:bodyInput.power??0,
    airborne:!!phase&&phase!=='grounded'&&phase!=='landing',windup});
   bottomTurnPose?.update({dt,enabled:!captureDriven&&!!dynamic&&(!tailFlairActive(dynamic.tailFlair)||closeoutClimb),grounded:phase==='grounded',stanceSign,
    commitment:motion&&motion.pressure>0?T.MathUtils.clamp(Math.abs(motion.lean)/.65,0,1)*(1-T.MathUtils.smoothstep(motion.u,.215,.25)):0,
    extension:dynamic?.drive.extension??0,grab:bodyInput.grab??0,clip:v4.clipName,bank:-new T.Euler().setFromQuaternion(v4.boardTilt,'ZXY').x});
   // Backside at a heavy reef: the late drop is taken folded over the board with the
   // rear hand on the outside rail (the pigdog grab), not arms streaming behind.
   const lateDrop=reefBreak&&stanceSign===1&&phase==='grounded'&&!wipeout.active?backsideDropGrab(dynamic?.takeoff,age,lateDropGap):0;
   takeoffPose?.update(dynamic?.takeoff,age,phase==='grounded'&&!wipeout.active&&lateDrop<.01,stanceSign<0);
   superAirBody?.update(dynamic?.aerial,age,stanceSign);
   const handOnRail=dynamic&&dynamic.aerial.phase!=='grounded'?0:Math.max(bodyInput.grab??0,lateDrop);
   const dropRail=lateDrop>(bodyInput.grab??0);
   railGrab?.update(handOnRail,dropRail||grabRail>=0?1:-1,stanceSign,v4.clipName,v4.boardTilt,Math.max(grabRail===1?pigdogWeight:0,lateDrop),dropRail);
   // (A grab or trick playing its own body clip, skips the procedural grab and trick poses; the clip
   // tips the board itself, below.)
   const airClipDriven=(v4.clipName.startsWith('AirTrick_')||v4.clipName.startsWith('AirGrab_'))&&capturedClips.has(v4.clipName);
   // (A board-flip clip lifts the feet off the deck while the board turns under them: no deck contact then.)
   if(!clipFeetFree)footContact?.update(v4.clipName,handOnRail,v4.poseTime,flairFootAdvance,FRONT_FOOT.square,footForward);
   // The air grab and trick solvers take the stance from a mirrored root (their contract: surf-air-trick-pose.ts, and
   // their tests); this update otherwise solves unmirrored. Frontside the rail targets were reflected twice and the
   // hand took the other rail: a method held the toe rail in front of the knees (user, Oct 2026: "i did one but he was
   // even holding the rail"). So the root is mirrored just for them.
   if(human)human.root.scale.z=stanceSign;
   airGrab?.update(airClipDriven?null:dynamic?.aerial.grab.id??null,airClipDriven?0:dynamic?.aerial.grab.weight??0,stanceSign,v4.clipName);
   const trick=dynamic?.aerial.trick;
   // A plain spun air (no special, no grab) takes the spinning body once well round: the air reverse's arm up.
   // Blended in over about half a second (and out a little faster), never snapping with the spin rate.
   const spun=dynamic&&dynamic.aerial.phase==='flight'&&!airClipDriven&&!trick?.id&&!dynamic.aerial.grab.id?airReversePoseAmount(dynamic.aerial.scoringSpin):0;
   spinPoseWeight=dynamic?.aerial.phase==='flight'?spinPoseWeight+(spun-spinPoseWeight)*(1-Math.exp(-turnDt/(spun>spinPoseWeight?.2:.12))):0;
   airTrickPose?.update(dynamic?.aerial.phase==='flight'&&!airClipDriven?trick?.id??(spinPoseWeight>.002?'air-reverse':null):null,trick?.id?airTrickPoseAmount(trick):spinPoseWeight,stanceSign,trick?.id?trick.rotation??0:dynamic?.aerial.scoringSpin??0);
   if(human)human.root.scale.z=1;
   if(dynamic&&flairLive)flairPose?.update(dynamic.tailFlair.weight,dynamic.tailFlair.balance,stanceSign);
   windupPose?.update(dynamic?airWindupPoseAmount(dynamic.aerial.windup,dynamic.aerial.phase,dynamic.aerial.flightTime):0,stanceSign);
   const tailLoading=!!dynamic&&dynamic.aerial.phase==='grounded'&&!tailFlairActive(dynamic.tailFlair)&&dynamic.grab<.01&&!['Paddle','PaddleToStand','PopUp','TakeOff','Wipeout'].includes(v4.clipName);
   tailStallPose?.update(dynamic?.barrel.stall??0,tailLoading);
   authoredTilt.copy(v4.boardTilt);
   // Lay the board and rider over into the carve: amplify the clip's own rail
   // roll (keeping its direction) with Square power, a blast, or a hard lean.
   if(NEW_BODY){const gain=carveRollGain(bodyInput.power??0,blast,Math.abs(bodyInput.lean));
    if(gain>1){const e=new T.Euler().setFromQuaternion(authoredTilt,'YXZ');e.x=T.MathUtils.clamp(e.x*gain,-1.1,1.1);authoredTilt.setFromEuler(e);}
    // Blasting the lip the rider stands tall over the board, not laid on a rail
    // that now faces away from the wave as the board swings round.
    // Drive: torque the board past vertical (~110 deg) the way the turn is going,
    // tail and back foot above the head, as in the classic console surf game.
    {const d=turnPhase.weights.drive*Math.max(T.MathUtils.smoothstep(Math.abs(bodyInput.lean),.3,.6),T.MathUtils.clamp(bodyInput.power??0,0,1));
     // Past-vertical roll is a top-turn move; bottom turns stay around 50 deg.
     const peak=T.MathUtils.lerp(.9,DRIVE_ROLL,T.MathUtils.smoothstep(motion?.u??0,.18,.24));
     if(d>.01&&!blast){const e=new T.Euler().setFromQuaternion(authoredTilt,'YXZ');const s=Math.sign(e.x||turnPhase.dir||1);e.x=T.MathUtils.lerp(e.x,s*peak,d);authoredTilt.setFromEuler(e);}}
    if(blast)authoredTilt.slerp(new T.Quaternion(),(dynamic!.tailFlair.mode==="blast"?.75:.92)*dynamic!.tailFlair.weight);}
   lipPiercePose?.update(dynamic?.aerial.pierceLip&&['flight','landing'].includes(dynamic.aerial.phase)?dynamic.aerial.pierceTime:null);
   // Reflect board inclination with the body's natural/goofy frame. Heading is
   // supplied by the ride solver; the animation's Y twist was removed upstream.
   bodyContact=undefined;human.root.scale.z=stanceSign;
   return;
  }
  if(human)human.root.position.y=0;
  if(human?.root.visible&&(bodyInput.reference!==lastReference||bodyKeys.some((key,i)=>(bodyInput[key]??0)!==lastBody[i])||actionKeys.some((key,i)=>(bodyInput.action?.[key]??0)!==lastAction[i])||gravityUp.some((v,i)=>v!==lastGravity[i]))){
   bodyContact=humanRide?.update(stanceRideInput(bodyInput,stanceSign));bodyKeys.forEach((key,i)=>lastBody[i]=bodyInput[key]??0);actionKeys.forEach((key,i)=>lastAction[i]=bodyInput.action?.[key]??0);
   footContact?.update('Trim');
   gravityUp.forEach((v,i)=>lastGravity[i]=v);
   lastReference=bodyInput.reference;
  }
  if(human?.root.visible){applyBackside();footContact?.update('Trim');}
  lipPiercePose?.update(dynamic?.aerial.pierceLip&&['flight','landing'].includes(dynamic.aerial.phase)?dynamic.aerial.pierceTime:null);
  if(human)human.root.scale.z=stanceSign;
 }
 let loadState:'idle'|'loading'|'ready'|'failed'='idle';
 function updateVisual(){
  rider.root.visible=visual==='procedural'||!human;
  if(human)human.root.visible=visual!=='procedural';
 }
 function initializeV4(){
  if(!human||!v4Clips||v4||disposed||visual!=='authored')return;
  const sign=surferStanceSign(stance,handedness);human.root.scale.z=1;
  for(const r of human.rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
  tailStallPose=createTailStallPose(human);takeoffPose=createTakeoffPose(human);paddlePose=createPaddlePose(human);popupPose=createPopupPose(human);bottomTurnPose=createBottomTurnPose(human);v4=createV4Animation(human.model,v4Clips);flairPose=createTailFlairPose(human.model);superAirBody=createSuperAirBodyPose(human.model);drivePose=createV4DrivePose(human.model);poseHandoff=createPoseHandoff(human.model);powerCarvePose=createPowerCarvePose(human);windupPose=createAirWindupPose(human.model);secondaryPose=createSurferSecondaryPose(human.model);carveContact=createV4CarveContact(human.model,root);footContact=createV4FootContact(human.model,boardGroup);railGrab=createV4RailGrab(human,boardGroup);airGrab=createV4AirGrab(human,boardGroup);v4.reset(entry);
  airTrickPose=createAirTrickPose(human,boardGroup);
  // Loading can finish while the preview is paused. Apply the same placement
  // as the live update before exposing the newly loaded authored body.
  placeV4Stance(human.root,human.model,v4.clipName,v4.poseTime);
  footContact.update(v4.clipName,0,v4.poseTime);authoredTilt.copy(v4.boardTilt);v4Load='ready';lastAge=0;
  human.root.scale.z=sign;
 }
 function loadV4(){
  if(v4Load!=='idle'||disposed)return;v4Load='loading';
  // (High priority, three r187: the rider's packs go ahead of the scenery's files.)
  const loader=new GLTFLoader().setPriority('high');
  const captured=captureMotion?loadCaptureClips().catch(error=>{console.warn('Captured surfer motion unavailable; using authored clips',error);return [];}):Promise.resolve([]);
  // Key-pose clips for moves the authored packs lack (the backside reo).
  const moves=loadCaptureClips(MOVE_CLIPS_URL).catch(error=>{console.warn('Move clips unavailable',error);return [];});
  // The chord tricks' clips (tools/stab-tricks).
  const stabTricks=loadCaptureClips(TRICK_CLIPS_URL).catch(error=>{console.warn('Trick clips unavailable',error);return [];});
  Promise.all([Promise.all(['surfer-study','surfer-aerials','surfer-wipeout','surfer-power-carve-extended'].map(name=>loadSurferAsset(()=>loader.loadAsync(`/assets/surfer-v4/${name}.glb`),()=>disposed))),captured,moves,stabTricks]).then(([packs,captureClips,moveClips,stabTrickClips])=>{
   const gltf=packs[0];gltf.animations=[...gltf.animations.filter(c=>c.name!=='Wipeout'&&c.name!=='PowerCarve'),...packs[1].animations,...packs[2].animations,...packs[3].animations];
   const withMoves=mergeCaptureClips(gltf.animations,moveClips),withCaptured=mergeCaptureClips(withMoves.clips,captureClips),merged=mergeCaptureClips(withCaptured.clips,stabTrickClips);capturedClips=new Set([...withMoves.names,...withCaptured.names,...merged.names]);
   // The bottom turn's own clip (bottom_turn_ref.py) is made for a frontside rider; backside riders' toe-side turns keep
   // the styling layered on the authored one (the backside turn, drive and bottom-turn poses).
   frontsideOnlyClips=new Set(['BottomTurn'].filter(n=>withMoves.names.has(n)&&!withCaptured.names.has(n)&&!merged.names.has(n)));
   if(!disposed){v4Clips=merged.clips;initializeV4();}
   // The game retains its remodeled body, board and materials. Only clips transfer.
   const textures=new Set<T.Texture>(),geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),skeletons=new Set<T.Skeleton>();
   packs.forEach(pack=>pack.scene.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);}));
   materials.forEach(m=>{Object.values(m).forEach(v=>{if(v instanceof T.Texture)textures.add(v);});m.dispose();});textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());skeletons.forEach(s=>s.dispose());
  }).catch(error=>{if(!disposed){v4Load='failed';console.warn('Surfer animation pack failed to load',error);}});
 }
 function loadNativeBody(){
  if(!nativeModelUrl||!human||nativeLoad!=='idle'||disposed)return;
  nativeLoad='loading';
  const ticket=++nativeTicket,url=nativeModelUrl,stale=()=>disposed||ticket!==nativeTicket;
  loadSurferAsset(()=>new GLTFLoader().setPriority('high').loadAsync(url),stale).then(gltf=>{
   if(stale()){disposeNativeSurfer(gltf.scene);return;}
   const sign=surferStanceSign(stance,handedness);human!.root.scale.z=1;
   try{nativeBody=attachNativeSurfer(human!,gltf.scene);nativeBody.update();applySurferLighting(gltf.scene,enhancedLighting);nativeLoad='ready';human!.root.scale.z=sign;}
   catch(error){human!.root.scale.z=sign;gltf.scene.removeFromParent();disposeNativeSurfer(gltf.scene);human!.model.visible=true;nativeBody=undefined;nativeLoad='failed';console.warn('Native surfer setup failed',error);}
  }).catch(error=>{if(!stale()){nativeLoad='failed';console.warn('Native surfer load failed',error);}});
 }
 /** A rider's own rigged body (secret surfers: surf-roster.ts), swapped in for the game's body; none: the game's. */
 function setNativeModel(url:string|undefined){
  if(url===nativeModelUrl)return;
  nativeModelUrl=url;nativeTicket++;
  if(nativeBody){const sign=surferStanceSign(stance,handedness);if(human)human.root.scale.z=1;nativeBody.dispose();if(human){human.model.visible=true;human.root.scale.z=sign;}}
  nativeBody=undefined;nativeHead=undefined;povMaterialsFor=-1;nativeLoad='idle';loadNativeBody();
 }
 function loadHuman(){
  if(loadState!=='idle'||disposed)return;loadState='loading';
  loadSurferAsset(()=>new GLTFLoader().loadAsync('/assets/surfer-prototype/Superhero_Male_FullBody.gltf'),()=>disposed).then(gltf=>{
   const loaded=createHumanoidPopup(gltf.scene);
   if(disposed){loaded.dispose();return;}
   human=loaded;wipeoutJoints=createWipeoutJoints(human.model);wipeoutUpset=createWipeoutUpset(human.model);lipPiercePose=createAirLipPiercePose(human.root,human.model);if(human.clothing)human.clothing.outfit=outfit;humanRide=createHumanoidRide(human);boardGroup.add(human.root);footContact=createV4FootContact(human.model,boardGroup);armDragPose=createSurfArmDrag(human,root);backsideTurn=createSurfBacksideTurn(human);turnGaze=createSurfTurnGaze(human,root);
   // The side panel's print goes on the shorts before the lighting wraps their material.
   const shortsMaterial=human.clothing?.shorts.material;
   if(shortsMaterial instanceof T.MeshStandardMaterial){lookPrint=printBoardshortPanel(shortsMaterial);lookPrint.set(PLAIN_PANEL);}
   applySurferLighting(root,enhancedLighting);
   const sign=surferStanceSign(stance,handedness);human.root.scale.z=1;
   humanRide.update(stanceRideInput(bodyInput,sign));footContact.update('Trim');loadState='ready';applyLook();initializeV4();updateVisual();loadNativeBody();human.root.scale.z=sign;
  }).catch(error=>{if(!disposed){loadState='failed';console.warn('Surfer body failed to load',error);}});
 }
 function applyLook(){
  if(!look||!human)return;
  const dressed=look;lookPrint?.set(dressed.panel);
  const brows=human.model.getObjectByName('Eyebrows') as T.Mesh|undefined;
  if(brows)for(const m of Array.isArray(brows.material)?brows.material:[brows.material])if(m instanceof T.MeshStandardMaterial){
   if(!browColours.has(m))browColours.set(m,m.color.clone());if(dressed.hair===undefined)m.color.copy(browColours.get(m)!);
  }
  if(dressed.hair===undefined){if(lookHair)lookHair.visible=false;return;}
  const request=++lookRequest,body=human;
  loadLookHair().then(source=>{
   if(disposed||request!==lookRequest||human!==body)return;
   if(!lookHair){
    lookHair=createLookHair(source);(body.model.getObjectByName('Head') as T.Bone).add(lookHair);
    lookHair.castShadow=true;lookHair.frustumCulled=false;
    // (The mullet's long back, for the look that wears one: draped on this body, riding its spine.)
    const skin=body.model.getObjectByName('SuperHero_Male');if(skin instanceof T.SkinnedMesh){createLookMullet(lookHair,skin);createLookStubble(lookHair,skin);}
   }
   tintLookHair(lookHair,dressed,brows);
  }).catch(error=>console.warn('Surfer hair unavailable',error));
 }
 // The kit dyes his tee; the boardies stay their own black (tinted too, black on navy left them no colour of their own).
 function applyKit(){if(kitColor===undefined||!human?.clothing)return;const mesh=human.clothing.shirt;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])if('color' in material)(material as T.MeshStandardMaterial).color.setHex(kitColor);}
 return {root,position,bodyPreview,animateBody,
  get boardForward(){return new T.Vector3(1,0,0).applyQuaternion(boardGroup.quaternion);},
  /** The surfer and his board drawn smaller or larger about where the board sits on the water (1 = as built): a grom
   * is GROM_SCALE (surf-roster.ts). Drawing only: the ride, its spray and wake are untouched. */
  get bodyScale(){return boardGroup.scale.x;},set bodyScale(v:number){boardGroup.scale.setScalar(Number.isFinite(v)&&v>0?v:1);},
  /** A world point the lip moves throw their spray at (the kayakers on the lip), or none. */
  get sprayTarget(){return sprayTarget;},set sprayTarget(v:T.Vector3|undefined){sprayTarget=v;},
  setReplayBoard(id:import('./surf-quiver').BoardId|undefined,input?:import('./surf-quiver').BoardFlexInput,length?:number){boardVisual.updateHandlingVisual(id,input,length);boardGroup.userData.deckPad=boardVisual.root.userData.deckPad;},
  setKit(color:number,board:number){kitColor=color;boardVisual.setFinish(board);applyKit();},
  /** Dress the rider as the picked surfer: his hair and boardshorts, as at player select. */
  /** `own`: in his own boardshorts, not the player's pick (a rival). */
  setSurfer(id:RiderId,own=false){const his=surferLook(id);look=own?his:{...his,panel:playerShorts(his.panel)};applyLook();setNativeModel(riderProfile(id).nativeModel??baseNativeUrl);},
  /** Dress the rider in a look of its own, not a roster surfer's: an NPC's (npc.ts). */
  setLook(next:SurferLook){look=next;applyLook();},
  get secondaryMotion(){return secondaryEnabled;},set secondaryMotion(value:boolean){secondaryEnabled=value;secondaryPose?.clear();},
  get outfit(){return outfit;},set outfit(value:SurferOutfit){outfit=value;if(human?.clothing)human.clothing.outfit=value;},
  focusSubjects:[boardGroup,rider.root],
  airCameraBounds(out:T.Box3){
   if(!human?.root.visible)return undefined;
   root.updateWorldMatrix(true,true);cameraLocal.copy(root.matrixWorld).invert();out.makeEmpty();
   for(const {bone} of human.rests.values()){
    cameraJoint.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(cameraLocal);out.expandByPoint(cameraJoint);
   }
   // Bones bound the changing pose; include skin, fingers and clothing around it.
   return out.expandByScalar(.3);
  },
  set wind(value:WindVector){effectWind=value;},
  updateSuperAirReplay(age:number,velocity:[number,number,number],waveOrdinal=1){
   firePosition.copy(boardVisual.root.position).applyQuaternion(boardGroup.quaternion).add(boardGroup.position);
   fireOrientation.copy(boardGroup.quaternion).multiply(boardVisual.root.quaternion);
   superAirFlames.update({superAir:{waveOrdinal},phase:'flight',velocity},firePosition,fireOrientation,age);
   superAirSlipstream.update({superAir:{wedge:'replay',multiplier:2,liftScale:1,waveOrdinal},phase:'flight',velocity},boardGroup.position,age);
  },
  clearSuperAirEffects(){superAirFlames.reset();airSmoke.reset();superAirSlipstream.reset();},
  /** Replay studio: the wake is a function of the recent path, so a recorded trail
   * (x, u, age, bank, speed) rebuilds it without the live ride solver. */
  updateReplayWake(trail:{x:number;u:number;age:number;bank:number;speed:number}[],time:number,s:WaveSettings,grounded:boolean){
   const last=trail[trail.length-1];if(!last){wake.update(undefined,time,s,effectWind);return;}
   wake.update({...last,path:trail} as unknown as SurfMotion,time,s,effectWind,{position:boardGroup.position,quaternion:boardGroup.quaternion,grounded,lipSlide:0,surface:waterSurface});
  },
  get superAirFeedback(){return superAirSlipstream.metrics;},
  get superAirBodyFeedback(){return superAirBody?.metrics;},
  set waterSurface(value:Parameters<typeof planingBoardContact>[5]){waterSurface=value;},
  /** Dev: hull gaps to the water (m) at the tail, centre and nose while the reo frame owns the board. */
  get reoBoard(){return reoBoard;},
  get closeoutUp(){return closeoutUp;},
  /** Dev: hold the rider in one clip's pose (`name` at `time` s), or back to live riding (no name). Returns the
   * loaded clip names, and which of them came from a ?motion= set. */
  inspectClip(name?:string,time=0){clipInspect=name?{name,time}:undefined;return {clips:v4Clips?.map(c=>c.name)??[],captured:[...capturedClips]};},
  get clipName(){return v4?.clipName;},
  sprayMaterials:[carveSpray.material,wake.sprayMaterial,aerialSplash.mesh.material,lipPierceEffect.sprayMaterial,paddleSplash.mesh.material],
  /** The lip moves' spray cloud: big puffs, faded well before they meet the water. */
  sprayCloudMaterial:sprayCloud.material,
  /** Spray meshes kept out of the soft-particle depth pass (they must not fade against themselves). */
  sprayMeshes:[carveSpray.mesh,sprayCurtain.mesh,sprayWall.mesh,sprayCloud.mesh] as T.Object3D[],
  get wakeMetrics(){return wake.metrics;},
  get workingRailGap(){return workingRailGap;},
  // Called after all gameplay/finish overlays, before depth, shadow and colour passes.
  updateAppearance(){
   if(enabled&&human?.root.visible&&human.clothing){
    clothRotation.copy(boardGroup.quaternion).multiply(human.root.quaternion).invert();clothLocalFlow.copy(clothFlow).applyQuaternion(clothRotation);clothLocalFlow.z*=surferStanceSign(stance,handedness);
    const dynamic=clothMotion&&isDynamic(clothMotion)?clothMotion:undefined;
    const takingOff=!!clothMotion?.takeoff&&clothMotion.takeoff.phase==='riding'&&clothMotion.age-clothMotion.takeoff.plantedAge<.7;
    const flutter=surferFlutterLevel(v4?.clipName??'',clothMotion?.takeoff?.phase,clothAir>0,!!dynamic&&(['executing','recovering','retry'].includes(dynamic.aerial.trick.phase)||tailFlairActive(dynamic.tailFlair)||dynamic.grab>.1),dynamic?.power??0,takingOff,!!clothMotion);
    human.clothing.update(clothTime,clothSpeed,flutter,clothLocalFlow.x,clothLocalFlow.z);
   }
   if(enabled&&human?.root.visible&&nativeBody){const sign=surferStanceSign(stance,handedness);human.root.scale.z=1;try{nativeBody.native.visible=nativeAppearance;human.model.visible=!nativeAppearance;if(nativeAppearance)nativeBody.update();}finally{human.root.scale.z=sign;}}},
  get nativeAppearance(){return nativeAppearance;},
  set nativeAppearance(value:boolean){nativeAppearance=value;if(nativeBody&&human){const sign=surferStanceSign(stance,handedness);human.root.scale.z=1;try{nativeBody.native.visible=value;human.model.visible=!value;if(value)nativeBody.update();}finally{human.root.scale.z=sign;}}},
  get characterStatus(){return nativeModelUrl?nativeLoad:'legacy';},
  get characterMetrics(){return nativeBody?.metrics;},
  finishPose(at:T.Vector3,heading:number,standing:number,onFoot=false,pitch=0){
   finishScene(at,heading,pitch);
   if(onFoot){boardVisual.root.position.set(.95,1.04,.2);boardVisual.root.rotation.set(0,Math.PI/2,1.35,'YXZ');}
   if(human){const sign=surferStanceSign(stance,handedness);human.root.visible=true;rider.root.visible=false;human.root.scale.z=1;human.root.position.set(0,-.017,0);human.root.quaternion.identity();humanRide?.update(stanceRideInput({lean:0,compression:.25*(1-standing)+.035,rearLoad:.5,finishStand:standing},sign));if(!onFoot)footContact?.update('Trim');human.root.scale.z=sign;}
  },
  /** Pulled off over the back and launched off the top (pull-off.ts), the board let go: he flies upright, his arms up
   * (the Fist Pump exit's clip at `claim` 0-1, where it's loaded; standing tall without it), the board kicked away
   * below him, `board` m off in his frame (along its nose, up, across) and tumbling (`flip` rad end over end, `roll`
   * about its nose). */
  finishClaim(at:T.Vector3,heading:number,claim:number,board:{offset:readonly [number,number,number];flip:number;roll:number}){
   const clip='AirTrick_fist-pump';
   if(!human||!v4||!capturedClips.has(clip))this.finishPose(at,heading,1);
   else{finishScene(at,heading);const sign=surferStanceSign(stance,handedness);human.root.visible=true;rider.root.visible=false;human.root.scale.z=1;
    v4.sample(clip,claim,sign);placeV4Stance(human.root,human.model,clip,claim);human.root.scale.z=sign;}
   boardVisual.root.position.set(board.offset[0],board.offset[1],board.offset[2]);boardVisual.root.rotation.set(board.roll,0,board.flip,'XYZ');
  },
  /** Thrown face first into the sand off a board its fins stopped dead (beach-faceplant.ts): the board where it
   * stopped, the body `f.forward` m on over its nose and `drop` m down to the sand, in the pop-up clip run backwards.
   * Without the authored body he stands, as before. */
  finishFaceplant(at:T.Vector3,heading:number,f:FaceplantPose,drop:number){
   if(!human||!v4){this.finishPose(at,heading,1);return;}
   finishScene(at,heading);
   const sign=surferStanceSign(stance,handedness);human.root.visible=true;rider.root.visible=false;human.root.scale.z=1;
   v4.sample('PaddleToStand',f.clip,sign);placeV4Stance(human.root,human.model,'PaddleToStand',f.clip);
   human.root.position.x+=f.forward;human.root.position.y+=drop*f.down+f.lift-f.sink;
   human.root.quaternion.setFromAxisAngle(FACEPLANT_AXIS,-f.pitch);
   if(f.brace>0)braceArms(f.brace);
   human.root.scale.z=sign;
  },
  set enhancedLighting(value:boolean){enhancedLighting=value;applySurferLighting(root,value);},
  resetAnimation(withEntry=false){footForward=0;popupPose?.clear();paddlePose?.clear();paddleSplash.reset();carveSpray.reset();sprayCurtain.reset();sprayFace.clear();sprayFaceHold=0;sprayWall.reset();sprayCloud.reset();turnPhase.reset();sprayAge=NaN;tailStallPose?.clear();lipPierceEffect.clear();takeoffPose?.clear();bottomTurnPose?.clear();superAirBody?.clear();superAirSlipstream.reset();superAirFlames.reset();airSmoke.reset();secondaryPose?.clear();human?.clothing?.reset();pigdogWeight=0;turnGaze?.clear();gazeAge=0;armDragPose?.clear();carveContact?.clear();windupPose?.restore();airTrickPose?.clear();lipPiercePose?.clear();boardVisual.root.position.set(0,0,0);boardVisual.root.quaternion.identity();airGrab?.restore();railGrab?.restore();backsideTurn?.clear();backsideAge=0;carveContactAge=0;dragAge=-1;dragContact=curtainContact=0;wipeout.clear();wipeoutSplash.mesh.visible=false;wipeoutAge=0;if(human){human.root.position.set(0,-.017,0);human.root.quaternion.identity();}airGrab?.clear();railGrab?.clear();drivePose?.clear();entry=withEntry;lastAge=0;v4?.reset(entry);},
  get boardOrientation(){return boardGroup.quaternion;},
  /** Surfer POV (world space): the head joint, the board's position, nose and deck normal, and where the face looks
   * (the rig faces +z at rest, so the head's turn from its rest carries that). False without a head (no face).
   * `body`: in the air, the rider's own turn (in the surfer's frame, as the flight's orientation is) gives the nose
   * and deck in place of the drawn board, which grabs and trick clips tip about for show. */
  povFrame(head:T.Vector3,board:T.Vector3,nose:T.Vector3,deck:T.Vector3,face?:T.Vector3,body?:T.Quaternion){
   boardGroup.updateWorldMatrix(true,false);board.setFromMatrixPosition(boardGroup.matrixWorld);
   const frame=body?boardGroup.parent!.matrixWorld:boardGroup.matrixWorld;nose.set(1,0,0);deck.set(0,1,0);
   if(body){nose.applyQuaternion(body);deck.applyQuaternion(body);}
   nose.transformDirection(frame);deck.transformDirection(frame);
   const rest=human?.root.visible?human.rests.get('Head'):undefined,bone=rest?.bone;
   if(bone){bone.updateWorldMatrix(true,false);head.setFromMatrixPosition(bone.matrixWorld);face?.set(0,0,1).applyQuaternion(povRest.copy(rest.q).invert()).transformDirection(bone.matrixWorld);}
   else head.copy(board).addScaledVector(deck,1.55);
   return !!bone;
  },
  /** Surfer POV, for this frame's passes only: collapse the head (the camera sits
   * inside it) and stop drawing any of the body right up against the eyes. */
  setFirstPerson(on:boolean){
   const scale=on?1e-3:1;
   human?.rests.get('Head')?.bone.scale.setScalar(scale);
   if(nativeBody){nativeHead??=nativeJoint(nativeBody.native,'Head');nativeHead?.scale.setScalar(scale);}
   povClipRadius.value=on?POV_CLIP_RADIUS:0;
   if(on&&human){
    if(povMaterials.length===0||povMaterialsFor!==human.root.children.length+(nativeBody?1:0)){
     povMaterials.length=0;povMaterialsFor=human.root.children.length+(nativeBody?1:0);
     const add=(o:T.Object3D)=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(!povMaterials.includes(m))povMaterials.push(m);};
     human.root.traverse(add);nativeBody?.native.traverse(add);
    }
    for(const m of povMaterials)ensurePovClip(m);
   }
  },
  get finishActor(){return human?.root;},
  get aerialLaunchTilt(){return authoredTilt.toArray() as [number,number,number,number];},
  /** World position of the camera, so a covered board never shows its base to it. */
  set viewer(p:T.Vector3|undefined){viewer=p;},
  get pigdogWeight(){return pigdogWeight;},
  get grabContactError(){return railGrab?.palmError??null;},
  get airGrabContactError(){return airGrab?.palmError??null;},
  get wipeout(){return wipeout;},
  /** Seconds he's been back on his board after a wipeout, upset about it (-1: not). */
  get wipeoutUpsetAge(){return upsetAge;},
  get animationStatus(){if(wipeout.active)return `Wipeout · ${wipeout.phase} · ${wipeout.elapsed.toFixed(2)} s`;return visual==='authored'&&v4?`${pigdogWeight>.5&&(bodyInput.grab??0)>.1?'Pigdog':v4.clipName} · ${v4.status} · ${v4.clipTime.toFixed(2)} s`:'';},
  get animationReady(){return !!v4;},
  get carveSurfaceContact(){return carveContact?.metrics;},
  get backsideTurnWeight(){return backsideTurn?.metrics.weight??0;},
  get airTrickMetrics(){return airTrickPose?.metrics;},
  get authoredBankDegrees(){return T.MathUtils.radToDeg(new T.Euler().setFromQuaternion(authoredTilt,'ZXY').x);},
  get animationPending(){return !v4&&loadState!=='failed'&&v4Load!=='failed';},
  get stance(){return stance;},set stance(value:SurferStance){stance=value;},
  get handedness(){return handedness;},set handedness(value:number){handedness=value;},
  get bodyContact(){return visual==='imported'?bodyContact:undefined;},
  handContact(age:number){return age>=dragAge&&age-dragAge<.12?dragContact:0;},
  curtainContact(age:number){return age>=dragAge&&age-dragAge<.12?curtainContact:0;},
  get curtainWaterGap(){return curtainGap;},
  get handWaterGap(){return dragGap;},
  set enabled(value:boolean){enabled=value;root.visible=value;if(value&&visual!=='procedural')loadHuman();if(value&&visual==='authored')loadV4();},get enabled(){return enabled;},
  set visual(value:SurferVisual){
   lipPiercePose?.clear();
   superAirBody?.clear();superAirSlipstream.reset();
   windupPose?.restore();
   turnGaze?.clear();gazeAge=0;
   airTrickPose?.clear();boardVisual.root.position.set(0,0,0);boardVisual.root.quaternion.identity();
   airGrab?.restore();railGrab?.restore();backsideTurn?.clear();backsideAge=0;
   armDragPose?.clear();dragAge=-1;dragContact=curtainContact=0;
   if(value!==visual&&loadState==='failed')loadState='idle';
   if(value!==visual){tailStallPose?.clear();takeoffPose?.clear();bottomTurnPose?.clear();secondaryPose?.clear();wipeout.clear();if(human){human.root.position.set(0,0,0);human.root.quaternion.identity();}airGrab?.restore();airGrab?.clear();railGrab?.clear();drivePose?.clear();v4?.reset(false);entry=false;lastAge=0;lastBody.fill(NaN);if(value==='authored'&&v4Load==='failed')v4Load='idle';}
   visual=value;initializeV4();updateVisual();if(enabled&&value!=='procedural')loadHuman();if(enabled&&value==='authored')loadV4();
  },
  get visual(){return visual;},
  get modelStatus(){if(nativeModelUrl&&nativeAppearance&&visual!=='procedural'){if(nativeLoad==='loading')return 'Loading original Tripo surfer…';if(nativeLoad==='failed')return 'Tripo model could not load · previous surfer remains available';if(nativeLoad==='ready')return 'KS preview · matched body poses · finger rig pending';}if(visual==='authored')return v4Load==='failed'||loadState==='failed'?'V4 animation load failed · legacy body remains available. Switch models to retry.':v4?'V4 · authored body and board tilt · v3 appearance':v4Load==='loading'?'Loading v4 animation pack…':'V4 · show surfer to load animations';return visual==='procedural'?'Procedural rider · current motion system':loadState==='ready'?'Imported humanoid · live lean, compression, weight shift and arm balance. Paddling / airs not connected.':loadState==='failed'?'Model could not load · showing procedural rider. Switch models to retry.':loadState==='loading'?'Loading imported humanoid…':'Imported humanoid ready to load · show the surfer to preview.';},
  update(time:number,s:WaveSettings,offset=6,u=.20,heading=0,showProbes=true,motion?:SurfMotion,action?:BodyMotion,grabRail=-1){
   reefBreak=!!s.profile&&CONSEQUENCE_REEFS.has(s.profile.id);lateDropGap=takeoffApexGap(s)+LATE_DROP_MARGIN;
   // Inside the barrel the surfer sits in the wave's shadow: ease him and the
   // board down to ~58% brightness while covered (base colours re-read outside).
   {const covered=!!motion&&isDynamic(motion)&&motion.barrel.inside;const target=covered?.58:1;
    tubeShade+=(target-tubeShade)*(1-Math.exp(-Math.max(0,time-lastShadeTime)/(covered?.25:.4)));lastShadeTime=time;
    root.traverse(o=>{const ms=(o as T.Mesh).material;if(!ms||!(o as T.Mesh).isMesh)return;for(const mm of Array.isArray(ms)?ms:[ms]){const m=mm as T.MeshStandardMaterial;if(!m.color||m.userData.noTubeShade)continue;
     if(tubeShade>.995||!m.userData.tubeBase){m.userData.tubeBase=m.color.clone();if(tubeShade>.995)continue;}
     m.color.copy(m.userData.tubeBase).multiplyScalar(tubeShade);}});}
   if(!enabled)return '';
   applyKit();boardVisual.updateHandlingVisual(s.equipment,{speed:motion?.speed??0,compression:motion&&isDynamic(motion)?motion.compression:0,bank:motion&&isDynamic(motion)?motion.bank:0,grounded:!motion||!isDynamic(motion)||!isAirborne(motion.aerial),time},boardLength(s.equipment,s.height));boardGroup.userData.deckPad=boardVisual.root.userData.deckPad; // (the feet fit to boardGroup: a longboard's bare deck)
   clothMotion=motion;clothTime=time;clothSpeed=motion?.speed??0;clothAir=motion&&isDynamic(motion)&&isAirborne(motion.aerial)?1:0;
   const course=motion?.course??heading;clothFlow.set(effectWind[0]-clothSpeed*Math.cos(course),0,effectWind[1]-clothSpeed*Math.sin(course));
   if(motion&&isDynamic(motion)&&isAirborne(motion.aerial))clothFlow.set(effectWind[0]-motion.aerial.velocity[0],-motion.aerial.velocity[1],effectWind[1]-motion.aerial.velocity[2]);
   clothSpeed=clothFlow.length();
   const calmEntryMiss=calmTakeoffMiss(motion?.takeoff);
   const failed=motion&&(!!motion.reason&&!calmEntryMiss||(isDynamic(motion)&&motion.aerial.phase==='wipeout'));
   if(failed&&visual==='authored'&&v4&&!wipeout.active){
    wipeout.start(boardGroup.position,boardGroup.quaternion,motion.speed,motion.lean||1,s,motion.reason||(isDynamic(motion)?motion.aerial.failure:''));wipeoutJoints?.reset();wipeoutAge=motion.age;upsetAge=-1;wipeoutUpset?.release();
   }
   if(wipeout.active&&motion){
    superAirFlames.reset();airSmoke.reset();superAirSlipstream.reset();
    const dt=Math.max(0,motion.age-wipeoutAge);wipeoutAge=motion.age;
    for(let remaining=dt;remaining>1e-8;){const h=Math.min(1/120,remaining);wipeout.step(h,time-remaining+h,s);remaining-=h;}
    if(wipeout.finished&&!wipeout.onSand)upsetAge=Math.max(0,upsetAge)+dt;
    animateBody(motion);wipeoutJoints?.update(wipeout.elapsed,wipeout.impactAge,wipeout.severity,wipeout.recovery);
    if(upsetAge>=0)wipeoutUpset?.apply(upsetAge);
    boardGroup.position.copy(wipeout.boardPosition);boardGroup.quaternion.copy(wipeout.boardQuaternion);
    if(human){
     const inverse=boardGroup.quaternion.clone().invert();
     human.root.position.copy(wipeout.riderPosition).sub(boardGroup.position).applyQuaternion(inverse);
     human.root.quaternion.copy(inverse).multiply(wipeout.riderQuaternion);
     human.root.position.add(new T.Vector3(0,-.017,0).applyQuaternion(human.root.quaternion));
    }
    // (Lying on it, the board rides lower, as it does paddling: him with it.)
    if(upsetAge>=0)boardGroup.position.y-=PADDLE_DRAFT*wipeoutBoardSink(upsetAge);
    position.copy(wipeout.riderPosition);wake.mesh.visible=false;aerialSplash.mesh.visible=false;lipPierceEffect.clear();debug.visible=false;trail.visible=false;
    wipeoutEquipment.update(true,wipeout.snapped,wipeout.boardPosition,wipeout.boardQuaternion,wipeout.riderPosition,wipeout.elapsed);wipeoutSplash.update(wipeout,s);return `Wipeout · ${wipeout.phase}`;
   }
   wipeoutEquipment.update(false,false,boardGroup.position,boardGroup.quaternion,position,0);if(upsetAge>=0){upsetAge=-1;wipeoutUpset?.release();}
   const x=motion?.x??peelPosition(waveLifecycle(time,s).peelTime,s)+offset;
   if(motion){u=motion.u;heading=motion.heading;}
   // During the approach the rider is on the open ocean, not yet attached to
   // the moving face. Keep that world-space point fixed until the packet
   // reaches it; face-relative contact resumes at popup without a snap.
   const paddleEntry=motion?.takeoff;
   const waitingEntry=!!paddleEntry&&(paddleEntry.phase==='paddling'||paddleEntry.phase==='popup'||calmEntryMiss)&&paddleEntry.worldZ!==undefined;
   const c=waitingEntry?(()=>{
    const worldZ=paddleEntry.worldZ!;
    const oceanPosition=new T.Vector3(x,oceanSwell(x,worldZ,time)*.5,worldZ);
    // Before the face reaches this world-space point there may be no profile
    // root, so keep the rider on the open-water swell. Once the packet reaches
    // the line, query the full rendered profile: the visible water can be on
    // the outer roof/backside after the front-face root has folded away.
    // (On the face he's climbing, never the lip leaning out over it: paddleBoardContact. Up on the board, the pop-up's
    // spot is on the face at its u, surf-takeoff.ts following it there.)
    const wave=paddleBoardContact(x,worldZ,time,s,paddleEntry.phase==='popup'?u:paddleEntry.faceU);
    const worldContact=wave?(()=>{
     // A profile root is already on the visible mesh. Blending its height
     // back toward the ocean by packet distance put the board below a rising
     // crest even while the centre root was present. Keep the exact rendered
     // height and normal; the hull support pass below handles the rigid board
     // footprint without inventing a second buoyancy surface.
     const position=wave.position.clone();position.z=worldZ;
     const normal=wave.normal.clone();
     return {position,normal,along:wave.along.clone(),across:wave.across.clone(),u:wave.u,distance:0,valid:true};
    })():{position:oceanPosition,normal:new T.Vector3(0,1,0),along:new T.Vector3(1,0,0),across:new T.Vector3(0,0,-1),u,distance:0,valid:true};
    if(paddleEntry.phase!=='popup')return worldContact;
    // Popup begins while the board is still in world space. Blend into the
    // face contact over the authored stand transition so the rendered board
    // reaches the solver's moving surface continuously (the pop-up now starts
    // where the board is and its spot follows it, so the two agree).
    const handover=T.MathUtils.smoothstep(paddleEntry.popupTime,0,.48),face=faceContact(x,u,time,s);
    const position=worldContact.position.clone().lerp(face.position,handover);
    const normal=worldContact.normal.clone().lerp(face.normal,handover).normalize();
    const along=worldContact.along.clone().lerp(face.along,handover).normalize();
    const across=worldContact.across.clone().lerp(face.across,handover).normalize();
    return {position,normal,along,across,u:face.u,distance:0,valid:true};
   })():faceContact(x,u,time,s);
   const trimWeight=!waitingEntry&&motion&&isDynamic(motion)&&motion.aerial.phase==='grounded'?(motion.barrel.inside?1:motion.barrelLine.strength):0;
   const forward=travellingBoardForward(c,heading,motion?.speed??0,x,u,time,s,trimWeight);
   const side=new T.Vector3().crossVectors(forward,c.normal).normalize();
   const boardUp=c.normal.clone().applyAxisAngle(forward,-(motion?.bank??0));
   // In the tube the wall is already steep: never let wall + rail tip the
   // board past ~60 deg, or the camera sees the whole base and fins (a wipeout).
   if(motion&&isDynamic(motion)&&motion.barrel.inside){capBoardTilt(boardUp,forward,TUBE_MAX_TILT);
    // The lens sits low in the tube: roll the board just enough that its deck, not its base, faces the camera.
    if(viewer)deckTowardViewer(boardUp,forward,root.worldToLocal(viewer.clone()).sub(c.position));}
   const boardSide=new T.Vector3().crossVectors(forward,boardUp).normalize();
   // Keep the body partly gravity-referenced on a steep banked face. A rider
   // articulates above the board instead of inheriting its full roll like cargo.
   // This changes only the pose; board contact, bank and forces stay untouched.
   balanceRoll=T.MathUtils.clamp(Math.atan2(boardSide.y,boardUp.y)*.8,-1.2,1.2);
   gravityUp[0]=forward.y;gravityUp[1]=boardUp.y;gravityUp[2]=boardSide.y;
   if(motion){
    // Lean into the resultant support, not straight world-up. Bound the
    // contribution during washout; this is pose feedback, never a board force.
    // Lay over into the turn in proportion to how hard it is (up to ~56 deg),
    // like the arcade classics' carves; the old .85 x .75 cap kept him upright.
    const squareLay=1+.5*T.MathUtils.clamp((motion as {power?:number}).power??0,0,1); // Square lays over further
    const support=T.MathUtils.clamp(motion.lateralAcceleration/9.81*squareLay,-1.6,1.6);
    const lateral=c.across.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.along,-Math.sin(heading));
    gravityUp[0]+=lateral.dot(forward)*support;
    gravityUp[1]+=lateral.dot(boardUp)*support;
    gravityUp[2]+=lateral.dot(boardSide)*support;
   }
   animateBody(motion,action,grabRail);
   if(visual==='authored'&&v4){
    boardGroup.quaternion.copy(authoredRideOrientation(forward,c.normal,authoredTilt));
    boardUp.set(0,1,0).applyQuaternion(boardGroup.quaternion);boardSide.set(0,0,1).applyQuaternion(boardGroup.quaternion);forward.set(1,0,0).applyQuaternion(boardGroup.quaternion);
   }else {basis.makeBasis(forward,boardUp,boardSide);boardGroup.quaternion.setFromRotationMatrix(basis);}
   const dynamic=motion&&isDynamic(motion)?motion:undefined;
   const air=dynamic?.aerial;
   const flair=dynamic&&tailFlairActive(dynamic.tailFlair)&&!isLipBlast(dynamic.tailFlair.mode)&&dynamic.tailFlair.mode!=='face'?dynamic.tailFlair:undefined;
   const flairFrame=flair?tailFlairFrame(c.position.x,time,s,flair):undefined;

   // All grounded stances use a wet planing patch. Dry hull corners do not
   // lift the assembly; leave the free-flight trajectory to the aerial solver.
   workingRailGap=undefined;
   if(!air||!isAirborne(air)){
    if(waitingEntry){
     position.copy(c.position);
     // The waiting carrier is tangent to the highest visible root at its
     // centre. Its rocker and cross-section tilt can still bury the hull at
     // the nose, centre or tail while the face rises, so lift the rigid board
     // against those same rendered roots before placing the group.
     const support=renderedBoardSupport(c,boardGroup.quaternion,time,s,paddleEntry.phase==='popup'?c.u:undefined);
     // (And sunk by his weight lying on it while he paddles: surf-paddle-pose.ts.)
     position.addScaledVector(c.normal,support.lift-paddleBoardDraft(paddleEntry));
     // Up off the deck the board planes in the water as it will riding (planingBoardContact), taken on through the
     // pop-up's handover as the paddle's draft eases out. Held clear of the water as paddling (and over a steep face clear of the
     // back of the wave overhead, renderedBoardSupport's highest root, now its face at c.u), it floated through the
     // drop, up to the support's .24 m cap, then dropped in at the stand.
     const planing=popupPlaningShare(paddleEntry);
     if(planing>0){
      const contact=planingBoardContact(c,boardGroup.quaternion,time,s,Math.abs(motion?.bank??0)/.65,waterSurface,dynamic?.lipCarve,.12);
      boardGroup.quaternion.slerp(contact.orientation,planing);
      position.lerp(c.position.clone().add(contact.ghostOffset).addScaledVector(c.normal,contact.lift),planing);
     }
    }
    else {
     if(air?.phase==='landing')boardGroup.quaternion.copy(new T.Quaternion().fromArray(air.orientation).slerp(boardGroup.quaternion,T.MathUtils.smoothstep(air.time,0,.26)));
     const contact=planingBoardContact(c,boardGroup.quaternion,time,s,Math.abs(motion?.bank??0)/.65,waterSurface,dynamic?.lipCarve,flair?1.1:.12);
     workingRailGap=contact.railGap;boardGroup.quaternion.copy(contact.orientation);position.copy(c.position).add(contact.ghostOffset).addScaledVector(c.normal,contact.lift);
    }
   }else position.copy(c.position);
   if(flair&&flairFrame){
    boardGroup.quaternion.slerp(flairFrame.orientation,flair.weight);
    position.lerp(flairFrame.position,flair.weight);
   }
   // A floater's own board frame: on top of the section, then down with the lip, deck up (surf-floater.ts).
   const floating=dynamic&&tailFlairActive(dynamic.tailFlair)&&dynamic.tailFlair.mode==='floater'?floaterFrame(dynamic.tailFlair,dynamic.x,time,s):undefined;
   if(floating){boardGroup.quaternion.slerp(floating.orientation,floating.weight);position.lerp(floating.position,floating.weight);}
   // A closeout turn's own board frame: up onto the apex of the section's lip, off it toward the beach (surf-closeout-turn.ts).
   const closing=dynamic&&tailFlairActive(dynamic.tailFlair)&&dynamic.tailFlair.mode==='closeout'?closeoutFrame(dynamic.tailFlair,dynamic.x,time,s):undefined;
   if(closing){boardGroup.quaternion.slerp(closing.orientation,closing.weight);position.lerp(closing.position,closing.weight);}
   // (World up in the rider's authored frame through it, for matching its key poses: dev readout, as the reo's.)
   if(closing&&import.meta.env?.DEV){reoUp.set(0,1,0).applyQuaternion(reoInverse.copy(boardGroup.quaternion).invert());closeoutUp=[+reoUp.x.toFixed(2),+reoUp.y.toFixed(2),+(reoUp.z*surferStanceSign(stance,handedness)).toFixed(2)];}
   // Backside reo / frontside snap to tail release: the board swings round on
   // the face with its deck facing out, top-turn rail set, the hull kept clear
   // of the curling lip (surf-backside-reo-frame.ts).
   const reoMove=dynamic&&tailFlairActive(dynamic.tailFlair)&&isShapedLipMove(dynamic.tailFlair.mode)?dynamic.tailFlair:undefined;
   const floaterMove=dynamic&&tailFlairActive(dynamic.tailFlair)&&dynamic.tailFlair.mode==='floater'?dynamic.tailFlair:undefined;
   const closeoutMove=dynamic&&tailFlairActive(dynamic.tailFlair)&&dynamic.tailFlair.mode==='closeout'?dynamic.tailFlair:undefined;
   const frontsideRelease=reoMove?.mode==='release',cutbackMove=reoMove?.mode==='cutback';
   const reoWeight=reoMove?cutbackMove?cutbackFrameWeight(reoMove):frontsideRelease?snapReleaseFrameWeight(reoMove):backsideReoFrameWeight(reoMove):0;
   reoBoard=undefined;
   if(reoMove&&reoWeight>0){const frame=lipMoveFrame(c,reoMove,time,s,waterSurface,cutbackMove?cutbackRail(reoMove):frontsideRelease?snapReleaseRail(reoMove):backsideReoRail(reoMove),cutbackMove?0:frontsideRelease?snapReleaseTop(reoMove):lipTopWeight(reoMove),frontsideRelease?snapReleaseStand(reoMove):0,cutbackMove?CUTBACK.deckMinY:undefined);boardGroup.quaternion.slerp(frame.orientation,reoWeight);position.lerp(frame.position,reoWeight);reoBoard={...frame.gaps,weight:reoWeight};
    // World up in the rider's authored frame (x nose, y deck, z toe side), for matching key poses (dev readout).
    if(import.meta.env.DEV){reoUp.set(0,1,0).applyQuaternion(reoInverse.copy(boardGroup.quaternion).invert());reoBoard.up=[+reoUp.x.toFixed(2),+reoUp.y.toFixed(2),+(reoUp.z*surferStanceSign(stance,handedness)).toFixed(2)];}}
   boardGroup.position.copy(position);
   // The board goes hard onto its rail while the rider balances above it (as
   // in the classic console surf game): counter-roll the body about the board's
   // centreline so the torso stays near upright and the knees take the angle,
   // instead of lying flat with the board like cargo.
   if(human&&visual==='authored'&&!wipeout.active&&(!air||!isAirborne(air))&&!waitingEntry&&(!dynamic?.takeoff||dynamic.takeoff.phase==='riding')){
    // Board hard on its rail, rider balanced above it (the classic console surf game):
    // lean the torso back toward upright from the hips; feet stay planted.
    const up=new T.Vector3(0,1,0).applyQuaternion(boardGroup.quaternion.clone().invert());
    const roll=Math.atan2(up.z,up.y),drive=turnPhase.weights.drive,release=turnPhase.weights.release;
    // Counter-balance the rail, except at the drive, where the torso is thrown into the turn.
    // At the drive the rider hangs back with the board (no upright counter-balance).
    // In a snap/blast the board whips across a near-vertical face: hold the
    // rider fully upright over it (he was lying flat on the board).
    const snapping=!!dynamic&&tailFlairActive(dynamic.tailFlair)&&isLipBlast(dynamic.tailFlair.mode);
    const balance=snapping?0
     :T.MathUtils.clamp(Math.sign(roll)*Math.max(0,Math.abs(roll)-.3)*RIDER_BALANCE*(1-drive)-(Math.abs(roll)>.1?Math.sign(roll)*.12*drive:0),-.7,.7);
    const unwind=turnPhase.dir*.42*release;
    const spine=human.model.getObjectByName('spine_01');
    // Reo / snap to tail release (always, not only ?body=new): the board swings
    // round a near-vertical wall, so bend him at the hips back toward upright
    // over it rather than lying flat off the face (REO_BODY.upright of the way).
    // None for a cutback: its key poses are posed against world up already.
    // The backside reo only while the nose points up the face (reoUprightShare): with the tail
    // flaring up, world up pulled him back upright where he is compressed over the front half.
    const frontsideClip=frontsideRelease&&reoMove?snapReleaseMoveClip(reoMove):undefined;
    // Climbing a steep face into the lip (no move clip yet, or the ride's own top turn): the nose pitched up the
    // face laid him out sideways off the board, head down and twisted (user, Oct 2026: "before the surfer hits the
    // lip the whole body is folding awkwardly fwd and twisting very unnaturally"), so bend him back toward world up
    // from the hips as the nose climbs past ~20 deg up the face (CLIMB_UPRIGHT of the way, all of it near vertical).
    const noseUp=reoNose.set(1,0,0).applyQuaternion(boardGroup.quaternion).y;
    const climbUpright=!cutbackMove&&!(reoMove&&!frontsideRelease)&&!(frontsideClip==='FrontsideSnapRelease')?CLIMB_UPRIGHT*T.MathUtils.smoothstep(noseUp,.35,.8):0;
    const reoUpright=reoMove&&!cutbackMove&&(!frontsideRelease||frontsideClip)?(frontsideRelease?REO_BODY.releaseUpright:REO_BODY.upright*reoUprightShare(noseUp))*reoWeight:climbUpright;
    if(reoUpright>0&&spine&&spine.parent){
     spineBalance={bone:spine,q:spine.quaternion.clone()};
     human.root.updateWorldMatrix(true,true);
     const parentQ=spine.parent.getWorldQuaternion(new T.Quaternion()),boardUp=new T.Vector3(0,1,0).applyQuaternion(boardGroup.quaternion);
     const delta=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(boardUp,new T.Vector3(0,1,0)),reoUpright);
     spine.quaternion.copy(parentQ.clone().invert().multiply(delta).multiply(parentQ).multiply(spine.quaternion));
    }
    else if(NEW_BODY&&spine&&spine.parent&&(snapping||Math.abs(balance)>1e-4||Math.abs(unwind)>1e-4)){
     spineBalance={bone:spine,q:spine.quaternion.clone()};
     human.root.updateWorldMatrix(true,true);
     const axis=new T.Vector3(1,0,0).applyQuaternion(boardGroup.quaternion).normalize();
     const parentQ=spine.parent.getWorldQuaternion(new T.Quaternion());
     // Release: shoulders unwind toward the exit, about the board's up axis.
     // Snap: whatever way the board lies on the face (rolled or pitched nose-up),
     // bend the torso 80% of the way back to world-up so he stands over it.
     const boardUp=new T.Vector3(0,1,0).applyQuaternion(boardGroup.quaternion);
     const delta=snapping?new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(boardUp,new T.Vector3(0,1,0)),.8):new T.Quaternion().setFromAxisAngle(axis,balance).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0).applyQuaternion(boardGroup.quaternion).normalize(),unwind));
     spine.quaternion.copy(parentQ.clone().invert().multiply(delta).multiply(parentQ).multiply(spine.quaternion));
    }
   }
   boardVisual.root.position.set(0,0,0);boardVisual.root.quaternion.identity();
   // A face trick that moves the board (a manual's wheelie, a dark slide's board upside down).
   if(visual==='authored'&&v4&&v4.clipName.startsWith('FaceTrick_')&&capturedClips.has(v4.clipName)&&v4.boardSpinWeight>0&&!(air&&isAirborne(air))){
    boardVisual.root.position.lerp(v4.boardSpinOffset,v4.boardSpinWeight);boardVisual.root.quaternion.slerp(v4.boardSpin,v4.boardSpinWeight);
   }
   if(air&&isAirborne(air)){
    position.fromArray(air.position);boardGroup.position.copy(position);boardGroup.quaternion.fromArray(air.orientation);
    if(air.phase!=='wipeout'&&air.trickPivotOffset)boardGroup.position.add(new T.Vector3().fromArray(air.trickPivotOffset));
    // The grab tips the rendered board into the hand. The flight orientation,
    // trajectory and landing solver continue to own the untweaked carrier.
    if(visual==='authored'&&air.phase==='flight'&&airGrab)boardGroup.quaternion.multiply(airGrab.boardTweak);
    // A grab or trick clip's own board tweak (its root track, heading removed: v4.boardTilt).
    if(visual==='authored'&&air.phase==='flight'&&v4&&(v4.clipName.startsWith('AirTrick_')||v4.clipName.startsWith('AirGrab_'))&&capturedClips.has(v4.clipName))boardGroup.quaternion.multiply(v4.boardTilt);
    if(visual==='authored'&&air.phase==='flight'&&airTrickPose){
     boardGroup.quaternion.multiply(airTrickPose.assemblyTweak);
     boardVisual.root.position.copy(airTrickPose.boardOffset);boardVisual.root.quaternion.copy(airTrickPose.boardRotation);
     boardVisual.root.quaternion.multiply(airTrickBoardRotation(air.trick,surferStanceSign(stance,handedness),boardSpin));
    }
    // A board-flip clip (a heelflip, a shove-it): its own flip turns the board under the lifted feet, in
    // place of the procedural one (a varial sexchange keeps its opposed half-turn).
    if(visual==='authored'&&air.phase==='flight'&&v4&&v4.boardSpinWeight>0&&capturedClips.has(v4.clipName)){
     clipSpin.copy(v4.boardSpin);
     if(air.trick?.id==='varial-sexchange')clipSpin.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-airTrickVisualAngle(air.trick)));
     boardVisual.root.position.lerp(v4.boardSpinOffset,v4.boardSpinWeight);boardVisual.root.quaternion.slerp(clipSpin,v4.boardSpinWeight);
    }
   }
   // Water contact owns the final hull position. A lip-entry body tuck must
   // never lower or nose-dip the whole board after planing support is solved.
   boardUp.set(0,1,0).applyQuaternion(boardGroup.quaternion);boardSide.set(0,0,1).applyQuaternion(boardGroup.quaternion);forward.set(1,0,0).applyQuaternion(boardGroup.quaternion);
   if(carveContact&&v4&&motion&&isDynamic(motion)){
    const dt=Math.max(0,motion.age-carveContactAge);carveContactAge=motion.age;
    const eligible=visual==='authored'&&!flair&&!waitingEntry&&air?.phase==='grounded'&&motion.grab<.01&&(backsideTurn?.metrics.weight??0)<.01;
    carveContact.update(dt,v4.clipName,v4.poseTime,Math.max(motion.power,(motion.compression-.25)/.7),c.u,time,s,eligible);
    if(carveContact.metrics.shift>1e-6)footContact?.update(v4.clipName,motion.grab,undefined,0,FRONT_FOOT.square,footForward);
   }
   dragContact=curtainContact=0;dragGap=curtainGap=Infinity;dragAge=motion?.age??-1;
   if(armDragPose&&human?.root.visible&&motion&&isDynamic(motion)){
    const pigdog=visual==='authored'&&pigdogWeight>.01&&motion.pigdog&&motion.grab>.01&&grabRail===1&&railGrab?.grippingHand==='r'&&surferStanceSign(stance,handedness)===1;
    const eligible=air?.phase==='grounded'&&Math.abs(air.windup.amount)<.01&&(motion.grab<.01||pigdog)&&(!entry||motion.age>=3.85)&&!waitingEntry;
    const contact=armDragPose.update(motion.barrel.dragRequest*(pigdog?pigdogWeight*motion.grab:1),motion.barrel.curtainRequest,time,s,eligible,pigdog);
    dragGap=contact.insideGap;curtainGap=contact.curtainGap;
    dragContact=contact.insideContact;curtainContact=contact.curtainContact;
   }
   if(turnGaze&&human?.root.visible){
    const dt=Math.max(0,(motion?.age??0)-gazeAge);gazeAge=motion?.age??0;
    const commitment=motion&&motion.pressure>0?T.MathUtils.clamp(Math.abs(motion.lean)/.65,0,1)*(1-T.MathUtils.smoothstep(u,.215,.25)):0;
    const eligible=!!motion&&!waitingEntry&&!wipeout.active&&Math.abs(air?.windup.amount??0)<.01&&(!air||air.phase==='grounded')&&(!entry||motion.age>=3.85)&&(bodyInput.grab??0)<.01;
    // Climbing steep out of the bottom turn: eyes locked on the exact bit of lip
    // he is about to hit. Through a reo or snap to tail release: down the face.
    const climbing=!!dynamic&&!reoMove&&dynamic.tailFlair.phase!=='pivot'&&dynamic.velocityAcross>dynamic.speed*.55&&u<.26?1:0;
    // Otherwise look at the upcoming crest itself, not a fixed heading or the board.
    // A backside cutback looks back over his shoulder at the curl it is carving back to; a frontside one leaves
    // the head to its clip (the player's photos, Oct 13: at his front foot through the turn, his back foot as it
    // finishes; this gaze had him looking back at the barrel), the climb's look fading out ahead and down the face
    // where he is going, never swung back at the curl (the player, 3 Nov: "NO head facing the barrel"). A floater looks ahead down the
    // line (player, 8 Oct: not out to sea): along the section on its top, then at the landing ahead.
    const lip=new T.Vector3(...(reoMove?.mode==='cutback'&&reoMove.backside?sampleTravellingWave(x-4,.17,time,s)
     // The Square re-entry (either stance): through the climb the lip he is about to hit; from the hit down the line at
     // the shoulder (the player, 3 Nov: "looking down the line toward the shoulder"; the look 2.5 m ahead low on the
     // face sat behind his chest there, and the gaze's 80 deg limit swung his head back round at the curl); from the
     // hook-up back down at the face as before.
     :reoMove?.mode==='release'&&reoMove.release===false?(()=>{const hit=snapReleaseSinceHit(reoMove),
      climb=sampleTravellingWave(x+Math.max(.6,(dynamic?.velocityAlong??0)*.3),2/7,time,s),shoulder=sampleTravellingWave(x+9,.2,time,s),
      drop=sampleTravellingWave(x+2.5,.14,time,s),a=hit<0?0:T.MathUtils.smoothstep(hit,0,.15),
      b=reoMove.phase==='pivot'?0:reoMove.phase==='slide'?T.MathUtils.smoothstep(reoMove.slideTime,0,.25):1;
      return climb.map((c,i)=>c+(shoulder[i]-c)*a+(drop[i]-shoulder[i])*b) as [number,number,number];})()
     :reoMove?sampleTravellingWave(x+2.5,.14,time,s)
     :floaterMove?sampleTravellingWave(x+Math.max(4,(motion?.speed??0)*.6),floaterMove.phase==='reentry'?.14:2/7,time,s)
     // A closeout turn: on the apex of the lip as he drives up into it, then down at where he lands as he lays out off it
     // (the player's photo, 2 Nov), then on down the line past the section.
     :closeoutMove?(closeoutMove.phase==='pivot'&&closeoutMove.time<.12?sampleTravellingWave(x+1.5,2/7,time,s):sampleTravellingWave(x+(closeoutMove.phase==='reentry'||closeoutMove.phase==='landed'?Math.max(5,(motion?.speed??0)*.6):2),.1,time,s))
     :climbing?sampleTravellingWave(x+Math.max(.6,(dynamic?.velocityAlong??0)*.3),2/7,time,s)
     :sampleTravellingWave(x+Math.max(1.5,(motion?.speed??0)*.35),2/7,time,s)));
    turnGaze.update(dt,reoMove?.mode==='cutback'&&!reoMove.backside?0:reoMove||floaterMove||closeoutMove?1:Math.max(commitment,climbing),lip,eligible);
   }
   {// The backside Square re-entry: handed over from all of the ride's pose (its clip and every layer over it) to the
    // re-entry's own, eased through SNAP_RELEASE.reo.back.blendIn s (surf-pose-handoff.ts). The last layer on.
    const handoff=reoMove?.mode==='release'?snapReleaseClip(reoMove).handoff:undefined,clip=v4?.clipName??'';
    // A face trick that hands over (the hang ten, surf-face-trick.ts FACE_TRICK_HANDOFF): into its clip from the ride's
    // pose, and out of it from its last pose back to the ride's, the riding layers that come back on with it eased in.
    const faceHandoff=clip!==handoffClip?faceTrickHandoff(clip)??faceTrickHandoff(handoffClip):undefined;
    if(faceHandoff){poseHandoff?.start(faceHandoff);faceHandingOver=true;}else if(faceHandingOver&&!poseHandoff?.active)faceHandingOver=false;
    if(!faceHandingOver){if(!handoff)poseHandoff?.clear();else if(clip==='FrontsideReo'&&handoffClip!=='FrontsideReo')poseHandoff?.start(handoff);}
    const dt=Number.isFinite(handoffAge)&&motion?Math.max(0,motion.age-handoffAge):0;
    handoffClip=clip;handoffAge=motion?.age??NaN;
    if(human?.root.visible)poseHandoff?.update(dt);
   }
   const history=motion?.path??[];
   {// The backside cutback's back hand on the water from a third of the way round, leaving its own wake (surf-hand-wake.ts).
    const f=dynamic?.tailFlair;let touch:HandTouch|undefined;
    if(dynamic&&f&&f.mode==='cutback'&&f.backside&&(f.phase==='pivot'||f.phase==='slide')&&human){
     const ct=cutbackClip(f).time;
     if(handWakeModel!==human.model){handWakeModel=human.model;handWakeBone=human.model.getObjectByName('middle_01_r')??human.model.getObjectByName('hand_r');}
     if(ct>=HAND_WAKE.from&&ct<=HAND_WAKE.to&&handWakeBone){
      handWakeBone.getWorldPosition(handWakePoint);root.worldToLocal(handWakePoint);
      const c=projectToFace(handWakePoint,dynamic.u,time,s);
      if(handWakePoint.sub(c.position).dot(c.normal)<HAND_WAKE.touch)touch={x:c.position.x,u:c.u};
     }
    }
    handWake.update(touch,motion?.age??0,time,s);
   }
   {// The paddle-in's splashes this frame (surf-paddle-pose.ts): off the rider's frame, as drawn (mirrored), into ours.
    // Carried with the water they come out of: the board's motion less his own paddling through it.
    const age=motion?.age??NaN,stepped=age-splashAge;
    if(stepped>1e-4&&stepped<.25&&splashBoard.distanceToSquared(boardGroup.position)<4)splashCarry.copy(boardGroup.position).sub(splashBoard).divideScalar(stepped);else splashCarry.set(0,0,0);
    splashBoard.copy(boardGroup.position);splashAge=age;
    // (Its white water rides with the board, trailing off his feet a little.)
    const paddling=motion?.takeoff;splashFoam.copy(splashCarry);
    if(paddling){splashCarry.x-=paddling.alongSpeed;splashCarry.z-=paddling.shoreSpeed;splashFoam.x-=paddling.alongSpeed*.2;splashFoam.z-=paddling.shoreSpeed*.2;}
    const thrown=paddlePose?.splashes;
    if(thrown?.length&&human){
     root.updateWorldMatrix(true,false);human.root.updateWorldMatrix(true,false);splashInverse.copy(root.matrixWorld).invert();
     splashUp.set(0,1,0).transformDirection(splashInverse);paddleSplash.setUp(splashUp);
     splashBack.set(-1,0,0).applyQuaternion(boardGroup.quaternion);splashBack.addScaledVector(splashUp,-splashBack.dot(splashUp)).normalize();
     splashSide.crossVectors(splashUp,splashBack).normalize();
     for(const e of thrown){splashAt.copy(e.at);human.root.localToWorld(splashAt);root.worldToLocal(splashAt);
      // On the water as drawn there (the paddling board's own surface): on a face the water behind the tail curls up above the deck's line.
      const water=renderedSurfaceContact(splashAt.x,splashAt.z,time,s);splashAt.y=water?water.position.y:oceanSwell(splashAt.x,splashAt.z,time)*.5;
      paddleSplash.throw(e.kind,splashAt,splashBack,splashSide,e.scale,motion?.age??0,splashCarry,water?.normal??splashUp,splashFoam);}
     thrown.length=0;
    }
    paddleSplash.update(motion?.age??0);
   }
   wake.update(motion,time,s,effectWind,{position:boardGroup.position,quaternion:boardGroup.quaternion,grounded:!air||!isAirborne(air),lipSlide:flair?.weight??0,blast:dynamic&&tailFlairActive(dynamic.tailFlair)&&isLipBlast(dynamic.tailFlair.mode)?dynamic.tailFlair.weight:0,tube:dynamic?.barrel.inside?1:0,surface:waterSurface});aerialSplash.update(air,motion?.age??0,effectWind,c.normal,forward);
   {// Continuous turn spray off the tail rail (surf-carve-spray.ts).
    const sprayDt=Number.isFinite(sprayAge)&&motion?Math.max(0,motion.age-sprayAge):0;sprayAge=motion?.age??NaN;
    // A cutback's spray lands on the face: sample it through the turn and while what landed fades.
    sprayFaceHold=dynamic&&tailFlairActive(dynamic.tailFlair)&&dynamic.tailFlair.mode==='cutback'?3.5:Math.max(0,sprayFaceHold-sprayDt);
    if(sprayFaceHold>0&&motion)sprayFace.update(x,time,s);else sprayFace.clear();
    const grounded=!!motion&&(!air||!isAirborne(air));
    const blastW=dynamic&&tailFlairActive(dynamic.tailFlair)&&isLipBlast(dynamic.tailFlair.mode)?1:0;
    const bank=motion?.bank??0,load=Math.max(Math.sqrt(Math.min(1,Math.abs(bank)/.6))*(.55+.45*(dynamic?.power??0)),blastW*1.6,(flair?.weight??0)*.9);
    if(grounded&&motion){
     const tangent=new T.Vector3(1,0,0).applyQuaternion(boardGroup.quaternion);
     const point=new T.Vector3(BOARD.tail+.2,0,0).applyQuaternion(boardGroup.quaternion).add(boardGroup.position);
     // Spray carries the whole turn (load, drive, release) and peaks with the
     // drive, so the rider's effort reads in the water right through the arc.
     const tw=turnPhase.weights,burst=1+1.1*Math.max(tw.drive,.75*tw.load,.85*tw.release);
     // Lip slide / tail blast (too late for a face carve): the tail pivots off the lip and
     // flings a tall fan of spray up and back, strongest at the pivot.
     const tf=dynamic&&tailFlairActive(dynamic.tailFlair)?dynamic.tailFlair:undefined;
     // One fan for a fin blast / snap: the burst as the tail throws off the lip,
     // gone by the time the rider rocks back down the face.
     // Reo: thrown as the tail comes free over the lip, on through the hold the harder and further the tail is
     // driven round, a burst as it lets go (backsideReoFan).
     const blastFan=tf?.mode==='arc'?arcMoveFan(tf):tf?.mode==='reo'?backsideReoFan(tf,dynamic?.yawRate??0):tf?.mode==='release'?snapReleaseFan(tf):tf?.mode==='cutback'?0:tf?.mode==='floater'?floaterFan(tf):tf?.mode==='closeout'?closeoutFan(tf):tf&&isLipBlast(tf.mode)?(()=>{const g=tailBlastProgress(tf);return Math.min(1,g/.06)*(1-smoothstep01((g-.3)/.3));})():undefined;
     const fan=!tf?0:blastFan!==undefined?blastFan:tf.phase==='pivot'?1:tf.phase==='slide'?Math.max(0,1-tf.slideTime/.45):0;
     const sideOf=fan>0?-(tf!.yawDir??Math.sign(bank||1)):Math.abs(bank)>.035?Math.sign(bank):0;
     // Covered: the rear half of the board churns foam all round as it fights to hold its line.
     const tubeChurn=dynamic?.barrel.inside&&!fan?TUBE_CHURN.load:0;
     // The cutback throws a bottom turn's spray, its fan as big as a full Square bottom turn's at the drive while its rail is set (cutbackSprayLoad).
     const turnLoad=tf?.mode==='cutback'?cutbackSprayLoad(tf):Math.max((Math.abs(bank)<.1&&!blastW&&!fan?load*.35:load)*burst,fan*1.8),churnOnly=tubeChurn>turnLoad;
     // Churn stays low over the wall (TUBE_CHURN), never a tower of spray.
     const emit:CarveSprayEmit={point,tangent,normal:c.normal,side:churnOnly&&Math.abs(bank)<.2?0:sideOf,speed:churnOnly?Math.min(motion.speed,TUBE_CHURN.speed):Math.max(motion.speed,fan*8),load:churnOnly?TUBE_CHURN.load:turnLoad,fan};
     // Throwing it at someone (the kayakers on the lip, main.ts): the lip fan bent toward them, over the top and down.
     if(sprayTarget&&fan>0){kayakAim.copy(sprayTarget);root.worldToLocal(kayakAim).sub(point);kayakAim.y=Math.max(0,kayakAim.y);if(kayakAim.lengthSq()>1e-6)emit.fanAim=kayakAim.normalize().multiplyScalar(.75).add(SPRAY_AIM_LIFT).normalize();}
     // The reo fan is droplets and mist off the tail; only a thin sheet joins them.
     // A lip move's wall: the continuous sheet (surf-spray-wall.ts) carries the
     // mass, fanned from across the face (back toward the pocket) up to the
     // sky, just off the face so it is seen on it; droplets accent it.
     let wallOn=false;
     // Both fan up the face itself, not world up: on a face leaning back world
     // up points into the wave, and the water hid the spray behind it.
     faceUp.set(0,1,0).addScaledVector(c.normal,-c.normal.y);if(faceUp.lengthSq()<1e-6)faceUp.copy(c.across);faceUp.normalize();
     if(tf&&isShapedLipMove(tf.mode)&&P_WALL(tf)>0&&fan>0){wallOn=true;wallEmit.point.copy(point);wallEmit.across.copy(c.along).multiplyScalar(-1).addScaledVector(c.normal,-c.normal.dot(wallEmit.across)).normalize();wallEmit.up.copy(faceUp);wallEmit.out.copy(c.normal);wallEmit.strength=fan*P_WALL(tf);sprayWall.update(sprayDt,wallEmit);}
     if(!wallOn)sprayWall.update(sprayDt,undefined);
     // The snap's cloud: thrown along the way the tail sweeps round the turn
     // (its arm from the pivot times the spin, square to the board on the face),
     // so the throw swings round with the board instead of standing up like a
     // blowhole, on top of the tail's own travel through the world.
     if(tf&&tf.mode==='release'&&fan>0&&dynamic){
      // The tail's own travel through the world (the wave carries him toward
      // the beach at its speed): without it the cloud was left behind the face.
      if(cloudTracked&&sprayDt>1e-4){cloudStep.copy(point).sub(cloudPrev).divideScalar(sprayDt);cloudVel.lerp(cloudStep,1-Math.exp(-sprayDt/.05));}else cloudVel.set(0,0,0);
      cloudEmit.carry.copy(cloudVel);
      cloudPrev.copy(point);cloudTracked=true;
      const P=SNAP_RELEASE_SPRAY,h=dynamic.heading,w=dynamic.yawRate*P.tailArm;cloudAcross.crossVectors(c.normal,c.along).normalize();
      cloudEmit.sweep.copy(c.along).multiplyScalar(w*Math.sin(h)).addScaledVector(cloudAcross,-w*Math.cos(h));
      cloudEmit.point.copy(point);cloudEmit.out.copy(c.normal);cloudEmit.strength=fan*P.cloud;sprayCloud.update(sprayDt,cloudEmit);
     }else if(tf&&tf.mode==='reo'&&fan>0&&dynamic){
      // The reo's thrown mass, swept round with the tail like the snap's: pocket, sky, then shoulder through the
      // hit. Held in the lip the tail still skids round (REO_SPRAY.holdSpin), and every throw is lifted up the face so
      // the fan arcs up over the lip. Carried with the face's own travel at his spot, not the board's: he drops off
      // the lip at the release, and the burst must stay up there, not fall with him.
      const P=REO_SPRAY,h=dynamic.heading,w=Math.min(dynamic.yawRate,-P.holdSpin)*P.tailArm,e=reoCloudEmit;cloudAcross.crossVectors(c.normal,c.along).normalize();
      e.sweep.copy(c.along).multiplyScalar(w*Math.sin(h)).addScaledVector(cloudAcross,-w*Math.cos(h)).addScaledVector(faceUp,P.lift);
      const a=sampleTravellingWave(x,u,time,s),b=sampleTravellingWave(x,u,time+.05,s);e.carry.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).divideScalar(.05);
      // Past full strength (the release burst) it throws more, not faster.
      e.strength=backsideReoCloud(tf,dynamic.yawRate);e.density=Math.max(1,e.strength/1.5);
      e.point.copy(point);e.out.copy(c.normal);sprayCloud.update(sprayDt,e);cloudTracked=false;
     }else{sprayCloud.update(sprayDt,undefined);cloudTracked=false;}
     if(tf&&tf.mode==='release'){
      // The snap throws the way a bottom turn does (strips and droplets off the
      // rail, square to the board), on the side the tail sweeps toward: the
      // sign of the spin. Through the snap that swings the throw round with the
      // board; the streaky splashes of the cloud carry most of the mass.
      const R=SNAP_RELEASE_SPRAY;emit.side=dynamic&&Math.abs(dynamic.yawRate)>.3?Math.sign(dynamic.yawRate):-1;emit.fan=0;emit.speed=Math.max(motion.speed,4);
      emit.load=R.curtainLoad*fan;sprayCurtain.update(sprayDt,emit);
      carveSpray.update(sprayDt,{...emit,load:R.dropletLoad*fan,density:R.density,dropletSize:R.dropletSize});
     }else if(tf&&isShapedLipMove(tf.mode)&&tf.mode!=='cutback'){const P=REO_SPRAY,f1=Math.min(1,fan);if(P.aimBack>0&&!emit.fanAim)emit.fanAim=lipFanAim.copy(faceUp).addScaledVector(c.along,-P.aimBack).addScaledVector(c.normal,.6*(1+P.aimBack)).normalize();
      // Droplets and sheet at most at their full-fan look: the cloud above carries the drive and the release burst.
      emit.load=P.load*f1;emit.fan=f1*P.dropletFan;emit.speed=Math.max(motion.speed,f1*8,P.throwSpeed*f1);carveSpray.update(sprayDt,{...emit,mist:P.mist,density:P.density,whiten:P.whiten,linger:P.linger,dropletSize:P.dropletSize});sprayCurtain.update(sprayDt,{...emit,load:emit.load*P.sheetLoad,fan:f1*P.sheetFan});}
     else if(tf?.mode==='cutback'){
      // Thrown with the face's own travel at his spot (sampled a moment apart), so the spray stays in front of
      // the wave instead of being left behind it.
      const a=sampleTravellingWave(x,u,time,s),b=sampleTravellingWave(x,u,time+.05,s);faceCarry.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).divideScalar(.05);
      carveSpray.update(sprayDt,{...emit,...CUTBACK_SPRAY.droplets,carry:faceCarry,land:true});
      sprayCurtain.update(sprayDt,{...emit,load:emit.load*CUTBACK_SPRAY.curtain,spread:CUTBACK_SPRAY.curtainSpread,carry:faceCarry,land:true});
     }
     else{carveSpray.update(sprayDt,emit);sprayCurtain.update(sprayDt,emit);}
    }else{carveSpray.update(sprayDt,undefined);sprayCurtain.update(sprayDt,undefined);sprayWall.update(sprayDt,undefined);sprayCloud.update(sprayDt,undefined);}
   }
   const pierceHit=air?.pierceContact?air.lipCrossing:undefined;
   const pierceOrigin=pierceHit?sampleTravellingWave(pierceHit.position[0],pierceHit.u,time,s):undefined;
   if(pierceOrigin&&pierceHit?.touchdownTime!==undefined)deformLipSurface(pierceOrigin,pierceHit.u,{center:pierceOrigin,normal:pierceHit.normal,age:time-pierceHit.touchdownTime,strength:1},pierceOrigin);
   lipPierceEffect.update(air,motion?.age??0,pierceHit?new T.Vector3().fromArray(pierceHit.normal):c.normal,forward,
    pierceOrigin&&pierceHit?{lipPosition:new T.Vector3(...pierceOrigin),lipVelocity:wavePointVelocity(pierceHit.position[0],pierceHit.u,time,s)}:undefined);
   firePosition.copy(boardVisual.root.position).applyQuaternion(boardGroup.quaternion).add(boardGroup.position);
   fireOrientation.copy(boardGroup.quaternion).multiply(boardVisual.root.quaternion);
   // Standard airs light up once earned (540°+ or two+ tricks/grabs, air-drama.ts),
   // with a smoke trail; super airs keep the full fire.
   const earnedFire=air&&!air.superAir?airFireEarned(air):0;
   superAirFlames.update(air&&{superAir:air.superAir,phase:air.phase,velocity:air.velocity,fireScale:air.superAir?1:earnedFire},firePosition,fireOrientation,motion?.age??0);
   airSmoke.update(earnedFire>0&&!!air&&(air.phase==='launch'||air.phase==='flight'),earnedFire,firePosition,fireOrientation,motion?.age??0);
   superAirSlipstream.update(air,boardGroup.position,motion?.age??0);
   // Diagnostic path drawn on the current face, not a simulated foam wake.
   history.forEach((h,i)=>{const p=sampleTravellingWave(h.x,h.u,time,s);trailData.set([p[0],p[1]+.07,p[2]],i*3);const fade=(i+1)/history.length;trailColors.set([.35*fade,.95*fade,fade],i*3);});
   trailGeo.setDrawRange(0,history.length);trailGeo.attributes.position.needsUpdate=true;trailGeo.attributes.color.needsUpdate=true;trail.visible=!!motion&&showProbes&&!waitingEntry;
   let maxGap=0,valid=0;
   offsets.forEach(([a,b],i)=>{
    const underside=position.clone().addScaledVector(forward,a).addScaledVector(boardSide,b).addScaledVector(boardUp,boardRocker(a)-.025);
    const p=projectToFace(underside,c.u,time,s);probes[i].position.copy(p.position);
    maxGap=Math.max(maxGap,p.distance);if(p.valid)valid++;
    underside.toArray(lineData,i*6);p.position.toArray(lineData,i*6+3);
   });
   lineGeo.attributes.position.needsUpdate=true;debug.visible=showProbes&&!(air&&isAirborne(air))&&!waitingEntry;
   if(rider.root.visible){
    const pose=surferPose(position,forward,boardUp,boardSide,motion?.bank??0,bodyInput.compression,bodyInput.lean,bodyInput.rearLoad,bodyInput.grab??0);
    rider.update(pose,boardGroup.quaternion);
   }
   return `FACE ONLY · ${valid}/5 nearby probes\nMax probe separation: ${(maxGap*100).toFixed(1)} cm\nFace u: ${c.u.toFixed(3)} · normal Y: ${c.normal.y.toFixed(2)}\nKinematic placement · no forces / speed yet\nBody/roof collisions not implemented.`;
  },
  dispose(){disposed=true;airSmoke.dispose();sprayCurtain.dispose();sprayWall.dispose();sprayCloud.dispose();tailStallPose?.clear();takeoffPose?.clear();bottomTurnPose?.clear();superAirBody?.clear();secondaryPose?.clear();windupPose?.restore();turnGaze?.clear();airTrickPose?.clear();lipPiercePose?.clear();backsideTurn?.clear();root.removeFromParent();v4?.dispose();nativeBody?.dispose();human?.dispose();rider.dispose();wipeoutEquipment.dispose();boardVisual.dispose();wake.dispose();aerialSplash.dispose();paddleSplash.dispose();lipPierceEffect.dispose();superAirFlames.dispose();superAirSlipstream.dispose();wipeoutSplash.dispose();for(const g of shapes)g.dispose();probeMaterial.dispose();lineMat.dispose();trailMat.dispose();}
 };
}
