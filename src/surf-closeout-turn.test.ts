import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {breakDistance,peelPosition,ridingDefaults,waveLifecycle,waveLineSections,type WaveSettings} from './wave';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {setRidePace} from './ride-pace';
import {CLOSEOUT_CLIP,CLOSEOUT_TURN,CLOSEOUT_WIPEOUT,closeoutCarry,closeoutClip,closeoutTiming,closeoutTurnEligible} from './surf-closeout-turn';
import {floaterLanding,lipReach} from './surf-floater';
import {shoalExtent,type LineSection} from './line-sections';
import {scoreTailFlair} from './surf-scoring';
import {MANEUVER_BANDS,maneuverClass} from './surf-wave-judging';

const dt=1/60;
const ride=(id:BreakId):WaveSettings=>({...ridingDefaults,height:3,profile:createBreakProfile(id,1)});
/** The first waves (from 1 up) that break on a section down the line (of a kind). */
function sectionWaves(s:WaveSettings,n:number,kind?:LineSection['kind']){
 const out:{v:number;o:LineSection}[]=[];
 for(let v=1;v<400&&out.length<n;v++){setBreakVariant(s.profile!,v);const o=waveLineSections(s).find(q=>!kind||q.kind===kind);if(o)out.push({v,o});}
 return out;
}
/** Game time when the lip `ahead` m down the line of a section's peak has pitched `d` m past its breaking front. */
function pitchedAt(s:WaveSettings,o:LineSection,d:number,ahead=4){
 let pt=o.onset-6;while(pt<o.onset+8&&breakDistance(o.peak+ahead,pt,s)<d)pt+=.01;
 return pt+40/(s.waveSpeed/3.6)+29/s.speed;
}
const climber=(s:WaveSettings,x:number,t:number,backside=false)=>Object.assign(startDynamicRide(t,s),{x,u:.25,heading:1.15,course:1.15,speed:12,velocityAlong:12*Math.cos(1.15),velocityAcross:12*Math.sin(1.15),backside});
type Run={started:boolean;timing?:string;landed:boolean;reason:string;landing?:{out:number;reach:number;verdict:string};exitSpeed:number;after:number;pastEnd:number;fall?:{h:number;t:number};outRates:number[]};
/** Climbing at the section with Square pressed as its lip there has pitched `d` m; once landed, steered on down the line. */
function hit(s:WaveSettings,o:LineSection,d:number,ahead=4):Run{
 const t0=pitchedAt(s,o,d,ahead),m:DynamicRide=climber(s,o.peak+ahead,t0),[,end]=shoalExtent(o.shoal);
 const r:Run={started:false,landed:false,reason:'',exitSpeed:0,after:0,pastEnd:0,outRates:[]};let landedAt=-1;
 for(let n=0;n<60*8&&!m.reason;n++){
  const time=t0+m.age,f=m.tailFlair,before=f.phase,out0=f.out??0;
  m.square=n<8;m.squareBuffer=n<8?.3:0;
  const own=f.mode==='closeout'&&f.phase!=='landed';
  stepDynamicRide(m,own?0:Math.max(-1,Math.min(1,(.1-m.heading)*2)),dt,time,s,0,0,0,0,0,undefined,{stall:0,drive:0,armDrag:0});
  if(f.mode!=='closeout')continue;
  if(!r.started){r.started=true;r.timing=f.timing;}
  if(f.phase==='slide'&&before==='slide')r.outRates.push(((f.out??0)-out0)/dt);
  if(f.phase==='slide')r.fall={h:(f.extra??0)-(f.fallY??0),t:(r.fall?.t??0)+dt};
  if(before==='slide'&&f.phase==='reentry')r.landing={out:f.out??0,reach:lipReach(m.x,time,s),verdict:floaterLanding(m.x,f.out??0,time,s)};
  if(f.phase==='landed'&&landedAt<0){landedAt=m.age;r.landed=true;r.exitSpeed=m.speed;}
  if(landedAt>=0&&(r.after=m.age-landedAt)>4)break;
 }
 r.reason=m.reason;r.pastEnd=m.x-end;
 return r;
}
type Race={move?:string;climb:number;timing?:string;landed:boolean;reason:string};
/** Racing a section down the line mid-face, not climbing (a rider holding his line, as the player does), with `button`
 * pressed (a tap; Triangle held until he is on the section, then .4 s along it) once he is `pressAt` m from its peak; steered on along the line after. */
