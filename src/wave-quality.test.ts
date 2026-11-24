import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_CONFIG,BREAK_IDS,breakPosition,breakWaveQuality,closeoutSections,createBreakProfile,rideWaveVariant,sampleBreak,setBreakVariant,type BreakId} from './break-profile';
import {breakOpportunities} from './break-cues';
import {randomSections} from './section-callouts';
import {localWaveSettings,ridingDefaults,waveLineSections} from './wave';
import {WAVE_QUALITY,rollWaveQuality,shapeWaveQuality,waveQuality,type WaveQuality} from './wave-quality';

/** The first `n` variants of a quality. */
const wavesOf=(kind:WaveQuality,n:number)=>{const out:number[]=[];for(let v=1;out.length<n;v++)if(waveQuality(v)===kind)out.push(v);return out;};

test('not every wave is a good one (user, Nov 6 2026: "make 2% mushy, 2% close-outish, 2% no barrel"); unvaried waves are as authored',()=>{
 const counts={clean:0,mushy:0,closeout:0,noBarrel:0},n=200000;
 for(let v=1;v<=n;v++)counts[waveQuality(v)]++;
 for(const k of ['mushy','closeout','noBarrel'] as const){const share=counts[k]/n;assert.ok(Math.abs(share-WAVE_QUALITY.chance[k])<.002,`${k}: ${(share*100).toFixed(2)}%`);}
 assert.equal(waveQuality(0),'clean','no variant: as authored');
 for(const v of [9,15,18])assert.equal(waveQuality(v),waveQuality(v),'from the variant alone: a heat\'s shared wave, a replay and the workers agree');
 // A heat's shared waves come up poor now and then too.
 const heat=Array.from({length:400},(_,i)=>waveQuality(rideWaveVariant({shared:true,waveIndex:i,seed:2001})));
 assert.ok(heat.some(q=>q!=='clean')&&heat.filter(q=>q!=='clean').length<60,'shared heat waves: an occasional poor one');
});

test('random takeoffs never bring two poor waves in a row; ?wavequality= forces one for review',()=>{
 let seed=11;const random=()=>(seed=seed*48271%2147483647)/2147483647;
 let last:WaveQuality='clean',poor=0;const takeoffs=6000;
 for(let i=0;i<takeoffs;i++){const q=waveQuality(rideWaveVariant({},random));if(q!=='clean'){poor++;assert.equal(last,'clean',`takeoff ${i}: two poor waves in a row`);}last=q;}
 assert.ok(poor/takeoffs>.045&&poor/takeoffs<.07,`${(poor/takeoffs*100).toFixed(1)}% poor`);
 const g=globalThis as {location?:{search:string}},had=g.location;
 try{
  for(const [param,kind] of [['nobarrel','noBarrel'],['mushy','mushy'],['closeout','closeout']] as const){
   g.location={search:`?wavequality=${param}`};
   for(let i=0;i<5;i++)assert.equal(waveQuality(rideWaveVariant({},random)),kind,param);
  }
  g.location={search:'?quality=low'};assert.ok(rideWaveVariant({},random)>0,'the graphics setting is not it');
 }finally{if(had)g.location=had;else delete g.location;}
});

test('a wave that won\'t barrel: full size, but no tube anywhere, no barrel cue, call or backdoor; its wedges and ramps stay',()=>{
 for(const id of BREAK_IDS){
  const p=createBreakProfile(id,1),s={...ridingDefaults,profile:p};
  for(const v of wavesOf('noBarrel',3)){
   setBreakVariant(p,v);
   if(id==='lowers'){assert.equal(breakWaveQuality(p),'clean','Lowers has no barrel to lose');continue;}
   for(let q=-.1;q<1.05;q+=.004)assert.ok(localWaveSettings(s,breakPosition(p,q)).hollow<=WAVE_QUALITY.noBarrel.hollow+1e-9,`${id} wave ${v} at ${q.toFixed(3)}: under the tube`);
   assert.ok(!breakOpportunities(p).some(o=>o.kind==='barrel'),`${id} wave ${v}: no barrel cue`);
   assert.ok(!waveLineSections(s).some(o=>o.kind==='backdoor'),`${id} wave ${v}: no backdoor barrel`);
   const tubes=new Set(['barrel','narrow','wide','long','ledge','doubleUp','speed','double','reform','backdoorSection']);
   assert.ok(!randomSections(p,s).some(o=>tubes.has(o.kind)),`${id} wave ${v}: no barrel called`);
  }
  setBreakVariant(p,0);
 }
 // Duranbah's park keeps its lines on it (beach-park.ts).
 const d=createBreakProfile('duranbah',1),ds={...ridingDefaults,profile:d};let lines=0;
 for(const v of wavesOf('noBarrel',6)){setBreakVariant(d,v);lines+=waveLineSections(ds).length;}
 setBreakVariant(d,0);assert.ok(lines>0,'its wedges and ramps');
});

