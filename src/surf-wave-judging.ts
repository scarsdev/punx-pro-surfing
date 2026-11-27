import type {TrickScore} from './surf-scoring';
import {AIR_TRICKS,isExtensionAir} from './surf-air-tricks';

export type JudgeCards=readonly [number,number,number,number,number];
/** Each 0–1, describing the moves that earned the score. commitment: risk and critical position; difficulty: the best
 * move's degree of difficulty; variety: the range of kinds of move; combination: majors linked back to back;
 * speedPowerFlow: the ride's speed, rail and control; execution: how many of the counted majors were done perfectly. */
export interface JudgeCriteria {commitment:number;difficulty:number;variety:number;combination:number;speedPowerFlow:number;execution?:number}
export type Execution='perfect'|'clean'|'sloppy';
export type ManeuverFamily='rail'|'lip'|'air'|'barrel';
/** One judged move: its grade is what it is worth on its own on the 0–10 scale. */
export interface JudgedMove {id:number;name:string;maneuver:ManeuverClass;family:ManeuverFamily;grade:number;execution:Execution;counted:boolean}
export interface JudgedWave {cards:JudgeCards;dropped:readonly [number,number];score:number;criteria?:JudgeCriteria;
 /** Every performed move in ride order, graded; `counted` marks the ones that made the score. */moves?:readonly JudgedMove[];
 /** Bailed moves, Lames and the wipeout: each one lowers the most the wave can score. */errors?:number
 /** What the wave's stacked bonuses added to its mark (stack-bonus.ts stackMarkLift), when they added anything. */stack?:number}
const unit=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
const round=(n:number,places=2)=>Math.round(n*10**places)/10**places;
/** Drop exactly one high and one low, including when several judges tie. */
export function averageJudgeCards(cards:JudgeCards):JudgedWave{
 if(cards.length!==5||cards.some(n=>!Number.isFinite(n)||n<0||n>10))throw new Error('Five judge scores from 0 to 10 are required');
 const order=cards.map((score,index)=>({score,index})).sort((a,b)=>a.score-b.score||a.index-b.index);
 const score=Math.round((order[1].score+order[2].score+order[3].score)/3*100)/100;
 return {cards:[...cards],dropped:[order[0].index,order[4].index],score};
}

/** What each kind of move can be worth on its own (WSL scale: 0–2 poor, 2–4 fair, 4–6 average, 6–8 good, 8–10 excellent).
 * Execution sets where a move lands between its floor and its ceiling. No single move reaches 9 (the hardest, done
 * perfectly on a big wave, top out near 8.5–9): 8+ waves need support, 9+ several elite moves (user, Oct 2026: "knock
 * them back a point or two").
 * Special airs and barrels are graded by their own rules (specialAirBand, barrelGrade). */
