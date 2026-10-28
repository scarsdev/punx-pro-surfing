/** The broadcast camera (user, Oct 2026: "a new broadcast tv camera view that utilises the very best of each moment ...
 * we can do better than auto"): a TV director cutting between the game's camera views as the ride unfolds, the way a
 * WSL webcast is cut. Before the takeoff a wide from the beach, a glimpse from the shoulder jetski with the land behind
 * and the judges' tower; the takeoff from the jetski, the break's background behind; the ride on the beach filmer's
 * long lens with the tower cut in; a crash zoom from the beach into big turns and lip moves; airs from a rotating
 * launch angle, cut to the jetski as the rider comes down onto the steep face to land; tubes from the shoulder looking
 * into the barrel; a section coming down the line from behind the rider; wipeouts from the jetski. A cut is a change of
 * view (the rig snaps to it); shots hold long enough to read, and only the big moments cut in sooner. */
export type BroadcastShot='beach-filmer'|'beach-follow'|'judges-tower'|'beach-zoom'|'shoulder-jetski'|'jetski'|'set-jetski'|'line-follow'|'drone-close'|'drone-follow'|'kelly-follow';
export interface BroadcastMoment {
 /** The takeoff: waiting for or paddling into the wave, the pop-up, riding (undefined: no paddle-in, riding). */
 entry?:'paddling'|'popup'|'riding'|'missed';
 /** Paddling with the wave about to stand up under the rider. */takeoffNear?:boolean;
 /** Seconds since the feet were planted. */rideAge:number;
 airborne:boolean;/** Height over the water in the air (m). */airHeight:number;
 tube:boolean;/** A re-entry or snap under way (re-entries, snaps, fin blasts, tail blasts: isSnapMove). */snap?:boolean;
 /** Another lip move under way (a cutback, floater, carving 360). */lipMove:boolean;
 /** A loaded power carve (the Square carve held). */bigTurn:boolean;
 /** A closeout or section breaking down the line ahead (the section cue). */section:boolean;
 wipeout:boolean;/** The wave is over (the closeout carry, the finish). */finished:boolean;
 /** The beach cameras stand far off (Teahupoʻo: the beach a kilometre in behind the lagoon), as a real broadcast
  * there films from the channel boats: the beach shots give way to the water's (BROADCAST.water). */beachFar?:boolean;
 /** A judges' tower stands out on the reef (Cloudbreak, Teahupoʻo: reef-judging-towers.ts): the judges' tower shot
  * films from it, near the wave, and stays however far off the beach is. */tower?:boolean;
}
export const BROADCAST={
 /** A shot holds at least this long (s) before a routine cut; a big moment (takeoff, air, tube, wipeout) may cut in
  * after `jump` (s): never a jump cut. */hold:2.2,jump:.5,
 /** Before the takeoff: the establishing shots in turn, each this long (s). */
 opening:[['beach-filmer',4.5],['shoulder-jetski',2.8],['judges-tower',4],['beach-follow',3.5]] as readonly (readonly [BroadcastShot,number])[],
 /** The paddler is cut to the jetski once the wave stands up under them; the takeoff stays on it this long (s) into the ride. */
 takeoff:2.6,
 /** Riding: the main shots in turn, each this long (s). */
 cruise:[['beach-filmer',6],['judges-tower',3.5],['beach-filmer',5],['beach-follow',3.5]] as readonly (readonly [BroadcastShot,number])[],
 /** Airs: the launch angle, a different one each air; then the jetski as the rider falls this far (m) from the top. */
 launch:['beach-zoom','line-follow','shoulder-jetski','drone-close'] as readonly BroadcastShot[],fall:.3,
 /** A tube: the channel angle (the shoulder jetski) for `tubeWater` s, then the standard barrel view from behind the
  * rider until the exit (user, Oct 2026: "just move to standard barrel view from behind the surfer"; the face-on drone
  * into the barrel is its own view), cut back out to the channel. */tubeWater:1.6,
 /** Shots held after their moment ends (s): the landing, the tube exit, a turn or lip move, a wipeout. */
 afterLanding:1.6,afterTube:1.2,afterTurn:.9,afterWipeout:3,
 /** Re-entries and snaps are always filmed from down the line or Kelly follow, in turn (user, Oct 2026: "re-entries
  * and snaps are always from down the line or kelly follow"), cut to at once, and held `afterSnap` s after. */
 snapShots:['line-follow','kelly-follow'] as readonly BroadcastShot[],afterSnap:.9,
 /** A section coming: down the line, after holding the current shot at least this long (s), at most once per this (s). */
 sectionEvery:8,
 /** Where the beach is far off (BroadcastMoment.beachFar), each beach shot's place is taken by a shot from the water. */
 water:{'beach-filmer':'set-jetski','judges-tower':'jetski','beach-follow':'shoulder-jetski','beach-zoom':'shoulder-jetski'} as Partial<Record<BroadcastShot,BroadcastShot>>,
 /** A beach camera further than this (m) from the rider is far off (main.ts measures it). */beachFar:600,
} as const;

const LABELS:Record<BroadcastShot,string>={'beach-filmer':'Beach filmer','beach-follow':'From the beach','judges-tower':"Judges' tower",'beach-zoom':'Beach zoom',
 'shoulder-jetski':'Shoulder jetski','jetski':'Jetski','set-jetski':'Jetski on the set','line-follow':'Down the line','drone-close':'Drone','drone-follow':'Drone overhead','kelly-follow':'Kelly follow'};
export const broadcastShotLabel=(shot:BroadcastShot)=>LABELS[shot];
/** The lip moves the broadcast films as re-entries and snaps (surf-tail-flair.ts modes). */
export const isSnapMove=(mode:string|undefined)=>mode==='release'||mode==='snap'||mode==='reo'||mode==='blast';

