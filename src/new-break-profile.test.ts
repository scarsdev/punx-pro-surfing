import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,BREAK_CONFIG,isBreakId,hasBreakScenery,hasBreakFinale,createBreakProfile,newBreakSections,sampleBreak,setBreakVariant,breakPacingLayout,breakPosition,breakProgress,breakPeelTime,breakPeelPosition,closeoutSections,FINAL_CLOSEOUT,type BreakId} from './break-profile';
import {breakOpportunities,breakCueAt} from './break-cues';
import {localWaveSettings,ridingDefaults,sampleTravellingWave,type WaveSettings} from './wave';
import {SNAPPER_SUPERBANK} from './break-pacing';
import {faceContact} from './surf-contact';

const ids:BreakId[]=['snapper','hts','desert-point','teahupoo'];
const near=(a:number,b:number,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const at=(s:WaveSettings,q:number,offset=2)=>40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile!,breakPosition(s.profile!,q)+offset,s.speed);

test('new breaks have explicit identities, hands, relative lengths and no deeper starts',()=>{
 assert.deepEqual(BREAK_IDS.slice(0,6),['cloudbreak','jbay',...ids]);
 assert.equal(createBreakProfile('hts').length,createBreakProfile('jbay').length/2);
 assert.equal(createBreakProfile('hts').length,312);
 // (Teahupoʻo's is its real ride, the takeoff ~220 m up the rim from the corner: short and intense.)
 assert.equal(createBreakProfile('teahupoo').length,300);
 assert.equal(createBreakProfile('desert-point').length,702);
 assert.ok(createBreakProfile('desert-point').length>createBreakProfile('cloudbreak').length);
 for(const id of ids){
  assert.ok(isBreakId(id));
  assert.equal(BREAK_CONFIG[id].hand,id==='snapper'||id==='hts'?-1:1);
  for(const start of [-1,-.1,0,.2])assert.equal(createBreakProfile(id,1,undefined,start).start,0);
  assert.equal(hasBreakScenery(id),true);
  assert.equal(hasBreakFinale(id),true);
 }
 for(const id of ['cloudbreak','jbay'] as const){assert.ok(hasBreakScenery(id));assert.ok(hasBreakFinale(id));}
 for(const invalid of [undefined,null,0,'Snapper','desert','toString'])assert.equal(isBreakId(invalid),false);
 assert.equal(hasBreakScenery(undefined),false);
 assert.equal(hasBreakFinale(undefined),false);
});

