import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {breakDistance,impactAge,peelPosition,ridingDefaults,sampleTravellingWave,sectionAhead,waveLifecycle,waveLineSections,type WaveSettings} from './wave';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
import {faceContact} from './surf-contact';
import {tailFlairActive} from './surf-tail-flair';
import {setRidePace} from './ride-pace';
import {FLOATER,FLOATER_CLIP,FLOATER_WIPEOUT,LIP_IMPACT,floaterClip,floaterComingDown,floaterEligible,floaterFrame,floaterLanding,floaterSkill,lipFall,lipReach} from './surf-floater';
import {QUIVER} from './surf-quiver';
import {STAT_UPGRADES,setRiderUpgrades} from './rider-upgrades';
import {SURFERS} from './surf-roster';
import type {LineSection,LineSectionKind} from './line-sections';

const ride=(id:BreakId):WaveSettings=>({...ridingDefaults,height:4,profile:createBreakProfile(id,1)});
const dt=1/60;
/** The first waves (from 1 up) with a fast section (or a backdoor). */
function sectionWaves(s:WaveSettings,n:number,kind:LineSectionKind='section'){
 const out:{v:number;o:LineSection}[]=[];
 for(let v=1;v<600&&out.length<n;v++){setBreakVariant(s.profile!,v);const o=waveLineSections(s).find(q=>q.kind===kind);if(o)out.push({v,o});}
 return out;
}
// (Toward the beach as surf-floater.ts measures it: to the flat water in front, not the foot of a hollow face.)
const across=(x:number,u:number,t:number,s:WaveSettings)=>{
 const c=sampleTravellingWave(x,2/7,t,s),f=sampleTravellingWave(x,0,t,s),p=sampleTravellingWave(x,u,t,s),L=Math.hypot(f[0]-c[0],f[2]-c[2]);
 return ((p[0]-c[0])*(f[0]-c[0])+(p[2]-c[2])*(f[2]-c[2]))/L;
};
type Try={skill?:number;drive?:number;hold?:number;button?:'triangle'|'square'};
/** A rider driving down the line low on the face, `gap` m ahead of the curl at peel time `start`, climbing at the
 * section once it is near with the button held; on the lip, Triangle held `hold` s and drive held. `watch` sees
 * each frame after it is stepped (with the ride's speed before it). */
function attempt(s:WaveSettings,o:LineSection,start:number,gap:number,v0:number,{skill=0,drive=0,hold=0,button='triangle'}:Try={},watch?:(m:DynamicRide,time:number,speed:number)=>void){
 const game=start+40/(s.waveSpeed/3.6)+29/s.speed,m=startDynamicRide(game,s);
 Object.assign(m,{x:peelPosition(start,s)+gap,u:.2,heading:0,course:0,velocityAlong:v0,velocityAcross:0,speed:v0,floaterSkill:skill});
 const r={started:false,reason:'',landed:false,roof:0,top:0,path:[] as {phase:string;sweep:number;ground:number[];crest:number;weight:number;clip:number}[],
  landing:undefined as undefined|{out:number;reach:number;verdict:string},after:[] as {u:number;heading:number;speed:number}[]};
 for(let n=0;n<60*12&&!m.reason&&r.after.length<120;n++){
  const time=game+m.age,near=!!sectionAhead(m.x,waveLifecycle(time,s).peelTime,s,FLOATER.ahead,FLOATER.soon),f=m.tailFlair,on=f.mode==='floater'&&f.phase!=='idle';
  m.triangle=button==='triangle'&&(on?f.phase==='pivot'||(f.phase==='slide'&&f.slideTime<hold):near);
  m.square=button==='square'&&near;
  const sweep=f.sweep??0,x0=m.x,speed=m.speed;
  stepDynamicRide(m,Math.max(-1,Math.min(1,near||on?(.6-m.heading)*3:(.2-m.u)*30-m.heading*1.5)),dt,time,s,0,-1,1,0,0,undefined,{stall:0,drive:on?drive:1,armDrag:0});
  watch?.(m,game+m.age,speed);
  if(f.mode!=='floater'||f.phase==='idle')continue;
  r.started=true;const t=game+m.age;
  if(f.phase==='landed'){r.landed=true;r.after.push({u:m.u,heading:m.heading,speed:m.speed});continue;}
  if(f.phase==='slide'){r.roof=f.slideTime;r.top=Math.max(r.top,m.speed);}
  // The moment it lands: where, against the lip.
  if(f.phase==='reentry'&&f.sweep&&!sweep&&!f.release)r.landing={out:f.out??0,reach:lipReach(x0,time,s),verdict:floaterLanding(x0,f.out??0,time,s)};
  const frame=floaterFrame(f,m.x,t,s);
  r.path.push({phase:f.phase,sweep:f.sweep??0,ground:frame?frame.position.toArray():[],crest:sampleTravellingWave(m.x,2/7,t,s)[1],weight:frame?.weight??0,clip:floaterClip(f).time});
 }
 r.reason=m.reason;
 return r;
}
function sessions(id:BreakId,opts:Try){
 setRidePace('tight');
 try{
  const s=ride(id),runs:ReturnType<typeof attempt>[]=[];
  // (A fast section is a racing tube (line-sections.ts LINE_SECTIONS.join.race): it pitches just ahead of the curl and races
  // down its bank. Met from 2-5 m ahead of the curl he climbs onto it near its start, with its bank still to ride; from 10 m
  // ahead, half way down it, its end came before a good surfer's longer floater could show.)
  for(const {v,o} of sectionWaves(s,2)){setBreakVariant(s.profile!,v);for(const after of [0,.6,1.2])for(const gap of [2,5])for(const v0 of [9,12])runs.push(attempt(s,o,o.onset-1.5+after,gap,v0,opts));}
  setBreakVariant(s.profile!,0);
  return runs.filter(r=>r.started);
 }finally{setRidePace('classic');}
}
const skilled=sessions('jbay',{skill:1,drive:1,hold:9}),unskilled=sessions('jbay',{skill:0,drive:1,hold:9}),tapped=sessions('jbay',{hold:0});