export const MANEUVER_BANDS={
 'bottom-turn':{family:'rail',floor:.1,ceiling:.6,label:'Bottom turn'},
 'face-carve':{family:'rail',floor:.1,ceiling:.7,label:'Carve'},
 'top-carve':{family:'rail',floor:.2,ceiling:1.1,label:'Top turn'},
 'grab-rail':{family:'rail',floor:.3,ceiling:1.5,label:'Grab-rail turn'},
 'speed-carve':{family:'rail',floor:.6,ceiling:2.1,label:'Speed carve'},
 'power-carve':{family:'rail',floor:.9,ceiling:2.8,label:'Power carve'},
 cutback:{family:'rail',floor:1.5,ceiling:4.2,label:'Cutback'},
 roundhouse:{family:'rail',floor:1.8,ceiling:4.6,label:'Roundhouse'},
 // The chord's face and tube tricks (surf-face-trick.ts): style flourishes the judges count as support only, never a
 // major (graded on the rail family so a tube trick never reads as a barrel of its own).
 'face-trick':{family:'rail',floor:.3,ceiling:1.8,label:'Face trick'},
 'tube-trick':{family:'rail',floor:.4,ceiling:2,label:'Tube trick'},
 // The □ + △ turn moves (surf-arc-moves.ts) and the Chop Hop.
 gouge:{family:'rail',floor:1.2,ceiling:3.6,label:'Gouge'},
 'revert-cutback':{family:'rail',floor:2,ceiling:5,label:'Revert cutback'},
 rebound:{family:'lip',floor:1.9,ceiling:4.8,label:'Rebound'},
 'tail-chuck':{family:'lip',floor:2,ceiling:4.9,label:'Tail chuck'},
 'layback-slide':{family:'lip',floor:2.6,ceiling:5.6,label:'Layback slide'},
 'chop-hop':{family:'air',floor:.5,ceiling:2,label:'Chop hop'},
 floater:{family:'lip',floor:.8,ceiling:3,label:'Floater'},
 // The closeout turn (surf-closeout-turn.ts): a hit off a section's lip as it closes out, landed in front of it: the
 // critical section, more risk than an open-face re-entry.
 'closeout-turn':{family:'lip',floor:2.3,ceiling:5.4,label:'Closeout turn'},
 snap:{family:'lip',floor:1.8,ceiling:4.7,label:'Snap'},
 're-entry':{family:'lip',floor:2.1,ceiling:5.1,label:'Re-entry'},
 'tail-flair':{family:'lip',floor:1.9,ceiling:5,label:'Tail slide'},
 'tail-release':{family:'lip',floor:2.6,ceiling:5.6,label:'Fins-out release'},
 'tail-blast':{family:'lip',floor:2.8,ceiling:5.8,label:'Tail blast'},
 'carving-360':{family:'lip',floor:3.5,ceiling:6.4,label:'Carving 360'},
 'straight-air':{family:'air',floor:1,ceiling:3.4,label:'Straight air'},
 'grab-air':{family:'air',floor:1.5,ceiling:4.2,label:'Grab air'},
 'air-180':{family:'air',floor:2.4,ceiling:5.4,label:'180 air'},
 'air-reverse':{family:'air',floor:3.1,ceiling:6.4,label:'Air reverse'},
 'air-360':{family:'air',floor:3.4,ceiling:6.8,label:'360 air'},
 'air-540':{family:'air',floor:4.3,ceiling:7.6,label:'540+ air'},
 'special-air':{family:'air',floor:2.8,ceiling:6.2,label:'Special air'},
 barrel:{family:'barrel',floor:0,ceiling:8.6,label:'Barrel'},
} as const satisfies Record<string,{family:ManeuverFamily;floor:number;ceiling:number;label:string}>;
export type ManeuverClass=keyof typeof MANEUVER_BANDS;
/** Where a move lands in its band: a perfect move nears the ceiling, a sloppy one stays near the floor. */
export const EXECUTION_RANGE:Record<Execution,readonly [base:number,span:number]>={perfect:[.78,.22],clean:[.5,.28],sloppy:[.18,.3]};
/** Counted majors' execution: all perfect lets a wave reach 10; anything less caps it (judgeSurfWave). */
export const EXECUTION_VALUE:Record<Execution,number>={perfect:1,clean:.55,sloppy:.15};
/** The best move counts in full; each further counted move fills part of what is left to 10 (judgeSurfWave), by how
 * close it comes to the best any one move can be (TOP_GRADE): a wave of several top moves, all perfect, can reach 10. */
export const SUPPORT_WEIGHTS=[.4,.22,.11,.05,.03] as const;
export const TOP_GRADE=MANEUVER_BANDS.barrel.ceiling;
/** A move of grade 2.4+ is a major: the ones whose execution, linking and errors the judges weigh. */
export const MAJOR_GRADE=2.4;
export const JUDGING={
 /** Support from another move of the same kind / the same family: repeats show no range. */sameManeuver:.2,sameFamily:.55,
 /** Support from a major done straight after another (within linkGap seconds): combination. */link:1.2,linkGap:2.5,
 /** The most a wave can score: capFloor + capRange × (execution of counted majors)², less capPerError a mistake. */capFloor:6.9,capRange:3.1,capPerError:.6,
 /** Each mistake also comes straight off the wave. */errorDeduction:.25,
 /** Speed, power and flow scale the wave between these. */flowLow:.92,flowHigh:1.05,
 /** The whole scale is hard at the bottom and middle (the user, Nov 27 2026: "the judging is too generous still you
  * shouldnt get a 5 for two average airs and two re-entries"): the wave's mark is 10 × (mark / 10) ^ strict, so a 5
  * becomes a 3.0 and a 7 a 5.4 while a 9 stays an 8.3 and a 10 a 10. */strict:1.75,
 /** A barrel's tube rhythm (tube-rhythm.ts) hit on the beat lifts its grade by up to `lift` (accuracy², in full from
  * `full` prompts judged, none under `min`), past the barrel's band ceiling by as much: a long tube held on the beat
  * is worth more than one ridden hands-free. */
 rhythm:{lift:.9,full:20,min:4},
} as const;

