import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,createBreakProfile,breakPosition,breakPeelTime,sampleBreak} from './break-profile';
import {hasBreakPacing} from './break-pacing';
import {breakOpportunities} from './break-cues';
import {ridingDefaults,localWaveSettings,localWavePitch,sampleWave,SECTION_SOFTEN,WHITEWATER_SHAPE,foamColumn,surfaceFoamAt,barrelDimensions} from './wave';
import {performanceWave} from './initial-breaks';

test('named-break turn and air sections retain the authored hollow, throw and lip fold',()=>{
 for(const id of BREAK_IDS)for(const seed of [1,2,7]){
  const s={...ridingDefaults,profile:createBreakProfile(id,seed)};
  const positions=[...Array.from({length:101},(_,i)=>i/100),...breakOpportunities(s.profile).filter(e=>e.kind==='air').map(e=>e.progress)];
  for(const q of positions){
   const x=breakPosition(s.profile,q),local=localWaveSettings(s,x);
   assert.equal(localWavePitch(s,x),1,`${id}/${q}: partial pitching would leave a hanging lip`);
   // Breaks with authored pacing (break-pacing.ts) may soften into open
   // walls, within SECTION_SOFTEN; their whitewater has no barrel at all.
   // A performance wave (Lowers) softens further, to its own floors, under the tube.
   // (Nor a closeout, which shuts the wave down by design: Teahupoʻo's end bowl, past its air.)
   const section=sampleBreak(s.profile,q);if(section.whitewater||section.closeout)continue;
   const perf=performanceWave(id),soft=hasBreakPacing(id)||!!perf;
   const floor={hollow:perf?perf.hollow:soft?Math.max(SECTION_SOFTEN.hollowFloor,s.hollow-SECTION_SOFTEN.hollow):s.hollow,throw:s.throw*(perf?perf.throw:soft?SECTION_SOFTEN.projection:1),thickness:s.thickness,
    steepness:s.steepness-(soft?SECTION_SOFTEN.steepness:0),incomingSteepness:s.incomingSteepness-(soft?SECTION_SOFTEN.steepness:0)};
   // (Beside the foam the face is still broadening or standing up again over the crumble's long edge: wave.ts whitewaterFace.)
   const broad=section.whitewaterFace??0;
   for(const k of ['steepness','incomingSteepness'] as const)floor[k]+=(Math.min(floor[k],WHITEWATER_SHAPE.steepness)-floor[k])*broad;
   for(const k of ['hollow','throw','thickness','steepness','incomingSteepness'] as const)
    assert.ok(local[k]>=floor[k]-1e-9,`${id}/${q}: ${k} weakened`);
   // At first curtain contact, the lip must have fallen near the trough.
   // This is before the natural whitewater collapse behind the barrel.
   const time=breakPeelTime(s.profile,x+4,s.speed);
   const crown=sampleWave(x,2/7,time,s),lip=sampleWave(x,3/7,time,s);
   // A performance wave's crest crumbles over instead (wave.ts CRUMBLE): its lip lands on the face about halfway
   // down, no cavity under it (no gap between the lip and the face at its height beyond the lip's thickness).
   if(perf){
    assert.ok(lip[1]>crown[1]*.35&&lip[1]<crown[1]*.75,`${id}/${q}: the crest folds onto the face: ${lip[1]}/${crown[1]}`);
    let face=sampleWave(x,1/7,time,s);for(let i=0;i<=120;i++){const f=sampleWave(x,1/7+i/120/7,time,s);if(Math.abs(f[1]-lip[1])<Math.abs(face[1]-lip[1]))face=f;}
    assert.ok(lip[2]-face[2]<.35,`${id}/${q}: the lip lands on the face, not out over a cavity (${(lip[2]-face[2]).toFixed(2)} m)`);
   }else assert.ok(lip[1]<crown[1]*.24,`${id}/${q}: lip remains suspended: ${lip[1]}/${crown[1]}`);
  }
 }
});

