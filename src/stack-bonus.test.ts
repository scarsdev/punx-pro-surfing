import test from 'node:test';
import assert from 'node:assert/strict';
import {STACK_BONUS,createStackBonus,gapFeat,hurdleFeat,letterFeat,moveFeats,sectionFeat,sprayFeat,stackBonusPoints,stackLine,holdStackCall,stackMarkLift,stackParts,stackPlates,stackTier,type StackCall} from './stack-bonus';
import {STACK_EXAMPLES,stackAir,stackBarrel,stackGrabAir,stackLipMove,type StackExampleId,type StackScriptStep} from './stack-bonus-examples';
import type {TrickScore} from './surf-scoring';

const REF=7000;
/** Plays a scripted ride through the detector: every call it made, in order. */
function play(steps:readonly StackScriptStep[],stack=createStackBonus(()=>REF)){
 const calls:StackCall[]=[];
 for(const s of steps){if(s.feat)stack.feat(s.feat,s.at);const c=stack.step(s.at,s.move?[s.move]:[],!!s.busy);if(c)calls.push(c);}
 return {calls,stack};
}
const example=(id:StackExampleId)=>play(STACK_EXAMPLES[id]());
const rad=(d:number)=>d*Math.PI/180;

test('a 1080 air reverse over a section is two big things in one move: STACKED',()=>{
 const {calls}=example('reverse-section');
 assert.equal(calls.length,1);const c=calls[0];
 assert.equal(c.tier,'stacked');assert.equal(c.word,'STACKED');assert.equal(c.value,3);
 assert.ok(c.oneMove);assert.equal(c.tag,'2 IN ONE');
 assert.equal(c.line,'1080 AIR REVERSE + OVER THE SECTION');
 assert.equal(c.points,stackBonusPoints(3,REF));assert.ok(c.points>0);
});

test('three different grab airs straight into a barrel: a GNARLY combo',()=>{
 const {calls}=example('grabs-barrel');
 // Two grabs already stack; the third climbs; the barrel makes it GNARLY.
 assert.deepEqual(calls.map(c=>c.tier),['stacked','stacked','gnarly']);
 const last=calls.at(-1)!;
 assert.equal(last.value,4);assert.equal(last.word,'GNARLY');assert.equal(last.tag,'COMBO');assert.equal(last.oneMove,false);
 assert.equal(last.line,'3 GRABS → BARREL');
 // Each call pays only the rise: together they pay the string's bonus once.
 assert.equal(calls.reduce((s,c)=>s+c.points,0),stackBonusPoints(4,REF));assert.equal(last.total,stackBonusPoints(4,REF));
});

test('a double alley-oop 720 taking the M letter over the kayakers: CRAZY!!!',()=>{
 const {calls}=example('alley-m-kayak');
 assert.equal(calls.length,1);const c=calls[0];
 assert.equal(c.tier,'crazy');assert.equal(c.word,'CRAZY!!!');assert.equal(c.value,5);
 assert.equal(c.tag,'3 IN ONE');assert.equal(c.line,'DOUBLE ALLEY OOP 720 + M LETTER + OVER THE KAYAKERS');
 assert.equal(c.points,stackBonusPoints(5,REF));
});

test('the same trick again never stacks',()=>{
 assert.deepEqual(example('repeat-grabs').calls,[]);
 // A mute, a mute and a barrel: the repeat adds nothing, the barrel does.
 const {calls}=play([{at:2,move:stackGrabAir(2,'mute')},{at:5,move:stackGrabAir(5,'mute')},{at:9,busy:true},{at:11,move:stackBarrel(11,3)}]);
 assert.equal(calls.length,1);assert.equal(calls[0].value,2);assert.equal(calls[0].line,'MUTE → BARREL');
 // Two barrels in one string count once; the same section twice in one air, once.
 const two=play([{at:4,move:stackBarrel(4,3)},{at:9,move:stackBarrel(9,3)}]);assert.deepEqual(two.calls,[]);
 const stack=createStackBonus(()=>REF);stack.feat(sectionFeat(40),1);stack.feat(sectionFeat(40.2),1.1);
 assert.equal(stack.pending.length,1);
});

