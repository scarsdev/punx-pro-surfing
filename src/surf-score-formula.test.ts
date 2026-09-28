import test from 'node:test';
import assert from 'node:assert/strict';
import {commitmentFactor,createScoreDiscipline,createRideScoreTelemetry,formulaPoints,SECTION_WEIGHT,type ScoreFactors} from './surf-score-formula';
import {createSurfScoring,scoreAir,scoreTurn,scoreBarrel,type TrickScore} from './surf-scoring';
import {createSurfCombo} from './surf-combo';
import {judgeSurfWave,JUDGE_POINT_SCALE} from './surf-wave-judging';
import {createSessionRecords,SESSION_RECORDS_KEY} from './surf-session-records';
import {newSurfHeat,recordHeatWave,heatStandings} from './surf-heat';
import {startDynamicRide} from './surf-dynamics';
import {defaults} from './wave';
const turn=()=>({...scoreTurn({duration:1.5,arc:1.8,bank:.5,slip:.04,entrySpeed:12,exitSpeed:11,power:1,grab:0,minU:.18,maxU:.24}),status:'banked' as const});
const air=(grab:'indy'|'method'='indy',spin=Math.PI*2)=>({...scoreAir({duration:2,height:4,spin,holds:{[grab]:1},landingAngle:0,impact:4,landed:true}),status:'banked' as const});
const apply=(discipline:ReturnType<typeof createScoreDiscipline>,move:TrickScore,flow=1)=>{const factors=discipline.bank(move,flow);return {...move,factors,points:Math.round(formulaPoints(factors))};};

test('formula ranges, risk and measured intensity independently affect commitment',()=>{
 assert.equal(commitmentFactor(0,0,0),.5);assert.equal(commitmentFactor(1,1,1),1.5);
 assert.equal(commitmentFactor(99,99,99),1.5);assert.equal(commitmentFactor(NaN,NaN,NaN),.5);
 assert.ok(commitmentFactor(.9,.6,.8)>commitmentFactor(.2,.6,.8));
 assert.ok(commitmentFactor(.5,.9,.8)>commitmentFactor(.5,.1,.8));
 const f:ScoreFactors={commitment:1.2,difficulty:1000,variety:.8,combination:2,speedPowerFlow:1.1,section:1.65,sectionName:'barrel',repeat:1,tracked:true};
 assert.equal(formulaPoints(f),1.2*1000*.8*2*1.1*1.65);
 assert.ok(SECTION_WEIGHT.barrel>SECTION_WEIGHT.air&&SECTION_WEIGHT.air>SECTION_WEIGHT.wall);
});

test('repetition follows grab identity, including rotations and multi-grab variations; fresh moves recover variety',()=>{
 const d=createScoreDiscipline(),first=apply(d,air()),repeat=apply(d,air('indy',Math.PI*4)),fresh=apply(d,air('method'));
 assert.equal(first.factors.variety,1);assert.equal(repeat.factors.repeat,1);assert.equal(repeat.factors.variety,.62);assert.ok(fresh.factors.variety>1);
 const mixed=air();mixed.moves=[{kind:'grab',id:'indy'},{kind:'grab',id:'nose'}];assert.equal(apply(d,mixed).factors.repeat,2);
 d.reset();assert.equal(apply(d,air()).factors.variety,1);
});

test('endless repetition has bounded base points; previews and bails never consume variety',()=>{
 const d=createScoreDiscipline(),m=air();for(let n=0;n<100;n++)d.factors(m);
 d.bank({...m,status:'bailed'});assert.equal(d.factors(m).repeat,0);
 let sum=0,first=0;for(let n=0;n<100;n++){const f=d.bank(m),p=formulaPoints(f);if(!n)first=p;sum+=p;}
 assert.ok(sum<first/(1-.62)+1);assert.ok(d.factors(m).variety<.00001);
});

test('continuous flow uses contact velocity and rail angle, is timestep invariant, and ignores flight/pause/paddling',()=>{
 const high={speed:15,bank:.6,slip:.03,input:.8,risk:.6,grounded:true,eligible:true};
 const low={...high,speed:5,bank:0,slip:.4};
 const run=(hz:number)=>{const t=createRideScoreTelemetry();for(let i=0;i<hz*3;i++)t.sample(high,1/hz);for(let i=0;i<hz*3;i++)t.sample(low,1/hz);return t;};
 const a=run(60),b=run(120);assert.ok(Math.abs(a.flow-b.flow)<1e-10);assert.ok(Math.abs(a.seconds-6)<1e-9);
 const before=a.flow,seconds=a.seconds;a.sample(high,0);a.sample(high,NaN);a.sample({...high,eligible:false},3);a.sample({...high,grounded:false},3);
 assert.equal(a.flow,before);assert.equal(a.seconds,seconds);a.sample(high,6);assert.ok(a.flow>before);assert.ok(a.flow>=.8&&a.flow<=1.3);
 a.reset();assert.equal(a.seconds,0);assert.equal(a.flow,1);assert.equal(a.input,undefined);
});