const TIMING:Record<string,Execution|undefined>={perfect:'perfect',good:'clean',clean:'clean',sloppy:'sloppy',spun:'sloppy'};
const worse=(a:Execution,b?:Execution):Execution=>!b?a:EXECUTION_VALUE[a]<=EXECUTION_VALUE[b]?a:b;
/** Bigger waves are more critical: the same move is worth more on a 6 m set than on a 2 m one. */
export function waveSizeFactor(height?:number){
 if(height===undefined||!Number.isFinite(height))return 1;
 return height<=4?Math.max(.82,.76+.06*height):Math.min(1.06,1+.03*(height-4));
}
/** The move's class, from the scorer (TrickScore.maneuver) or, for older cards, from what it records. */
export function maneuverClass(m:TrickScore):ManeuverClass{
 if(m.maneuver)return m.maneuver;
 if(m.kind==='barrel')return 'barrel';
 if(m.kind==='air'){
  if(m.moves?.some(x=>x.kind==='special'))return 'special-air';
  if(m.rotation>=540)return 'air-540';
  if(/air reverse/i.test(m.name))return 'air-reverse';
  return m.rotation>=360?'air-360':m.rotation>=180?'air-180':m.moves?.length||(m.held??0)>0?'grab-air':'straight-air';
 }
 const n=m.name.toLowerCase();
 return n.includes('closeout')?'closeout-turn':n.includes('360')?'carving-360':n.includes('blast')&&n.includes('fin')||n.includes('release')?'tail-release':n.includes('blast')?'tail-blast':n.includes('re-entry')?'re-entry':n.includes('snap')?'snap':n.includes('floater')?'floater':n.includes('tail')?'tail-flair':n.includes('roundhouse')?'roundhouse':n.includes('speed carve')?'speed-carve':n.includes('cutback')?'cutback':n.includes('power')?'power-carve':n.includes('grab')?'grab-rail':n.includes('bottom')?'bottom-turn':n.includes('top')?'top-carve':'face-carve';
}
/** Perfect, clean or sloppy: the hold gauge's or air trick's timing where the move has one, else its landing, barrel exit,
 * commitment at the lip or carve quality. */
export function executionOf(m:TrickScore,cls=maneuverClass(m)):Execution{
 if(m.execution)return m.execution;
 const family=MANEUVER_BANDS[cls].family,timed=typeof m.timing==='string'?TIMING[m.timing]:undefined;
 if(family==='barrel'){const exit=unit(m.basis?.fullness??m.quality);return exit>=.8?'perfect':exit>=.5?'clean':'sloppy';}
 if(family==='air'){const angle=m.landingAngle??90;return worse(angle<12?'perfect':angle<28?'clean':'sloppy',timed);}
 if(timed)return timed;
 if(family==='lip'){const c=m.factors?.commitment??1;return c>=1.32?'perfect':c>=1.08?'clean':'sloppy';}
 return m.quality>=.88?'perfect':m.quality>=.65?'clean':'sloppy';
}
const commitment=(m:TrickScore)=>unit((m.factors?.commitment??1)-.5);
function specialAirBand(m:TrickScore){
 const specials=(m.moves??[]).filter((x):x is Extract<typeof x,{kind:'special'}>=>x.kind==='special');
 const grabs=(m.moves??[]).length-specials.length;
 let ceiling=0;
 for(const s of specials){
  const points=AIR_TRICKS[s.id].points;
  const own=isExtensionAir(s.id)?4.8+1*unit((points-900)/250):6.2+1.5*unit((points-750)/550)+.3*(s.turns-1);
  ceiling=Math.max(ceiling,own);
 }
 ceiling+=.25*Math.max(0,specials.length-1)+.15*grabs+.2*Math.floor(Math.max(0,m.rotation)/180);
 ceiling=Math.min(8.6,ceiling||MANEUVER_BANDS['special-air'].ceiling);
 return {floor:ceiling-3.4,ceiling};
}
function airBand(m:TrickScore,cls:ManeuverClass){
 if(cls==='special-air')return specialAirBand(m);
 const band=MANEUVER_BANDS[cls];
 // 720s and beyond: each extra half turn past 540 lifts the ceiling.
 const extra=cls==='air-540'?.4*Math.max(0,Math.floor(m.rotation/180)-3):0;
 return {floor:band.floor+extra,ceiling:Math.min(8.4,band.ceiling+extra)};
}
/** A barrel's worth grows with time in the tube, more the deeper it was ridden; a clean exit, time spent near the limit
 * and a backdoor entry add to it; getting covered at all counts for a second. Clean 3 s mid-depth ≈ 3.5 (about a clean
 * cutback), perfect 5 s deep ≈ 5.9, perfect 8 s very deep ≈ 7.7. */