test('Triangle held climbing at a section locks onto its lip, like a grind; Square there, or Triangle with no section near, is not a floater',()=>{
 assert.ok(skilled.length>=16&&tapped.length>=16,'Triangle starts it at the section');
 assert.equal(sessions('jbay',{button:'square'}).length,0,'Square stays the re-entry');
 setRidePace('tight');
 try{
  const s=ride('jbay'),[{v,o}]=sectionWaves(s,1);
  setBreakVariant(s.profile!,v);
  const game=(peel:number)=>peel+40/(s.waveSpeed/3.6)+29/s.speed;
  const climber=(x:number,u:number,t:number)=>Object.assign(startDynamicRide(t,s),{x,u,heading:.7,course:.7,speed:12,velocityAlong:12*Math.cos(.7),velocityAcross:12*Math.sin(.7)});
  const t=game(o.onset-.5),x=o.peak-6;
  assert.ok(floaterEligible(climber(x,.235,t),t,s),'climbing at it as it is about to pitch');
  assert.ok(!floaterEligible(climber(x,.15,t),t,s),'not low on the face, before its lip pitches where he is');
  // (User, 2 Nov 2026: Triangle at a section closing out is the floater, from anywhere on the face.)
  let pt=o.onset-1.4;while(breakDistance(o.peak+4,pt,s)<-12)pt+=.01;
  const along=(u:number,h:number,t:number)=>Object.assign(startDynamicRide(t,s),{x:o.peak+4,u,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h)});
  assert.ok(floaterEligible(along(.12,0,game(pt)),game(pt),s),'low on the face going along it, its lip pitching where he is');
  assert.ok(!floaterEligible(along(.12,-.6,game(pt)),game(pt),s),'not dropping down the face');
  assert.ok(!floaterEligible(climber(x-60,.235,t),t,s),'not with the section far down the line');
  const late=game(o.onset+2);
  assert.ok(!floaterEligible(climber(o.peak,.235,late),late,s),'not once its lip has landed: too late is too late');
  setBreakVariant(s.profile!,0);
  const plain={...ridingDefaults,height:4};
  assert.ok(!floaterEligible(climber(peelPosition(o.onset,plain)+8,.235,t),t,plain),'not on a wave without sections');
 }finally{setRidePace('classic');}
});

test('a made floater lands beach side of the lip, never inside it or in its explosion; anything else is a wipeout',()=>{
 for(const r of [...skilled,...unskilled,...tapped]){
  if(r.landed&&!r.reason){
   if(!r.landing)continue; // (off the end of the section, down the open face)
   assert.ok(r.landing.out>=r.landing.reach,`beach side of the lip (${r.landing.out.toFixed(2)} m out, the lip ${r.landing.reach.toFixed(2)} m)`);
   assert.equal(r.landing.verdict,'clear','not in an explosion');
   const out=r.after[0];
   assert.ok(out.u<.2&&Math.cos(out.heading)>.8&&out.speed>=FLOATER.minExitSpeed-.5,'riding away low on the face, down the line, with speed');
   assert.ok(r.after.length>=120,'and on, not knocked off by the whitewater behind');
  }else assert.ok(Object.values(FLOATER_WIPEOUT).includes(r.reason)||r.reason.startsWith('Ran into'),`a wipeout says why (${r.reason})`);
 }
 assert.ok(skilled.filter(r=>r.landed&&!r.reason).length>=skilled.length*.8,'a good surfer holding on and pumping mostly makes it');
});