test('tiers climb with the value and the bonus grows with each',()=>{
 assert.equal(stackTier(1),undefined);
 assert.equal(stackTier(2)?.id,'stacked');assert.equal(stackTier(3)?.id,'stacked');
 assert.equal(stackTier(4)?.id,'gnarly');assert.equal(stackTier(5)?.id,'crazy');assert.equal(stackTier(9)?.id,'crazy');
 let before=0;
 for(let v=2;v<=8;v++){const p=stackBonusPoints(v,REF);assert.ok(p>before,`value ${v}`);before=p;}
 assert.equal(stackBonusPoints(1,REF),0);
 // Capped: a string can't run away with the wave.
 assert.equal(stackBonusPoints(40,REF),Math.round(REF*STACK_BONUS.cap/50)*50);
 // Scaled to the break's pro wave, as the C-O-M-B-O and hurdle bonuses are.
 assert.equal(stackBonusPoints(4,2*REF),2*stackBonusPoints(4,REF));
});

test('packed into one move counts more than one after another',()=>{
 // Over the section and the M letter in one 720: 1 + 2 + 2.
 const one=play([{at:1,busy:true},{at:1.2,feat:sectionFeat(80),busy:true},{at:1.5,feat:letterFeat('M',2),busy:true},{at:2.2,move:stackAir(2.2,{spin:rad(720),holds:{mute:.5}})}]);
 assert.equal(one.calls.at(-1)?.value,5);
 // The same three things as three moves: 1 + 1 + 1.
 const apart=play([{at:2,move:stackAir(2,{spin:rad(720),holds:{mute:.5}})},{at:5,move:stackGrabAir(5,'indy')},{at:8,move:stackBarrel(8,2)}]);
 assert.equal(apart.calls.at(-1)?.value,3);assert.equal(apart.calls.at(-1)?.tier,'stacked');
});

test('a string ends when too long goes by, or on a wipeout, bail or Lame',()=>{
 const gap=STACK_BONUS.gap;
 // The second air starts more than `gap` after the first: no string.
 assert.deepEqual(play([{at:2,move:stackGrabAir(2,'mute')},{at:2+gap+1.2+.5,move:stackGrabAir(2+gap+1.2+.5,'indy')}]).calls,[]);
 // Within it: STACKED.
 assert.equal(play([{at:2,move:stackGrabAir(2,'mute')},{at:2+gap-.5,move:stackGrabAir(2+gap-.5,'indy')}]).calls.length,1);
 // A wipeout in between.
 const s=createStackBonus(()=>REF);s.step(2,[stackGrabAir(2,'mute')],false);s.step(3,[],false,true);
 assert.equal(s.step(5,[stackGrabAir(5,'indy')],false),undefined);
 // A bailed move in between (a missed landing).
 const b=createStackBonus(()=>REF);b.step(2,[stackGrabAir(2,'mute')],false);b.step(4,[{...stackGrabAir(4,'melon'),status:'bailed'}],false);
 assert.equal(b.step(6,[stackGrabAir(6,'indy')],false),undefined);
 // A Lame.
 const l=createStackBonus(()=>REF);l.step(2,[stackGrabAir(2,'mute')],false);l.step(4,[{...stackLipMove(4,'cutback'),lame:true,status:'bailed'} as TrickScore],false);
 assert.equal(l.step(6,[stackGrabAir(6,'indy')],false),undefined);
 // A kayak cleared mid-air, then the landing is missed: nothing of that air stacks.
 const k=createStackBonus(()=>REF);k.step(2,[stackGrabAir(2,'mute')],false);k.feat(hurdleFeat('kayak',50),3);k.step(3,[],true);
 k.step(4,[{...stackGrabAir(4,'indy'),status:'bailed'}],false,true);assert.equal(k.value,0);assert.deepEqual(k.pending,[]);
});

