import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,breakPeelTime,createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {LINE_SECTIONS,breakShoals,lineSectionConfig,lineSectionShapeAt,racingTube,sectionLeadAt,shoalExtent,type LineSection} from './line-sections';
import {STAT_UPGRADES,setRiderUpgrades} from './rider-upgrades';
import {RACING_TUBE} from './surf-barrel';
import {activeSectionWhitewater,barrelDimensions,breakDistance,breakFrontAt,peelPosition,ridingDefaults,waveLifecycle,waveLineSections,type WaveSettings} from './wave';
import {randomSections} from './section-callouts';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {waveQuality} from './wave-quality';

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
    // (Joined to the curl's line, LINE_SECTIONS.join, it pitches just ahead of it: 2.8 m at the least strength.)
    assert.ok(o.peakLead>(o.joined?2.5:3),`${id} wave ${v}: it breaks ahead of the curl (${o.peakLead.toFixed(1)} m)`);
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
 // (Sunset in place of G-Land, whose freight trains run at its sections' own pace since it went expert-only, 1.5x; then
 // Macaronis in place of Sunset, which peels at its real ~9 m/s since Nov 11 2026, under which a racing tube's 16 m/s is
 // less than 2.5x the curl: its backdoor in the Inside Bowl, sunset-swell.test.ts.)
 for(const id of ['jbay','snapper','macaronis'] as BreakId[]){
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
 // (Just after its peak's lip lands: a backdoor pitches just ahead of the curl, LINE_SECTIONS.join.)
 const arms=activeSectionWhitewater(game(o.onset+1),s);
 assert.ok(arms&&arms.section===o&&arms.down.reach>0&&arms.down.dir===1&&arms.up.dir===-1,'its two arms land from either side of the peak');
 assert.ok(arms!.down.edge>o.peak&&arms!.up.edge<o.peak,'the arms run away from the peak');
 // (Once the arm thrown back meets the curl its landing is the curl's own, not a pool laid inside the curl's tube.)
 const met=activeSectionWhitewater(game(o.onset+2.5),s);
 assert.ok(met&&met.down.reach>arms!.down.reach&&met.up.reach===0,'the arm thrown back joins the curl, the other runs on down the bank');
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
   if(waveQuality(v)!=='clean')continue; // (a poor wave, wave-quality.ts: none on one that won't barrel, fewer before an early closeout)
   setBreakVariant(p,v);
   const n=waveLineSections(s).filter(o=>o.kind==='backdoor').length;
   assert.ok(n>=3&&n<=4,`seed ${seed} wave ${v}: ${n} backdoor sections`);
  }
  setBreakVariant(p,0);
 }
});

/** A rider in the curl's own tube, `behind` m behind it at peel time `start`, holding about `depth` m deep: driving when
 * deeper, stalling when shallower. The deepest he went in the tube, and how it ended. */
function holdTube(s:WaveSettings,o:LineSection,start:number,behind:number,depth:number){
 const game=start+40/(s.waveSpeed/3.6)+29/s.speed,m=startDynamicRide(game,s);
 Object.assign(m,{x:peelPosition(start,s)-behind,u:.2,heading:0,course:0,velocityAlong:s.speed,velocityAcross:0,speed:s.speed});
 let deepest=0;
 for(let n=0;n<60*14&&!m.reason&&m.x<o.shoal.x+o.shoal.fall+8;n++){
  // (Out of the tube he drives on: stalling there to hold a depth he isn't in, the curl caught him from behind.)
  const d=breakDistance(m.x,waveLifecycle(game+m.age,s).peelTime,s),drive=d>depth+.6||!m.barrel.inside?1:0,stall=d<depth-.6&&m.barrel.inside?1:0;
  const rail=Math.max(-1,Math.min(1,(.2-m.u)*30-m.heading*1.5));
  stepDynamicRide(m,rail,1/60,game+m.age,s,0,stall?1:drive?-1:0,1,0,0,undefined,{stall,drive,armDrag:0},false,undefined,undefined);
  if(m.barrel.inside)deepest=Math.max(deepest,m.barrel.distance);
 }
 return {reason:m.reason,deepest,x:m.x};
}

