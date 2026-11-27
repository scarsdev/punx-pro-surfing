import test from 'node:test';
import assert from 'node:assert/strict';
import {judgesNote,rideFaults,noteShown,noteLevel,waveRepeats,repeatTags,bestCall,bestsLine,readJudgesNotes} from './judges-note';
import type {JudgedWave,JudgedMove} from './surf-wave-judging';

const move=(id:number,maneuver:JudgedMove['maneuver'],name:string,family:JudgedMove['family']='lip'):JudgedMove=>({id,name,maneuver,family,grade:5,execution:'perfect',counted:true});
const wave=(moves:JudgedMove[],over:Partial<JudgedWave>={}):JudgedWave=>({cards:[5,5,5,5,5],dropped:[5,5],score:5,
 criteria:{commitment:.5,difficulty:.5,variety:.67,combination:.5,speedPowerFlow:.5,execution:1},moves,...over} as JudgedWave);

test('a wave with nothing banked is told how to get on the board',()=>{
 assert.equal(judgesNote({cards:[0,0,0,0,0],dropped:[0,0],score:0} as unknown as JudgedWave).kind,'empty');
});
test('a lost move is the first thing said',()=>{
 const n=judgesNote(wave([move(1,'snap','Snap'),move(2,'snap','Snap'),move(3,'snap','Snap')],{errors:2}));
 assert.equal(n.kind,'error');assert.match(n.text,/^You lost 2 moves/);
});
test('the same kind of move three times is called a repeat by its kind',()=>{
 const n=judgesNote(wave([move(1,'re-entry','Frontside Re-entry'),move(2,'re-entry','Backside Re-entry'),move(3,'re-entry','Frontside Re-entry')]));
 assert.equal(n.kind,'repeat');assert.match(n.text,/^Re-entry 3 times/);
});
test('small turns and barrels are never repeats',()=>{
 const w=wave([move(1,'bottom-turn','Bottom turn','rail'),move(2,'bottom-turn','Bottom turn','rail'),move(3,'barrel','Barrel','barrel' as JudgedMove['family']),move(4,'barrel','Barrel','barrel' as JudgedMove['family'])]);
 assert.deepEqual(waveRepeats(w),[]);assert.equal(repeatTags(w).size,0);
});
test('repeat tags are keyed as the tricks list keys its moves',()=>{
 const tags=repeatTags(wave([move(1,'snap','Frontside  Snap'),move(2,'snap','Frontside Snap'),move(3,'cutback','Cutback','rail')]));
 assert.deepEqual([...tags],[['frontside snap',2]]);
});
test('sloppy surfing comes before a single repeat; a clean varied wave is praised',()=>{
 const two=[move(1,'snap','Snap'),move(2,'snap','Snap'),move(3,'air-360','360 air','air')];
 assert.equal(judgesNote(wave(two,{criteria:{commitment:.5,difficulty:.5,variety:.67,combination:.5,speedPowerFlow:.5,execution:.5}})).kind,'execution');
 assert.equal(judgesNote(wave(two)).kind,'repeat');
 assert.equal(judgesNote(wave([move(1,'snap','Snap'),move(2,'air-360','360 air','air')],{score:8.4})).text,'Excellent. Big moves, done clean, with range.');
});
test('notes thin out as the career climbs',()=>{
 const praise=judgesNote(wave([move(1,'snap','Snap'),move(2,'air-360','360 air','air')])),sloppy={kind:'execution' as const,text:''},error={kind:'error' as const,text:''};
 assert.deepEqual(['grom','challenger',undefined,'qs','ct','tour'].map(noteLevel),['learner','learner','learner','mid','pro','pro']);
 assert.deepEqual([praise,sloppy,error].map(n=>noteShown(n,'learner')),[true,true,true]);
 assert.deepEqual([praise,sloppy,error].map(n=>noteShown(n,'mid')),[false,true,true]);
 assert.deepEqual([praise,sloppy,error].map(n=>noteShown(n,'pro')),[false,false,true]);
});
test('a best is called only when one was beaten',()=>{
 assert.equal(bestCall('biggestAir',0,12),undefined);
 assert.deepEqual(bestCall('biggestAir',29.6,31.24),['NEW BEST AIR','31.2 M · WAS 29.6']);
 assert.deepEqual(bestCall('longestTube',37,38.5),['NEW BEST TUBE','38.5 S · WAS 37.0']);
 assert.deepEqual(bestCall('highestWave',651784,651900),['NEW BEST WAVE','PAST 651,784 PTS']);
 assert.match(bestsLine({biggestAir:29.6,longestTube:37,highestWave:651784}),/Biggest air 29\.6 m · Longest tube 37\.0 s · Best wave 651,784 pts/);
 assert.match(bestsLine({biggestAir:0,longestTube:0,highestWave:0}),/none yet/);
});
test('notes are on until switched off',()=>{
 assert.equal(readJudgesNotes({getItem:()=>null}),true);assert.equal(readJudgesNotes({getItem:()=>'off'}),false);
});

test('a fall is said plainly, by when it came; a lost move by its name',()=>{
 const t=(name:string,status:'banked'|'bailed'='banked')=>({name,status,kind:'turn' as const});
 const w=wave([move(1,'snap','Snap'),move(2,'air-360','360 air','air')]);
 assert.deepEqual(rideFaults([t('Bottom turn'),t('Wipeout','bailed')]),{fell:true,before:0,lost:[]});
 assert.equal(judgesNote(w,rideFaults([t('Wipeout','bailed')])).text,'You fell before landing a move. Stay on your feet first.');
 assert.equal(judgesNote(w,rideFaults([t('Bottom turn'),t('Snap'),t('360 air'),t('Wipeout','bailed')])).text,'You fell early. Try not wiping out!');
 assert.equal(judgesNote(w,rideFaults([...Array.from({length:6},()=>t('Snap')),t('Wipeout','bailed')])).text,'You wiped out. Finish on your feet to keep your marks.');
 assert.equal(judgesNote(w,rideFaults([t('Snap'),t('Super air · 540° Air','bailed')])).text,'You lost the 540° Air. Land it or leave it out.');
 assert.equal(judgesNote(w,rideFaults([t('Snap'),t('Deep barrel','bailed')])).text,'You got clipped in the barrel. Come out clean to score it.');
 assert.equal(judgesNote(wave([move(1,'snap','Snap'),move(2,'re-entry','Re-entry')].map(m=>({...m,grade:3}))),rideFaults([t('Snap')])).text,'Only small moves. Go bigger: airs, barrels, hard hits at the lip.');
});