function barrelGrade(m:TrickScore,ex:Execution){
 const depth=unit(m.depth??0),effective=1+Math.max(0,m.duration)*(.58+.78*depth);
 const base=MANEUVER_BANDS.barrel.ceiling*(1-Math.exp(-effective/6.5));
 const r=JUDGING.rhythm,beat=m.rhythm&&m.rhythm.judged>=r.min?r.lift*unit(m.rhythm.accuracy)**2*unit((m.rhythm.judged-r.min+1)/(r.full-r.min+1)):0;
 return Math.min(MANEUVER_BANDS.barrel.ceiling,base*(ex==='perfect'?1:ex==='clean'?.9:.78)+Math.min(.6,(m.riskSeconds??0)*.12)+(m.backdoor?.5:0))+beat;
}
/** One move's grade on the 0–10 scale: its kind's band, execution, commitment and the wave's size. */
export function gradeManeuver(m:TrickScore){
 const maneuver=maneuverClass(m),family=MANEUVER_BANDS[maneuver].family,execution=executionOf(m,maneuver);
 let grade:number,ceiling:number;
 if(family==='barrel'){grade=barrelGrade(m,execution);ceiling=grade;}
 else{
  const band=family==='air'?airBand(m,maneuver):MANEUVER_BANDS[maneuver];
  const q=family==='air'?.4*unit(m.basis?.fullness??m.quality)+.35*unit((m.airHeight??0)/5)+.25*commitment(m)
   :family==='lip'?.4*unit(m.quality)+.6*commitment(m):.5*unit(m.quality)+.5*commitment(m);
  const [base,span]=EXECUTION_RANGE[execution];
  grade=band.floor+(band.ceiling-band.floor)*(base+span*unit(q));ceiling=band.ceiling;
 }
 const size=waveSizeFactor(m.waveHeight);
 const risk=family==='barrel'?unit(m.depth??0):family==='air'?.5*commitment(m)+.5*unit((m.airHeight??0)/5):commitment(m);
 return {maneuver,family,execution,grade:Math.min(10,grade*size),ceiling:Math.min(10,ceiling*size),risk};
}
const performed=(m:TrickScore)=>(m.status==='banked'||!!m.flowLost)&&!m.lame;
/** The moves happened back to back: the later one started within linkGap seconds of the earlier one finishing. */
function linked(a:TrickScore,b:TrickScore){
 if(a.at===undefined||b.at===undefined)return false;
 const [first,second]=a.at<=b.at?[a,b]:[b,a];
 return second.at!-Math.max(0,second.duration)-first.at!<=JUDGING.linkGap;
}

