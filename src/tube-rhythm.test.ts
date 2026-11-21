import test from 'node:test';
import assert from 'node:assert/strict';
import {BEAT_WORDS,BEAT_PHRASE_WORD,TUBE_RHYTHM,beatLevel,beatPoints,createTubeRhythm,endTubeRhythm,laneSpot,startTubeRhythm,stepTubeRhythm,tubeRhythmSummary,type BeatAuto,type BeatButton,type BeatEvent,type BeatNote} from './tube-rhythm';

const none=new Set<BeatButton>();
/** A tube ridden from t=0 for `seconds` at 120 steps a second; the notes it asked for and every event. */
function ride(seconds:number,{seed=3,depth=0,auto}:{seed?:number;depth?:number;auto?:BeatAuto}={}){
 const r=startTubeRhythm(createTubeRhythm(),0,seed),notes=new Map<number,BeatNote>(),events:BeatEvent[]=[];let fell=-1;
 for(let t=0;t<=seconds&&!r.fallen;t+=1/120){
  for(const e of stepTubeRhythm(r,t,[],none,depth,auto)){events.push({...e});if(e.kind==='fall')fell=t;}
  for(const n of r.notes)notes.set(n.id,n);
 }
 return {r,notes:[...notes.values()],events,fell};
}
const phrases=(notes:readonly BeatNote[])=>{const by=new Map<number,BeatNote[]>();for(const n of notes)(by.get(n.phrase)??by.set(n.phrase,[]).get(n.phrase)!).push(n);return [...by.values()];};

test('the first second or two of a tube is a welcome: a count-in, then two of one button, slow, with the widest windows',()=>{
 for(const seed of [1,2,3,4,5,6]){
  const {notes}=ride(3,{seed,auto:'perfect'}),first=phrases(notes)[0];
  assert.ok(first[0].at>=1,'nothing to press in the first second');
  assert.equal(first.length,TUBE_RHYTHM.levels[0].notes);
  assert.equal(new Set(first.flatMap(n=>n.buttons)).size,1,'one button all phrase');
  assert.ok(first.every(n=>n.buttons.length===1&&n.hold===0&&n.level===0));
 }
 const {events}=ride(1.2);assert.ok(events.filter(e=>e.kind==='beat').length>=2,'the count-in ticks');
});

test('the longer and deeper he stays in, the harder: more prompts, faster, tighter, mixed, held and doubled',()=>{
 const levels=TUBE_RHYTHM.levels;
 for(let i=1;i<levels.length;i++){
  const a=levels[i-1],b=levels[i];
  assert.ok(b.notes>=a.notes&&b.bpm>=a.bpm&&b.good<=a.good&&b.perfect<=a.perfect,`${b.name}: never easier`);
  assert.ok(b.cost>=a.cost&&b.faces>=a.faces&&b.doubles>=a.doubles&&b.holds>=a.holds);
  assert.ok(b.notes>a.notes||b.bpm>a.bpm||b.doubles>a.doubles||b.holds>a.holds,`${b.name}: harder than ${a.name}`);
  if(b.doubles===a.doubles&&b.holds===a.holds)assert.ok(b.notes>a.notes&&b.bpm>a.bpm&&b.good<a.good&&b.perfect<a.perfect,`${b.name}: more prompts, faster, tighter`);
 }
 assert.ok(levels.at(-1)!.dpad&&levels.at(-1)!.doubles>0&&levels.at(-1)!.holds>0);
 // (By tube time, and deep counts as longer in.)
 for(let t=0;t<50;t+=.5)for(const d of [0,1])assert.ok(beatLevel(t+.5,d).level>=beatLevel(t,d).level);
 assert.ok(beatLevel(3,1).level>beatLevel(3,0).level);
 const {notes}=ride(45,{auto:'perfect'}),ps=phrases(notes);
 assert.ok(ps.length>=5);
 for(let i=1;i<ps.length;i++)assert.ok(ps[i][0].level>=ps[i-1][0].level);
 const late=ps.slice(-2).flat();
 assert.ok(late.some(n=>n.buttons.length===2),'doubles deep in');
 assert.ok(late.some(n=>n.buttons.some(b=>b==='left'||b==='right'))&&late.some(n=>n.buttons.some(b=>b!=='left'&&b!=='right')),'d-pad and face buttons together');
 assert.ok(ps.flat().some(n=>n.hold>0),'held prompts');
});

