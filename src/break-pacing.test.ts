import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,createBreakProfile,sampleBreak,setBreakVariant,setBreakLandEnd,breakPacingLayout,breakPosition,closeoutSections,rideWaveVariant,racingStretches,type BreakId} from './break-profile';
import {BREAK_PACING,PACING_DEFAULTS,SHOREBREAK,SNAPPER_SUPERBANK} from './break-pacing';
import {scoreBarrel,backdoorScore,BACKDOOR_BONUS} from './surf-scoring';
import {randomSections} from './section-callouts';
import {breakOpportunities} from './break-cues';
const BREAK_LENGTH={snapper:SNAPPER_SUPERBANK.length,jbay:624,sunset:240} as const;
import {ridingDefaults,localWaveSettings,foamColumn,surfaceFoamAt,peelPosition,waveLifecycle} from './wave';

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
   if(ev.kind==='shrink'){shrinks++;assert.ok(at.height*base<.65&&at.hollow<.3,`${id} wave ${variant}: the wave backs off small`);}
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
 let perfect=0;const seen=new Set<string>(),mixes=new Set<string>();
 for(let variant=1;variant<=60;variant++){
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
 assert.ok(mixes.size>=55,`never the same wave twice (${mixes.size}/60)`);
});

test('Nias: a regular-size paddle-in, a huge double-up wedge 20 m in, the heaviest barrel for ~100 m, then random wedges, slow-downs and craziness',()=>{
 const L=364,kinds=new Set<string>();
 for(let variant=0;variant<=30;variant++){
  const p=createBreakProfile('nias',1);setBreakVariant(p,variant);const size=breakPacingLayout(p)!.size,s={...ridingDefaults,profile:p};
  const at=(m:number)=>sampleBreak(p,m/L),lip=(m:number)=>localWaveSettings(s,breakPosition(p,m/L)).thickness;
  assert.ok(at(5).height<1.1*size,`wave ${variant}: a regular-size paddle-in`);
  assert.ok(at(30).height>1.4*size,`wave ${variant}: the double-up wedge jacks 20 m in`);
  for(let m=55;m<=115;m+=10){const sec=at(m);
   assert.ok(sec.height>1.75*size&&sec.hollow>.9&&(sec.heavy??1)>=1.9&&lip(m)>lip(5)*1.6,`wave ${variant}: a huge barrel with the heaviest lip at ${m} m`);}
  const random=randomSections(p);
  assert.ok(random.every(o=>o.start>breakPosition(p,.36)),'nothing random in the takeoff, the wedge or the barrel');
  if(variant)assert.ok(random.length>=2,`wave ${variant}: random sections after the barrel (${random.length})`);
  for(const o of random)kinds.add(o.kind);
  setBreakVariant(p,0);
 }
 for(const k of ['wedge','mush','doubleUp','speed'])assert.ok(kinds.has(k),`${k} comes up after the barrel`);
});

test('G-Land: freight-train barrels, fast and heavy, and super-slow stalls in turn, over and over, with double-up wedges thrown in',()=>{
 const L=780,kinds=new Set<string>();let events=0;
 for(let variant=0;variant<=30;variant++){
  const p=createBreakProfile('g-land',1);setBreakVariant(p,variant);
  // Down the wave every 2 m: the freight trains and the stalls in turn.
  const runs:string[]=[];
  for(let m=0;m<=L;m+=2){const s=sampleBreak(p,m/L),kind=s.hollow>.9&&(s.heavy??1)>1.5?'train':s.pace<.7&&s.hollow<.35?'stall':'';if(kind&&runs.at(-1)!==kind)runs.push(kind);}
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
  const p=createBreakProfile('beran',1);setBreakVariant(p,variant);const layout=breakPacingLayout(p)!,size=layout.size,at=(m:number)=>sampleBreak(p,m/L);
  const pass=at(30);assert.ok(pass.hollow>.9&&(pass.heavy??1)>1.6&&pass.height>1.1*size,`wave ${variant}: the pass stands up thick and square`);
  const run=Array.from({length:16},(_,i)=>at(90+i*10)).map(s=>s.pace).sort((a,b)=>a-b);
  assert.ok(run[8]>1.25,`wave ${variant}: running like Kirra (${run[8].toFixed(2)})`);
  if(layout.events.some(e=>e.kind==='doubleUp'||e.kind==='double'))doubles++;
  setBreakVariant(p,0);
 }
 assert.ok(doubles>=12&&doubles<=36,`double-sections on many waves, not all (${doubles}/41)`);
});

const medianPace=(id:BreakId)=>{const p=createBreakProfile(id,1),paces:number[]=[];for(let v=1;v<=12;v++){setBreakVariant(p,v);for(let q=.05;q<.95;q+=.05)paces.push(sampleBreak(p,q).pace);}setBreakVariant(p,0);paces.sort((a,b)=>a-b);return paces[paces.length>>1];};
test('Beran Island peels faster than any other break (user: "really really fast")',()=>{
 const beran=medianPace('beran');
 for(const id of BREAK_IDS)if(id!=='beran')assert.ok(beran>medianPace(id),`${id}: ${medianPace(id).toFixed(2)} against Beran's ${beran.toFixed(2)}`);
});
test('Waimea peels like a huge big-wave spot: second only to Beran (user: 40% faster)',()=>{
 const waimea=medianPace('waimea');
 assert.ok(waimea>=1.7,`Waimea's median pace ${waimea.toFixed(2)} (was 1.26)`);
 for(const id of BREAK_IDS)if(id!=='beran'&&id!=='waimea')assert.ok(waimea>medianPace(id),`${id}: ${medianPace(id).toFixed(2)} against Waimea's ${waimea.toFixed(2)}`);
});