/** The wave, judged the way WSL judges do: the best move counts in full and each further move adds only part of what is
 * left to 10, and only as much as it shows something new (a second carve of the same kind adds next to nothing). Majors
 * done back to back, a fast powerful ride and a bigger wave add to it. The most the wave can score falls with every
 * counted major short of perfect and with every bail, Lame or wipeout: a 10 needs every major perfect and no errors.
 * Arcade points, combo multipliers and bonuses never buy judge marks, but for one: the stacked bonus (stack-bonus.ts,
 * the user, Nov 13 2026: "Count it in marks"), excellent things linked in one move or a string, whose `stackLift` is
 * added on top of all that, never past 10. The five cards agree: deterministic judging. */
export function judgeSurfWave(moves:readonly TrickScore[],stackLift=0):JudgedWave{
 const done=moves.filter(performed);
 if(!done.length)return averageJudgeCards([0,0,0,0,0]);
 const errors=moves.filter(m=>m.status==='bailed'&&!m.flowLost).length;
 const graded=done.map(move=>({move,...gradeManeuver(move),counted:false}));
 const pool=[...graded].sort((a,b)=>b.grade-a.grade);
 const top=pool.shift()!;top.counted=true;
 const counted=[top];let support=0;
 for(const weight of SUPPORT_WEIGHTS){
  let best=0,pick=-1;
  pool.forEach((c,i)=>{
   const novelty=counted.some(x=>x.maneuver===c.maneuver)?JUDGING.sameManeuver:counted.some(x=>x.family===c.family)?JUDGING.sameFamily:1;
   const link=c.grade>=MAJOR_GRADE&&counted.some(x=>x.grade>=MAJOR_GRADE&&linked(x.move,c.move))?JUDGING.link:1;
   const value=weight*novelty*link*Math.min(1,c.grade/TOP_GRADE)**2;
   if(value>best){best=value;pick=i;}
  });
  if(pick<0)break;
  const [chosen]=pool.splice(pick,1);chosen.counted=true;counted.push(chosen);support+=best;
 }
 const raw=top.grade+(10-top.grade)*Math.min(1,support);
 // The ride's flow is the running average when its last move banked.
 const flowFactor=[...done].reverse().find(m=>m.factors?.tracked)?.factors?.speedPowerFlow;
 const flow=flowFactor===undefined?.5:unit((flowFactor-.8)/.5);
 const majors=counted.filter(c=>c.grade>=MAJOR_GRADE);
 const execution=majors.length?majors.reduce((sum,c)=>sum+EXECUTION_VALUE[c.execution],0)/majors.length:1;
 const cap=JUDGING.capFloor+JUDGING.capRange*execution**2-JUDGING.capPerError*errors;
 const judged=round(10*(Math.max(0,Math.min(10,cap,raw*(JUDGING.flowLow+(JUDGING.flowHigh-JUDGING.flowLow)*flow)-JUDGING.errorDeduction*errors))/10)**JUDGING.strict);
 const mark=round(Math.min(10,judged+Math.max(0,Number.isFinite(stackLift)?stackLift:0))),stack=round(mark-judged);
 const families=new Set(counted.filter(c=>c.grade>=1.5).map(c=>c.family)).size;
 const links=majors.filter((c,i)=>i>0&&majors.some((x,j)=>j!==i&&linked(x.move,c.move))).length;
 const order=(a:typeof graded[number],b:typeof graded[number])=>(a.move.at??a.move.id)-(b.move.at??b.move.id)||a.move.id-b.move.id;
 return {...averageJudgeCards([mark,mark,mark,mark,mark]),errors,...stack>0?{stack}:{},
  criteria:{commitment:unit(counted.reduce((sum,c)=>sum+c.risk,0)/counted.length),difficulty:unit(top.ceiling/10),variety:unit((families-1)/3),
   combination:majors.length>1?unit(links/(majors.length-1)):0,speedPowerFlow:flow,execution:unit(execution)},
  moves:[...graded].sort(order).map(c=>({id:c.move.id,name:c.move.name,maneuver:c.maneuver,family:c.family,grade:round(c.grade,1),execution:c.execution,counted:c.counted}))};
}

export function validJudgeCriteria(raw:unknown):raw is JudgeCriteria {const c=raw as JudgeCriteria;return !!c&&[c.commitment,c.difficulty,c.variety,c.combination,c.speedPowerFlow].every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&(c.execution===undefined||Number.isFinite(c.execution)&&c.execution>=0&&c.execution<=1);}