test('one button at a time for the first half minute, however deep: two at once and held prompts only after (the user, Nov 22)',()=>{
 for(let t=0;t<TUBE_RHYTHM.combosAt;t+=.25)for(const d of [0,.5,1]){const lv=beatLevel(t,d);assert.ok(lv.doubles===0&&lv.holds===0,`${t}s deep ${d}: ${lv.name}`);}
 assert.ok(beatLevel(TUBE_RHYTHM.combosAt).doubles>0&&beatLevel(TUBE_RHYTHM.combosAt).holds>0);
 for(const seed of [1,2,3,4,5,6]){
  const {notes}=ride(50,{seed,depth:1,auto:'perfect'});
  const early=notes.filter(n=>n.at<TUBE_RHYTHM.combosAt),late=notes.filter(n=>n.at>=TUBE_RHYTHM.combosAt+1);
  assert.ok(early.length>40&&early.every(n=>n.buttons.length===1&&n.hold===0),`seed ${seed}: single taps before ${TUBE_RHYTHM.combosAt}s`);
  assert.ok(late.some(n=>n.buttons.length===2||n.hold>0),`seed ${seed}: combos after`);
 }
});

test('a rider who hits every prompt on the beat holds any tube; one who presses nothing loses his balance, but not in the welcome',()=>{
 for(const seed of [1,2,3,4,5]){
  const perfect=ride(30,{seed,auto:'perfect'});
  assert.equal(perfect.fell,-1,`seed ${seed}`);
  const s=tubeRhythmSummary(perfect.r);assert.equal(s.missed,0);assert.equal(s.accuracy,1);assert.ok(s.points>0);
  const idle=ride(30,{seed});
  assert.ok(idle.fell>TUBE_RHYTHM.at[1]+1&&idle.fell<9,`idle fell at ${idle.fell.toFixed(2)}`);
 }
 // (A good but human rider usually makes a medium tube and loses a very long one.)
 const fair=[1,2,3,4,5,6,7,8].map(seed=>ride(30,{seed,auto:{accuracy:.9}}).fell);
 assert.ok(fair.every(f=>f<0||f>6),String(fair));
 assert.ok(fair.filter(f=>f>0).length>=6,String(fair));
});

test('presses: on the beat is dialled, near it solid; a wrong button is a miss; a press near no prompt is ignored',()=>{
 const r=startTubeRhythm(createTubeRhythm(),0,9);
 stepTubeRhythm(r,.5,[],none);
 const n=r.notes[0],b=n.buttons[0],other=(['triangle','circle','cross','square'] as BeatButton[]).find(x=>x!==b)!;
 // Nowhere near a prompt: nothing.
 stepTubeRhythm(r,.6,[{button:b,at:.6}],none);assert.equal(n.state,'open');assert.equal(r.balance,1);
 const lag=TUBE_RHYTHM.inputLag,lv=TUBE_RHYTHM.levels[n.level];
 const hit=stepTubeRhythm(r,n.at+.01,[{button:b,at:n.at+lag}],none).find(e=>e.kind==='grade');
 assert.ok(hit&&hit.kind==='grade'&&hit.grade==='perfect');assert.equal(BEAT_WORDS.perfect,'DIALLED');
 const m=r.notes[1];
 const near=stepTubeRhythm(r,m.at+.01,[{button:m.buttons[0],at:m.at+lag+(lv.perfect+lv.good)/2}],none).find(e=>e.kind==='grade');
 assert.ok(near&&near.kind==='grade'&&near.grade==='good');
 // The next phrase: a wrong button costs as a miss does.
 while(r.notes.filter(x=>x.state==='open').length===0)stepTubeRhythm(r,r.now+.05,[],none);
 const w=r.notes.find(x=>x.state==='open')!,before=r.balance;
 const wrong=stepTubeRhythm(r,w.at,[{button:(['triangle','circle','cross','square','left','right'] as BeatButton[]).find(x=>!w.buttons.includes(x))!,at:w.at+lag}],none).find(e=>e.kind==='grade');
 assert.ok(wrong&&wrong.kind==='grade'&&wrong.grade==='wrong');
 assert.ok(r.balance<before);void other;
});

