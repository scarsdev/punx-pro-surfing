/** Independently authored from KS_BUTTON_COMPARISON_STUDY.md's visible phases.
 * Board-local targets, not recovered mocap. Physics never consumes this state. */
export type TurnKind='normal'|'power'|'grab';
type Point=[number,number,number];
export interface ReferenceTurnPose {
 kind:TurnKind;phase:number;weight:number;pelvis:Point;fold:number;twist:number;hands:[Point,Point];handFrame?:'anatomical';
}
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:0));
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
export const TURN_DURATION=1.6;
// Phase, pelvis height, forward fold, thoracic twist, front/rear arm heights.
const keys={
 normal:[[0,.60,.40,0,-.30,-.27],[.20,.40,.72,.14,-.39,-.12],[.40,.55,.36,.32,-.29,.08],[.64,.39,.78,.16,-.42,-.10],[.84,.48,.58,.06,-.33,-.23],[1,.60,.40,0,-.30,-.27]],
 power:[[0,.60,.40,0,-.30,-.27],[.18,.38,.74,.22,-.35,-.08],[.40,.51,.25,.62,-.10,.27],[.62,.37,.80,.36,-.41,-.04],[.83,.46,.58,.14,-.34,-.18],[1,.60,.40,0,-.30,-.27]],
 grab:[[0,.60,.40,0,-.30,-.27],[.20,.40,.72,.18,-.40,-.06],[.40,.37,.86,.38,-.44,.09],[.66,.36,.90,.24,-.44,-.02],[.85,.46,.58,.08,-.35,-.17],[1,.60,.40,0,-.30,-.27]],
} satisfies Record<TurnKind,number[][]>;
export function sampleReferenceTurn(kind:TurnKind,time:number,side=1):ReferenceTurnPose {
 const phase=clamp(time/TURN_DURATION),frames=keys[kind];
 let i=1;while(i<frames.length-1&&phase>frames[i][0])i++;
 const a=frames[i-1],b=frames[i],w=smooth((phase-a[0])/(b[0]-a[0]));
 const v=(j:number)=>a[j]+(b[j]-a[j])*w;
 const signed=clamp(side,-1,1),intensity=Math.sin(Math.PI*phase);
 const front:Point=[.17,v(4),.24],rear:Point=[-.32,v(5),-.06];
 const heel=smooth((signed+1)/2);
 const mix=(p:Point,q:Point):Point=>p.map((n,j)=>n+(q[j]-n)*heel) as Point;
 return {kind,phase,weight:smooth(phase/.16)*(1-smooth((phase-.83)/.17)),
  pelvis:[-.26-.035*intensity,v(1),-.10-signed*.13*intensity],fold:v(2),twist:signed*v(3),
  hands:[mix(front,[-rear[0],rear[1],rear[2]]),mix(rear,[-front[0],front[1],front[2]])]};
}
export interface ReferenceTurnState {kind:TurnKind;time:number;side:number;active:boolean;powerHeld:boolean;grabHeld:boolean;committed:boolean;upper:boolean;lastRail:number;from?:ReferenceTurnPose;}
export function createReferenceTurn():ReferenceTurnState {return {kind:'normal',time:0,side:1,active:false,powerHeld:false,grabHeld:false,committed:false,upper:false,lastRail:0};}
/** Rising buttons initiate a motion; held buttons select subsequent new turns.
 * No repeating idle timer. Grab contact remains owned by latched-rail IK. */
export function stepReferenceTurn(s:ReferenceTurnState,input:{rail:number;power:number;grab:number;u:number;speed:number},dt:number){
 if(!Number.isFinite(dt)||dt<=0)return;
 const rail=clamp(input.rail,-1,1),power=input.power>.5,grab=input.grab>.5;
 const committed=Math.abs(rail)>.25,upper=input.u>.21;
 const changed=committed&&(!s.committed||rail*s.lastRail<0||upper&&!s.upper);
 const button=power&&!s.powerHeld||grab&&!s.grabHeld;
 if(input.speed>1&&(button||changed)){
  s.from=referenceTurnPose(s);
  s.kind=grab?'grab':power?'power':'normal';s.time=0;s.side=committed?Math.sign(rail):s.side;s.active=true;
 }
 s.powerHeld=power;s.grabHeld=grab;s.committed=committed;s.upper=upper;if(committed)s.lastRail=rail;
 if(s.active){s.time=Math.min(TURN_DURATION,s.time+dt);if(s.time>=TURN_DURATION){s.active=false;s.from=undefined;}}
}
export function referenceTurnPose(s:ReferenceTurnState):ReferenceTurnPose|undefined {
 if(!s.active)return undefined;
 const pose=sampleReferenceTurn(s.kind,s.time,s.side),from=s.from;
 if(!from||s.time>=.22)return pose;
 const w=smooth(s.time/.22),mix=(a:number,b:number)=>a+(b-a)*w;
 const point=(a:Point,b:Point)=>a.map((n,i)=>mix(n,b[i])) as Point;
 return {...pose,weight:mix(from.weight,pose.weight),pelvis:point(from.pelvis,pose.pelvis),fold:mix(from.fold,pose.fold),twist:mix(from.twist,pose.twist),hands:[point(from.hands[0],pose.hands[0]),point(from.hands[1],pose.hands[1])]};
}
