import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {LINE_SECTIONS,breakShoals,lineSectionConfig,shoalExtent,type LineSection} from './line-sections';
import {activeSectionWhitewater,breakDistance,breakFrontAt,peelPosition,ridingDefaults,waveLifecycle,waveLineSections,type WaveSettings} from './wave';
import {randomSections} from './section-callouts';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';

const ride=(id:BreakId,seed=1):WaveSettings=>({...ridingDefaults,height:4,profile:createBreakProfile(id,seed)});
const swell=(s:WaveSettings)=>s.waveSpeed/3.6;
/** The first wave (from 1 up) that breaks on a shoal of this kind, and that section. */
function waveWith(s:WaveSettings,kind:LineSection['kind']):{variant:number;section:LineSection}{
 for(let v=1;v<500;v++){setBreakVariant(s.profile!,v);const section=waveLineSections(s).find(o=>o.kind===kind);if(section)return {variant:v,section};}
 throw Error(`no ${kind} section on ${s.profile!.id}`);
}

test('sections down the line come off the seabed: fixed shoals per break, broken on per wave, none without a wave',()=>{
 for(const id of BREAK_IDS){
  const s=ride(id),p=s.profile!,shoals=breakShoals(p,s.speed,swell(s));
  assert.equal(waveLineSections(s).length,0,`${id}: no wave (tests, tools, demo rides), no sections`);
  // (A beach park's banks are each wave's own, none in its seabed: beach-park.test.ts.)
  if(lineSectionConfig(id).park){assert.equal(shoals.length,0,`${id}: no banks without a wave`);continue;}
  const fixed=lineSectionConfig(id).fixed??[];
  if(!(lineSectionConfig(id).fire>0)&&!fixed.length){assert.equal(shoals.length,0,`${id}: no shoals`);continue;}
  // Fixed shoals (Waimea's backdoor ledge) are always there and every wave breaks on them.
  assert.equal(shoals.filter(o=>o.fixed).length,fixed.length,`${id}: its fixed shoals`);
  // The seabed doesn't change from wave to wave; which shoals a wave breaks on does.
  let any=0;
  for(let v=1;v<=30;v++){
   setBreakVariant(p,v);
   assert.deepEqual(breakShoals(p,s.speed,swell(s)),shoals,`${id}: the same shoals every wave`);
   const list=waveLineSections(s);any+=list.length;
   assert.deepEqual(list.map(o=>o.peak),waveLineSections({...s}).map(o=>o.peak),`${id} wave ${v}: the same wave breaks the same way`);
   for(const o of list)assert.ok(shoals.includes(o.shoal),`${id}: a section breaks on one of the shoals`);
   for(const o of shoals)if(o.fixed)assert.ok(list.some(l=>l.shoal===o),`${id} wave ${v}: it breaks on its fixed shoal`);
  }
  setBreakVariant(p,0);
  assert.ok(any>0,`${id}: some waves break on its shoals`);
 }
 for(const id of ['waimea','teahupoo'] as BreakId[])assert.equal(lineSectionConfig(id).fire,0,`${id}: none down the line`);
});

test('a section pitches ahead of the curl with open face between, and the wave elsewhere is untouched',()=>{
 for(const id of ['jbay','snapper','g-land','sunset','cloudbreak','lowers'] as BreakId[]){
  const s=ride(id),p=s.profile!;
  for(let v=1;v<=12;v++){
   setBreakVariant(p,v);
   for(const o of waveLineSections(s)){
    const curl=peelPosition(o.onset,s);
    assert.ok(o.peakLead>3,`${id} wave ${v}: it breaks well ahead of the curl (${o.peakLead.toFixed(1)} m)`);
    assert.ok(Math.abs(curl-(o.peak-o.peakLead))<.5,`${id} wave ${v}: the curl is its lead behind the peak as it pitches`);
    assert.ok(Math.abs(breakDistance(o.peak,o.onset,s))<.5,`${id} wave ${v}: its peak is pitching then`);
    // The face between the curl and the shoal is still open: the rider's way in. (A bank lined up with a big
    // swell can throw all along at once, from its far end: its whole length is the section.)
    const start=Math.min(o.peak,shoalExtent(o.shoal)[0]);
    if(start-curl>4)assert.ok(breakDistance((curl+start)/2,o.onset,s)<-1,`${id} wave ${v}: open face between the curl and the section`);
    const [, end]=shoalExtent(o.shoal);
    for(const x of [o.shoal.x-o.shoal.ramp-o.shoal.edge-25,end+25])for(const t of [o.onset-3,o.onset,o.onset+4])
     assert.ok(Math.abs(breakDistance(x,t,s)-(peelPosition(t,s)-x))<1e-9||waveLineSections(s).some(q=>q!==o&&x>=shoalExtent(q.shoal)[0]&&x<=shoalExtent(q.shoal)[1]),`${id}: away from its shoal the wave breaks off the curl`);
   }
  }
  setBreakVariant(p,0);
 }
});