test('in the curl\'s barrel, a backdoor section ahead is the same face with its own lip: drive on through it (user, Nov 10: "a 90 degree bend")',()=>{
 // (The section's edge pitched 16-46 m ahead of the curl off a 4 m ledge: 4 m ahead of the barrel the water had broken
 // seconds sooner and stood across the line as a wall of foam; every barrel that reached it, driving or not, was caught
 // by the foamball or hit the lip, 21-28 m deep, within half a second.)
 for(const id of BREAK_IDS){
  const s=ride(id),p=s.profile!;if(lineSectionConfig(id).park)continue;
  for(let v=1;v<=24;v++){setBreakVariant(p,v);
   for(const o of waveLineSections(s).filter(q=>q.kind==='backdoor')){
    // (Its peak pitches no further ahead of the curl than LINE_SECTIONS.join.)
    const most=LINE_SECTIONS.join.lead*LINE_SECTIONS.strength[1]+.5;
    assert.ok(o.peakLead<=most&&sectionLeadAt(o,o.shoal.x-o.shoal.ramp)<=most,`${id} wave ${v}: it pitches ${o.peakLead.toFixed(1)} m ahead of the curl`);
    const [a,b]=shoalExtent(o.shoal);let up=0,down=0;
    for(let x=a-2;x<=b+2;x+=.5){const k=(sectionLeadAt(o,x+.5)-sectionLeadAt(o,x))/.5;if(x<o.peak)up=Math.max(up,k);else down=Math.min(down,k);}
    // (Its arm back toward the curl no more than about a mirrored curl's; its end eased back into the wave.)
    assert.ok(up<3&&down>-LINE_SECTIONS.join.fall-.05,`${id} wave ${v}: its lead climbs ${up.toFixed(1)} and falls ${down.toFixed(1)} m a metre`);
   }}
  setBreakVariant(p,0);
 }
 const s=ride('temae'),p=s.profile!;let made=0,tries=0;
 for(let v=1;v<=12;v++){if(waveQuality(v)!=='clean')continue;setBreakVariant(p,v);
  for(const o of waveLineSections(s).slice(0,2)){
   // (The curl 16 m short of where the section pitches from, the rider 4 m back in its tube.)
   const r=holdTube(s,o,breakPeelTime(p,o.peak-o.peakLead-16,s.speed),4,4);tries++;
   if(!r.reason&&r.x>o.shoal.x)made++;
   assert.ok(r.deepest<barrelDimensions(s,o.peak).closure,`Temae wave ${v}: ${r.deepest.toFixed(1)} m deep in the tube through the section at ${o.peak.toFixed(0)}`);
  }}
 setBreakVariant(p,0);
 assert.ok(tries>=12&&made>=tries*.8,`riding the tube on through the section, ${made} of ${tries} come out the other end`);
});

test('a backdoor section\'s breaker eases into the lip along its bank: no step in the tube (user, Nov 11: "still seeing these 90 degree bends")',()=>{
 // (Laid over by its seabed reach, its throw (x1.35), thickness and hollow (+.3) came in over 1.5 m at its edge: from the
 // tube the cavity's step stood across the line as a wall.)
 for(const id of BREAK_IDS){
  const s=ride(id),p=s.profile!;if(lineSectionConfig(id).park)continue;
  for(let v=1;v<=12;v++){setBreakVariant(p,v);const list=waveLineSections(s);
   for(const o of list.filter(q=>q.kind==='backdoor')){
    assert.ok(o.joined,`${id} wave ${v}: joined to the curl's line`);
    const [a,b]=shoalExtent(o.shoal);let steepest=0,full=0;
    for(let x=a-1;x<=b+1;x+=.5){const w=(x:number)=>lineSectionShapeAt([o],x)?.weight??0;steepest=Math.max(steepest,Math.abs(w(x+.5)-w(x))/.5);full=Math.max(full,w(x));}
    assert.ok(steepest<=.15,`${id} wave ${v}: its breaker comes in at most 15% a metre (${(steepest*100).toFixed(0)}%)`);
    assert.ok(full>=Math.min(1,o.strength)-.01,`${id} wave ${v}: and fully along its bank`);
   }}
  setBreakVariant(p,0);
 }
});

