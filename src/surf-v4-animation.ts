import * as THREE from 'three';
import {faceCarveSupport} from './surf-face-turn';

export interface V4AerialInput {
  phase: 'load' | 'launch' | 'flight' | 'landing' | 'wipeout';
  time: number;
  progress: number;
  impact: number;
  spin: number;
  /** No trick, grab or spin is being performed: a plain air may use a style variant. */
  plain?: boolean;
  /** An air trick under way: its id, how far through the current revolution a spinning one is (0-1), and how long
   * it has been held. With a clip named `AirTrick_<id>` loaded, the flight body plays that clip: a
   * spinning trick at its point of the turn (so the tuck stays with the spin), a held one by the time held. */
  trick?: { id: string; turn?: number; held: number };
  /** An air grab held now (id, seconds held): with `AirGrab_<id>` loaded, the flight body plays it by time held. */
  grab?: { id: string; held: number };
}

/** Physical continuation state supplied by the ride solver while a committed
 * Square carve carries a partial board footprint over the lip. Keeping this
 * contract separate from `recovery` prevents an ordinary edge redirect from
 * changing the authored body pose. */
export interface V4LipContinuationInput {
  active: boolean;
  exposure: number;
  support: number;
  ghostHeight: number;
  edgeU: number;
  reentryU: number;
  contact: 'face' | 'partial' | 'none';
  overrun: boolean;
}

export interface V4AnimationInput {
  dt: number;
  age: number;
  lean: number;
  compression: number;
  power: number;
  grab: number;
  u: number;
  yawRate: number;
  stanceSign: 1 | -1;
  entry?: boolean;
  /** `pumps`: an early takeoff (surf-takeoff.ts EARLY_TAKEOFF_SHARE) pumping the board once up, its strokes so far. */
  paddle?: {phase:"paddling"|"popup";time:number;pumps?:number};
  aerial?: V4AerialInput;
  /** move: a shaped lip move's key-pose clip at `time`, with its held pose
   * (the reo hung in the lip, the released tail) blended in by `slide`. */
  tailFlair?:{phase:'pivot'|'slide'|'reentry';time:number;balance:number;carve360?:boolean;move?:{clip:string;hold:string;time:number;slide:number;
    /** The rider hands over to this move from his whole last pose over this long (surf-pose-handoff.ts): its clip
     * then comes in at once, not snapped in over REO_FADE on top of the hand-over. */
    handoff?:number}};
  /** Live rail/body effort. Omit for the authored clip study's timed playback. */
  flow?: {bank:number;releasing:boolean;extension:number;push:number;recovery?:'face'|'lip'|'flats';lip?:V4LipContinuationInput};
  /** Inside the tube: picks a barrel stance (only when barrel clips are loaded). */
  /** Inside the tube: the hand drag, the room over his head, and the stance switched to (R3 / N): a frontside crouch or a backside no-hands pigdog. */
  barrel?: {inside:boolean;drag:number;tall:boolean;stance?:'crouch'|'noHands'};
}

export interface V4ClipLayer { name: string; time: number; weight: number }
export interface V4ClipFrame {
  clipName: string;
  clipTime: number;
  status: string;
  layers: readonly V4ClipLayer[];
}

const FADE = .18;
/** Shaped lip moves snap into the hit: a shorter cross-fade from the climb. */
const REO_FADE = .08;
const DURATIONS: Record<string, number> = {
  Trim: 2.4, Paddle: 1.2, PaddleToStand: 3.25, PopUp: .85, TakeOff: 1.45,
  BottomTurn: 2.6, PowerCarve: 2.2, TopCarve: 2, Pump: 1.5,
  BottomTurnExit:.55,PowerCarveExit:.58,TopCarveExit:.55,
  AirLaunch: .28, AirFlight: 1, AirLand: .75,
  AerialGrab: 2.3, Landing: 1.2, Roundhouse: 3, LinkedCarves: 4.8, Wipeout: 2,
};
const TURNS: Record<string, { load: number; hold: number }> = {
  BottomTurn: { load: .9, hold: 1.8 },
  BottomTurnHeel: { load: .9, hold: 1.8 },
  TopTurnToe: { load: .55, hold: 1.08 },
  TopTurnToeHack: { load: .55, hold: 1.08 },
  TopTurnToeCarve: { load: .55, hold: 1.08 },
  TopTurnToeVert: { load: .55, hold: 1.08 },
  PowerCarve: { load: 1.03, hold: 1.3 },
  TopCarve: { load: .55, hold: 1.08 },
};
const finite = (value: number, fallback = 0) => Number.isFinite(value) ? value : fallback;
/** The reference's every-turn crouch: how committed a bottom turn is from the board's
 * bank alone. Full by a modest 0.28 bank, so normal steering gets the deep
 * drive, not only hard leans or held compression. */
/** Heel-side bottom turn (only when a BottomTurnHeel clip is loaded): a turn on
 * the heel rail that starts below this wave line (scoring's bottom is < 0.19). */
const HEEL_BOTTOM_TURN_U=.21;
/** Toe-side top turn (only when a TopTurnToe clip is loaded): a turn on the toe
 * rail that starts at or above this wave line. */
const TOE_TOP_TURN_U=.21;
/** The board's own turn (user, Oct 2026: "some times when the user bottom turns the game doesnt recognise it as a
 * bottom turn and the surfer stands tall and stiff like a robot"; in the move recordings about 1 in 40 hard turns low
 * on the face showed Trim). The board carving shows as a turn whatever the stick reads: banked past `bank` and turning
 * faster than `yaw` (rad/s), or turning harder than `hardYaw` below `low` on the face; a turn read off its yaw alone is
 * full strength by `fullYaw`. (Straight trim banks under .16 97% of the time and doesn't yaw.) A turn's follow-through
 * (its exit clip) is cut short by a firm push on the stick past `interrupt`, or the board carving onto the other rail;
 * smaller wobbles let it finish. */
