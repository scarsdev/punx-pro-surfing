import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,createBreakProfile,sampleBreak,setBreakVariant,setBreakLandEnd,breakPacingLayout,breakPeelTime,breakPosition,closeoutSections,rideWaveVariant,racingStretches,PEEL_PACE,type BreakId} from './break-profile';
import {BREAK_PACING,NATURAL,PACING_DEFAULTS,PACING_EVENTS,SHOREBREAK,SNAPPER_SUPERBANK,WAVE_CHARACTER_STEP,waveCharacterHash} from './break-pacing';
import {A_FRAME_AXIS} from './reef-topography';
import {scoreBarrel,backdoorScore,BACKDOOR_BONUS} from './surf-scoring';
import {randomSections} from './section-callouts';
import {breakOpportunities} from './break-cues';
import {waveQuality} from './wave-quality';
const BREAK_LENGTH={snapper:SNAPPER_SUPERBANK.length,jbay:624,sunset:240} as const;
import {ridingDefaults,localWaveSettings,foamColumn,surfaceFoamAt,peelPosition,waveLifecycle,aFramePeak,breakDistance} from './wave';

const paced=Object.keys(BREAK_PACING) as BreakId[];
const shapeAt=(id:BreakId,variant:number,q:number)=>{const p=createBreakProfile(id,1);setBreakVariant(p,variant);const s=sampleBreak(p,q);setBreakVariant(p,0);return s;};

test('no two waves alike: every wave moves its stretches, sizes and barrels; the same wave is the same every time',()=>{
 for(const id of paced){
  const profiles=new Set<string>();
  for(let variant=1;variant<=12;variant++){
   const key=Array.from({length:40},(_,i)=>{const s=shapeAt(id,variant,i/40);return `${s.height.toFixed(3)}:${s.projection.toFixed(3)}:${s.pace.toFixed(3)}`;}).join('|');
   profiles.add(key);
   assert.equal(key,Array.from({length:40},(_,i)=>{const s=shapeAt(id,variant,i/40);return `${s.height.toFixed(3)}:${s.projection.toFixed(3)}:${s.pace.toFixed(3)}`;}).join('|'),`${id}: wave ${variant} is deterministic`);
  }
  assert.equal(profiles.size,12,`${id}: twelve waves, twelve different waves`);
 }
});

test('Snapper, J-Bay and Sunset roll patches of rolling whitewater with no barrel, often sucking up into a barrel straight after',()=>{
 for(const id of ['snapper','jbay','sunset'] as const){
  let patches=0,reforms=0;
  for(let variant=1;variant<=30;variant++){
   const p=createBreakProfile(id,1);setBreakVariant(p,variant);const layout=breakPacingLayout(p)!;
   for(const c of layout.crumbles){
    patches++;const s=sampleBreak(p,c.centre);
    assert.ok((s.whitewater??0)>.9&&s.hollow<.05&&s.projection<.6,`${id} wave ${variant}: rolling whitewater has no barrel`);
    if(layout.pulses.some(o=>o.label?.startsWith('Sucking up')&&Math.abs(o.centre-o.half-c.centre-c.half)<1e-9))reforms++;
   }
   setBreakVariant(p,0);
  }
  // (Sunset's real-sized ride, 240 m, has room for fewer than the long points'.)
  assert.ok(patches>=(id==='sunset'?12:20),`${id}: rolling whitewater on most waves (${patches})`);
  assert.ok(reforms>0&&reforms<patches,`${id}: some patches suck up into a barrel, some don't`);
 }
});