function race(s:WaveSettings,o:LineSection,button:'square'|'triangle'|'none',pressAt:number):Race{
 let t0=0;while(waveLifecycle(t0,s).peelTime<o.onset-2.5)t0+=.01;
 // (On the open face ahead of the curl: a backdoor section pitches just ahead of it, line-sections.ts LINE_SECTIONS.join,
 // and 20 m short of its ledge he'd be back in the curl's own tube.)
 const [a]=shoalExtent(o.shoal),m:DynamicRide=Object.assign(startDynamicRide(t0,s),{x:Math.max(a-20,peelPosition(waveLifecycle(t0,s).peelTime,s)+3),u:.17,heading:.05,course:.05,speed:12,velocityAlong:12,velocityAcross:0});
 const r:Race={climb:0,landed:false,reason:''};let pressed=-1;
 for(let n=0;n<60*7&&!m.reason;n++){
  const f=m.tailFlair,own=f.phase!=='idle'&&f.phase!=='landed';
  if(pressed<0&&button!=='none'&&m.x-o.peak>=pressAt)pressed=n;
  const down=pressed>=0&&(button==='triangle'?f.mode==='floater'&&f.phase!=='idle'?f.slideTime<.4:n-pressed<120:n-pressed<8);
  m.square=button==='square'&&down;m.squareBuffer=button==='square'&&n===pressed?.5:Math.max(0,(m.squareBuffer??0)-dt);m.triangle=button==='triangle'&&down;
  const hd=Math.max(-.5,Math.min(.5,(.17-m.u)*8));
  stepDynamicRide(m,own?0:Math.max(-1,Math.min(1,(hd-m.heading)*2)),dt,t0+m.age,s,0,0,0,0,0,undefined,{stall:0,drive:0,armDrag:0});
  if(f.phase!=='idle'&&!r.move){r.move=f.mode;r.climb=f.climbFor??0;}
  if(f.phase==='landed'){r.landed=true;r.timing=f.timing;break;}
 }
 r.reason=m.reason;
 return r;
}
setRidePace('tight');
const races:{id:BreakId;button:string;pressAt:number;r:Race}[]=[];
try{
 for(const id of ['jbay','snapper'] as BreakId[]){
  const s=ride(id);
  for(const {v,o} of sectionWaves(s,2,'backdoor')){setBreakVariant(s.profile!,v);for(const button of ['square','triangle','none'] as const)for(const pressAt of [-12,2,12])races.push({id,button,pressAt,r:race(s,o,button,pressAt)});}
  setBreakVariant(s.profile!,0);
 }
}finally{setRidePace('classic');}
setRidePace('tight');
const runs:{id:BreakId;d:number;r:Run}[]=[];
try{
 for(const id of ['jbay','snapper','skeleton-bay','lowers','g-land'] as BreakId[]){
  const s=ride(id);
  for(const {v,o} of sectionWaves(s,2)){setBreakVariant(s.profile!,v);for(const d of [-9,-6,-4,-2,2])runs.push({id,d,r:hit(s,o,d)});}
  setBreakVariant(s.profile!,0);
 }
}finally{setRidePace('classic');}

test('Square at a section\'s lip as it pitches is the closeout turn: frontside, at a section, not before its lip starts or once it has landed',()=>{
 setRidePace('tight');
 try{
  const s=ride('jbay'),[{v,o}]=sectionWaves(s,1);setBreakVariant(s.profile!,v);
  const x=o.peak+4,at=(d:number)=>pitchedAt(s,o,d);
  assert.ok(closeoutTurnEligible(climber(s,x,at(-5)),at(-5),s),'the apex newly pitched');
  assert.ok(!closeoutTurnEligible(climber(s,x,at(-5),true),at(-5),s),'frontside only for now');
  assert.ok(!closeoutTurnEligible(climber(s,x-80,at(-5)),at(-5),s),'not on a face the curl breaks, far up the line');
  assert.ok(!closeoutTurnEligible(climber(s,x,at(CLOSEOUT_TURN.early-3)),at(CLOSEOUT_TURN.early-3),s),'not before its lip has started');
  assert.ok(!closeoutTurnEligible(climber(s,x,at(CLOSEOUT_TURN.late+1.5)),at(CLOSEOUT_TURN.late+1.5),s),'not once it has come down');
  setBreakVariant(s.profile!,0);
 }finally{setRidePace('classic');}
 assert.ok(runs.filter(x=>x.r.started).length>=runs.length*.9,'Square at the section starts it');
});

test('at a section closing out the button picks the move, wherever on the face: Square the closeout turn (carving up to the lip first), Triangle the floater, neither nothing',()=>{
 assert.equal(races.length,36);
 for(const {id,button,pressAt,r} of races){
  const at=`${id} ${button} at ${pressAt} m`;
  if(button==='none'){assert.equal(r.move,undefined,at);continue;}
  assert.equal(r.move,button==='square'?'closeout':'floater',at);
  if(button==='square'){assert.ok(r.landed&&!r.reason,`${at}: made (${r.reason})`);assert.ok(r.climb>.1,`${at}: carved up to the lip from mid-face`);}
 }
 // (A floater held along the lip can still have it land on him, as its rules have it: most are made.)
 const floaters=races.filter(q=>q.button==='triangle');
 assert.ok(floaters.filter(q=>q.r.landed&&!q.r.reason).length>=floaters.length*.75,'the floaters mostly made');
 // (Pressed 12 m before the section's peak, before its lip pitches where he is: the press waits for it.)
 assert.ok(races.filter(q=>q.button==='square'&&q.pressAt===-12).every(q=>q.r.timing==='perfect'||q.r.timing==='good'),'an early press waits for the lip, then hits it as it pitches');
});