test('Lowers is a performance wave: no tube to ride but on a rare cover-up, and its lip lands softly',async()=>{
 // (The user, Oct 2026: "trestles doesnt barrel its a high performance, turn and air wave but is rarely hollow
 // enough to get barrelled" ... "without silly white foam everywhere".)
 const {setBreakVariant,coverUpSection,coverUpAt}=await import('./break-profile');
 const {LINE_SECTIONS}=await import('./line-sections');
 const perf=performanceWave('lowers')!;assert.ok(perf&&perf.plume<1);
 let covers=0;
 for(let v=1;v<=80;v++){
  const p=createBreakProfile('lowers',1);setBreakVariant(p,v);const s={...ridingDefaults,profile:p},c=coverUpSection(p);if(c)covers++;
  let deepest=0;
  for(let q=0;q<=1;q+=.005){
   const x=breakPosition(p,q),l=localWaveSettings(s,x);
   // surf-barrel.ts forms a tube only over .15 hollow.
   if(coverUpAt(p,q)<.05)assert.ok(l.hollow<=.15,`wave ${v} q ${q.toFixed(2)}: hollow ${l.hollow}`);
   else deepest=Math.max(deepest,l.hollow);
  }
  if(c)assert.ok(deepest>.4,`wave ${v}: its cover-up is a tube (${deepest})`);
 }
 assert.ok(covers>=4&&covers<=20,`about one wave in eight has a cover-up (${covers}/80)`);
 assert.equal(LINE_SECTIONS.breaks.lowers?.pool.backdoor,undefined,'no backdoor barrels down the line');
 for(const id of ['snapper','pipeline','teahupoo','jbay'] as const)assert.equal(performanceWave(id),undefined,id);
});

test("Lowers breaks like Trestles: a green lip, whitewater pouring down the face behind the curl, a clean face ahead",()=>{
 // (The user, Oct 2026: "replicate the look of the way this wave breaks" — the Trestles clips.)
 const p=createBreakProfile('lowers',1),s={...ridingDefaults,profile:p},x=breakPosition(p,.3),b=barrelDimensions(s,x);
 const at=(d:number)=>{const time=breakPeelTime(p,x+d,s.speed);return foamColumn(x,time,s);};
 // Well ahead of the curl: no foam on the face or the lip.
 for(const u of [.15,.2,.25,3/7])assert.ok(surfaceFoamAt(at(-25),u)<.05,`ahead u ${u}`);
 // As it pitches the lip stays green (white patches on it read as noise, Oct 2026), and the face below it clear.
 for(const u of [.35,3/7,.5])assert.ok(surfaceFoamAt(at(-5),u)<.05,`lip u ${u}`);assert.ok(surfaceFoamAt(at(-1),.18)<.05);
 // Behind the landing the whitewater pours down the face.
 for(const u of [.2,.25])assert.ok(surfaceFoamAt(at(b.contact+8),u)>.8,`behind u ${u}`);
 // Other breaks keep their own breaking: a glassy lip until the curl.
 const pipe=createBreakProfile('pipeline',1),ps={...ridingDefaults,profile:pipe},px=breakPosition(pipe,.3);
 assert.ok(surfaceFoamAt(foamColumn(px,breakPeelTime(pipe,px-5,ps.speed),ps),3/7)<.05);
});

test('no lip is whitened while it throws: its tip goes white only once it has landed',()=>{
 // (The user, Oct 2026: "all lips need that removed" — the sea's foam tore Pipeline's thrown lip into white patches.)
 for(const id of ['pipeline','teahupoo','jbay','cloudbreak','snapper','beran'] as const){
  const p=createBreakProfile(id,1),s={...ridingDefaults,profile:p},x=breakPosition(p,.3),b=barrelDimensions(s,x);
  const at=(d:number)=>foamColumn(x,breakPeelTime(p,x+d,s.speed),s);
  for(const d of [-3,0,b.contact-2.1])assert.ok(at(d).crestAlong<1e-6,`${id}: the lip ${d.toFixed(1)} m past the curl`);
  assert.ok(at(b.contact+1).crestAlong>.5,`${id}: the landed lip`);
 }
 const pipe=createBreakProfile('pipeline',1),ps={...ridingDefaults,profile:pipe},px=breakPosition(pipe,.3);
 assert.ok(surfaceFoamAt(foamColumn(px,breakPeelTime(pipe,px,ps.speed),ps),3/7)<.05,'the curl');
});