test('a sloppy press (the right button, well off the beat) is taken: SLOPPY, no gain, a little balance, never a miss',()=>{
 const lag=TUBE_RHYTHM.inputLag;
 for(const side of [1,-1]){
  const r=startTubeRhythm(createTubeRhythm(),0,9);
  stepTubeRhythm(r,.5,[],none);
  const n=r.notes[0],lv=TUBE_RHYTHM.levels[n.level],off=side*lv.good*(1+TUBE_RHYTHM.sloppy.window)/2;
  const ev=stepTubeRhythm(r,Math.max(r.now,n.at+off)+.001,[{button:n.buttons[0],at:n.at+off+lag}],none).find(e=>e.kind==='grade');
  assert.ok(ev&&ev.kind==='grade'&&ev.grade==='sloppy',side>0?'late':'early');
  assert.equal(BEAT_WORDS.sloppy,'SLOPPY');
  const cost=lv.cost*TUBE_RHYTHM.sloppy.share;
  assert.ok(Math.abs(r.balance-(1-cost))<1e-9&&cost<lv.cost,'costs less than a miss');
  assert.equal(r.streak,0);assert.ok(ev.points>0&&ev.points<beatPoints('good',n.level));
  // (Taken: the prompt's window going by is no miss as well.)
  stepTubeRhythm(r,n.at+lv.good*TUBE_RHYTHM.sloppy.window+.05,[],none);assert.equal(n.grade,'sloppy');assert.equal(r.counts.miss,0);assert.equal(r.counts.sloppy,1);
  const s=tubeRhythmSummary(r);assert.equal(s.hits,0);assert.equal(s.sloppy,1);assert.ok(s.accuracy>0&&s.accuracy<.6);
 }
 // Further off than that is no press for it at all; the prompt goes by as a miss.
 const r=startTubeRhythm(createTubeRhythm(),0,9);stepTubeRhythm(r,.5,[],none);
 const n=r.notes[0],far=TUBE_RHYTHM.levels[n.level].good*TUBE_RHYTHM.sloppy.window+.02;
 stepTubeRhythm(r,n.at-far+.001,[{button:n.buttons[0],at:n.at-far+lag}],none);assert.equal(n.state,'open');
 stepTubeRhythm(r,n.at+1,[],none);assert.equal(n.grade,'miss');
 // Two prompts close together: a press goes to the nearer, so a sloppy reach never steals the next one's clean hit.
 let checked=false;
 for(let seed=1;seed<60&&!checked;seed++){
  const q=startTubeRhythm(createTubeRhythm(),0,seed);
  for(let t=0;t<12&&!checked;t+=1/120){
   stepTubeRhythm(q,t,[],none,0,'perfect');
   const open=q.notes.filter(x=>x.state==='open');
   for(let i=0;i+1<open.length;i++){
    const a=open[i],b=open[i+1],shared=b.buttons.length===1&&a.buttons.includes(b.buttons[0]);
    if(!shared||b.at-a.at>TUBE_RHYTHM.levels[a.level].good*TUBE_RHYTHM.sloppy.window*1.5||a.at-t>.05)continue;
    const press=b.at-TUBE_RHYTHM.levels[b.level].perfect*.5;
    stepTubeRhythm(q,Math.max(t,press),[{button:b.buttons[0],at:press+lag}],none);
    assert.ok(b.grade==='perfect'||b.grade==='good',`seed ${seed}: ${b.grade}`);checked=true;break;
   }
  }
 }
 assert.ok(checked,'found two close prompts of one button');
});