test('the hit is timed by the lip: the apex newly formed is perfect, either side good, very early or late sloppy; the lip throws him out with it only when hit as it pitches',()=>{
 assert.equal(closeoutTiming(-5),'perfect');
 assert.equal(closeoutTiming(-9),'good');
 assert.equal(closeoutTiming(0),'good');
 assert.equal(closeoutTiming(-12),'sloppy');
 assert.equal(closeoutTiming(2),'sloppy');
 assert.equal(closeoutCarry(-5),1,'as it pitches');
 assert.ok(closeoutCarry(CLOSEOUT_TURN.early)<.05&&closeoutCarry(CLOSEOUT_TURN.late)<.05,'none before it throws or once it is falling');
 for(const {r,d} of runs)if(r.started&&(d===-6||d===-4))assert.equal(r.timing,'perfect','graded on the lip at the press');
});

test('timed as it pitches, he lands out in front of the lip, clear of its explosion, and rides on past the section',()=>{
 const timed=runs.filter(x=>x.r.started&&x.d>=-7.5&&x.d<=-2.5);
 assert.ok(timed.length>=10);
 for(const {id,d,r} of timed){
  assert.equal(r.reason,'',`${id} at ${d}: ${r.reason}`);
  assert.ok(r.landing&&r.landing.verdict==='clear'&&r.landing.out>r.landing.reach,`${id} at ${d}: lands beach side of the lip`);
  assert.ok(r.exitSpeed>=CLOSEOUT_TURN.minExit,'keeps his speed');
  assert.ok(r.after>4&&r.pastEnd>0,`${id} at ${d}: rides on past the section (${r.pastEnd.toFixed(0)} m)`);
 }
});

test('off the lip he falls as heavily as the floater: quicker than a plain fall from rest',()=>{
 // (Hit late, the lip barely throws him: he can ride its outer face down as it falls.)
 const tall=runs.filter(x=>x.r.started&&!x.r.reason&&x.r.fall&&x.r.fall.h>2&&x.r.timing!=='sloppy');
 assert.ok(tall.length>=5,`${tall.length} off a tall lip`);
 for(const {id,d,r} of tall)assert.ok(r.fall!.t<.9*Math.sqrt(2*r.fall!.h/9.81),`${id} at ${d}: ${r.fall!.h.toFixed(1)} m in ${r.fall!.t.toFixed(2)} s`);
});

test('off the apex he goes out toward the beach at one speed all the way down, never pulled out first',()=>{
 // (User, 4 Nov 2026: "the game pulls the surfer fwd like a magnet 1m-1.5m and then ... pushed the surfer down".)
 const timed=runs.filter(x=>x.r.started&&x.r.outRates.length>5&&x.d>=-7.5&&x.d<=-2.5);
 assert.ok(timed.length>=10);
 for(const {id,d,r} of timed){
  const lo=Math.min(...r.outRates),hi=Math.max(...r.outRates);
  assert.ok(hi-lo<.05,`${id} at ${d}: out toward the beach at ${lo.toFixed(1)}-${hi.toFixed(1)} m/s`);
  assert.ok(lo>=CLOSEOUT_TURN.outMin-1e-9,'at least his own projection');
 }
});

test('hit late, with the lip already coming down, it can catch him: still up on it, under it or in its explosion',()=>{
 const late=runs.filter(x=>x.r.started&&x.d>=2);
 assert.ok(late.length>=4);
 assert.ok(late.some(x=>Object.values(CLOSEOUT_WIPEOUT).includes(x.r.reason)),'a late hit is a risk');
 const perfect=runs.filter(x=>x.r.started&&x.r.timing==='perfect');
 assert.ok(perfect.every(x=>!x.r.reason),'a perfect one is not');
});

test('scored as a closeout turn, a major lip move, graded on its timing; the clip runs hit, projection, landing in order',()=>{
 const card=scoreTailFlair({phase:'landed',mode:'closeout',timing:'perfect',lipAt:-5,backside:false,time:0,slideTime:.8} as never);
 assert.equal(card.name,'Frontside closeout turn');
 assert.equal(card.maneuver,'closeout-turn');
 assert.equal(maneuverClass({...card,maneuver:undefined}),'closeout-turn','by name too');
 assert.equal(card.timing,'perfect');
 const band=MANEUVER_BANDS['closeout-turn'];
 assert.equal(band.family,'lip');
 assert.ok(band.ceiling>MANEUVER_BANDS['re-entry'].ceiling&&band.ceiling<MANEUVER_BANDS['carving-360'].ceiling,'more critical than an open-face re-entry');
 const K=CLOSEOUT_CLIP,at=(f:object)=>closeoutClip(f as never).time;
 assert.equal(at({phase:'pivot',time:0}),0);
 assert.ok(Math.abs(at({phase:'pivot',time:CLOSEOUT_TURN.hit})-K.hit)<1e-9);
 assert.ok(Math.abs(at({phase:'slide',slideTime:.5,extra:3,fallY:0,fallTo:0})-K.land)<1e-9,'down at the water: touchdown');
 assert.ok(Math.abs(at({phase:'reentry',time:CLOSEOUT_TURN.absorb})-K.end)<1e-9);
});