test('the lip\'s explosion: safe with the lip as it first connects or beach side; inside it, or in the explosion once it has started, is not',()=>{
 const s=ride('jbay'),[{v,o}]=sectionWaves(s,1);
 setBreakVariant(s.profile!,v);
 const game=(peel:number)=>peel+40/(s.waveSpeed/3.6)+29/s.speed;
 // When the lip connects at the peak, and half a second after.
 let t=game(o.onset);while(impactAge(o.peak,t,s)<0)t+=.01;
 const x=o.peak,reach=lipReach(x,t,s);
 assert.equal(floaterLanding(x,reach+.2,t,s),'clear','with the lip as it connects, in front of it');
 assert.equal(floaterLanding(x,reach-.5,t,s),'over','still up on it, inside it, as it connects');
 const later=t+.5,lands=across(x,FLOATER.tipU,later,s),front=lands+LIP_IMPACT.reach+LIP_IMPACT.spread*(.5-LIP_IMPACT.delay);
 assert.equal(floaterLanding(x,Math.max(lipReach(x,later,s),lands+.5),later,s),'explosion','into the explosion once it has started');
 assert.equal(floaterLanding(x,Math.max(lipReach(x,later,s),front+.5),later,s),'clear','beach side of it');
 setBreakVariant(s.profile!,0);
});

test('held, it rides the top of the section; a good surfer on a good board pumping it goes faster and up to twice as long',()=>{
 const mean=(runs:typeof skilled,k:'roof'|'top')=>runs.reduce((a,r)=>a+r[k],0)/runs.length;
 assert.ok(mean(tapped,'roof')<mean(unskilled,'roof'),'let go at once is the shortest');
 assert.ok(mean(skilled,'roof')>mean(unskilled,'roof')*1.2,`the skilled ride longer (${mean(skilled,'roof').toFixed(2)} against ${mean(unskilled,'roof').toFixed(2)} s)`);
 assert.ok(skilled.every(r=>r.roof<=FLOATER.roofMax*2+dt)&&unskilled.every(r=>r.roof<=FLOATER.roofMax+dt),'up to twice as long, no more');
 assert.ok(mean(skilled,'top')>mean(unskilled,'top')+1,`and accelerate along it (${mean(skilled,'top').toFixed(1)} against ${mean(unskilled,'top').toFixed(1)} m/s)`);
 // The roster's best on a fish in full (its pump bursts); a shortboard half way; the least skilled surfers far less.
 const best=SURFERS.reduce((a,b)=>b.stats[1]+b.stats[7]>a.stats[1]+a.stats[7]?b:a);
 assert.equal(floaterSkill(best.stats,QUIVER.fish),1);
 assert.ok(floaterSkill(best.stats,QUIVER.shortboard)<floaterSkill(best.stats,QUIVER.fish));
 assert.ok(SURFERS.every(p=>floaterSkill(p.stats,QUIVER.fish)<=1&&floaterSkill(p.stats,QUIVER.fish)>=0));
});

test('the board rides on top of the lip, comes down all the way, and never jumps',()=>{
 for(const r of [...skilled,...tapped]){
  // (Where the section has not pitched, or has gone to whitewater, its top is the crest line.)
  for(const p of r.path.filter(p=>p.phase==='slide'))assert.ok(p.ground[1]>p.crest-.15,`up on top of the section, not on its face (${(p.ground[1]-p.crest).toFixed(2)} m)`);
  for(let i=1;i<r.path.length;i++){
   const a=r.path[i-1],b=r.path[i];if(!a.ground.length||!b.ground.length)continue;
   const step=Math.hypot(b.ground[0]-a.ground[0],b.ground[1]-a.ground[1],b.ground[2]-a.ground[2]);
   assert.ok(step<.6,`no jump (${step.toFixed(2)} m in a frame, ${a.phase}${a.sweep?'+':''} to ${b.phase}${b.sweep?'+':''})`);
   assert.ok(Math.abs(b.weight-a.weight)<.25,'eased in and out of the ride\'s own frame');
   assert.ok(b.clip>=a.clip-1e-9,'the clip runs forward');
  }
 }
});