export const BOARD_TURN={bank:.22,yaw:.6,low:.2,hardYaw:1.2,fullYaw:2.4,interrupt:.45} as const;
/** The rail a turn clip is on: toe (1) or heel (-1). */
const clipRail=(clip:string)=>clip.startsWith('BottomTurnHeel')||clip.startsWith('TopCarve')||clip.startsWith('PowerCarve')?-1:1;
/** Key-pose turns: depth committed from the bank, played at about real speed. */
const TOE_TOP_TURNS=new Set(['TopTurnToe','TopTurnToeHack','TopTurnToeCarve','TopTurnToeVert']);
const BARREL_STANCES=new Set(['BarrelDrag','BarrelTall','BarrelWide','BarrelNoHands','BarrelCrouch']);
/** The held tube stance for this frame: backside the switched no-hands pigdog or the authored holds (the hand drag, standing tall, wide), frontside the switched crouch; undefined rides it as trim. */
function tubeStanceClip(b:V4AnimationInput['barrel'],stanceSign:number,durations:Record<string,number>){
  if(!b?.inside)return undefined;
  if(stanceSign!==1)return b.stance==='crouch'&&durations.BarrelCrouch>0?'BarrelCrouch':undefined;
  return b.stance==='noHands'&&durations.BarrelNoHands>0?'BarrelNoHands':b.drag>.2&&durations.BarrelDrag>0?'BarrelDrag'
    :b.tall&&durations.BarrelTall>0?'BarrelTall':durations.BarrelWide>0?'BarrelWide':undefined;
}
const isBottomTurn=(clip:string)=>clip==='BottomTurn'||clip==='BottomTurnHeel'||TOE_TOP_TURNS.has(clip);
const BOTTOM_TURN_COMMIT=(bank:number)=>THREE.MathUtils.smoothstep(Math.abs(bank),.08,.28);
const latch = (previous: boolean, value: number, on: number, off: number) => value >= (previous ? off : on);