test('keeping the beat keeps his grip on the pocket; missing it lets go of it',()=>{
 const start=startTubeRhythm(createTubeRhythm(),0,4);assert.equal(start.grip,TUBE_RHYTHM.grip.start);
 // A rider on the beat holds it (near full); one pressing nothing has none left before his balance goes.
 for(const seed of [1,2,3]){
  const on=ride(14,{seed,auto:'perfect'});assert.ok(on.r.grip>.9,`seed ${seed}: ${on.r.grip}`);
  const idle=startTubeRhythm(createTubeRhythm(),0,seed);let gone=-1;
  for(let t=0;t<12&&!idle.fallen;t+=1/120){stepTubeRhythm(idle,t,[],none);if(gone<0&&idle.grip===0)gone=t;}
  assert.ok(gone>0&&gone<ride(30,{seed}).fell,`seed ${seed}: grip gone at ${gone.toFixed(2)}`);
  assert.equal(idle.grip,0);
 }
 // Each hit adds, each miss takes, more than a hit gives; and it fades between them.
 const g=TUBE_RHYTHM.grip;
 assert.ok(g.perfect>g.good&&g.good>0&&g.hold>0&&g.sloppy<0&&g.miss<g.sloppy&&g.wrong<0&&g.dropped<0&&-g.miss>g.perfect&&g.fade>0);
 const r=startTubeRhythm(createTubeRhythm(),0,4);stepTubeRhythm(r,1,[],none);assert.ok(Math.abs(r.grip-(g.start-g.fade))<1e-9);
 // (Carried over a flicker out of cover, with the rest.)
 assert.equal(startTubeRhythm(createTubeRhythm(),0,4,{time:5,balance:.6,grip:.3}).grip,.3);
});

test('a held prompt let go too soon costs; held to its end it pays',()=>{
 let found=false;
 for(let seed=1;seed<40&&!found;seed++){
  const r=startTubeRhythm(createTubeRhythm(),0,seed);
  for(let t=0;t<50;t+=1/120){
   const h=r.notes.find(n=>n.hold>0&&n.state==='open'&&n.at<=t);
   if(h){
    const keep=new Set<BeatButton>(h.buttons);
    stepTubeRhythm(r,t,h.buttons.map(button=>({button,at:h.at+TUBE_RHYTHM.inputLag})),keep);
    assert.equal(h.state,'held');
    // Let go at once.
    const ev=stepTubeRhythm(r,t+1/120,[],none);
    assert.ok(ev.some(e=>e.kind==='grade'&&e.grade==='dropped'));
    found=true;break;
   }
   stepTubeRhythm(r,t,[],none,0,'perfect');
  }
 }
 assert.ok(found,'some phrase holds');
 const kept=ride(50,{auto:'perfect'});
 assert.ok(kept.events.some(e=>e.kind==='hold'&&e.points>0));
});

test('it never asks for a chord trick, an air grab or the pull-off: no chord pairs, no ○ with the d-pad, never three ✕ that quick',()=>{
 const chords=[['circle','triangle'],['cross','circle'],['square','triangle']];
 for(const seed of [1,2,3,4,5,6,7,8,9,10]){
  const {notes}=ride(50,{seed,auto:'perfect'});
  for(const n of notes){
   if(n.buttons.length===2){
    assert.ok(!chords.some(([a,b])=>n.buttons.includes(a as BeatButton)&&n.buttons.includes(b as BeatButton)),n.buttons.join('+'));
    assert.ok(!(n.buttons.includes('circle')&&n.buttons.some(b=>b==='left'||b==='right')));
   }
  }
  const crosses=notes.filter(n=>n.buttons.includes('cross')).map(n=>n.at).sort((a,b)=>a-b);
  for(let i=2;i<crosses.length;i++)assert.ok(crosses[i]-crosses[i-2]>=TUBE_RHYTHM.crossRun.within-1e-9,`seed ${seed}: ✕ at ${crosses.slice(i-2,i+1).map(t=>t.toFixed(2))}`);
 }
});

