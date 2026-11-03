import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BEACH_PARK,beachPark,isBeachPark} from './beach-park';
import {BREAK_IDS,CLOSEOUTS,breakPosition,breakVariant,closeoutSections,createBreakProfile,sampleBreak,setBreakVariant,setWaveMoodOverride,waveMoods,type BreakId} from './break-profile';
import {LINE_SECTIONS,breakShoals,lineSectionConfig,wedgeMound,wedgeStackAt} from './line-sections';
import {breakDistance,localWaveSettings,ridingDefaults,waveColumn,waveLineSections,type WaveSettings} from './wave';
import {randomSections} from './section-callouts';

const dbah=(seed=1):WaveSettings=>({...ridingDefaults,height:2,profile:createBreakProfile('duranbah',seed)});
const WAVES=240;

test('Duranbah is a fun park: every wave rolls its own run of wedges, ramps, spines, closeout sections, barrels, deep gutters and fast hollow banks',()=>{
 const s=dbah(),p=s.profile!;
 assert.deepEqual(beachPark('duranbah',p.seed,0,p.length),[],'no wave (tests, tools, demo rides): as authored');
 assert.equal(waveLineSections(s).length,0);assert.deepEqual(waveMoods(p),[]);
 const count:Record<string,number>={wedge:0,section:0,backdoor:0,gutter:0,hollow:0,ramp:0,spine:0};
 const layouts=new Set<string>();let closed=0,fewest=Infinity;
 for(let v=1;v<=WAVES;v++){
  setBreakVariant(p,v);
  const park=beachPark('duranbah',p.seed,breakVariant(p),p.length);
  assert.deepEqual(beachPark('duranbah',p.seed,breakVariant(p),p.length),park,'the same wave, the same banks');
  for(let i=0;i<park.length;i++){
   const f=park[i],[w0,w1]=BEACH_PARK.window,len=(f.end-f.start)*p.length,[l0,l1]=BEACH_PARK.length[f.kind];
   assert.ok(f.start>=w0&&f.end<=w1,`wave ${v}: ${f.kind} inside the window`);
   assert.ok(len>=l0-1e-6&&len<=l1+1e-6,`wave ${v}: ${f.kind} ${len.toFixed(1)} m`);
   if(i>0){assert.notEqual(f.kind,park[i-1].kind,`wave ${v}: never the same twice in a row`);
    const gap=(f.start-park[i-1].end)*p.length;assert.ok(gap>=BEACH_PARK.gap[0]-1e-6&&gap<=BEACH_PARK.gap[1]+1e-6,`wave ${v}: ${gap.toFixed(1)} m between`);}
  }
  layouts.add(park.map(f=>f.kind+Math.round(f.start*p.length)).join(' '));
  const close=closeoutSections(p)[0],end=close?close.start:1;if(close)closed++;
  const secs=waveLineSections(s),moods=waveMoods(p).filter(m=>m.start<end);
  for(const o of secs)count[o.kind]++;for(const m of moods)count[m.kind]++;
  for(const f of park)if(f.kind==='spine'&&f.start<end)count.spine++;
  fewest=Math.min(fewest,secs.length+moods.length);
  // Every section breaks short of the closeout, where the wave shuts down.
  if(close)for(const o of secs)assert.ok(o.peak<breakPosition(p,close.start),`wave ${v}: its sections before its closeout`);
 }
 setBreakVariant(p,0);
 assert.ok(layouts.size>=WAVES*.98,`every takeoff different: ${layouts.size} layouts in ${WAVES} waves`);
 const per=(k:string)=>count[k]/WAVES;
 // Several closeouts and wedges a wave (user: "more closeout sections and unique wedging sections").
 assert.ok(per('wedge')>=1.4,`wedges: ${per('wedge').toFixed(2)} a wave`);
 assert.ok(per('section')>=1.1,`closeout sections: ${per('section').toFixed(2)} a wave`);
 assert.ok(per('section')+closed/WAVES>=1.8,'closeouts, the sections and the wave shutting down, nearly two a wave');
 for(const k of ['backdoor','gutter','hollow','ramp'])assert.ok(per(k)>=.6,`${k}: ${per(k).toFixed(2)} a wave`);
 // (A spine is the longest thing in the park: fewer fit.)
 assert.ok(per('spine')>=.35,`spines: ${per('spine').toFixed(2)} a wave`);
 assert.ok(fewest>=2,`never a plain wave: at least ${fewest} things on every one`);
 // Short, shifty rides: most waves shut down well before the old long wall's end.
 assert.ok(closed/WAVES>.62&&closed/WAVES<.85,`${closed} of ${WAVES} close out`);
});

