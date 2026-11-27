import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreAir,scoreBarrel,scoreTailFlair,scoreTurn,createSurfScoring,type TrickScore} from './surf-scoring';
import {judgeSurfWave,gradeManeuver,waveSizeFactor,JUDGING} from './surf-wave-judging';
import {STACK_BONUS,stackMarkLift} from './stack-bonus';
import {contestPlan,judgeContestRide} from './contest-plan';
import {recentWaves} from './recent-waves';
import {newSurfHeat,recordHeatWave} from './surf-heat';
import {startDynamicRide} from './surf-dynamics';
import {defaults} from './wave';
import type {TailFlairState} from './surf-tail-flair';

let clock=0,ids=0;
/** A banked move as a real ride leaves it: ride time, wave height and live commitment / flow. */
function ride(m:TrickScore,o:{commitment?:number;flow?:number;height?:number;gap?:number}={}):TrickScore{
 clock+=(o.gap??1.5)+m.duration;
 return {...m,id:++ids,status:'banked',at:clock,waveHeight:o.height??4,factors:{...m.factors!,commitment:o.commitment??1.25,speedPowerFlow:o.flow??1.1,tracked:true}};
}
const filler=(h?:number)=>ride(scoreTurn({duration:.9,arc:1.4,bank:.45,slip:.1,entrySpeed:11,exitSpeed:10.5,power:0,grab:0,minU:.15,maxU:.2}),{commitment:1,height:h});
const powerCarve=(timing:'perfect'|'good'|'sloppy'='perfect')=>ride(scoreTurn({duration:1.4,arc:2,bank:.55,slip:.06,entrySpeed:12,exitSpeed:11,power:1,grab:0,minU:.17,maxU:.24,timing}),{commitment:1.3});
const flair=(mode:TailFlairState['mode'],extra:Partial<TailFlairState>={},o:{commitment?:number;height?:number;flow?:number}={})=>ride(scoreTailFlair({mode,phase:'landed',slideTime:.6,controlSum:.5,releaseBalance:0,id:1,...extra} as TailFlairState),{commitment:1.3,...o});
const barrel=(duration:number,depth:number,exit:number,o:{height?:number;flow?:number}={})=>ride(scoreBarrel({duration,danger:.1,slip:.05,exitSpeed:11,clean:true,depth,stallTime:.5,pumpCycles:1,exitQuality:exit,riskSeconds:Math.max(0,duration-3)}),{commitment:1.4,...o});
const special=(id:'varial-sexchange'|'kickflip-indy',timing:'perfect'|'clean'|'sloppy',o:{height?:number;flow?:number}={})=>ride(scoreAir({duration:1.6,height:4,spin:0,holds:{},landingAngle:.05,impact:4,landed:true,trick:id,trickCaught:true,timing,turns:1,moves:[{kind:'special',id,turns:1,timing}]}),{commitment:1.45,...o});
const bailed=():TrickScore=>({...scoreTurn({duration:1,arc:1,bank:.3,slip:.1,entrySpeed:10,exitSpeed:10,power:0,grab:0,minU:.2,maxU:.2}),id:++ids,status:'bailed'});
const wave=(moves:TrickScore[])=>{const result=judgeSurfWave(moves);clock=0;return result;};

test('rail turns alone are a poor wave, however many there are',()=>{
 const three=wave([filler(),filler(),filler()]).score,ten=wave(Array.from({length:10},()=>filler())).score;
 assert.ok(three<1.5,`3 turns ${three}`);assert.ok(ten<1.5,`10 turns ${ten}`);assert.ok(ten-three<.2);
});

test('the same move again adds next to nothing; a new kind of move adds much more',()=>{
 const one=wave([powerCarve()]).score,three=wave([powerCarve(),filler(),powerCarve(),filler(),powerCarve()]).score;
 assert.ok(three-one<.4,`${one} → ${three}`);
 const snaps=wave([flair('snap'),filler(),flair('snap')]).score,range=wave([flair('snap'),filler(),flair('cutback',{timing:'perfect'})]).score;
 assert.ok(range>snaps+.3,`snap+snap ${snaps} vs snap+cutback ${range}`);
 // Barrels carry inherent weight: a clean 3 s one is fair, a perfect deep 5 s one beats the best cutback.
 assert.ok(gradeManeuver(barrel(3,.5,.7)).grade>3,'a clean 3 s barrel is fair');
 assert.ok(gradeManeuver(barrel(5,.8,.9)).grade>gradeManeuver(flair('cutback',{timing:'perfect'},{commitment:1.5})).grade);clock=0;
});