test('rolling whitewater spills foam down the face ahead of the break, where a barrel would otherwise stand',()=>{
 const p=createBreakProfile('waimea',1),s={...ridingDefaults,profile:p};
 // The wave's peel time when the break is `lead` metres behind x (foamColumn's clock).
 const when=(x:number,lead:number)=>{let lo=0,hi=400;for(let i=0;i<60;i++){const t=(lo+hi)/2;if(peelPosition(waveLifecycle(t,s).peelTime,s)<x-lead)lo=t;else hi=t;}return waveLifecycle((lo+hi)/2,s).peelTime;};
 // After Waimea's mega barrel it rolls out into whitewater: foam on the face ahead of the break.
 const white=breakPosition(p,.43),tube=breakPosition(p,.15);
 assert.ok(surfaceFoamAt(foamColumn(white,when(white,20),s),.22)>.6,'the face is foam');
 assert.ok(surfaceFoamAt(foamColumn(tube,when(tube,20),s),.22)<.2,'the barrel stretch ahead of the break is clean water');
 assert.ok(localWaveSettings(s,white).hollow<.05&&localWaveSettings(s,tube).hollow>.9);
});

test('Waimea: the huge drop into a mega barrel for the first 40%, foam, then a draining shorebreak barrel that closes out before the sand',()=>{
 for(const variant of [0,3,9]){
  const p=createBreakProfile('waimea',1);setBreakVariant(p,variant);const s={...ridingDefaults,profile:p};
  // (Each wave moves the stretches a little: the foam is wherever it is most broken, between the two barrels.)
  const mega=sampleBreak(p,.15),late=sampleBreak(p,.34),shore=sampleBreak(p,.55),deep=sampleBreak(p,.68);
  const white=[.39,.41,.43,.45,.47,.49].map(q=>sampleBreak(p,q)).reduce((a,b)=>(b.whitewater??0)>(a.whitewater??0)?b:a);
  assert.ok(mega.hollow>.95&&mega.height>1.3&&late.hollow>.95,'the huge drop into a mega barrel, still barrelling at a third of the ride');
  assert.ok((white.whitewater??0)>.7&&white.hollow<.05,'then it dissipates into foam');
  assert.ok((shore.shorebreak??0)>.9&&shore.hollow>.95&&deep.hollow>.95&&!((shore.whitewater??0)>.15),'then the shorebreak: a hollow barrel, no foam');
  assert.ok(localWaveSettings(s,breakPosition(p,.6)).thickness>localWaveSettings(s,breakPosition(p,.15)).thickness,'draining off the sand: a thicker lip than even the mega barrel');
  assert.equal(breakOpportunities(p).at(-1)!.kind,'barrel','its last section is the barrel (no launch ramp: the Super Wedge is off)');
  const [dump]=closeoutSections(p);assert.ok(dump&&Math.abs((1-dump.start)*416-SHOREBREAK.dump)<1e-6,'it closes out before the sand');
  assert.ok((sampleBreak(p,.99).closeout??0)>.99);
  // Where the real coast ends the ride (~334 m in the game), it closes out just before the sand, in the barrel stretch.
  setBreakLandEnd(p,.755);const [shut]=closeoutSections(p);
  assert.ok(shut.start<.755&&shut.start>.46,'the closeout comes in the shorebreak, before the sand');
  setBreakLandEnd(p,undefined);setBreakVariant(p,0);
 }
});

test('each stretch rolls its own mix of sections from its pool, clear of air sections, never the same mix twice',()=>{
 for(const id of ['snapper','jbay','sunset'] as const){
  const kinds=new Set<string>(),mixes=new Set<string>();
  for(let variant=1;variant<=40;variant++){
   const p=createBreakProfile(id,1);setBreakVariant(p,variant);const layout=breakPacingLayout(p)!;
   for(const ev of layout.events){
    kinds.add(ev.kind);
    const home=layout.stretches.find(s=>ev.centre>=s.from&&ev.centre<s.to)!;
    assert.ok(home.stretch.events?.pool[ev.kind],`${id}: ${ev.kind} only where its stretch's pool has it`);
    const shape=sampleBreak(p,ev.centre);assert.match(shape.label,/·/);
   }
   mixes.add(layout.events.map(e=>`${e.kind}@${e.centre.toFixed(2)}`).join(','));
   setBreakVariant(p,0);
  }
  assert.ok(kinds.size>=5,`${id}: a wide variety of sections (${[...kinds].join(', ')})`);
  assert.ok(mixes.size>=34,`${id}: forty waves, (nearly) forty different mixes (${mixes.size})`);
 }
});