test('Duranbah\'s rides are short: most waves shut down, none before 28% of the old wall, half of them by 60%',()=>{
 const p=createBreakProfile('duranbah',4),starts:number[]=[];
 assert.ok(CLOSEOUTS.breaks.includes('duranbah'));
 for(let v=1;v<=200;v++){setBreakVariant(p,v);for(const c of closeoutSections(p)){assert.ok(c.start>=.28-1e-9&&c.start<=.9,`wave ${v}: ${c.start}`);starts.push(c.start);}}
 setBreakVariant(p,0);
 starts.sort((a,b)=>a-b);
 assert.ok(starts.length>=120,`${starts.length} of 200 close out`);
 assert.ok(starts[Math.floor(starts.length/2)]<=.6,`half by ${starts[Math.floor(starts.length/2)].toFixed(2)}`);
});

/** The peel time at which column x is `d` m behind its breaking front (the curl's, or a section's arm). */
function timeAt(x:number,d:number,s:WaveSettings){
 let lo=-40,hi=400;for(let i=0;i<60;i++){const t=(lo+hi)/2;if(breakDistance(x,t,s)<d)lo=t;else hi=t;}return (lo+hi)/2;
}

test('a wedge stacks up out of nowhere ahead of the curl: lumpy, steep, thick and taller, a mound with no edge',()=>{
 const s=dbah(),p=s.profile!;let checked=0;
 for(let v=1;v<=80&&checked<12;v++){
  setBreakVariant(p,v);const secs=waveLineSections(s),wedge=secs.find(o=>o.kind==='wedge');if(!wedge)continue;
  const k=LINE_SECTIONS.kinds.wedge,steepest=Math.max(...Object.values(LINE_SECTIONS.kinds).map(o=>(o as {climb?:number}).climb??0));
  assert.ok(wedge.lift>=k.lift[0]*LINE_SECTIONS.strength[0]-1e-9&&wedge.lift<=k.lift[1]+1e-9,`wave ${v}: stacks ${wedge.lift}`);
  assert.ok(wedge.peakLead>3,`wave ${v}: it pitches ahead of the curl (${wedge.peakLead.toFixed(1)} m)`);
  // Its peak stands taller and steeper than the wave either side of its mound, the lumps on it: the swell's share
  // of a metre or more, whatever it stacks onto.
  const x=wedge.peak,mound=wedgeMound(wedge,s.height),stack=wedgeStackAt(secs,x,s.height),here=localWaveSettings(s,x);
  assert.ok(Math.abs(stack.metres-wedge.lift*s.height)<1e-9&&stack.metres>.5&&stack.lumps>.7,`wave ${v}: the peak carries its whole stack (${stack.metres.toFixed(2)} m)`);
  // (Steeper than the same spot would be without it: a wave character's soft stretch, 5198's mushy, stays softer.)
  const k0=LINE_SECTIONS.kinds.wedge as {steep?:number},steep=k0.steep;k0.steep=0;
  const plainSteep=localWaveSettings({...s},x).steepness;k0.steep=steep;
  assert.ok(here.steepness>=Math.min(1,plainSteep+.15),`wave ${v}: a steep peak (${here.steepness.toFixed(2)}, ${plainSteep.toFixed(2)} without it)`);
  // No corner in the water: its mound climbs no more than 10 cm a metre (break-pacing.ts NATURAL), and the wave
  // under it stays a wave.
  for(let at=x-mound.radius-2;at<x+mound.radius+2;at+=.5){
   const a=wedgeStackAt(secs,at,s.height).metres,b=wedgeStackAt(secs,at+.5,s.height).metres;
   // (Its own mound no steeper than a wedge's climb; beside a ramp's lump, no steeper than that.)
   const own=Math.abs(wedgeStackAt([wedge],at+.5,s.height).metres-wedgeStackAt([wedge],at,s.height).metres)/.5;
   assert.ok(own<=k.climb+1e-3,`wave ${v}: the mound's slope at ${at.toFixed(1)}: ${own.toFixed(3)} m/m`);
   assert.ok(Math.abs(b-a)/.5<=steepest+1e-3,`wave ${v}: the stacks' slope at ${at.toFixed(1)}: ${((b-a)/.5).toFixed(3)} m/m`);
   const ha=localWaveSettings(s,at).height,hb=localWaveSettings(s,at+.5).height;
   assert.ok(Math.abs(hb-ha)/.5<.2,`wave ${v}: the crest's slope at ${at.toFixed(1)}: ${((hb-ha)/.5).toFixed(3)} m/m`);
  }
  assert.equal(wedgeStackAt([wedge],x+mound.radius+.5,s.height).metres,0,'nothing beyond its mound');
  // Out of nowhere: far ahead of its pitch the column stands no taller than the wave would; at its pitch, its whole
  // stack. (Against the same column of the same wave with no stack.)
  const rise=(w:WaveSettings)=>waveColumn(x,timeAt(x,-2,w),w).h/waveColumn(x,timeAt(x,-24,w),w).h;
  const wedgeRise=rise(s),lift=wedge.lift;wedge.lift=0;const plainRise=rise({...s});wedge.lift=lift;
  assert.ok(wedgeRise>plainRise*(1+.8*stack.metres/(here.height-stack.metres)),`wave ${v}: it pops up (rises ${wedgeRise.toFixed(2)}x as its front nears; the plain wave ${plainRise.toFixed(2)}x)`);
  checked++;
 }
 setBreakVariant(p,0);
 assert.ok(checked>=8,`${checked} wedges checked`);
});