// Knocked back a point or two (user, Oct 2026): perfect lip moves alone are average, an elite perfect wave stays under 8.5.
test('8+ needs several top-tier moves done perfectly; good lip moves alone are average',()=>{
 const lipMoves=wave([flair('cutback',{timing:'perfect'},{commitment:1.45}),filler(),flair('release',{release:false,timing:'perfect'},{commitment:1.45}),filler(),flair('snap',{},{commitment:1.45})]).score;
 // (The scale made hard at the bottom and middle Nov 27 2026: JUDGING.strict.)
 assert.ok(lipMoves>3&&lipMoves<5,`three perfect lip moves ${lipMoves}`);
 const elite=wave([barrel(5,.8,.9),filler(),special('kickflip-indy','perfect'),filler(),flair('release',{release:false,timing:'perfect'},{commitment:1.45})]).score;
 assert.ok(elite>=6.5&&elite<8.5,`elite wave ${elite}`);
});

test('a 10 needs every major perfect, the full range of moves and no errors; anything short of that cannot reach it',()=>{
 const roundhouse=()=>ride(scoreTurn({duration:1.6,arc:2.8,bank:.6,slip:.03,entrySpeed:13,exitSpeed:12.5,power:1,grab:0,minU:.16,maxU:.25,timing:'perfect'}),{commitment:1.5,height:6,flow:1.3});
 const dream=(timing:'perfect'|'clean',extra:TrickScore[]=[])=>wave([barrel(10,1,.95,{height:6,flow:1.3}),special('varial-sexchange',timing,{height:6,flow:1.3}),flair('carve360',{},{commitment:1.5,height:6,flow:1.3}),roundhouse(),...extra]).score;
 assert.equal(dream('perfect'),10);
 assert.ok(wave([barrel(10,1,.95,{height:6,flow:1.3}),special('varial-sexchange','perfect',{height:6,flow:1.3}),flair('carve360',{},{commitment:1.5,height:6,flow:1.3})]).score<10,'three families short of a 10');
 const notPerfect=dream('clean'),oneError=dream('perfect',[bailed()]);
 assert.ok(notPerfect<10,`one clean major ${notPerfect}`);
 assert.ok(oneError<=10-JUDGING.capPerError,`one error ${oneError}`);
});

test('bigger waves are worth more; arcade points and multipliers never buy marks',()=>{
 assert.ok(waveSizeFactor(6)>waveSizeFactor(4)&&waveSizeFactor(4)>waveSizeFactor(2));
 const small=gradeManeuver({...flair('snap'),waveHeight:2}).grade,big=gradeManeuver({...flair('snap'),waveHeight:6}).grade;clock=0;
 assert.ok(big>small*1.15,`${small} → ${big}`);
 const moves=[flair('snap'),filler()];const before=wave(moves).score;
 assert.equal(wave(moves.map(m=>({...m,points:m.points*20,multiplier:5,factors:{...m.factors!,combination:5}}))).score,before);
});

test('the scorer keeps bails and the wipeout for the judges, once each',()=>{
 const s=createSurfScoring(),m=startDynamicRide(26,defaults),dt=1/120;m.u=.2;
 m.speed=12;m.bank=.5;m.pressure=.8;for(let i=0;i<120;i++){m.age+=dt;m.heading=m.course+=.012;s.step(m,dt,1,{waveHeight:5});}
 m.pressure=0;for(let i=0;i<20;i++){m.age+=dt;s.step(m,dt,1,{waveHeight:5});}
 assert.equal(s.judged.length,1);assert.equal(s.judged[0].waveHeight,5);assert.ok(s.judged[0].maneuver);
 m.reason='wipeout';for(let i=0;i<10;i++){m.age+=dt;s.step(m,dt);}
 assert.equal(s.judged.length,2);assert.equal(s.judged[1].status,'bailed');
 const judged=judgeSurfWave(s.judged);assert.equal(judged.errors,1);assert.equal(judgeSurfWave(s.completed).errors,0);
 s.reset();assert.equal(s.judged.length,0);
});

test('tour CPUs ride like pros (mostly 4–8, 8+ uncommon); challengers stay below',()=>{
 const scores=(difficulty:'tour'|'challenger')=>{const all:number[]=[];for(const b of ['jbay','snapper','teahupoo'] as const)for(let seed=1;seed<25;seed++)for(const r of contestPlan(b,seed,3,difficulty).rides)all.push(judgeContestRide(r).score);return all.sort((a,b)=>a-b);};
 const tour=scores('tour'),challenger=scores('challenger'),at=(a:number[],p:number)=>a[Math.floor(p*(a.length-1))];
 // (Marked up Nov 26 2026: the contests' surfers were too easy to beat.)
 // (And down with the whole scale Nov 27 2026, JUDGING.strict: the player's waves fall the same way.)
 assert.ok(at(tour,.5)>3&&at(tour,.5)<5.5,`tour median ${at(tour,.5)}`);assert.ok(at(tour,.9)<9,`tour 90th ${at(tour,.9)}`);
 assert.ok(tour.filter(s=>s>=8).length/tour.length<.15);assert.ok(at(challenger,.5)>1.8&&at(challenger,.9)<at(tour,.9));
});