test('Snapper\'s point follows its pacing: wide barrel, turns, shallow hollow, turns and small barrels, very slow, then bigger faster barrels',()=>{
 const layouts=new Set<string>();
 for(let seed=1;seed<=40;seed++)for(const variant of [0,1,2,3]){
  const p=createBreakProfile('snapper',seed);setBreakVariant(p,variant);
  // Paces compared without this wave's peel surge (a gentle share rides on top of the script).
  const at=(q:number)=>{const b=sampleBreak(p,q);return {...b,pace:b.pace/(b.surge??1)};};
  // (Shares of its point: the ride runs on past it down the Superbank to Kirra, snapper-superbank.test.ts.)
  const pt=(q:number)=>q*SNAPPER_SUPERBANK.point/SNAPPER_SUPERBANK.length;
  const opening=at(pt(.03)),shallow=at(pt(.25)),slow=at(pt(.7));
  // The end stretch at its biggest, away from its own extra sections (rolling
  // whitewater, a double-up and its back door may come through it).
  const ends=Array.from({length:17},(_,i)=>at(pt(.82+i*.01))).filter(o=>!o.whitewater&&!o.backdoor&&o.pace<2),finish=ends.reduce((a,b)=>b.projection>a.projection?b:a);
  // (Its size arrives over a longer run than its lip, break-pacing.ts NATURAL, and the short turn stretch between
  // two bigger ones never quite settles to its own size: its biggest, by a tenth.)
  const biggest=Math.max(...ends.map(o=>o.height));
  // This wave's turn stretch (its bounds move wave to wave), open and slow
  // away from its air ramp.
  const stretch=breakPacingLayout(p)!.stretches[1],span=Array.from({length:21},(_,i)=>at(stretch.from+(stretch.to-stretch.from)*i/20));
  const turns={hollow:Math.min(...span.map(o=>o.hollow)),pace:Math.min(...span.map(o=>o.pace)),projection:Math.min(...span.map(o=>o.projection)),height:Math.min(...span.map(o=>o.height))};
  assert.ok(opening.hollow>.95&&opening.pitch>.95&&opening.projection>turns.projection*2,'a fast, huge, wide barrel behind the rock');
  assert.ok(turns.hollow<.4&&turns.pace<opening.pace*.7,'it slows for turns');
  assert.ok(shallow.hollow>.95&&shallow.box>.6,'then hollows out very shallow');
  assert.ok(slow.pace<opening.pace*.5,'very slow before the end');
  // (Its size softened toward the Superbank's beyond it too, the ride running on past the point: by a twentieth at least.)
  assert.ok(biggest>turns.height*1.05&&finish.projection>1.6&&finish.pace>turns.pace*1.4,'then bigger, wider and faster');
  assert.match(opening.label,/Behind the rock/);
  // Barrel hints mark barrels; every wave lays its small barrels out anew.
  for(const e of breakOpportunities(p))if(e.kind==='barrel')assert.ok(sampleBreak(p,e.progress).hollow>.8,`barrel hint at ${e.progress}`);
  layouts.add(JSON.stringify(breakPacingLayout(p)!.pulses.map(o=>o.centre.toFixed(3))));
  setBreakVariant(p,0);
 }
 assert.ok(layouts.size>20,'no two waves alike: small barrels move from wave to wave');
});

test('HTs maintains a hollow reef line, intensifies at the double-up and closes out at the end',()=>{
 for(const seed of [1,7,31]){
  const p=createBreakProfile('hts',seed),center=newBreakSections(p).htsDoubleUp;
  const normal=sampleBreak(p,.08),double=sampleBreak(p,center),finish=sampleBreak(p,.99);
  assert.ok(double.height>normal.height*1.2&&double.projection>normal.projection*1.15);
  assert.ok(double.pace>normal.pace&&double.box>normal.box);
  assert.match(double.label,/Double-up/);
  for(let q=0;q<=1;q+=.01)assert.ok(sampleBreak(p,q).hollow>.75,`HTs opens too far at ${q}`);
  assert.ok(sampleBreak(p,.51).projection<normal.projection,'a quick-turn shoulder remains available');
  assert.match(finish.label,/inside closeout/);
  assert.ok(finish.pace>normal.pace*1.25&&finish.pitch>.99);
 }
});

test('Desert Point has four or five distinct turn windows and grows down the reef to twice its size (the Grower)',()=>{
 const counts=new Set<number>();let biggestGrower=0;
 for(let seed=1;seed<=80;seed++){
  const p=createBreakProfile('desert-point',seed),layout=newBreakSections(p);
  counts.add(layout.desertTurns.length);
  assert.ok(layout.desertTurns.length===4||layout.desertTurns.length===5);
  for(let i=0;i<layout.desertTurns.length;i++){
   const q=layout.desertTurns[i],turn=sampleBreak(p,q),tube=sampleBreak(p,q+.06);
   assert.ok(q>0&&q<.85);
   if(i)assert.ok(q-layout.desertTurns[i-1]>.1,'turn windows must remain separate');
   assert.ok(turn.hollow<.4&&turn.projection<.8&&tube.hollow>.9);
   assert.ok(turn.pace<tube.pace);assert.match(turn.label,/Turn window/);
  }
  // A grower (user, Oct 2026: "start 2m thens its 3m at half way then at 75% its 4m"): the wave swells all the way
  // down the reef, 1.5x by half way and twice the takeoff's size from 75% to the end, with the Grower's label from 85%.
  const start=sampleBreak(p,0).height;let previous=start;
  for(let q=.01;q<=1.00001;q+=.01){
   const section=sampleBreak(p,q);
   assert.ok(section.height>=previous*.97,`seed ${seed}: never shrinks by more than a turn window's dip (${q.toFixed(2)})`);previous=Math.max(previous,section.height);
   if(q>=.855)assert.match(section.label,q<.9?/Grower/:/Grower|Closeout/);
  }
  const half=sampleBreak(p,.5).height/start,late=sampleBreak(p,.75).height/start,held=sampleBreak(p,.9).height/start;
  assert.ok(Math.abs(half-1.5)<.08,`seed ${seed}: half way ${half.toFixed(2)}x`);assert.ok(Math.abs(late-2)<.1,`seed ${seed}: 75% ${late.toFixed(2)}x`);
  assert.ok(held>=late-.02&&held<=2.15,`seed ${seed}: held on into the Grower (${held.toFixed(2)}x)`);biggestGrower=Math.max(biggestGrower,held);
  // Its last section, on every wave: one big closeout to pull straight from (FINAL_CLOSEOUT).
  const end=sampleBreak(p,.99);assert.ok((end.closeout??0)>.99,`seed ${seed}: closes out at the end`);assert.match(end.label,/Closeout/);
 }
 assert.deepEqual([...counts].sort(),[4,5]);
 assert.ok(biggestGrower>1.95,'the Grower ends about twice the takeoff\'s size');
});