/** `step` once a frame with the moment; it returns the live shot (a change of shot is a cut). */
export function createBroadcastDirector(){
 const insideTube=()=>reason==='tube'&&tubeTime>=BROADCAST.tubeWater;
 const tubeShot=():'water'|'behind'=>insideTube()?'behind':'water';
 let shot:BroadcastShot='beach-filmer',held=0,reason='opening',opening=0,cruise=0,launches=0,snaps=0,openingLeft=0,cruiseLeft=0;
 let apex=0,flying=false,falling=false,launchCut=false,after=0,afterReason='',lastSection=-Infinity,clock=0,tubeTime=0,far=false,tower=false;
 function cut(next:BroadcastShot,why:string){next=far&&!(tower&&next==='judges-tower')?BROADCAST.water[next]??next:next;if(next!==shot){shot=next;held=0;}reason=why;}
 return {
  reset(){shot='beach-filmer';held=0;reason='opening';opening=cruise=launches=snaps=0;openingLeft=cruiseLeft=0;apex=0;flying=falling=launchCut=false;after=0;afterReason='';lastSection=-Infinity;clock=0;tubeTime=0;},
  get shot(){return shot;},get reason(){return reason;},get label(){return tubeShot()==='behind'?'Barrel cam':LABELS[shot];},
  /** Deep in a tube the barrel camera has the lens from behind the rider (main.ts); the shot resumes at the exit. */
  get insideTube(){return insideTube();},get tubeShot(){return tubeShot();},
  step(m:BroadcastMoment,dt:number):BroadcastShot{
   const step=Number.isFinite(dt)&&dt>0?Math.min(dt,.1):0;held+=step;clock+=step;after=Math.max(0,after-step);
   const B=BROADCAST,canJump=held>=B.jump,canCut=held>=B.hold;
   // A beach camera found to be far off gives way to the water at once.
   far=!!m.beachFar;tower=!!m.tower;if(far&&B.water[shot]&&!(tower&&shot==='judges-tower')&&canJump)cut(shot,reason);
   // Airs: a launch angle, a new one each air; past the top, the jetski for the landing on the steep face.
   // (Each cut waits for the shot before it to have held `jump`: an air lasts long enough to take it a beat late.)
   if(m.airborne&&!m.wipeout){
    if(!flying){flying=true;falling=false;launchCut=false;apex=m.airHeight;}
    apex=Math.max(apex,m.airHeight);
    if(!falling&&m.airHeight<apex-B.fall)falling=true;
    if(falling){if(shot!=='jetski'&&canJump)cut('jetski','landing');}
    else if(!launchCut&&canJump){launchCut=true;cut(B.launch[launches++%B.launch.length],'air');}
    return shot;
   }
   if(flying){flying=false;after=B.afterLanding;afterReason='landing';reason='landing';}
   if(after>0&&afterReason==='landing'&&shot!=='jetski'&&canJump)cut('jetski','landing');
   if(m.wipeout){if(reason!=='wipeout'&&canJump)cut('jetski','wipeout');if(reason==='wipeout')after=B.afterWipeout;afterReason='wipeout';return shot;}
   if(m.finished){if(canCut||reason==='wipeout'&&after<=0)cut('beach-filmer','finish');return shot;}
   if(m.tube){if(reason!=='tube'&&canJump){cut('shoulder-jetski','tube');tubeTime=0;}if(reason==='tube'){after=B.afterTube;afterReason='tube';tubeTime+=step;}return shot;}
   tubeTime=0;
   // A re-entry or snap: always down the line or Kelly follow, cut to at once (even straight after the takeoff or a
   // landing), whichever is next in turn.
   if(m.snap){if(reason!=='snap')cut(B.snapShots[snaps++%B.snapShots.length],'snap');after=B.afterSnap;afterReason='snap';return shot;}
   // Before the takeoff: the establishing shots; the jetski once the wave stands up under the paddler.
   const paddling=m.entry==='paddling'||m.entry==='missed';
   if(m.entry==='popup'||paddling&&m.takeoffNear||(m.entry==='riding'||m.entry===undefined)&&m.rideAge<B.takeoff&&reason==='takeoff'){
    if(reason!=='takeoff'&&(canJump||reason==='opening'))cut('jetski','takeoff');
    return shot;
   }
   if(paddling){
    openingLeft-=step;
    if(reason!=='opening'||openingLeft<=0){const [next,length]=B.opening[opening++%B.opening.length];cut(next,'opening');openingLeft=length;}
    return shot;
   }
   // Riding. A held moment (a landing, tube exit, turn) plays out first.
   if(after>0&&(afterReason==='landing'||afterReason==='tube'||afterReason==='turn'||afterReason==='snap'||afterReason==='wipeout'))return shot;
   if(m.lipMove||m.bigTurn){
    if(reason!=='turn'&&canJump)cut('beach-zoom','turn');
    if(reason==='turn'){after=B.afterTurn;afterReason='turn';}
    return shot;
   }
   if(m.section&&reason!=='section'&&clock-lastSection>=B.sectionEvery&&canCut){lastSection=clock;cut('line-follow','section');cruiseLeft=3;return shot;}
   if(reason==='section'&&m.section)return shot;
   cruiseLeft-=step;
   if(reason!=='cruise'&&canCut||reason==='cruise'&&cruiseLeft<=0){
    const [next,length]=B.cruise[cruise++%B.cruise.length];
    // (Back from a close shot onto the main wide, never straight back to the same view.)
    cut(next===shot&&reason==='cruise'?B.cruise[cruise++%B.cruise.length][0]:next,'cruise');cruiseLeft=length;
   }
   return shot;
  },
 };
}
export type BroadcastDirector=ReturnType<typeof createBroadcastDirector>;