test('a fast section is a racing tube from the curl\'s barrel: only a surfer with every stat maxed makes it (user, Nov 11: "Makeable racing tube" ... "only if the players stats are maxxed")',t=>{
 t.after(()=>setRiderUpgrades());
 // Joined to the curl's line at every break (no wall across the tube), its barrel racing down its bank at its own speed.
 for(const id of BREAK_IDS){
  const s=ride(id),p=s.profile!;if(lineSectionConfig(id).park)continue;
  for(let v=1;v<=12;v++){setBreakVariant(p,v);
   for(const o of waveLineSections(s).filter(q=>q.kind==='section')){
    assert.ok(racingTube(o)&&o.peakLead<=LINE_SECTIONS.join.lead*LINE_SECTIONS.strength[1]+.5,`${id} wave ${v}: joined, pitching ${o.peakLead.toFixed(1)} m ahead of the curl`);
    // (When each column breaks: as the curl reaches its lead behind it.)
    const mid=o.shoal.x-o.shoal.ramp*.5,breaks=(x:number)=>breakPeelTime(p,x-sectionLeadAt(o,x),s.speed),rate=4/(breaks(mid+2)-breaks(mid-2));
    assert.ok(Math.abs(rate-LINE_SECTIONS.join.race.speed)<2,`${id} wave ${v}: its barrel races down its bank at ${rate.toFixed(1)} m/s`);
   }}
  setBreakVariant(p,0);
 }
 // In the curl's tube through it: maxed, most race it on through; anyone else is closed out by it.
 const cap=STAT_UPGRADES.cap,maxed={speed:cap,power:cap,control:cap,agility:cap,barrel:cap,air:cap};
 let made=0,tries=0,closed=0,plain=0;
 for(const id of ['sunset','desert-point','g-land'] as BreakId[]){
  const s=ride(id),p=s.profile!;
  for(let v=1;v<=24;v++){if(waveQuality(v)!=='clean')continue;setBreakVariant(p,v);
   for(const o of waveLineSections(s).filter(q=>q.kind==='section')){
    const start=breakPeelTime(p,o.peak-o.peakLead-16,s.speed);
    setRiderUpgrades(maxed);const r=holdTube(s,o,start,4,3);tries++;if(!r.reason&&r.x>o.shoal.x)made++;
    // (Short of maxed: none rides on through; every one that reaches it is closed out by it. A wipeout in the curl's own
    // tube before it, as the maxed bot has there too, isn't its doing.)
    setRiderUpgrades();const q=holdTube(s,o,start,4,3);assert.ok(q.reason||q.x<=o.shoal.x,`${id} wave ${v}: short of maxed, not on through`);
    if(q.x>o.peak-2){plain++;if(q.reason===RACING_TUBE.closed)closed++;}
   }}
  setBreakVariant(p,0);
 }
 assert.ok(tries>=10&&made>=tries*.8,`every stat maxed, ${made} of ${tries} race the tube on through`);
 assert.ok(plain>=tries*.8&&closed===plain,`short of maxed, the racing tube closes out on every one that reaches it (${closed} of ${plain})`);
});

test('the water shader reads each column\'s own section lead, the same the wave breaks by (no uniform fit)',async()=>{
 // (A uniform fit of up to three shoals ran up to 24 m ahead of the wave at Skeleton Bay: a section's whitewater tore
 // white patches across a face that hadn't broken, from a straight line. The user, Oct 2026: "this annoying white foam
 // that appears sometimes on the lip ... it appears starting from a straight line ... and then disappears also".)
 const {readFileSync}=await import('node:fs');
 // (The sheet's columns are built by wave-sheet.ts, on the main thread or in its workers.)
 const water=readFileSync(new URL('./water.ts',import.meta.url),'utf8'),sheet=readFileSync(new URL('./wave-sheet.ts',import.meta.url),'utf8');
 assert.match(water,/attribute float surfaceLead;/);assert.match(water,/vLead=surfaceLead;/);
 assert.doesNotMatch(water,/float lineLead\(/,'no shader-side fit of the sections');
 assert.match(sheet,/surfaceLead\.fill\(settings\.secret\?0:lineLeadAt\(waveLineSections\(settings\),x\)/,'the sheet\'s columns carry lineLeadAt, as breakDistance uses');
 // breakDistance (the geometry's) is the curl's distance plus exactly that lead.
 for(const id of ['skeleton-bay','g-land','cloudbreak'] as const)for(let v=1;v<=8;v++){
  const p=createBreakProfile(id,1);setBreakVariant(p,v);const s:WaveSettings={...ridingDefaults,profile:p,height:4};
  const list=waveLineSections(s);if(!list.length)continue;
  const {lineLeadAt}=await import('./line-sections');
  for(const sec of list){const x=sec.peak;assert.ok(Math.abs(breakDistance(x,10,s)-(peelPosition(10,s)-x+lineLeadAt(list,x)))<1e-9);}
 }
});