test('Teahupoo doubles the slab and ends in exactly one air-only ramp',()=>{
 for(const seed of [1,7,31]){
  const p=createBreakProfile('teahupoo',seed),events=breakOpportunities(p);
  assert.equal(events.filter(e=>e.kind==='air').length,1);
  assert.equal(events.find(e=>e.kind==='air')!.progress,.93);
  // The HUD section label was shortened; the PERFECT-catch rule lives in the break
  // description and is enforced by surf-teahupoo-finish.test.ts.
  assert.match(sampleBreak(p,.95).label,/Final super air/);
  assert.ok(sampleBreak(p,.95).hollow<.3);
  // Pacing (the user, Oct 29 2026: "short, intense"): one super-fast barrel the whole way to the final air ramp,
  // growing into the end bowl, ~20% bigger; no wall for turns.
  for(let q=0;q<.83;q+=.01){
   const section=sampleBreak(p,q),cue=breakCueAt(p,breakPosition(p,q));
   assert.ok(section.hollow>=.95&&section.pitch>=.95&&section.projection>=1.5,`barrel at ${q.toFixed(2)}`);
   assert.notEqual(cue?.kind,'air');
  }
  assert.ok(sampleBreak(p,.78).height>sampleBreak(p,.35).height*1.15,'the end bowl bigger');
  assert.ok(sampleBreak(p,.35).pace>1.3,'opening barrel is super fast');
  assert.ok(sampleBreak(p,.8).height>=sampleBreak(p,.35).height*1.18,'second barrel is about 20% bigger');
  assert.ok(sampleBreak(p,.8).pace>=sampleBreak(p,.35).pace,'and at least as fast');
  assert.ok(sampleBreak(p,.4).box>.9);
 }
});

test('new break cues are reproducible, ordered and tied to fixed down-line positions',()=>{
 for(const id of ids)for(const seed of [1,7,31]){
  const p=createBreakProfile(id,seed),events=breakOpportunities(p);
  assert.deepEqual(events,breakOpportunities(createBreakProfile(id,seed)));
  let previous=-Infinity;
  for(const event of events){
   assert.ok(event.progress>=0&&event.progress<=1&&event.progress>=previous);previous=event.progress;
   assert.ok(event.radius>0&&event.strength>0&&event.strength<=1);
   assert.ok(breakCueAt(p,breakPosition(p,event.progress))!.weight>=event.strength);
  }
 }
});