test('a phrase all dialled is in the pocket, and pays; the same seed asks the same tube',()=>{
 const a=ride(10,{seed:5,auto:'perfect'}),b=ride(10,{seed:5,auto:'perfect'});
 assert.deepEqual(a.notes.map(n=>[n.at,n.buttons,n.hold]),b.notes.map(n=>[n.at,n.buttons,n.hold]));
 assert.ok(a.events.some(e=>e.kind==='phrase'&&e.points>0));assert.ok(BEAT_PHRASE_WORD.length>0);
 const end=endTubeRhythm(a.r);assert.equal(a.r.active,false);assert.equal(end.points,a.r.points);
 // Prompts slide in from the lane's far end (1) to the gate (0).
 const n=a.notes[3];assert.ok(Math.abs(laneSpot(n,n.at))<1e-9);assert.ok(Math.abs(laneSpot(n,n.at-TUBE_RHYTHM.lead*60/TUBE_RHYTHM.levels[n.level].bpm)-1)<1e-9);
});

test('our own words in the HUD, no borrowed rating words',()=>{
 const words=[...Object.values(BEAT_WORDS),BEAT_PHRASE_WORD,...TUBE_RHYTHM.levels.map(l=>l.name)];
 for(const w of words)assert.ok(!/\b(COOL|GOOD|BAD|AWFUL)\b/.test(w),w);
});

test('a long tube held on the beat scores clearly more than the same tube ridden without it, and the judges grade it higher',async()=>{
 const {scoreBarrel}=await import('./surf-scoring');const {gradeManeuver}=await import('./surf-wave-judging');
 const tube={duration:8,danger:.1,slip:.05,exitSpeed:11,clean:true,depth:.6,stallTime:0,pumpCycles:2,exitQuality:.9};
 const tally=(auto:BeatAuto)=>{const s=tubeRhythmSummary(ride(8,{auto}).r);return {points:s.points,accuracy:s.accuracy,judged:s.judged,hits:s.hits,level:s.maxLevel};};
 const plain=scoreBarrel(tube),dialled=scoreBarrel({...tube,rhythm:tally('perfect')}),scrappy=scoreBarrel({...tube,rhythm:tally({accuracy:.75})});
 assert.ok(dialled.points>plain.points*1.3,`${plain.points} → ${dialled.points}`);
 assert.ok(dialled.points>scrappy.points&&scrappy.points>=plain.points);
 assert.match(dialled.detail,/\d+\/\d+ on the beat/);
 const grade=(s:typeof plain)=>gradeManeuver({...s,status:'banked'}).grade;
 assert.ok(grade(dialled)>grade(plain)+.3,`${grade(plain).toFixed(2)} → ${grade(dialled).toFixed(2)}`);
 assert.ok(grade(dialled)>grade(scrappy));
 // (A tube with only a few prompts judged gains next to nothing from them.)
 const short=scoreBarrel({...tube,duration:2,rhythm:{points:300,accuracy:1,judged:2,hits:2,level:0}}),bare=scoreBarrel({...tube,duration:2});
 assert.ok(Math.abs(grade(short)-grade(bare))<.05);
});

test('back in cover a moment after slipping out, the rhythm picks up where it was: its level and balance, no refill',()=>{
 const a=ride(9,{seed:1,auto:{accuracy:.8}}).r,time=a.now-a.started,balance=a.balance;
 assert.ok(balance<1&&a.level.level>=3,`${a.level.name} ${balance}`);
 const b=startTubeRhythm(createTubeRhythm(),20,5,{time,balance});
 assert.equal(b.balance,balance);assert.equal(b.level.level,beatLevel(time).level);
 stepTubeRhythm(b,20.01,[],none,0,'perfect');
 assert.ok(b.notes[0].level>=a.level.level-1,'no fresh easy start');
 assert.ok(TUBE_RHYTHM.carryGap>0&&TUBE_RHYTHM.carryGap<=1.5);
});