test('a fresh random wave on every takeoff; test rides as authored; an async heat shares wave N',()=>{
 assert.equal(rideWaveVariant({test:true}),0);
 assert.equal(rideWaveVariant({shared:true,waveIndex:4,seed:2001}),rideWaveVariant({shared:true,waveIndex:4,seed:2001}),'every player gets the same heat wave');
 const seen=new Set(Array.from({length:50},()=>rideWaveVariant({})));
 assert.ok(seen.size>=49&&[...seen].every(v=>v>=1&&v<0x7fffffff),'random, never the authored wave');
 assert.equal(rideWaveVariant({},()=>0),1);assert.ok(rideWaveVariant({},()=>.999999999)<=0x7ffffffe);
});

test('waves change size: shrinking stretches and double-ups twice the size, each double-up behind a fast-closing back door',()=>{
 let doubles=0,shrinks=0;
 for(const id of ['snapper','jbay','sunset'] as const)for(let variant=1;variant<=40;variant++){
  if(waveQuality(variant)!=='clean')continue; // (a poor wave, wave-quality.ts, isn't the break's script)
  const p=createBreakProfile(id,1);setBreakVariant(p,variant);const layout=breakPacingLayout(p)!;
  for(const ev of layout.events){
   const at=sampleBreak(p,ev.centre),base=1/(layout.size||1);
   if(ev.kind==='double'){
    doubles++;assert.ok(at.height*base>1.85&&at.hollow>.95&&at.projection>1.8,`${id} wave ${variant}: twice the size, a giant wide barrel`);
    assert.ok((at.backdoor??0)>.9,'its barrel is a backdoor barrel');
    // The back door: just before it the lip races down the face.
    const door=sampleBreak(p,ev.centre-ev.half-10/BREAK_LENGTH[id]);assert.ok(door.pace/(door.surge??1)>1.8,`${id} wave ${variant}: the back door closes fast (${door.pace.toFixed(2)})`);
    assert.ok(!(door.backdoor??0),'the door itself is not the barrel');
   }
   // (Within a natural run of a double-up it is still coming down off it: NATURAL.)
   const afterDouble=layout.events.some(o=>(o.kind==='double'||o.kind==='doubleUp')&&Math.abs(o.centre-ev.centre)*BREAK_LENGTH[id]<NATURAL.run);
   if(ev.kind==='shrink'){shrinks++;assert.ok(at.height*base<(afterDouble?.75:.65)&&at.hollow<.3,`${id} wave ${variant}: the wave backs off small`);}
  }
  setBreakVariant(p,0);
 }
 assert.ok(doubles>=10&&shrinks>=10,`double-ups ${doubles}, shrinks ${shrinks}`);
});

test('a backdoor barrel banks at twice the points, named for it; other barrels and moves are unchanged',()=>{
 const barrel=scoreBarrel({duration:3,danger:.4,slip:.1,exitSpeed:11,clean:true,depth:.6});
 const back=backdoorScore(barrel,true);
 assert.equal(back.points,Math.round(barrel.points*BACKDOOR_BONUS));assert.equal(back.backdoor,true);assert.match(back.name,/^Backdoor /);assert.match(back.detail,/Backdoor ×2/);
 assert.deepEqual(backdoorScore(barrel,false),barrel);
 assert.deepEqual(backdoorScore({...barrel,kind:'air'} as typeof barrel,true),{...barrel,kind:'air'});
});