/** Pure simulation-time state machine. No bone, board or rendering writes. */
export function createV4ClipController(durations: Readonly<Record<string, number>> = DURATIONS) {
  if (!(durations.Trim > 0)) throw new Error('V4 animation requires a Trim clip.');
  let name = 'Trim', time = 0, status = 'Trim';
  let layers = new Map<string, V4ClipLayer>();
  let fadeFrom = new Map<string, number>(), fadeTime = FADE;
  let turning = false, powered = false, pumping = false, grabbing = false;
  let sourceRail: 1 | -1 = -1;
  let selectedTurnRail: 1 | -1 = -1;
  let releasing = false;
  let aerialActive = false;
  let releaseRamp: { start: number; elapsed: number } | null = null;
  let resumeRamp: { start: number; elapsed: number } | null = null;
  let firstUpdate = true, entryEnabled = false, entryDone = false;
  let entryOrigin = 0, entryElapsed = 0;
  let flowTurn='Trim',flowStrength=0,flowAge=0,flowWasTurning=false;
  let flowExit:{name:string;time:number;strength:number}|null=null;
  const duration = (clip: string) => durations[clip] || durations.Trim;
  const available = (clip: string) => durations[clip] > 0 ? clip : 'Trim';
  const powerScale=(durations.PowerCarve??DURATIONS.PowerCarve)/DURATIONS.PowerCarve;
  const extendedPower=powerScale>1.5;
  const turns:Record<string,{load:number;hold:number}>={...TURNS,PowerCarve:{load:TURNS.PowerCarve.load*powerScale,hold:TURNS.PowerCarve.hold*powerScale}};
  function advanceExtendedPower(current:number,target:number,dt:number){
    if(target<=current)return Math.max(target,current-dt*2.8*powerScale);
    // Load the crouch inside the live face turn. Only the loaded push keeps
    // the longer clip's 1x timing; stretching the standing entry hid the turn.
    const loadRate=turns.PowerCarve.load/.38;
    const loadStep=Math.min(Math.max(0,Math.min(target,turns.PowerCarve.load)-current),dt*loadRate);
    return Math.min(target,current+loadStep+(dt-loadStep/loadRate));
  }
  const frame = (): V4ClipFrame => ({
    clipName: name, clipTime: time, status,
    layers: [...layers.values()].map(layer => ({ ...layer })),
  });

  function select(next: string, nextTime = 0) {
    next = available(next);
    if (next === name) { time = Math.min(nextTime, duration(next)); return; }
    fadeFrom = new Map([...layers].map(([key, layer]) => [key, layer.weight]));
    fadeTime = 0;
    // Re-entering a fading clip resumes its pose instead of jumping its weighted bones.
    const existing = layers.get(next);
    time = existing && existing.weight > 1e-6 ? existing.time : nextTime;
    name = next;
    if (!existing) layers.set(name, { name, time, weight: 0 });
    releasing = false;
    releaseRamp = null; resumeRamp = null;
  }

  function blend(dt: number) {
    const current = layers.get(name)!;
    current.time = Math.max(0, Math.min(time, duration(name)));
    fadeTime = Math.min(FADE, fadeTime + dt);
    const progress = fadeTime / FADE;
    for (const [key, layer] of layers) {
      layer.weight = (fadeFrom.get(key) || 0) * (1 - progress) + (key === name ? progress : 0);
      if (layer.weight < 1e-8 && key !== name) layers.delete(key);
    }
  }

  function reset(entry = false) {
    name = available(entry ? 'PaddleToStand' : 'Trim'); time = 0;
    status = entry ? 'Paddling to stand' : 'Trim';
    layers = new Map([[name, { name, time, weight: 1 }]]);
    fadeFrom = new Map([[name, 1]]); fadeTime = FADE;
    turning = powered = pumping = grabbing = releasing = false; sourceRail = selectedTurnRail = -1;
    releaseRamp = null; resumeRamp = null;
    aerialActive = false;
    firstUpdate = true; entryEnabled = entry; entryDone = false;
    entryOrigin = entryElapsed = 0;
    flowTurn='Trim';flowStrength=0;flowAge=0;flowWasTurning=false;flowExit=null;
    return frame();
  }

  function update(input: V4AnimationInput): V4ClipFrame {
    const dt = Math.max(0, finite(input.dt));
    if (dt === 0) return frame();
    if (firstUpdate) {
      firstUpdate = false;
      entryEnabled ||= input.entry === true;
      entryOrigin = finite(input.age) - dt;
    }
    if(input.paddle&&input.aerial?.phase!=='wipeout'){
      entryDone=true;
      const paddling=input.paddle.phase==='paddling',pumps=input.paddle.pumps??0;
      // Up early: stands, then pumps the board for speed (one Pump cycle a stroke) instead of holding the drop pose.
      if(!paddling&&pumps>0&&durations.Pump){select('Pump',(pumps%1)*duration('Pump'));time=(pumps%1)*duration('Pump');status='Early takeoff · pumping';blend(dt);return frame();}
      const clip=paddling?'Paddle':'PaddleToStand';
      const sample=paddling?input.paddle.time%duration('Paddle'):2.4+Math.min(.85,input.paddle.time);
      select(clip,sample);time=sample;status=paddling?'Paddling · player controlled':'Pop up · committed';blend(dt);return frame();
    }
    if (entryEnabled && !entryDone && input.aerial?.phase!=='wipeout') {
      entryElapsed = Math.max(entryElapsed, finite(input.age, entryOrigin + entryElapsed + dt) - entryOrigin);
      if (entryElapsed < 3.25 && durations.PaddleToStand) {
        select('PaddleToStand', entryElapsed); time = Math.min(entryElapsed, duration(name));
        status = 'Paddling to stand'; blend(dt); return frame();
      }
      if (entryElapsed < 3.85 && durations.TakeOff) {
        const tailTime = .85 + Math.max(0, entryElapsed - 3.25);
        select('TakeOff', tailTime); time = Math.min(tailTime, duration(name));
        status = 'Taking off'; blend(dt); return frame();
      }
      entryDone = true;
    }

    if (input.aerial) {
      const aerial = input.aerial;
      // A plain backside air flies the spread-arms style when it is loaded.
      // A trick or grab with its own body clip (tricks first): a spin's clip time is the point of the turn, so the
      // tuck stays with the spin; a held trick or grab plays by the time held (crossfading in as the hand reaches).
      const trickClip = aerial.phase==='flight'&&aerial.trick&&durations['AirTrick_'+aerial.trick.id]>0?'AirTrick_'+aerial.trick.id
        :aerial.phase==='flight'&&aerial.grab&&durations['AirGrab_'+aerial.grab.id]>0?'AirGrab_'+aerial.grab.id:'';
      const clipClock:{turn?:number;held:number}|undefined = trickClip.startsWith('AirTrick_')?aerial.trick:aerial.grab;
      const requested = trickClip ? trickClip
        :aerial.phase==='flight'&&aerial.plain&&input.stanceSign===1&&durations.AirSpread>0?'AirSpread'
        :{ load: 'AirLaunch', launch: 'AirLaunch', flight: 'AirFlight', landing: 'AirLand', wipeout: 'Wipeout' }[aerial.phase];
      const next = available(requested);
      const sampleTime = aerial.phase === 'load' ? 0 : trickClip
        ? (clipClock?.turn!==undefined ? Math.max(0, Math.min(1, finite(clipClock.turn))) * duration(next)
          : Math.max(0, Math.min(duration(next), finite(clipClock?.held ?? 0))))
        : aerial.phase === 'flight'
        ? Math.max(0, Math.min(1, finite(aerial.progress))) * duration(next)
        : Math.max(0, Math.min(duration(next), finite(aerial.time)));
      select(next, sampleTime);
      // Physics is the clock, including when re-entering a fading action. A cached
      // pose must never postpone extension or impact after real water contact.
      time = sampleTime;
      aerialActive = true;flowWasTurning=false;flowAge=0;flowExit=null;flowTurn='Trim';flowStrength=0;
      turning = powered = pumping = grabbing = releasing = false;
      releaseRamp = resumeRamp = null;
      status = { load: 'Loading aerial', launch: 'Air launch', flight: 'Air flight', landing: 'Air landing', wipeout: 'Air wipeout' }[aerial.phase];
      blend(dt); return frame();
    }
    if (aerialActive) {
      aerialActive = false;
      select('Trim', 0);
    }

    if(input.tailFlair?.carve360){
      // Carving 360: a deep carve held round the circle on the rail the board is
      // actually on (the 360 keeps turning the way he climbed, so usually the
      // bottom-turn rail, not the power carve's opposite lean), easing out as he
      // comes down with the foam.
      // Toe-side exertion the whole way round (frontside): the bottom-turn rail.
      const f=input.tailFlair,key='BottomTurn',turn=turns[key];
      // Once round he centers over his front foot and drops (the takeoff's
      // weight-forward drop pose) with the lip pushing him back down.
      const dropping=f.phase==='reentry'&&durations.TakeOff>0;
      const clip=available(dropping?'TakeOff':key),sample=dropping?.65+Math.min(.4,f.time):Math.min(turn.hold,turn.load+(f.phase==='slide'?f.time+.35:f.time));
      select(clip,sample);time=sample;flowWasTurning=false;flowExit=null;flowTurn='Trim';flowStrength=0;
      status='Carving 360';blend(dt);return frame();
    }
    const move=input.tailFlair?.move;
    if(move&&durations[move.clip]>0){
      // Shaped lip move (backside reo, frontside snap to tail release): its
      // key-pose clip on the move's own clock, with the held pose (hung in the
      // lip, the released tail) blended in by how far the tail was pushed.
      const sample=Math.min(duration(move.clip),Math.max(0,move.time));
      if(name!==move.clip){select(move.clip,sample);fadeTime=move.handoff?FADE:FADE-REO_FADE;}
      time=sample;flowWasTurning=false;flowExit=null;flowTurn='Trim';flowStrength=0;
      const label=move.clip==='BacksideReo'?'Backside fin blast':move.clip==='FrontsideReo'?'Re-entry':move.clip==='FrontsideCloseout'?'Closeout turn':'Snap to tail release',phase=input.tailFlair!.phase;
      status=`${label} · ${phase==='pivot'?move.clip==='BacksideReo'?'stab the lip':move.clip==='FrontsideReo'?'hit the lip':'snap':phase==='slide'?move.clip==='BacksideReo'?'hung in the lip':move.clip==='FrontsideReo'?'off the lip':'tail released':'ride it out'}`;
      blend(dt);
      const slide=durations[move.hold]>0?THREE.MathUtils.clamp(move.slide,0,1):0,base=layers.get(move.clip)!;
      if(slide>0){layers.set(move.hold,{name:move.hold,time:duration(move.hold)/2,weight:base.weight*slide});base.weight*=1-slide;}
      return frame();
    }
    if(input.tailFlair){
      const f=input.tailFlair;
      const exiting=f.phase==='reentry';
      const clip=available(exiting?'TopCarveExit':'TopCarve');
      const sample=exiting?Math.min(duration(clip),f.time):f.phase==='slide'?1.08:.55+Math.min(1,f.time/.32)*.53;
      select(clip,sample);time=sample;
      flowWasTurning=false;flowExit=null;flowTurn='Trim';flowStrength=0;
      status=f.phase==='pivot'?'Tail flair · throw the tail':f.phase==='slide'?'Tail flair · balance the slide':'Tail flair · re-entry';
      blend(dt);return frame();
    }

    if(input.flow){
      const lean=finite(input.lean),flow=input.flow;
      const railWeight=THREE.MathUtils.clamp(Math.abs(finite(flow.bank))/.55,0,1);
      const compressed=THREE.MathUtils.clamp((input.compression-.4)/.45,0,1)
        *THREE.MathUtils.clamp(Math.abs(lean)/.15,0,1);
      // The board carving (BOARD_TURN): a gentle push banks it onto its rail without passing the stick's threshold;
      // coming off a move it can swing round low on the face with hardly any bank. (Not in the tube: its own stance.)
      const yaw=finite(input.yawRate),boardBank=finite(flow.bank);
      const carveSign=input.barrel?.inside?0:Math.abs(boardBank)>BOARD_TURN.bank&&Math.abs(yaw)>BOARD_TURN.yaw?Math.sign(boardBank)
        :finite(input.u,1)<BOARD_TURN.low&&Math.abs(yaw)>BOARD_TURN.hardYaw?Math.sign(yaw):0;
      const carving=carveSign!==0,carveRail=carveSign*input.stanceSign<0?1:-1;
      const yawWeight=carving?THREE.MathUtils.clamp(Math.abs(yaw)/BOARD_TURN.fullYaw,0,1):0;
      const strength=Math.max(railWeight,compressed,yawWeight);
      // A new turn cuts the last one's follow-through short: a firm push on the stick, or the board carving onto the
      // other rail (down off a top turn into the bottom turn). Before, only a fully loaded turn could, and a bottom
      // turn begun during an exit clip was ridden standing tall; small wobbles still let the exit finish.
      const freshTurn=Math.abs(lean)>BOARD_TURN.interrupt||(carving&&flowExit!==null&&carveRail!==clipRail(flowExit.name));
      // Small rail corrections during the climb must not suppress the loaded
      // stroke's release. Compression/extension expresses that intent directly.
      const drivingOut=((flow.releasing&&flow.extension>.12&&input.compression<.63)
        ||(flowExit!==null&&input.compression<.72&&!freshTurn))&&input.power<.35&&(!flow.releasing&&input.grab>.2?false:true);
      const bank=finite(flow.bank);
      const faceSupport=faceCarveSupport(input.u);
      // The physics carrier can briefly leave the ordinary face band while a
      // committed Square or Circle action clears the lip. Keep that current
      // authored stroke live through the supported extension; only an actual
      // drive-out may hand it to the authored exit clip.
      const lipContinuation=flow.lip?.active===true&&flowTurn!=='Trim'&&flowWasTurning&&!drivingOut;
      const faceCarveEnded=flowTurn==='PowerCarve'&&faceSupport<.15&&!lipContinuation;
      const turnRequested=!drivingOut&&(lipContinuation||(!faceCarveEnded&&(Math.abs(lean)>(flowWasTurning?.075:.16)
        ||(flowWasTurning&&Math.abs(bank)>.13)||carving)));
      // Counter-steering unloads a rail before the board rolls onto the other
      // one. Keep the gesture on that loaded rail through the transition.
      const previousRail=flowTurn==='BottomTurn'?1:-1;
      const rail=Math.abs(bank)>.10?(bank*input.stanceSign<0?1:-1)
        :flowWasTurning?previousRail:carving?carveRail:lean*input.stanceSign<0?1:-1;
      // A heel-rail turn started low on the wave is a bottom turn too (as the
      // scoring counts it): it gets the crouched heel-side clip when loaded,
      // not the upright top carve. Latched for the whole turn.
      const heelBottom=rail<0&&durations.BottomTurnHeel>0&&input.power<=.35
        &&(flowWasTurning?flowTurn==='BottomTurnHeel':finite(input.u,1)<HEEL_BOTTOM_TURN_U);
      // A toe-rail turn started high on the face is the backside top turn /
      // snap (folded over the toe rail), not the deep bottom-turn crouch.
      // The arsenal: which top turn comes from the input at its start (Circle =
      // hack with the hand on the face, crouch = low drawn-out carve, a hard
      // lean = vertical snap, else the folded snap), latched for the turn.
      const toeTop=rail>0&&durations.TopTurnToe>0&&input.power<=.35
        &&(flowWasTurning?TOE_TOP_TURNS.has(flowTurn):finite(input.u,0)>=TOE_TOP_TURN_U);
      const toeTopTurn=flowWasTurning&&TOE_TOP_TURNS.has(flowTurn)?flowTurn
        :input.grab>.2&&durations.TopTurnToeHack>0?'TopTurnToeHack'
        :input.compression>.55&&durations.TopTurnToeCarve>0?'TopTurnToeCarve'
        :Math.abs(lean)>.75&&durations.TopTurnToeVert>0?'TopTurnToeVert':'TopTurnToe';
      const requested=available(rail>0?(toeTop?toeTopTurn:'BottomTurn'):heelBottom?'BottomTurnHeel':input.power>.35
        ||(flowWasTurning&&flowTurn==='PowerCarve')?'PowerCarve':'TopCarve');
      // Square commits the authored power stroke even on a moderate stick arc.
      // Requiring extra compression here made wide carves mostly blend to Trim.
      const powerCommit=requested==='PowerCarve'?THREE.MathUtils.smoothstep(finite(input.power),.35,.85):0;
      const turnStrength=Math.max(strength,powerCommit,lipContinuation?flowStrength:0);
      if(turnRequested){
        if(flowTurn!==requested||!flowWasTurning){flowAge=0;flowStrength=turnStrength;}
        flowAge+=dt;flowStrength=Math.max(flowStrength,turnStrength);flowTurn=requested;flowExit=null;
      }else if(flowWasTurning){
        const outgoing=layers.get(flowTurn),exit=flowTurn+'Exit';
        // Only a loaded turn earns a follow-through. A light correction returns
        // directly to trim; it cannot unexpectedly play a deep turn on release.
        if(outgoing&&outgoing.time>=(turns[flowTurn]?.load??1)*.85&&durations[exit])
          flowExit={name:exit,time:0,strength:Math.max(outgoing.weight,flowStrength)};
      }
      flowWasTurning=turnRequested;
      if(flowExit){flowExit.time+=dt;if(flowExit.time>=duration(flowExit.name)){flowExit=null;flowTurn='Trim';flowStrength=0;}}
      const release=flow.releasing&&!turnRequested&&turns[flowTurn];
      // Inside the tube: a held stance (tubeStanceClip), by side, the stance switched to and the tube's size.
      const barrelStance=tubeStanceClip(input.barrel,input.stanceSign,durations);
      const active=turnRequested?flowTurn:flowExit?.name??(release?flowTurn:barrelStance??available(input.compression>.38&&!drivingOut?'Pump':'Trim'));
      let amount=turnRequested?turnStrength:flowExit?flowExit.strength*(1-THREE.MathUtils.smoothstep(flowExit.time/duration(flowExit.name),.58,1))
        :release?flowStrength*(1-THREE.MathUtils.clamp(flow.extension,0,1))
        :active==='Pump'?THREE.MathUtils.clamp((input.compression-.25)/.55,0,1):active===barrelStance?1:0;
      if(active==='PowerCarve'||active==='PowerCarveExit')amount*=lipContinuation?Math.max(faceSupport,.65):faceSupport;
      // A modest bank is already a committed bottom turn: blend fully into it
      // rather than leaving half the standing trim pose mixed in.
      if(isBottomTurn(active)&&turnRequested)amount=Math.max(amount,BOTTOM_TURN_COMMIT(bank));
      // A frontside rider's own bottom turn (bottom_turn_ref.py, no procedural styling over it): all of it within a
      // fifth of a second, whatever the bank, so the standing trim's arms-out pose never shows through as he starts to
      // turn (user, Oct 2026: "front arm is now sticking straight out early in the bottom turn"); a light turn just
      // shows the clip's lightly loaded opening.
      if(active==='BottomTurn'&&turnRequested&&input.stanceSign===-1)amount=Math.max(amount,THREE.MathUtils.smoothstep(flowAge,0,.2));
      const weights=new Map<string,number>([['Trim',1-amount]]);
      if(active!=='Trim')weights.set(active,amount);
      const response=1-Math.exp(-dt/(flowExit?.12:.075));
      if(!layers.has(active))layers.set(active,{name:active,time:0,weight:0});
      if(!layers.has('Trim'))layers.set('Trim',{name:'Trim',time:0,weight:0});
      for(const [key,layer] of layers){
        layer.weight+=((weights.get(key)||0)-layer.weight)*response;
        if(key==='Trim'||BARREL_STANCES.has(key))layer.time=(layer.time+dt)%duration(key);
        else if(key===flowExit?.name)layer.time=flowExit.time;
        // Driving out of a bottom turn that never got past its load: keep sinking
        // into the drive while the release fades it, rather than freezing on
        // the clip's tall opening frame at full weight.
        else if(key===active&&release&&isBottomTurn(key)&&layer.time<turns[key].load)layer.time=Math.min(turns[key].load,layer.time+dt*1.3);
        else if(key===active&&!release){
          const turn=turns[key],effort=THREE.MathUtils.clamp((finite(input.compression)-.25)/.7,0,1);
          // Power must reach the authored shoulder sweep, not freeze in its
          // early wind-up because the stick is drawing a moderate-radius arc.
          // A bottom turn goes deep whenever the rail is truly loaded (the reference's
          // every-turn crouch), not only when compression is also held.
          const carveEffort=key==='PowerCarve'?Math.max(effort,THREE.MathUtils.clamp(input.power,0,1))
            :isBottomTurn(key)?Math.max(effort,BOTTOM_TURN_COMMIT(bank)):effort;
          const target=turn?.18+(turn.hold-.18)*carveEffort:.65*effort;
          // Traverse the authored loading gesture before holding its pressure
          // pose. Previously a .065s filter skipped the wind-up in live play.
          const loading=turn?THREE.MathUtils.smoothstep(flowAge,0,isBottomTurn(key)?.46:.32):1;
          // A supported lip handoff is still the same committed gesture;
          // do not rewind its authored pose when the face support sample
          // temporarily falls away.
          if(lipContinuation&&target<=layer.time)layer.time=layer.time;
          // Square still held: never rewind a committed carve to its upright
          // wind-up (read as standing up, then flicking back into the turn).
          else if(key==='PowerCarve'&&extendedPower)layer.time=advanceExtendedPower(layer.time,input.power>.35&&layer.time>turn.load*.5?Math.max(target,layer.time):target,dt);
          // The bottom turn sinks at about real speed: emphasised, never fast-forwarded.
          else layer.time+=THREE.MathUtils.clamp((target*loading-layer.time)*(1-Math.exp(-dt/.055)),-dt*2.8,dt*(isBottomTurn(key)?1.3:3.2));
        }
        if(layer.weight<1e-7&&key!==active&&key!=='Trim')layers.delete(key);
      }
      name=active;time=layers.get(active)!.time;
      status=flowExit?'Extending through exit':release?'Driving out':turnRequested&&active==='PowerCarve'&&extendedPower?
        time<turns.PowerCarve.load?'Loading extended carve':time<turns.PowerCarve.hold-.01?'Pushing through carve':'Holding power drive':turnRequested?
        flowAge<(isBottomTurn(active)?.46:.32)?'Loading rail':input.power>.35?'Holding power drive':'Holding rail drive'
        :active==='Pump'?'Compressing':'Trim';
      if(input.grab>.2)status=`Grab rail carve · ${status.toLowerCase()}`;
      fadeFrom=new Map([...layers].map(([key,l])=>[key,l.weight]));fadeTime=FADE;
      if(!turnRequested&&!release&&!flowExit){flowTurn='Trim';flowStrength=0;}
      return frame();
    }

    const lean = finite(input.lean), wasPowered = powered;
    turning = latch(turning, Math.abs(lean), .28, .16);
    powered = latch(powered, finite(input.power), .45, .25);
    if (Math.abs(lean) >= .18) sourceRail = lean * input.stanceSign < 0 ? 1 : -1;
    else if (powered && !wasPowered && !turning && !turns[name]) sourceRail = -1;
    pumping = latch(pumping, finite(input.compression), .60, .43);
    grabbing = latch(grabbing, finite(input.grab), .35, .20);
    // Authored BottomTurn banks +X; Top/Power bank -X. Existing physics uses
    // -lean visual bank, then the caller's Z stance reflection changes its sign.
    // Never reflect the whole body to manufacture the missing opposite-side clip.
    const desired = available(powered ? (sourceRail > 0 ? 'BottomTurn' : 'PowerCarve')
      : turning ? (sourceRail > 0 ? 'BottomTurn' : 'TopCarve')
      : tubeStanceClip(input.barrel, input.stanceSign, durations) ?? (pumping ? 'Pump' : 'Trim'));

    const turn = turns[name];
    if (turn && releasing && turns[desired]) {
      releasing = false; releaseRamp = null;
      if (desired === name && time > turn.hold) resumeRamp = { start: time, elapsed: 0 };
    }
    if (turn && !releasing && !turns[desired] && time < turn.load) {
      // A tap is an aborted load, not a command to continue deepening for seconds.
      select(desired, 0); time = (time + dt) % duration(name);
      status = name === 'Pump' ? 'Pumping' : 'Trim'; blend(dt); return frame();
    }
    if (turn && (releasing || !turns[desired])) {
      if (!releasing) {
        releasing = true;
        releaseRamp = time >= turn.load && time < turn.hold ? { start: time, elapsed: 0 } : null;
      }
      if (releaseRamp) {
        releaseRamp.elapsed = Math.min(FADE, releaseRamp.elapsed + dt);
        const f = releaseRamp.elapsed / FADE;
        time = releaseRamp.start + (turn.hold - releaseRamp.start) * f * f * (3 - 2 * f);
        if (f === 1) releaseRamp = null;
      } else time = Math.min(duration(name), time + dt);
      status = 'Releasing';
      if (time >= duration(name) - 1e-7) {
        releasing = false; releaseRamp = null;
        select(desired, 0);
        status = turns[name] ? 'Loading' : name === 'Pump' ? 'Pumping' : 'Trim';
      }
    } else if (turns[desired]) {
      if (desired !== name) {
        const progress = turn && selectedTurnRail === sourceRail ? Math.min(1, time / turn.hold) : 0;
        select(desired, progress * turns[desired].hold);
        selectedTurnRail = sourceRail;
      }
      if (resumeRamp) {
        resumeRamp.elapsed = Math.min(FADE, resumeRamp.elapsed + dt);
        const f = resumeRamp.elapsed / FADE;
        time = resumeRamp.start + (turns[name].hold - resumeRamp.start) * f * f * (3 - 2 * f);
        if (f === 1) resumeRamp = null;
      } else {
        // A fast physical arc must load the body before the board has already
        // completed it. Gentle drawn-out turns retain the original progression;
        // committed yaw advances through the authored drive and then holds.
        const yaw = finite(input.yawRate);
        const driveRate = 1 + (yaw * lean > 0 ? Math.min(2, Math.abs(yaw) * 1.2) : 0);
        time = extendedPower&&name==='PowerCarve'?advanceExtendedPower(time,turns[name].hold,dt)
          :Math.min(turns[name].hold, time + dt * driveRate);
      }
      status = resumeRamp ? 'Reloading' : time >= turns[name].hold - 1e-7 ? 'Holding'
        : time < turns[name].load ? 'Loading' : name === 'BottomTurn' ? 'Deepening' : 'Driving';
    } else {
      if (name !== desired) select(desired, 0);
      time = (time + dt) % duration(name);
      status = name === 'Pump' ? 'Pumping' : BARREL_STANCES.has(name) ? 'Tube stance' : 'Trim';
    }
    if (status === 'Holding' && name === 'BottomTurn' && powered) status = 'Power hold · opposite rail';
    if(grabbing)status=`Grab rail carve · ${status.toLowerCase()}`;
    blend(dt);
    return frame();
  }
  reset();
  return { update, reset, get frame() { return frame(); } };
}