test('off the lip it comes down heavily, at full speed, the drop\'s pose touching down with it',()=>{
 // (User, 3 Nov 2026: a plain g from the roof, slowed by the showcase too, "floats through the air like an astronaut on the moon".)
 assert.equal(lipFall(0),9.81,'a plain g leaving the lip');
 assert.ok(Math.abs(lipFall(FLOATER.fallBlend)-FLOATER.fallG*9.81)<1e-9,'two g once falling');
 let falls=0;
 for(const r of [...skilled,...unskilled,...tapped]){
  const drop=r.path.filter(p=>p.phase==='reentry'&&!p.sweep);
  if(!r.landing||r.reason||drop.length<2)continue;
  const h=drop[0].ground[1]-drop.at(-1)!.ground[1],t=(drop.length-1)*dt;
  if(h<2)continue;
  falls++;
  assert.ok(t<.9*Math.sqrt(2*h/9.81),`quicker than a plain fall from rest (${h.toFixed(1)} m in ${t.toFixed(2)} s)`);
 }
 assert.ok(falls>=5,`floaters made off a tall lip (${falls})`);
 assert.ok(floaterComingDown({mode:'floater',phase:'reentry'} as never)&&!floaterComingDown({mode:'floater',phase:'slide'} as never),'no showcase slow motion coming down');
 const K=FLOATER_CLIP,at=(fallY:number)=>floaterClip({phase:'reentry',sweep:0,time:.3,extra:4,fallY,fallTo:.4} as never).time;
 assert.equal(at(4),K.roof);assert.ok(Math.abs(at(.4)-K.drop)<1e-9,'touching down as the drop\'s pose ends');assert.ok(at(3)>K.roof&&at(3)<at(1));
});

test('Speed pips carry a floater up to twice as far across the top: off the end of a section a maxed rating rides it twice as far, never less',t=>{
 // (User, 4 Nov 2026: at Duranbah it rode a couple of metres across before coming down; maxed Speed goes twice as far.)
 t.after(()=>{setRiderUpgrades();setRidePace('classic');});
 setRidePace('tight');
 const s=ride('jbay'),across=(r:ReturnType<typeof attempt>)=>{const top=r.path.filter(p=>p.phase==='slide');return top.length>1?Math.abs(top.at(-1)!.ground[0]-top[0].ground[0]):0;};
 const pairs:{plain:ReturnType<typeof attempt>;maxed:ReturnType<typeof attempt>}[]=[];
 // (Coming off the end at once: well ahead of the curl, 16 m, he climbs onto the crest before the racing tube reaches him.)
 for(const {v,o} of sectionWaves(s,2)){
  setBreakVariant(s.profile!,v);
  for(const after of [-.6,0,.6,1.2])for(const gap of [4,10,16])for(const v0 of [9,12]){
   setRiderUpgrades();const plain=attempt(s,o,o.onset-1.5+after,gap,v0,{hold:9});
   setRiderUpgrades({speed:STAT_UPGRADES.cap});const maxed=attempt(s,o,o.onset-1.5+after,gap,v0,{hold:9});
   if(plain.started&&maxed.started)pairs.push({plain,maxed});
  }
 }
 setBreakVariant(s.profile!,0);
 assert.ok(pairs.length>=10);
 for(const {plain,maxed} of pairs){
  assert.ok(across(maxed)>=across(plain)-.1,`never less far (${across(plain).toFixed(1)} -> ${across(maxed).toFixed(1)} m)`);
  assert.ok(maxed.roof<=FLOATER.roofMax*2+dt,'held, up to twice the most an unskilled rider rides');
 }
 // Off the end at once (the open face): twice as far.
 const short=pairs.filter(q=>q.plain.roof<=FLOATER.openMin+dt);
 assert.ok(short.length>=5,`${short.length} come off the end at once`);
 const doubled=short.filter(q=>{const k=across(q.maxed)/across(q.plain);return k>1.8&&k<2.2;});
 assert.ok(doubled.length>=short.length/2,`twice as far (${doubled.length} of ${short.length}; the rest stay up as the section breaks under them)`);
});

/** How far the board may move in a frame beyond the ride's speed (m), against the wave (its travel toward the beach
 * carries the board with it): anywhere, the quickest moves (the 0.3 s climb onto a tall lip, the drop off the end of
 * a section down the open face) running ~0.4 m a frame past the ride's speed; where the move hands over from one
 * part to the next (onto the lip, off it, landing, back to the ride), only a little. The jumps were metres: the way
 * down started at the crest line with the board on a roof 6 m behind it; on Beran's hollow faces the way to the
 * beach flipped mid-fall and the ride was handed back on the flats. */