test('a backdoor section throws back toward the curl and its barrel runs down the shoal faster than the curl; a fast section breaks almost at once',()=>{
 for(const id of ['jbay','snapper','g-land'] as BreakId[]){
  const s=ride(id),p=s.profile!;
  {const {section:o}=waveWith(s,'backdoor'),t=o.onset+.6;
   const curlRate=(peelPosition(t+.05,s)-peelPosition(t,s))/.05;
   assert.ok(breakFrontAt(o.peak-1,t,s).front==='up',`${id}: its edge throws an arm back toward the curl`);
   const ramp=o.shoal.x-o.shoal.ramp*.5,front=breakFrontAt(ramp,t,s);
   assert.equal(front.front,'down');
   assert.ok(front.rate>1.25*curlRate&&front.rate<6*curlRate,`${id}: its barrel runs down the shoal at a driving pace (${front.rate.toFixed(1)} m/s against the curl's ${curlRate.toFixed(1)})`);}
  {const {section:o}=waveWith(s,'section'),t=o.onset+.6;
   const curlRate=(peelPosition(t+.05,s)-peelPosition(t,s))/.05,front=breakFrontAt(o.shoal.x-o.shoal.ramp*.5,t,s);
   // (Either way along it: on a fast-peeling stretch a bank lined up with the swell throws from its far end back.)
   assert.ok(Math.abs(front.rate)>2.5*curlRate,`${id}: a fast section's bank throws almost at once (${front.rate.toFixed(1)} m/s)`);}
  setBreakVariant(p,0);
 }
});

test('a section has its own whitewater once its lip lands, and the commentator calls it before the rider gets there',()=>{
 const s=ride('jbay'),p=s.profile!,{section:o}=waveWith(s,'backdoor');
 const game=(peel:number)=>peel+40/(s.waveSpeed/3.6)+29/s.speed;
 assert.equal(activeSectionWhitewater(game(o.onset-1),s),undefined,'none before it pitches');
 const arms=activeSectionWhitewater(game(o.onset+2.5),s);
 assert.ok(arms&&arms.section===o&&arms.down.reach>0&&arms.down.dir===1&&arms.up.dir===-1,'its two arms land from either side of the peak');
 assert.ok(arms!.down.edge>o.peak&&arms!.up.edge<o.peak,'the arms run away from the peak');
 const called=randomSections(p,s).filter(c=>c.kind==='backdoorSection'||c.kind==='fastSection');
 assert.equal(called.length,waveLineSections(s).length,'every section down the line is called');
 for(const c of called)assert.ok(waveLineSections(s).some(q=>c.start<q.peak),'called before its peak');
 setBreakVariant(p,0);
});

/** A rider `gap` m ahead of the curl at peel time `start`, driving flat out down the line holding face line `u`. */
function driveThrough(s:WaveSettings,o:LineSection,start:number,gap:number,u:number){
 const game=start+40/(s.waveSpeed/3.6)+29/s.speed,m=startDynamicRide(game,s);
 Object.assign(m,{x:peelPosition(start,s)+gap,u,heading:0,course:0,velocityAlong:12,velocityAcross:0,speed:12});
 let covered=0;
 for(let n=0;n<60*9&&!m.reason&&m.x<o.shoal.x+o.shoal.fall+30;n++){
  const rail=Math.max(-1,Math.min(1,(u-m.u)*30-m.heading*1.5));
  stepDynamicRide(m,rail,1/60,game+m.age,s,0,-1,1,0,0,undefined,{stall:0,drive:1,armDrag:0},false,undefined,undefined);
  if(m.barrel.inside)covered+=1/60;
 }
 return {reason:m.reason,covered,result:m.barrel.result,x:m.x};
}