test('excellent means made well: sloppy landings, plain carves and straight airs are not',()=>{
 assert.deepEqual(moveFeats(stackGrabAir(2,'mute',40)),[],'a sketchy landing');
 assert.deepEqual(moveFeats(stackAir(2)),[],'a straight air');
 assert.deepEqual(moveFeats(stackAir(2,{spin:rad(180)})),[],'a 180');
 assert.equal(moveFeats(stackAir(2,{spin:rad(360),holds:{indy:.5}}))[0]?.label,'360 INDY');
 assert.equal(moveFeats(stackAir(2,{spin:rad(720),holds:{mute:.5}}))[0]?.label,'720 MUTE');
 assert.deepEqual(moveFeats(stackBarrel(2,.5,.1)),[],'a moment covered is not a barrel');
 assert.equal(moveFeats(stackBarrel(2,1.2,.1))[0]?.label,'BARREL');
 assert.equal(moveFeats(stackBarrel(2,4,.8))[0]?.label,'DEEP BARREL');
 assert.equal(moveFeats({...stackBarrel(2,4,.5),backdoor:true})[0]?.label,'BACKDOOR BARREL');
 // A super air is a second thing on top of its trick.
 assert.deepEqual(moveFeats(stackAir(2,{superAir:true,spin:rad(720),holds:{mute:.5}})).map(f=>f.label),['720 MUTE','SUPER AIR']);
 // A lip move counts when the judges call it perfect; floaters and carving 360s always.
 assert.deepEqual(moveFeats(stackLipMove(2,'cutback',{timing:'good'})),[]);
 assert.equal(moveFeats(stackLipMove(2,'cutback',{timing:'perfect'}))[0]?.label,'PERFECT CUTBACK');
 assert.equal(moveFeats(stackLipMove(2,'floater'))[0]?.label,'FLOATER');
 assert.equal(moveFeats(stackLipMove(2,'carve360'))[0]?.label,'CARVING 360');
 // Never a bailed move, a Lame or a join.
 assert.deepEqual(moveFeats({...stackBarrel(2),status:'bailed'}),[]);
 assert.deepEqual(moveFeats({...stackGrabAir(2,'mute'),join:true} as TrickScore),[]);
});

test('things done between moves join the string on their own once nothing is under way',()=>{
 // A spray on the kayakers from a lip move too small to card, then a 720: STACKED.
 const s=createStackBonus(()=>REF);
 s.feat(sprayFeat('kayak',30),3);
 assert.equal(s.step(3.2,[],false),undefined);
 assert.equal(s.step(3+STACK_BONUS.loose+.01,[],false),undefined);assert.equal(s.value,1);
 const c=s.step(6,[stackAir(6,{spin:rad(720),holds:{mute:.5}})],false);
 assert.equal(c?.line,'SPRAYED THE KAYAKERS → 720 MUTE');
 // While a move is under way they wait for it.
 const w=createStackBonus(()=>REF);w.feat(gapFeat('wedge','Wedge launch'),1);w.step(2.5,[],true);assert.equal(w.value,0);assert.equal(w.pending.length,1);
});

test('the callout line names what was stacked and stays short',()=>{
 const item=(...labels:string[])=>({start:0,at:0,value:1,feats:labels.map(label=>({kind:'trick' as const,key:label,label}))});
 const grab=(label:string)=>({start:0,at:0,value:1,feats:[{kind:'trick' as const,key:label,label,group:'grab' as const}]});
 assert.equal(stackLine([grab('MUTE'),grab('INDY'),grab('MELON'),item('BARREL')]),'3 GRABS → BARREL');
 assert.equal(stackLine([grab('MUTE'),item('BARREL')]),'MUTE → BARREL');
 const long=stackLine([item('DOUBLE ALLEY OOP 720','M LETTER'),item('1080 AIR REVERSE','OVER THE SECTION'),item('DEEP BARREL'),item('PERFECT RE-ENTRY')],40);
 assert.ok(long.length<=40,long);assert.ok(long.startsWith('… → '),long);assert.ok(long.endsWith('PERFECT RE-ENTRY'),long);
});

test('things on the way are told apart by where they were',()=>{
 assert.notEqual(hurdleFeat('kayak',100).key,hurdleFeat('kayak',180).key);
 assert.equal(hurdleFeat('jetski',1).label,'OVER THE JET SKI');assert.equal(hurdleFeat('dinghy',1).label,'OVER THE DINGHY');
 assert.equal(letterFeat('o',4).label,'O LETTER');assert.notEqual(letterFeat('O',1).key,letterFeat('O',4).key);
});