test('Macaronis: some waves are perfect, the rest roll wedges, double-ups, slow and fast hollow sections as they are surfed',()=>{
 const named={wedge:['wedge'],doubleUp:['doubleUp','double'],slow:['mush','shrink'],fastHollow:['speed']} as const;
 let perfect=0,waves=0;const seen=new Set<string>(),mixes=new Set<string>();
 for(let variant=1;variant<=60;variant++){
  if(waveQuality(variant)!=='clean')continue; // (a poor wave, wave-quality.ts, isn't the break's script)
  waves++;
  const p=createBreakProfile('macaronis',1);setBreakVariant(p,variant);const layout=breakPacingLayout(p)!,tube=layout.stretches[1];
  assert.ok(sampleBreak(p,tube.from+26/416).hollow>.9,`wave ${variant}: a tube off the takeoff`);
  if(layout.perfect){
   perfect++;
   assert.equal(layout.crumbles.length,0,'a perfect wave has no rolling whitewater');
   assert.ok(layout.events.every(e=>PACING_DEFAULTS.perfect.kinds.includes(e.kind)),'nor any flaw: only tube sections');
   assert.ok(layout.stretches.every(s=>s.strength>=1),'and nothing weaker than authored');
   assert.deepEqual(racingStretches(p),[],'its peel never races');
   for(let q=.12;q<=1;q+=.01)assert.ok(Math.abs((sampleBreak(p,q).surge??1)-1)<.1,'it peels evenly');
  }else for(const [name,kinds] of Object.entries(named))if(layout.events.some(e=>(kinds as readonly string[]).includes(e.kind)))seen.add(name);
  mixes.add(layout.events.map(e=>`${e.kind}@${e.centre.toFixed(2)}`).join(','));
  setBreakVariant(p,0);
 }
 assert.ok(perfect>=10&&perfect<=30,`some waves are perfect, most aren't (${perfect}/60)`);
 assert.deepEqual([...seen].sort(),['doubleUp','fastHollow','slow','wedge'],'the others roll every kind of section');
 assert.ok(mixes.size>=waves-5,`never the same wave twice (${mixes.size}/${waves})`);
});

test('Nias (the user, Oct 27 2026): a big fat paddle-in, then it suddenly triple sucks and barrels like Teahupoʻo, peels off really fast for 250 m, then fizzles out into deep water and back to nothing',()=>{
 const L=364,tube=new Set(['speed','long','wide','narrow']);
 for(let variant=0;variant<=30;variant++){
  if(waveQuality(variant)!=='clean')continue; // (a poor wave, wave-quality.ts, isn't the break's script)
  const p=createBreakProfile('nias',1);setBreakVariant(p,variant);const size=breakPacingLayout(p)!.size,s={...ridingDefaults,profile:p};
  const at=(m:number)=>sampleBreak(p,m/L),lip=(m:number)=>localWaveSettings(s,breakPosition(p,m/L)).thickness;
  const pace=(o:ReturnType<typeof at>)=>o.pace/(o.surge??1);
  // A big, soft wall to paddle into, hardly drawing, peeling slower than the barrel it turns into.
  const fat=at(12);
  assert.ok(fat.height>1.15*size&&fat.hollow<.5&&fat.pitch<.6&&(fat.suck??1)<.5,`wave ${variant}: a big fat paddle-in`);
  // The suck: square, thick-lipped, the reef drawn off harder than anywhere (reef-draw.ts, suck-shelf.ts).
  const suck=at(50);
  assert.ok(suck.hollow>.9&&suck.box>.9&&suck.projection>2&&(suck.heavy??1)>=2.3&&(suck.suck??1)>1.9,`wave ${variant}: the triple suck`);
  // The freight train, to 250 m from the suck (ends ~288 m, eased over the last ~20): hollow, heavy, drawn below sea
  // level, peeling really fast.
  const paces:number[]=[];
  for(let m=80;m<=265;m+=5){const sec=at(m);paces.push(pace(sec));
   assert.ok(sec.hollow>.8&&(sec.heavy??1)>=2&&(sec.suck??1)>1.15&&lip(m)>lip(12)*1.6,`wave ${variant}: the freight train at ${m} m`);}
  paces.sort((a,b)=>a-b);
  assert.ok(paces[paces.length>>1]>2.6&&paces[paces.length>>1]>pace(fat)*1.4,`wave ${variant}: it peels off really fast (median ${paces[paces.length>>1].toFixed(2)})`);
  // Then it backs off over the deep channel to a swell, no longer drawing.
  const backing=at(310),gone=at(350);
  assert.ok(backing.height<.8*size&&backing.hollow<.3,`wave ${variant}: it backs off into deep water`);
  assert.ok(gone.height<.45*size&&gone.hollow<.1&&(gone.suck??1)<.05,`wave ${variant}: back to nothing`);
  // Nothing random in the paddle-in or the suck; only tube sections in the train.
  for(const o of randomSections(p)){assert.ok(o.start>breakPosition(p,.16),`wave ${variant}: ${o.kind} in the paddle-in or the suck`);assert.ok(tube.has(o.kind),`wave ${variant}: a ${o.kind} in the freight train`);}
  setBreakVariant(p,0);
 }
});