function rootBinding(track: THREE.KeyframeTrack, root: THREE.Object3D) {
  const binding = THREE.PropertyBinding.parseTrackName(track.name);
  const isRoot = binding.nodeName === root.name || binding.nodeName === root.uuid
    || (binding.objectName === 'bones' && binding.objectIndex === root.name);
  return isRoot ? binding.propertyName : undefined;
}

/** Remove extrinsic heading about parent-space +Y while retaining authored roll/pitch. */
export function authoredBoardTilt(animated: THREE.Quaternion, rest: THREE.Quaternion, stanceSign: 1 | -1 = 1) {
  const relative = animated.clone().normalize().multiply(rest.clone().normalize().invert()).normalize();
  // The existing character is reflected through local Z for the opposite stance.
  if (stanceSign === -1) relative.set(-relative.x, -relative.y, relative.z, relative.w);
  const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(relative);
  const heading = Math.atan2(-forward.z, forward.x);
  const inverseHeading = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -heading);
  return relative.premultiply(inverseHeading).normalize();
}

export interface V4Animation {
  update(input: V4AnimationInput): void;
  reset(entry?: boolean): void;
  /** Exact clip inspection, independent of gameplay turn selection. */
  sample(clipName:string,time:number,stanceSign?:1|-1):void;
  dispose(): void;
  readonly status: string;
  readonly clipName: string;
  readonly clipTime: number;
  /** Original pose time for contact overlays authored against the 2.2s study. */
  readonly poseTime:number;
  readonly boardTilt: THREE.Quaternion;
  /** A board flip under the rider (a clip's `trickBoard.quaternion` track: board flips and shove-its), in
   * the board's own frame, and how much of the blended pose carries one (0-1). Identity with weight 0 otherwise. */
  readonly boardSpin: THREE.Quaternion;
  readonly boardSpinWeight: number;
  /** Where that flip carries the board (m, board frame; a `trickBoard.position` track): pulled up to a hand, say. */
  readonly boardSpinOffset: THREE.Vector3;
}
/** The tracks a clip carries a board flip on (see V4Animation.boardSpin). */
export const BOARD_SPIN_TRACK='trickBoard.quaternion',BOARD_OFFSET_TRACK='trickBoard.position';