test('a deep gutter backs the wave off, slow, smaller and fat; a fast hollow bank races and throws hollow',()=>{
 const p=createBreakProfile('duranbah',2);
 // (A wave that doesn't close out there.)
 let v=1;for(;v<100;v++){setBreakVariant(p,v);if(!closeoutSections(p).some(c=>c.start<.6))break;}
 try{
  setWaveMoodOverride([]);const plain=sampleBreak(p,.45);
  setWaveMoodOverride([{kind:'gutter',start:.4,end:.5}]);const gutter=sampleBreak(p,.45);
  assert.ok(gutter.pace<plain.pace*.75,`slow: ${gutter.pace.toFixed(2)} against ${plain.pace.toFixed(2)}`);
  assert.ok(gutter.height<plain.height*.85,'smaller in the deep water');
  assert.equal(gutter.fat,1,'fat: no barrel to speak of');
  assert.match(gutter.label,/gutter/i);
  setWaveMoodOverride([{kind:'hollow',start:.4,end:.5}]);const fast=sampleBreak(p,.45);
  assert.ok(fast.pace>plain.pace*1.2,`it races: ${fast.pace.toFixed(2)}`);
  assert.ok(fast.hollow>plain.hollow+.1||fast.hollow===1,'hollower');assert.ok(fast.projection>plain.projection,'throws further');
  assert.match(fast.label,/hollow/i);
  // Their edges ease over metres, never a step.
  const size=(q:number,gutter:boolean)=>{setWaveMoodOverride(gutter?[{kind:'gutter',start:.4,end:.5}]:[]);return sampleBreak(p,q).height;};
  for(let q=.37;q<.53;q+=1/p.length){const a=size(q,true)/size(q,false),b=size(q+1/p.length,true)/size(q+1/p.length,false);assert.ok(Math.abs(b-a)<.025,`${q.toFixed(3)}: ${(b-a).toFixed(3)}`);}
 }finally{setWaveMoodOverride(undefined);setBreakVariant(p,0);}
});