test('a mushy wave: smaller and slower, softer all over, lumpy, backing off into crumbling foam; its takeoff peels as authored',()=>{
 const L=BREAK_CONFIG.snapper.length,base=createBreakProfile('snapper',1),authored=(q:number)=>sampleBreak(base,q);
 for(const v of wavesOf('mushy',12)){
  const roll=rollWaveQuality('mushy','snapper',1,v,L);
  assert.ok(roll.size>=WAVE_QUALITY.mushy.size[0]&&roll.size<=WAVE_QUALITY.mushy.size[1],'smaller');
  assert.ok(roll.crumbles.length>=1,`wave ${v}: it crumbles somewhere`);
  for(const c of roll.crumbles)assert.ok(c.centre-c.half>=WAVE_QUALITY.mushy.crumbles.window[0]-1e-9,'never on the takeoff');
  const mid=roll.crumbles[0].centre;
  const foam=shapeWaveQuality(roll,{...authored(mid)},mid,L);
  assert.ok((foam.whitewater??0)>.9&&foam.hollow<.05&&foam.label===WAVE_QUALITY.mushy.label,`wave ${v}: crumbling foam, no barrel there`);
  for(let q=0;q<1;q+=.01){
   const a=authored(q),m=shapeWaveQuality(roll,{...a},q,L);
   for(const k of ['projection','hollow','pitch'] as const)assert.ok(m[k]<=a[k]+1e-9,`wave ${v} at ${q.toFixed(2)}: ${k} never stronger`);
  }
  // (Its peel keeps its authored timing at the takeoff: an A-frame's fold is set to it.)
  assert.ok(Math.abs(shapeWaveQuality(roll,{...authored(0)},0,L).pace/authored(0).pace-1)<1e-9,'the takeoff peels as authored');
 }
});

test('a close-outish wave: it lines up fast, then shuts down early, only where the break doesn\'t end every wave in one already or roll its own',()=>{
 for(const id of ['jbay','snapper','cloudbreak','hts','desert-point','macaronis','angourie','sunset','temae','g-land','lowers'] as BreakId[]){
  const p=createBreakProfile(id,1),L=BREAK_CONFIG[id].length,[w0,w1]=WAVE_QUALITY.closeout.window;
  for(const v of wavesOf('closeout',4)){
   setBreakVariant(p,v);const c=closeoutSections(p);
   assert.equal(c.length,1,`${id} wave ${v}: it shuts down`);
   assert.ok(c[0].start>=w0-1e-9&&c[0].start<=w1+1e-9&&c[0].start*L>=Math.min(WAVE_QUALITY.closeout.at[0],w1*L)-1e-6,`${id} wave ${v}: early, after a ride (${Math.round(c[0].start*L)} m)`);
   assert.ok(randomSections(p).some(o=>o.kind==='closeout'),`${id} wave ${v}: the commentator calls it`);
   const lined=Array.from({length:20},(_,i)=>sampleBreak(p,WAVE_QUALITY.closeout.from[1]*.7+(c[0].start-WAVE_QUALITY.closeout.from[1]*.7)*i/20).label);
   assert.ok(lined.some(l=>l.includes('it lines up long and fast')),`${id} wave ${v}: ${lined.join(' / ')}`);
  }
  setBreakVariant(p,0);
 }
 // (Teahupoʻo's end bowl and Waimea's shorebreak end every wave already; Pipeline forks; Skeleton Bay, Beran and Duranbah
 // roll their own; Nias has none, the user.)
 for(const id of ['teahupoo','waimea','pipeline','skeleton-bay','beran','duranbah','nias'] as BreakId[]){
  const p=createBreakProfile(id,1);for(const v of wavesOf('closeout',3)){setBreakVariant(p,v);assert.equal(breakWaveQuality(p),'clean',id);}setBreakVariant(p,0);
 }
});

test('poor waves keep water\'s shape: no corners on the crest (break-pacing.ts NATURAL)',()=>{
 for(const id of ['snapper','jbay','sunset','macaronis','cloudbreak','hts','desert-point','temae'] as BreakId[]){
  const L=BREAK_CONFIG[id].length,p=createBreakProfile(id,1);
  const steepest=(v:number)=>{setBreakVariant(p,v);let m=0;const h=(x:number)=>6*sampleBreak(p,x/L).height;for(let x=0;x<L;x++)m=Math.max(m,Math.abs(h(x+4)-h(x))/4);return m;};
  const clean=Math.max(...wavesOf('clean',6).map(steepest));
  for(const kind of ['mushy','closeout','noBarrel'] as const)for(const v of wavesOf(kind,4)){const m=steepest(v);assert.ok(m<.17&&m<clean*1.8+.02,`${id} ${kind} wave ${v}: crest slope ${m.toFixed(3)} (clean ${clean.toFixed(3)})`);}
  setBreakVariant(p,0);
 }
});