test('new profiles remain continuous through opening, turn, grower and finish transitions',()=>{
 const fields=['pace','height','wall','steepness','projection','hollow','pitch','box'] as const;
 for(const id of ids)for(const seed of [1,7,31]){
  const p=createBreakProfile(id,seed),layout=newBreakSections(p);
  const points=[0,.06,.08,.1,.12,.18,.2,.51,.72,.83,.85,.9,.92,.97,.98,1,1.1,
   layout.htsDoubleUp,...layout.snapperTubes,...layout.desertTurns];
  for(const q of points){
   const a=sampleBreak(p,q-1e-6),b=sampleBreak(p,q+1e-6);
   for(const key of fields){assert.ok(Number.isFinite(a[key])&&Number.isFinite(b[key]));near(a[key],b[key],.001);}
  }
 }
});

test('peel travel for every new break is monotone and invertible across all sections',()=>{
 for(const id of ids)for(const speed of [1.6,10.5,18]){
  const p=createBreakProfile(id,7);let previous=-Infinity;
  near(breakPeelPosition(p,0,speed)+16,breakPosition(p,0));
  for(let q=-.2;q<=1.2;q+=.01){
   const x=breakPosition(p,q),time=breakPeelTime(p,x,speed);
   near(breakProgress(p,x),q);assert.ok(time>previous);previous=time;
   near(breakPeelPosition(p,time,speed),x,1e-7);
  }
  const later=breakPeelPosition(p,30,speed);
  for(let t=30;t>=0;t-=.5)breakPeelPosition(p,t,speed);
  near(breakPeelPosition(p,30,speed),later);
 }
});

test('new break surfaces and shared rider contact remain finite and agree at demanding sections',()=>{
 for(const id of ids)for(const seed of [1,31]){
  const s:WaveSettings={...ridingDefaults,profile:createBreakProfile(id,seed)},p=s.profile!,layout=newBreakSections(p);
  const points=[0,.04,.1,.2,layout.htsDoubleUp,...layout.desertTurns,.85,.92,.99,1.05];
  for(const q of points){
   const x=breakPosition(p,q),time=at(s,q);
   for(let j=0;j<=70;j++)assert.ok(sampleTravellingWave(x,j/70,time,s).every(Number.isFinite),`${id}/${q}/${j}`);
   for(const u of [.04,.18,.225,.27]){
    const contact=faceContact(x,u,time,s);
    assert.ok(contact.valid,`${id}/${q}/${u} contact`);
    assert.deepEqual(contact.position.toArray(),sampleTravellingWave(x,u,time,s));
    for(const vector of [contact.normal,contact.along,contact.across]){
     assert.ok(vector.toArray().every(Number.isFinite));near(vector.length(),1,1e-7);
    }
    near(contact.normal.dot(contact.along),0,1e-7);
   }
   for(const u of [1/7,2/7,3/7,4/7,5/7,6/7]){
    const a=sampleTravellingWave(x,u-1e-7,time,s),b=sampleTravellingWave(x,u+1e-7,time,s);
    assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001,`${id}/${q}/${u} surface join`);
   }
  }
 }
});

test('Desert Point\'s Grower stops growing at 8 m and every wave ends in one big closeout (user, Oct 2026)',()=>{
 for(const variant of [1,2,3,7]){
  const p=createBreakProfile('desert-point',variant),sections=closeoutSections(p);
  assert.equal(sections.length,1,'one closeout, every wave');
  assert.ok(Math.abs((1-sections[0].start)*BREAK_CONFIG['desert-point'].length-FINAL_CLOSEOUT['desert-point']!.before)<1,'it shuts down 40 m from the end of the ride');
 }
 const p=createBreakProfile('desert-point',1),at=(height:number,q:number)=>localWaveSettings({...ridingDefaults,height,profile:p} as WaveSettings,breakPosition(p,q)).height;
 for(const height of [4,5,6])for(let q=0;q<=1.0001;q+=.05)assert.ok(at(height,q)<=8+1e-9,`${height} m session at ${q.toFixed(2)}: ${at(height,q).toFixed(2)} m`);
 assert.ok(at(6,.8)>7.9,'a big swell grows right up to the cap');
 assert.ok(at(2,.8)>3.9&&at(2,.8)<4.4,'a 2 m wave still doubles, well under the cap');
 assert.ok(at(2,.99)>at(2,.85)*1.08,'the closeout wall stands taller than the Grower before it');
});