test('Duranbah: every wave one of six characters, never the same one twice in a row, each clearly itself; the A-frame peak stays put',()=>{
 const L=390,p=createBreakProfile('duranbah',1),s={...ridingDefaults,profile:p};
 assert.ok(WAVE_CHARACTER_STEP>0&&WAVE_CHARACTER_STEP<.38,'heat waves N and N+1 (.38 apart) never share one either');
 for(let n=0;n<60;n++){setBreakVariant(p,rideWaveVariant({shared:true,waveIndex:n,seed:2001}));const a=breakPacingLayout(p)!.character;setBreakVariant(p,rideWaveVariant({shared:true,waveIndex:n+1,seed:2001}));assert.notEqual(breakPacingLayout(p)!.character,a,`heat waves ${n + 1} and ${n + 2}`);}
 // Takeoffs as the game draws them (a seeded random source in place of the crypto one).
 let seed=7;const random=()=>(seed=seed*48271%2147483647)/2147483647;
 const waves=new Map<string,number[]>();let last='',sizes:number[]=[];
 for(let n=0;n<240;n++){
  const v=rideWaveVariant({},random);setBreakVariant(p,v);const layout=breakPacingLayout(p)!,c=layout.character!;
  assert.notEqual(c,last,`takeoff ${n}: a different kind of wave from the last`);last=c;
  // (Each character's own checks below on its good waves: a poor one, wave-quality.ts, isn't the character's script.)
  if(waveQuality(v)==='clean')waves.set(c,[...(waves.get(c)??[]),v]);sizes.push(layout.size);
  // No air ramp's launch (18 m before the lip) or landing (33 m after) has a barrel on it.
  const airs=layout.stretches.flatMap(o=>o.stretch.cue==='air'?(o.stretch.airs??[.5]).map(at=>o.from+(o.to-o.from)*at):[]);
  const barrels=[...layout.events.filter(e=>(PACING_EVENTS[e.kind] as {cue?:string}).cue==='barrel').map(e=>[e.centre-e.half-((PACING_EVENTS[e.kind] as {door?:{length:number}}).door?.length??0)/L,e.centre+e.half]),
   ...layout.pulses.map(o=>[o.centre-o.half,o.centre+o.half]),...breakOpportunities(p).filter(o=>o.kind==='barrel').map(o=>[o.progress-o.radius/L,o.progress+o.radius/L])];
  for(const at of airs)for(const [u,w] of barrels)assert.ok(w<=at-18/L||u>=at+33/L,`${c} wave ${v}: a barrel at ${Math.round(u*L)}-${Math.round(w*L)} m on the air at ${Math.round(at*L)} m`);
  if(n<40)assert.ok(Math.abs(aFramePeak(s)-A_FRAME_AXIS)<1.6,`${c} wave ${v}: the peak at ${aFramePeak(s).toFixed(1)} stays on the bank's fold`);
 }
 assert.deepEqual([...waves.keys()].sort(),['banks','bomb','closeout','mushy','racer','runner']);
 assert.ok(Math.min(...sizes)<.88&&Math.max(...sizes)>1.3,'small days and big sets');
 const along=(v:number)=>{setBreakVariant(p,v);const layout=breakPacingLayout(p)!,close=closeoutSections(p)[0];
  return {layout,close,at:Array.from({length:L/2},(_,i)=>i*2/L).filter(q=>!close||q<close.start-10/L).map(q=>sampleBreak(p,q))};};
 for(const v of waves.get('bomb')!){const {layout,at}=along(v);
  assert.ok(layout.size>=1.12&&at.some(o=>o.height>1.6*layout.size&&(o.heavy??1)>1.95&&o.hollow>.95),`bomb ${v}: a giant barrel with the thickest lip`);
  assert.ok(at.some(o=>o.pace<.75),`bomb ${v}: it backs off after`);}
 for(const v of waves.get('mushy')!){const {layout,at}=along(v),small=at.findIndex(o=>o.pace<.75&&o.height<.7*layout.size);
  assert.ok(at.some(o=>o.pace<.65)&&small>0&&at.slice(small).some(o=>o.height>1.35*layout.size),`mushy ${v}: slow and fat, nearly gone, then the inside wedge jacks`);}
 for(const v of waves.get('racer')!){const {at}=along(v);
  assert.equal(breakOpportunities(p).filter(o=>o.kind==='air').length,3,`racer ${v}: three ramps`);assert.ok(at.some(o=>o.pace>1.6),`racer ${v}: it races`);}
 const closed=(c:string)=>waves.get(c)!.filter(v=>along(v).close).length/waves.get(c)!.length;
 assert.ok(closed('closeout')>.8&&closed('banks')>.5&&closed('banks')<.95,'a closeout set nearly always shuts down; the banks on most waves (a beach break: beach-park.ts)');
 for(const v of waves.get('runner')!){const {close}=along(v);assert.ok(!close,`runner ${v}: it never closes out`);}
 setBreakVariant(p,0);
 assert.equal(breakPacingLayout(p)!.character,undefined,'without a variant: the classic banks as authored');
 assert.ok(waveCharacterHash(1)!==waveCharacterHash(2));
});