test('laid out as a skate line: a fast bank sets up the kicker, never a kicker straight out of a gutter\'s deep water',()=>{
 const p=createBreakProfile('duranbah',5),after:Record<string,Record<string,number>>={};
 for(let v=1;v<=400;v++){
  const park=beachPark('duranbah',p.seed,v,p.length);
  for(let i=1;i<park.length;i++){const a=park[i-1].kind,b=park[i].kind;(after[a]??={})[b]=(after[a][b]??0)+1;
   assert.ok(!(a==='gutter'&&(b==='ramp'||b==='spine')),`wave ${v}: a ${b} straight out of a gutter, no speed to hit it`);}
 }
 const share=(a:string,b:string)=>(after[a]?.[b]??0)/Object.values(after[a]??{}).reduce((x,y)=>x+y,0);
 const elsewhere=['wedge','closeout','barrel'].map(a=>share(a,'ramp'));
 assert.ok(share('hollow','ramp')>1.5*Math.max(...elsewhere),`a ramp after a fast bank ${share('hollow','ramp').toFixed(2)}, after the rest at most ${Math.max(...elsewhere).toFixed(2)}`);
 assert.ok(share('gutter','wedge')>share('closeout','wedge'),'a wedge pops up out of a gutter more than anywhere');
});

test('a spine is two wedges back to back, a dip between their peaks; a backwash ramp a small sharp lump',()=>{
 const s=dbah(),p=s.profile!;let spines=0,ramps=0;
 for(let v=1;v<=120;v++){
  setBreakVariant(p,v);const secs=waveLineSections(s);
  for(const f of beachPark('duranbah',p.seed,v,p.length)){
   const x0=breakPosition(p,f.start),x1=breakPosition(p,f.end),mine=secs.filter(o=>o.peak>=x0&&o.peak<=x1);
   if(f.kind==='spine'&&mine.length===2){
    const [a,b]=mine,top=Math.min(wedgeStackAt(secs,a.peak,s.height).metres,wedgeStackAt(secs,b.peak,s.height).metres);
    assert.ok(a.kind==='wedge'&&b.kind==='wedge');
    assert.ok(wedgeStackAt(secs,(a.peak+b.peak)/2,s.height).metres<top*.8,`wave ${v}: a dip between its peaks`);
    spines++;
   }
   if(f.kind==='ramp'&&mine.length===1){
    const r=mine[0],w=LINE_SECTIONS.kinds.wedge;
    assert.equal(r.kind,'ramp');assert.ok(r.lift>0&&r.lift<w.lift[0],'lower than any wedge');
    assert.ok(wedgeMound(r,s.height).radius<w.spread,'and shorter');
    ramps++;
   }
  }
 }
 setBreakVariant(p,0);
 assert.ok(spines>=20&&ramps>=40,`${spines} spines, ${ramps} ramps`);
});

test('the commentator calls Duranbah\'s wedges, gutters (mushy) and fast hollow banks (speed) as they come',()=>{
 const s=dbah(3),p=s.profile!,calls=new Set<string>();
 for(let v=1;v<=40;v++){setBreakVariant(p,v);for(const c of randomSections(p,s))calls.add(c.kind);}
 setBreakVariant(p,0);
 for(const k of ['wedge','ramp','fastSection','backdoorSection','mush','speed','closeout'])assert.ok(calls.has(k),`calls a ${k}`);
});

test('the other breaks are as they were: no park, their seabed\'s shoals the same under every wave, their moods only race and fat',()=>{
 assert.deepEqual(BREAK_IDS.filter(isBeachPark),['duranbah']);
 for(const id of BREAK_IDS){
  if(id==='duranbah')continue;
  const s:WaveSettings={...ridingDefaults,height:3,profile:createBreakProfile(id,1)},p=s.profile!;
  assert.ok(!lineSectionConfig(id).park,id);
  const seabed=breakShoals(p,s.speed,s.waveSpeed/3.6);
  assert.ok(!seabed.some(o=>o.kind==='wedge'),`${id}: no wedges off its seabed`);
  for(const v of [1,5,9]){
   setBreakVariant(p,v);
   assert.equal(beachPark(id as BreakId,p.seed,v,p.length).length,0);
   assert.equal(breakShoals(p,s.speed,s.waveSpeed/3.6,v),seabed,`${id}: the same seabed`);
   for(const m of waveMoods(p))assert.ok(m.kind==='race'||m.kind==='fat',`${id}: ${m.kind}`);
   for(const o of waveLineSections(s))assert.equal(o.lift,0,`${id}: nothing stacks`);
  }
  setBreakVariant(p,0);
 }
});