const NO_JUMP={frame:.5,handover:.2};
/** The board as drawn (surfer-lab.ts: the ride's own place on the face, eased into floaterFrame's), against the wave. */
function drawn(m:DynamicRide,t:number,s:WaveSettings){
 const p=faceContact(m.x,m.u,t,s).position,f=m.tailFlair,frame=tailFlairActive(f)&&f.mode==='floater'?floaterFrame(f,m.x,t,s):undefined;
 if(frame)p.lerp(frame.position,frame.weight);
 p.z-=waveLifecycle(t,s).z;
 return p;
}
/** Every frame of the floaters on a break's first two waves with its line sections, approached early and late at
 * two speeds, held to the most it can ride (skilled, pumping or not; unskilled), from the climb to half a second after
 * the ride is handed back (a wipeout takes the board on from where it was drawn): how much further the board moved
 * than the ride's speed carries it, between which parts of the move, and the longest ride along the lip. */
function drawnSteps(id:BreakId,kind:LineSectionKind){
 setRidePace('tight');
 try{
  const s=ride(id),steps:{excess:number;at:string;handover:boolean}[]=[];let longest=0;
  for(const {v,o} of sectionWaves(s,2,kind)){
   setBreakVariant(s.profile!,v);
   // (An early approach too: Snapper's long floaters come straight in from one; its others met the section only after
   // the snap to tail release had spun the rider back at the pocket, which it no longer does.)
   for(const after of [-1.2,0,.6])for(const gap of [4,7])for(const v0 of [8,12])for(const opts of [{skill:1,drive:1,hold:9},{skill:1,drive:0,hold:9},{skill:0,drive:1,hold:1.4}]){
    let last:{p:ReturnType<typeof drawn>;part:string}|undefined,landed=0;
    attempt(s,o,o.onset-1.5+after,gap,v0,opts,(m,t,speed)=>{
     // (Triangle held near the lip can make a snap to tail release first: only the floater's frames count.)
     const f=m.tailFlair,floater=f.mode==='floater'&&f.phase!=='idle',part=floater?`${f.phase}${f.sweep?'+':''}`:'ride';
     if(m.reason||landed>30)return;
     const p=drawn(m,t,s);
     if(last&&floater)steps.push({excess:p.distanceTo(last.p)-Math.max(speed,m.speed)*dt,at:`${last.part} to ${part}`,handover:last.part!==part});
     if(floater&&(f.phase==='slide'||f.phase==='reentry'&&!f.sweep))longest=Math.max(longest,f.slideTime);
     if(floater&&f.phase==='landed')landed++;
     last={p,part};
    });
   }
  }
  setBreakVariant(s.profile!,0);
  return {steps,longest};
 }finally{setRidePace('classic');}
}

test('the board never jumps: through floaters to the longest on J-Bay, Snapper and Beran, no frame moves it further than its speed carries it',()=>{
 for(const [id,kind] of [['jbay','section'],['snapper','section'],['beran','backdoor']] as const){
  const {steps,longest}=drawnSteps(id,kind);
  // (Snapper's sections run out before a skilled floater's full 2x: well past the 1x is the long ones there.)
  assert.ok(steps.length>1000&&longest>=FLOATER.roofMax*1.5,`${id}: floaters ridden, long ones too (${longest.toFixed(2)} s)`);
  const worst=(list:typeof steps)=>list.reduce((a,b)=>b.excess>a.excess?b:a);
  const frame=worst(steps),handover=worst(steps.filter(q=>q.handover));
  assert.ok(frame.excess<NO_JUMP.frame,`${id}: ${frame.excess.toFixed(2)} m past its speed in a frame (${frame.at})`);
  assert.ok(handover.excess<NO_JUMP.handover,`${id}: ${handover.excess.toFixed(2)} m past its speed handing over (${handover.at})`);
 }
});

test('the floater clips run the whole move, frontside and backside',()=>{
 const {clips}=JSON.parse(readFileSync(new URL('../public/assets/surfer-moves/clips.json',import.meta.url),'utf8')) as {clips:{name:string;duration:number}[]};
 for(const name of ['FrontsideFloater','BacksideFloater']){
  const clip=clips.find(c=>c.name===name);
  assert.ok(clip,`${name} is baked`);
  assert.ok(Math.abs(clip!.duration-FLOATER_CLIP.end)<.05,`${name} runs climb to absorb (${clip!.duration} s)`);
 }
});