test('combo awards exactly once; identical factors drive free-surf and heat, with pending/lost bonuses excluded',()=>{
 const d=createScoreDiscipline(),moves=[apply(d,turn()),apply(d,air())].map((m,i)=>({...m,id:i+1}));
 const combo=createSurfCombo();moves.forEach(m=>combo.add(m));
 const base=moves.reduce((sum,m)=>sum+m.points,0),before=judgeSurfWave(moves).score;
 assert.equal(moves[0].factors.combination,1);assert.equal(combo.finish(),Math.round(base*.5));assert.equal(combo.finish(),0);
 assert.equal(moves[0].factors.combination,1.5);assert.ok(judgeSurfWave(moves).score>before);
 const expected=Math.round(10*(1-Math.exp(-moves.reduce((s,m)=>s+formulaPoints(m.factors),0)/JUDGE_POINT_SCALE))*100)/100;
 assert.equal(judgeSurfWave(moves).score,expected);
 const lost=createSurfCombo(),other=moves.map(m=>({...m,factors:{...m.factors,combination:1}}));other.forEach(m=>lost.add(m));assert.equal(lost.finish(true),0);assert.equal(other[0].factors.combination,1);
 assert.equal(judgeSurfWave(other).score,before);
});

test('real scorer samples between moves, rewards grounded flow, banks without double multiplying and resets per wave',()=>{
 const build=(speed:number,bank:number)=>{const s=createSurfScoring(),m=startDynamicRide(26,defaults),dt=1/120;m.u=.18;m.speed=speed;m.bank=bank;
  for(let i=0;i<360;i++){m.pressure=0;m.age+=dt;s.step(m,dt);}assert.equal(s.count,0);assert.equal(s.total,0);
  m.speed=12;m.bank=.5;m.pressure=.8;for(let i=0;i<120;i++){m.age+=dt;m.heading=m.course+=.012;s.step(m,dt);}
  m.pressure=0;for(let i=0;i<20;i++){m.age+=dt;s.step(m,dt);}s.finishRide();return {s,m};};
 const fast=build(15,.5),slow=build(5,0);assert.equal(fast.s.count,1);assert.equal(fast.s.completed[0].kind,'turn');assert.ok(fast.s.total>slow.s.total);assert.ok(judgeSurfWave(fast.s.completed).score>judgeSurfWave(slow.s.completed).score);
 const factor=fast.s.flowFactor;fast.s.step(fast.m,1);assert.equal(fast.s.flowFactor,factor);fast.s.reset();assert.equal(fast.s.total,0);assert.equal(fast.s.flowSeconds,0);
});

test('personal bests retain only eligible, banked category records and survive reloads',()=>{
 const data=new Map<string,string>(),storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
 const book=createSessionRecords(storage),tube={...scoreBarrel({duration:5,danger:.1,slip:0,exitSpeed:12,clean:true}),status:'banked' as const};
 assert.deepEqual(book.record([air(),tube],9000,false),[]);assert.equal(data.size,0);
 book.record([{...air(),status:'bailed'},{...tube,status:'building'}],0,true);assert.deepEqual(book.best,{biggestAir:0,longestTube:0,highestWave:0});
 assert.deepEqual(book.record([air(),tube],2300,true),['biggestAir','longestTube','highestWave']);assert.deepEqual(createSessionRecords(storage).best,{biggestAir:4,longestTube:5,highestWave:2300});
 book.record([],2500,true);assert.equal(book.best.highestWave,2500);
 storage.setItem(SESSION_RECORDS_KEY,'broken');assert.equal(createSessionRecords(storage).best.highestWave,0);
});

test('heat counts best two of ten attempts even without optional priority enabled',()=>{
 const heat=newSurfHeat('jbay');for(let i=0;i<10;i++){const result=judgeSurfWave([apply(createScoreDiscipline(),{...air(),basis:{...air().basis!,difficulty:500+i*100}})]);assert.ok(recordHeatWave(heat,result,String(i)));}
 assert.equal(recordHeatWave(heat,judgeSurfWave([air()]),'eleven'),false);
 const own=heatStandings(heat).standings.find(e=>e.id==='player')!;
 assert.equal(own.best.length,2);assert.deepEqual(own.best.map(w=>w.number),[10,9]);assert.equal(own.total,Math.round((own.waves[9].score+own.waves[8].score)*100)/100);
});