test('G-Land: freight-train barrels, fast and heavy, and super-slow stalls in turn, over and over, with double-up wedges thrown in',()=>{
 const L=780,kinds=new Set<string>();let events=0;
 for(let variant=0;variant<=30;variant++){
  if(waveQuality(variant)!=='clean')continue; // (a poor wave, wave-quality.ts, isn't the break's script)
  const p=createBreakProfile('g-land',1);setBreakVariant(p,variant);
  // Down the wave every 2 m: the freight trains and the stalls in turn.
  const runs:string[]=[];
  // (Its stalls super slow against its own pace: the whole cycle runs 1.5x since it went expert-only.)
  for(let m=0;m<=L;m+=2){const s=sampleBreak(p,m/L),kind=s.hollow>.9&&(s.heavy??1)>1.5?'train':s.pace<.7*(BREAK_PACING['g-land']!.pace??1)&&s.hollow<.35?'stall':'';if(kind&&runs.at(-1)!==kind)runs.push(kind);}
  assert.ok(runs[0]==='train'&&runs.filter(k=>k==='train').length>=5&&runs.filter(k=>k==='stall').length>=5,`wave ${variant}: over and over (${runs.join(' ')})`);
  // Each train's barrel opens fast (a double-up, slower and bigger, only comes later in it).
  for(const o of breakOpportunities(p).filter(c=>c.kind==='barrel'&&c.strength===1))assert.ok(sampleBreak(p,o.progress).pace>1.25,`wave ${variant}: a fast freight train`);
  for(const e of breakPacingLayout(p)!.events){kinds.add(e.kind);events++;}
  setBreakVariant(p,0);
 }
 assert.deepEqual([...kinds].sort(),['doubleUp','wedge'],'double-ups and wedges thrown in');
 assert.ok(events/31>=1.5,`some on every wave (${(events/31).toFixed(1)} a wave)`);
});

test('Beran Island: out of the pass thick and square, a long fast tube down the reef, double-sections on many waves',()=>{
 const L=600;let doubles=0;
 for(let variant=0;variant<=40;variant++){
  if(waveQuality(variant)!=='clean')continue; // (a poor wave, wave-quality.ts, isn't the break's script)
  const p=createBreakProfile('beran',1);setBreakVariant(p,variant);const layout=breakPacingLayout(p)!,size=layout.size,at=(m:number)=>sampleBreak(p,m/L);
  const pass=at(30);assert.ok(pass.hollow>.9&&(pass.heavy??1)>1.6&&pass.height>1.1*size,`wave ${variant}: the pass stands up thick and square`);
  const run=Array.from({length:16},(_,i)=>at(90+i*10)).map(s=>s.pace).sort((a,b)=>a-b);
  assert.ok(run[8]>1.25,`wave ${variant}: running like Kirra (${run[8].toFixed(2)})`);
  if(layout.events.some(e=>e.kind==='doubleUp'||e.kind==='double'))doubles++;
  setBreakVariant(p,0);
 }
 assert.ok(doubles>=12&&doubles<=36,`double-sections on many waves, not all (${doubles}/41)`);
});