/** Times and weights are shared by body and hidden root proxy. The real root
 * never receives authored position, rotation or scale; physics owns its transform. */
export function createV4Animation(model: THREE.Object3D, clips: THREE.AnimationClip[]): V4Animation {
  const root = model.getObjectByName('root');
  if (!root) throw new Error('V4 animation requires the named root bone.');
  const powerScale=(clips.find(c=>c.name==='PowerCarve')?.duration??2.2)/2.2;
  const exits:Record<string,number>={BottomTurn:2.05,BottomTurnHeel:2.05,TopTurnToe:1.45,TopTurnToeHack:1.45,TopTurnToeCarve:1.45,TopTurnToeVert:1.45,PowerCarve:powerScale>1.5?1.3*powerScale:1.62,TopCarve:1.45};
  const playback=[...clips];
  for(const source of clips){
    const start=exits[source.name];if(start===undefined)continue;
    const exit=THREE.AnimationUtils.subclip(source,source.name+'Exit',Math.round(start*60),Math.round(source.duration*60)+1,60);
    playback.push(exit);
  }
  const durations = Object.fromEntries(playback.map(clip => [clip.name, clip.duration]));
  const controller = createV4ClipController(durations);
  const bodyMixer = new THREE.AnimationMixer(model);
  const proxy = new THREE.Bone(); proxy.name = 'root';
  const rest = root.quaternion.clone(); proxy.quaternion.copy(rest);
  const proxyMixer = new THREE.AnimationMixer(proxy);
  const spinProxy = new THREE.Object3D(); spinProxy.name = 'trickBoard';
  const spinMixer = new THREE.AnimationMixer(spinProxy);
  const bodyActions = new Map<string, THREE.AnimationAction>();
  const proxyActions = new Map<string, THREE.AnimationAction>();
  const spinActions = new Map<string, THREE.AnimationAction>();
  const spinning = new Set<string>();
  for (const source of playback) {
    const body = source.clone();
    body.tracks = body.tracks.filter(track => !['position', 'quaternion', 'scale'].includes(rootBinding(track, root) || '')&&track.name!==BOARD_SPIN_TRACK&&track.name!==BOARD_OFFSET_TRACK);
    const spinTrack = source.tracks.find(track => track.name === BOARD_SPIN_TRACK);
    const offsetTrack = source.tracks.find(track => track.name === BOARD_OFFSET_TRACK);
    if (spinTrack) spinning.add(source.name);
    const spinClip = new THREE.AnimationClip(source.name, source.duration, [spinTrack ? spinTrack.clone()
      : new THREE.QuaternionKeyframeTrack(BOARD_SPIN_TRACK, [0, source.duration], [0, 0, 0, 1, 0, 0, 0, 1]),
      offsetTrack ? offsetTrack.clone() : new THREE.VectorKeyframeTrack(BOARD_OFFSET_TRACK, [0, source.duration], [0, 0, 0, 0, 0, 0])]);
    const rootTrack = source.tracks.find(track => rootBinding(track, root) === 'quaternion');
    const rotation = rootTrack ? rootTrack.clone()
      : new THREE.QuaternionKeyframeTrack('root.quaternion', [0, source.duration], [...rest.toArray(), ...rest.toArray()]);
    rotation.name = 'root.quaternion';
    const proxyClip = new THREE.AnimationClip(source.name, source.duration, [rotation]);
    for (const [mixer, clip, actions] of [[bodyMixer, body, bodyActions], [proxyMixer, proxyClip, proxyActions], [spinMixer, spinClip, spinActions]] as const) {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true;
      actions.set(source.name, action);
    }
  }
  const boardTilt = new THREE.Quaternion(), boardSpin = new THREE.Quaternion(), boardSpinOffset = new THREE.Vector3();
  let current = controller.frame, disposed = false, boardSpinWeight = 0;

  function apply(frame: V4ClipFrame, stanceSign: 1 | -1) {
    const active = new Map(frame.layers.map(layer => [layer.name, layer]));
    for (const actions of [bodyActions, proxyActions, spinActions]) {
      for (const [name, action] of actions) {
        const layer = active.get(name);
        if (!layer || layer.weight <= 0) { action.stop(); continue; }
        action.enabled = true; action.paused = false;
        action.setEffectiveWeight(layer.weight); action.time = layer.time; action.play();
      }
    }
    bodyMixer.update(0); proxyMixer.update(0); spinMixer.update(0);
    boardTilt.copy(authoredBoardTilt(proxy.quaternion, rest, stanceSign));
    boardSpinWeight = Math.min(1, frame.layers.reduce((sum, layer) => sum + (spinning.has(layer.name) ? layer.weight : 0), 0));
    boardSpin.copy(spinProxy.quaternion).normalize();
    // (The opposite stance is the character reflected through local Z: a turn about x or y runs the other way.)
    boardSpinOffset.copy(spinProxy.position);
    if (stanceSign === -1) { boardSpin.set(-boardSpin.x, -boardSpin.y, boardSpin.z, boardSpin.w); boardSpinOffset.z *= -1; }
    current = frame;
  }
  apply(current, 1);
  return {
    update(input) {
      if (disposed) return;
      const frame = input.dt > 0 && Number.isFinite(input.dt) ? controller.update(input) : controller.frame;
      apply(frame, input.stanceSign === -1 ? -1 : 1);
    },
    sample(clipName,time,stanceSign=1){
      if(disposed||!bodyActions.has(clipName))return;
      const t=Math.max(0,Math.min(durations[clipName],Number.isFinite(time)?time:0));
      apply({clipName,clipTime:t,status:'Clip study',layers:[{name:clipName,time:t,weight:1}]},stanceSign);
    },
    reset(entry = false) {
      if (disposed) return;
      bodyMixer.stopAllAction(); proxyMixer.stopAllAction(); spinMixer.stopAllAction();
      apply(controller.reset(entry), 1);
    },
    dispose() {
      if (disposed) return;
      disposed = true; bodyMixer.stopAllAction(); proxyMixer.stopAllAction(); spinMixer.stopAllAction();
      bodyMixer.uncacheRoot(model); proxyMixer.uncacheRoot(proxy); spinMixer.uncacheRoot(spinProxy);
    },
    get status() { return current.status; },
    get clipName() { return current.clipName; },
    get clipTime() { return current.clipTime; },
    get poseTime(){return current.clipTime/(current.clipName.startsWith('PowerCarve')?powerScale:1);},
    boardTilt,
    boardSpin,
    boardSpinOffset,
    get boardSpinWeight() { return boardSpinWeight; },
  };
}