test('the last-3 strip reads oldest to newest, holds the newest during its reveal and marks counting heat waves',()=>{
 const free=[1,2,3,4].map(n=>({number:n,score:n}));
 assert.deepEqual(recentWaves(free).map(w=>w.number),[2,3,4]);assert.deepEqual(recentWaves(free,undefined,true).map(w=>w.number),[1,2,3]);
 const heat=newSurfHeat('jbay');
 for(const [i,score] of [5,8,3,7].entries())recordHeatWave(heat,{cards:[score,score,score,score,score],dropped:[0,4],score},`w${i}`);
 const strip=recentWaves([],heat);
 assert.deepEqual(strip.map(w=>w.score),[8,3,7]);assert.deepEqual(strip.map(w=>!!w.counting),[true,false,true]);
});

test('the flow meter\'s zone multiplies arcade points as moves bank and never the judges\' marks',()=>{
 const ride=(flowX:number)=>{
  const s=createSurfScoring(()=>undefined,()=>false,()=>flowX),m=startDynamicRide(26,defaults),dt=1/120;m.u=.2;
  m.speed=12;m.bank=.5;m.pressure=.8;for(let i=0;i<120;i++){m.age+=dt;m.heading=m.course+=.012;s.step(m,dt,1,{waveHeight:3});}
  m.pressure=0;for(let i=0;i<20;i++){m.age+=dt;s.step(m,dt,1,{waveHeight:3});}
  s.endSection();return s;
 };
 const cold=ride(1),hot=ride(2);
 assert.equal(cold.judged.length,1);assert.equal(cold.judged[0].flowMultiplier,undefined);assert.equal(hot.judged[0].flowMultiplier,2);
 assert.ok(Math.abs(hot.total-2*cold.total)<=1,'arcade points doubled');
 assert.deepEqual(judgeSurfWave(hot.judged).score,judgeSurfWave(cold.judged).score);
 assert.deepEqual(gradeManeuver(hot.judged[0]),gradeManeuver(cold.judged[0]));
});

test('the stacked bonus is the one arcade reward in the marks: each tier lifts the wave, never past 10',()=>{
 const moves=()=>[flair('cutback',{timing:'perfect'},{commitment:1.45}),filler(),flair('release',{release:false,timing:'perfect'},{commitment:1.45})];
 const plain=wave(moves());
 assert.equal(plain.stack,undefined);
 let last=plain.score;
 for(const tier of ['stacked','gnarly','crazy'] as const){
  const lift=stackMarkLift([tier]),lifted=judgeSurfWave(moves(),lift);clock=0;
  assert.equal(lift,STACK_BONUS.marks[tier]);
  assert.equal(lifted.score,Math.round((plain.score+lift)*100)/100,`${tier}: ${plain.score} + ${lift}`);
  assert.equal(lifted.stack,lift);assert.ok(lifted.score>last,`${tier} lifts more than the tier under it`);last=lifted.score;
  assert.deepEqual(lifted.cards,[lifted.score,lifted.score,lifted.score,lifted.score,lifted.score]);
  assert.deepEqual(lifted.criteria,plain.criteria,'the criteria are the judges\' own reading, untouched');
 }
 // Sensible next to the per-move grades: a CRAZY!!! lifts a wave a point at most; 9+ stays very special.
 assert.ok(STACK_BONUS.marks.crazy<=1&&STACK_BONUS.marks.stacked<STACK_BONUS.marks.gnarly);
 // Never past 10: a 9.6 wave with a CRAZY!!! is a 10, its lift what fit.
 const roundhouse=()=>ride(scoreTurn({duration:1.6,arc:2.8,bank:.6,slip:.03,entrySpeed:13,exitSpeed:12.5,power:1,grab:0,minU:.16,maxU:.25,timing:'perfect'}),{commitment:1.5,height:6,flow:1.3});
 const near=()=>[barrel(10,1,.95,{height:6,flow:1.3}),special('varial-sexchange','clean',{height:6,flow:1.3}),flair('carve360',{},{commitment:1.5,height:6,flow:1.3}),roundhouse()];
 const base=wave(near()).score,top=judgeSurfWave(near(),stackMarkLift(['crazy']));clock=0;
 assert.ok(base<10&&base>8.5,`${base}`);
 assert.equal(top.score,Math.min(10,Math.round((base+STACK_BONUS.marks.crazy)*100)/100));assert.equal(top.stack,Math.round((top.score-base)*100)/100);
 const dream=()=>[barrel(10,1,.95,{height:6,flow:1.3}),special('varial-sexchange','perfect',{height:6,flow:1.3}),flair('carve360',{},{commitment:1.5,height:6,flow:1.3}),roundhouse()];
 assert.equal(judgeSurfWave(dream(),stackMarkLift(['crazy'])).score,10);clock=0;
 // Nothing for nothing: a wave with no moves stays 0, a negative or broken lift adds nothing.
 assert.equal(judgeSurfWave([],1).score,0);
 assert.equal(judgeSurfWave(moves(),-1).score,plain.score);clock=0;
 assert.equal(judgeSurfWave(moves(),NaN).score,plain.score);clock=0;
});