const medianPace=(id:BreakId)=>{const p=createBreakProfile(id,1),paces:number[]=[];for(let v=1;v<=12;v++){if(waveQuality(v)!=='clean')continue;setBreakVariant(p,v);for(let q=.05;q<.95;q+=.05)paces.push(sampleBreak(p,q).pace);}setBreakVariant(p,0);paces.sort((a,b)=>a-b);return paces[paces.length>>1];};
test('Nias runs like a point: nothing breaks ahead of its curl down the line, no closeouts (the user, Oct 27 2026)',()=>{
 for(let variant=1;variant<=12;variant++){
  const p=createBreakProfile('nias',1);setBreakVariant(p,variant);const s={...ridingDefaults,height:5,profile:p};
  assert.equal(closeoutSections(p).length,0,`wave ${variant}: a closeout`);
  for(let x=breakPosition(p,0);x<breakPosition(p,.95);x+=4){
   const peel=waveLifecycle(40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(p,x,s.speed),s).peelTime;
   for(let ahead=4;ahead<=60;ahead+=4)assert.ok(breakDistance(x+ahead,peel,s)<=0,`wave ${variant}: broken ${ahead} m ahead of the curl at ${x.toFixed(0)}`);
  }
  setBreakVariant(p,0);
 }
});
test('Beran Island peels faster than any other break but Nias (user: "really really fast")',()=>{
 const beran=medianPace('beran');
 for(const id of BREAK_IDS)if(id!=='beran'&&id!=='nias')assert.ok(beran>medianPace(id),`${id}: ${medianPace(id).toFixed(2)} against Beran's ${beran.toFixed(2)}`);
});
test('Nias, HT\'s and Cloudbreak peel 25% faster (user, Oct 27 2026), Nias the fastest break of all',()=>{
 const nias=medianPace('nias');
 for(const id of BREAK_IDS)if(id!=='nias')assert.ok(nias>medianPace(id),`${id}: ${medianPace(id).toFixed(2)} against Nias's ${nias.toFixed(2)}`);
 const niasPace=BREAK_PACING.nias!.pace!;
 try{(BREAK_PACING.nias as {pace?:number}).pace=2;assert.ok(nias/medianPace('nias')>1.2,`Nias ${(nias/medianPace('nias')).toFixed(2)}x its 2x`);}
 finally{(BREAK_PACING.nias as {pace?:number}).pace=niasPace;}
 for(const id of ['hts','cloudbreak'] as const){
  const faster=medianPace(id),was=PEEL_PACE[id];
  try{delete PEEL_PACE[id];const ratio=faster/medianPace(id);assert.ok(ratio>1.2&&ratio<1.3,`${id}: ${ratio.toFixed(2)}x its own pace`);}
  finally{PEEL_PACE[id]=was;}
 }
});
test('Waimea peels like a huge big-wave spot: behind only Beran and Nias (user: 40% faster; Nias 2x)',()=>{
 const waimea=medianPace('waimea');
 assert.ok(waimea>=1.7,`Waimea's median pace ${waimea.toFixed(2)} (was 1.26)`);
 assert.ok(medianPace('nias')>waimea,'Nias peels twice as fast as it did, faster than Waimea');
 for(const id of BREAK_IDS)if(id!=='beran'&&id!=='waimea'&&id!=='nias')assert.ok(waimea>medianPace(id),`${id}: ${medianPace(id).toFixed(2)} against Waimea's ${waimea.toFixed(2)}`);
});