test('drive flat out to a backdoor section and pull in as it pitches: covered, and out the other end; too early and it breaks behind you',()=>{
 const s=ride('jbay'),p=s.profile!,{section:o}=waveWith(s,'backdoor');
 let made=0;
 for(const after of [0,.5,1,1.5])for(const gap of [2,6]){const r=driveThrough(s,o,o.onset+after,gap,.2);if(!r.reason&&r.covered>1)made++;}
 assert.ok(made>=4,`pulling in under the pitching section makes backdoor barrels (${made} of 8)`);
 const early=driveThrough(s,o,o.onset-4,6,.2);
 assert.equal(early.reason,'','well before it pitches the rider just rides past');assert.ok(early.covered<.2);
 setBreakVariant(p,0);
});

test('Beran\'s backdoor sections can be made too, though its curl runs as fast as a rider (user: "everytime it forces me to wipeout")',()=>{
 // Its sections pitch closer ahead of the curl and their barrels run at a rider's drive (LINE_SECTIONS.breaks.beran).
 const s=ride('beran'),p=s.profile!;let made=0,tries=0;
 for(let v=1;v<300&&tries<64;v++){setBreakVariant(p,v);const o=waveLineSections(s).find(q=>q.kind==='backdoor');if(!o)continue;
  for(const after of [0,.5,1,1.5])for(const gap of [2,6]){const r=driveThrough(s,o,o.onset+after,gap,.2);tries++;if(!r.reason&&r.covered>1)made++;}}
 setBreakVariant(p,0);
 assert.ok(tries>=48&&made>=tries*.6,`pulling in under Beran's pitching backdoor sections makes barrels (${made} of ${tries})`);
});

test('a backdoor section, met up high, can be floated over the top instead of pulled into; tucked in low it is a barrel (user: "chose to floater the section or strap in tight")',()=>{
 for(const id of ['beran','jbay'] as BreakId[]){
  const s=ride(id),p=s.profile!;let floated=0,wiped=0,tries=0;
  for(let v=1;v<300&&tries<24;v++){setBreakVariant(p,v);const o=waveLineSections(s).find(q=>q.kind==='backdoor');if(!o)continue;
   for(const after of [0,.5,1])for(const gap of [2,6]){const r=driveThrough(s,o,o.onset+after,gap,.25);tries++;if(r.reason)wiped++;else if(r.covered<1)floated++;}}
  setBreakVariant(p,0);
  // (At Beran the curl runs right behind the rider, so up high many are already in its tube when they reach the
  // section: they ride the barrel out instead; most make it either way.)
  assert.ok(floated>=tries*(id==='beran'?.1:.5)&&wiped<=tries*.3,`${id}: up high ${floated} of ${tries} float over the top, ${wiped} wipe out`);
 }
});

test('a fast section knocks off a rider who runs into it low; up high they float over the top',()=>{
 const s=ride('jbay'),p=s.profile!,{section:o}=waveWith(s,'section');
 let low=0,high=0;
 for(const after of [1,2,3])for(const gap of [6,10]){
  if(driveThrough(s,o,o.onset+after,gap,.19).reason)low++;
  const r=driveThrough(s,o,o.onset+after,gap,.23);if(!r.reason&&r.x>o.shoal.x+o.shoal.fall)high++;
 }
 assert.equal(low,6,'running into it low is a wipeout');
 assert.ok(high>=4,`high on it, the rider floats over and rides on (${high} of 6)`);
 assert.ok(LINE_SECTIONS.kinds.section.label.includes('float'),'and is told so');
 setBreakVariant(p,0);
});

test('Temae breaks three or four backdoor sections on every wave (user, Oct 13: "3-4 per full wave")',()=>{
 for(const seed of [1,2,3,7]){
  const s=ride('temae',seed),p=s.profile!;
  for(let v=1;v<=20;v++){
   setBreakVariant(p,v);
   const n=waveLineSections(s).filter(o=>o.kind==='backdoor').length;
   assert.ok(n>=3&&n<=4,`seed ${seed} wave ${v}: ${n} backdoor sections`);
  }
  setBreakVariant(p,0);
 }
});