test('the callout\'s plates: each thing with what it added, packed things joined, the oldest gathered',()=>{
 const crazy=example('alley-m-kayak').calls.at(-1)!;
 assert.deepEqual(crazy.parts.map(p=>[p.text,p.worth,p.move]),[['DOUBLE ALLEY OOP 720',1,0],['M LETTER',2,0],['OVER THE KAYAKERS',2,0]]);
 assert.deepEqual(stackPlates(crazy.parts).map(p=>p.joined),[false,true,true],'all three in one move');
 const gnarly=example('grabs-barrel').calls;
 assert.deepEqual(gnarly.at(-1)!.parts.map(p=>[p.text,p.worth]),[['3 GRABS',3],['BARREL',1]]);
 assert.deepEqual(stackPlates(gnarly.at(-1)!.parts).map(p=>p.joined),[false,false],'a barrel after the grabs is a move of its own');
 for(const c of [crazy,...gnarly,...example('reverse-section').calls])
  assert.equal(c.parts.reduce((s,p)=>s+p.worth,0),c.value,`${c.line}: the plates add up to the value`);
 // A climb in the same string keeps its plates' keys (so only the new ones drop in); a new string is a new string.
 assert.ok(gnarly.every(c=>c.string===gnarly[0].string));
 assert.equal(stackPlates(gnarly[1].parts)[0].key,stackPlates(gnarly[2].parts)[0].key);
 const k=createStackBonus(()=>REF),first=play(STACK_EXAMPLES['reverse-section'](),k).calls[0];k.reset();
 assert.notEqual(play(STACK_EXAMPLES['reverse-section'](),k).calls[0].string,first.string);
 // Past the most plates the oldest gather into one, worth what they added.
 const many=Array.from({length:7},(_,i)=>({text:`T${i}`,kind:'trick' as const,worth:i%2?2:1,move:Math.floor(i/2)}));
 const plates=stackPlates(many,5);
 assert.equal(plates.length,5);assert.equal(plates[0].text,'3 EARLIER');assert.equal(plates[0].worth,1+2+1);
 assert.equal(plates.reduce((s,p)=>s+p.worth,0),many.reduce((s,p)=>s+p.worth,0));
 assert.equal(plates[1].joined,false,'the first plate shown is not joined to one gathered away');
 assert.deepEqual(plates.slice(1).map(p=>p.text),['T3','T4','T5','T6']);
 assert.deepEqual(stackParts([]),[]);
});

test('the judges\' lift: each tier\'s own, the wave\'s best string in full and its second best a third',()=>{
 assert.equal(example('reverse-section').stack.lift,STACK_BONUS.marks.stacked,'STACKED');
 assert.equal(example('grabs-barrel').stack.lift,STACK_BONUS.marks.gnarly,'GNARLY (a climb through STACKED is one string)');
 assert.equal(example('alley-m-kayak').stack.lift,STACK_BONUS.marks.crazy,'CRAZY!!!');
 assert.equal(example('repeat-grabs').stack.lift,0,'nothing stacked, nothing lifted');
 assert.deepEqual(example('grabs-barrel').stack.peaks,['gnarly']);
 assert.equal(stackMarkLift([]),0);
 assert.equal(stackMarkLift(['stacked','crazy']),Math.round((STACK_BONUS.marks.crazy+STACK_BONUS.marks.stacked/3)*100)/100);
 assert.equal(stackMarkLift(['stacked','stacked','gnarly']),Math.round((STACK_BONUS.marks.gnarly+STACK_BONUS.marks.stacked/3)*100)/100,'only the best two count');
 // Two strings on one wave, a bail between them: the bail ends the first string, not what it earned.
 const k=createStackBonus(()=>REF);
 play(STACK_EXAMPLES['reverse-section'](),k);
 k.step(20,[{...stackGrabAir(20,'indy'),status:'bailed'}],false);
 assert.deepEqual(k.peaks,['stacked']);
 const later=STACK_EXAMPLES['alley-m-kayak']().map(st=>({...st,at:st.at+40,...st.move?{move:{...st.move,at:(st.move.at??st.at)+40}}:{}}));
 play(later,k);
 assert.deepEqual(k.peaks,['stacked','crazy']);
 assert.equal(k.lift,stackMarkLift(['crazy','stacked']));
 // A new wave clears them.
 k.reset();assert.deepEqual(k.peaks,[]);assert.equal(k.lift,0);
});

test('a call held through a super air\'s replay: the newest, counting up from all it was paid since',()=>{
 // A super air with a grab: STACKED on landing, held while the replay plays.
 const k=createStackBonus(()=>REF);
 const air=stackAir(10,{superAir:true,holds:{indy:.6}});
 const first=k.step(10,[air],false)!;
 assert.equal(first.word,'STACKED');assert.deepEqual(first.parts.map(p=>p.text),['INDY','SUPER AIR']);
 let held=holdStackCall(undefined,first);
 assert.equal(held,first,'nothing held yet: the call itself');
 // The same string climbs before it's shown: the newest call, its count-up from everything paid since the last shown.
 const next=k.step(12,[stackBarrel(12)],false)!;
 assert.equal(next.string,first.string);
 held=holdStackCall(held,next);
 assert.equal(held.word,next.word);assert.equal(held.total,next.total);
 assert.equal(held.points,first.points+next.points);
 assert.equal(held.total-held.points,0,'counts up from nothing: none of it was shown');
 // A new string's call replaces a held one of an older string (that was paid when it came).
 k.endString();
 const other=k.step(30,[stackAir(30,{superAir:true,holds:{stalefish:.6}})],false)!;
 assert.notEqual(other.string,first.string);
 assert.equal(holdStackCall(held,other),other);
});

test('a repeat move in the string voids its CRAZY!!!: it counts for no more than GNARLY, said once; a clean string still can',()=>{
 // mute → indy → mute again (the repeat) → stalefish → barrel: 4 new things, then a section would make 5.
 const repeat=play([{at:2,move:stackGrabAir(2,'mute')},{at:5.5,move:stackGrabAir(5.5,'indy')},{at:9,move:stackGrabAir(9,'mute')},
  {at:12.5,move:stackGrabAir(12.5,'stalefish')},{at:14,busy:true},{at:16.5,move:stackBarrel(16.5)},
  {at:19.5,feat:sectionFeat(140),busy:true},{at:20,move:stackGrabAir(20,'melon')},{at:23.5,move:stackGrabAir(23.5,'method')}]);
 assert.ok(repeat.stack.repeated);assert.ok(repeat.stack.value>=5,'five things done');
 assert.ok(!repeat.calls.some(c=>c.tier==='crazy'),'never CRAZY!!!');
 const last=repeat.calls.at(-1)!;
 assert.equal(last.tier,'gnarly');assert.equal(last.value,4);assert.equal(last.tag,STACK_BONUS.voidTag);
 assert.equal(repeat.calls.filter(c=>c.tag===STACK_BONUS.voidTag).length,1,'told once');
 assert.equal(repeat.calls.reduce((s,c)=>s+c.points,0),stackBonusPoints(4,REF),'paid as GNARLY, no more');
 assert.deepEqual(repeat.stack.peaks,['gnarly']);
 // The same string without the repeat is CRAZY!!!.
 const clean=play([{at:2,move:stackGrabAir(2,'mute')},{at:5.5,move:stackGrabAir(5.5,'indy')},
  {at:9,move:stackGrabAir(9,'stalefish')},{at:11,busy:true},{at:13.5,move:stackBarrel(13.5)},
  {at:16.5,feat:sectionFeat(140),busy:true},{at:17,move:stackGrabAir(17,'melon')}]);
 assert.ok(!clean.stack.repeated);assert.equal(clean.calls.at(-1)!.tier,'crazy');
 // A new string after a gap starts clean again.
 const again=play([{at:40,busy:true},{at:40.5,feat:letterFeat('M',2),busy:true},{at:40.8,feat:hurdleFeat('kayak',318),busy:true},
  {at:42.35,move:stackAir(42.35,{duration:1.6,height:3.4,trick:'alley-oop',trickCaught:true,turns:2,timing:'perfect',moves:[{kind:'special',id:'alley-oop',turns:2,timing:'perfect'}]})},{at:43.5}],repeat.stack);
 assert.equal(again.calls.at(-1)!.tier,'crazy');
});
