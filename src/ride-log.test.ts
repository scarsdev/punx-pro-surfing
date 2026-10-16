import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRideLog,rideSectionAt,RIDE_PUMP_WORK,RIDE_SECTION_METRES,type RideStep} from './ride-log';
import type {TrickScore} from './surf-scoring';
import type {BarrelExit} from './surf-barrel';
import {createBreakProfile} from './break-profile';
import {ridingDefaults} from './wave';

let nextId=1;
const card=(o:Partial<TrickScore>={}):TrickScore=>({id:nextId++,kind:'turn',name:'Bottom turn',points:300,quality:.8,tier:1,rating:'yeah bruh',status:'banked',detail:'',duration:.6,held:0,rotation:90,landingAngle:null,...o});
const at=(x:number,label?:string,o:Partial<RideStep>={}):RideStep=>({x,speed:8,riding:true,section:label?{label,flags:[]}:undefined,...o});
const start=(o={})=>({id:'r1',breakId:'duranbah',side:'right' as const,board:'shortboard',height:1.5,x:0,...o});

test('a move banked in three sections in a row is a 3-section chain; a fall or a skipped section starts again',()=>{
 const log=createRideLog();log.begin(start());
 log.step(at(0,'Wedge'),[card()]);
 log.step(at(30,'Pocket'),[card({maneuver:'re-entry',name:'Frontside re-entry'})]);
 log.step(at(60,'Open face'),[card({maneuver:'cutback',name:'Frontside cutback'})]);
 log.step(at(90,'Air section'),[]);
 log.step(at(120,'Landing wall'),[card()]);
 const r=log.finish(4.2)!;
 assert.equal(r.sectionChain,3);assert.equal(r.moveChain,4);assert.equal(r.end,'made');
 assert.deepEqual(r.sections.map(s=>s.moves),[1,1,1,0,1]);

 log.begin(start({id:'r2'}));
 log.step(at(0,'Wedge'),[card()]);
 log.step(at(30,'Pocket'),[card(),card({status:'bailed',name:'Lame',lame:true})]);
 log.step(at(60,'Open face'),[card()]);
 const fell=log.finish(1,'Lost the rail',.3,0)!;
 assert.equal(fell.sectionChain,2);assert.equal(fell.lames,1);assert.equal(fell.bailed,1);
 assert.equal(fell.end,'wipeout');assert.equal(fell.wipeout?.reason,'Lost the rail');
});

test('cutting back over a section edge re-enters that section instead of counting a new one',()=>{
 const log=createRideLog();log.begin(start());
 log.step(at(0,'Wedge'),[card()]);
 log.step(at(30,'Pocket'),[card()]);
 log.step(at(25,'Wedge'),[card({maneuver:'cutback'})]);
 log.step(at(40,'Pocket'),[]);
 log.step(at(70,'Open face'),[card()]);
 const r=log.finish(3)!;
 assert.deepEqual(r.sections.map(s=>s.label),['Wedge','Pocket','Open face']);
 assert.equal(r.sectionChain,3);assert.equal(r.sections[0].moves,2);
});

test('the same card settling twice is logged once, and building cards are ignored',()=>{
 const log=createRideLog();log.begin(start());
 const once=card();log.step(at(0,'A'),[once,card({status:'building'})]);log.step(at(1,'A'),[once]);
 assert.equal(log.finish(1)!.moves.length,1);
});

test('moves carry the judges class, the gauge grade and the grabs',()=>{
 const log=createRideLog();log.begin(start());
 log.step(at(0,'A'),[card({maneuver:'re-entry',timing:'perfect'}),card({kind:'air',name:'Indy',maneuver:'grab-air',airHeight:1.2,held:.6,moves:[{kind:'grab',id:'indy'}],landingAngle:5})]);
 log.step(at(5,'A'),[card({kind:'air',name:'Frontside Air Reverse',rotation:360,landingAngle:20})]);
 const r=log.finish(5)!;
 assert.equal(r.perfects,1);
 assert.deepEqual(r.moves.map(m=>m.maneuver),['re-entry','grab-air','air-reverse']);
 assert.deepEqual(r.moves[1].grabs,['indy']);assert.equal(r.moves[1].family,'air');
});

test('a tube counts only when the scoring banked its exit, with the stance it was ridden in',()=>{
 const log=createRideLog();log.begin(start());
 const exit=(id:number):BarrelExit=>({id,time:2.4,points:900,depth:.7,stallTime:.6,pumpCycles:1,exitQuality:.8});
 log.step({...at(0,'Pocket'),exit:exit(1),stance:'noHands'},[card({kind:'barrel',name:'Deep barrel',duration:2.4,backdoor:true})]);
 log.step({...at(5,'Pocket'),exit:exit(1)},[]);
 log.step({...at(9,'Pocket'),exit:exit(2)},[card({kind:'barrel',status:'bailed',name:'Barrel'})]);
 const r=log.finish(6)!;
 assert.equal(r.tubes.length,1);assert.equal(r.tubes[0].stance,'noHands');assert.equal(r.tubes[0].backdoor,true);
 assert.equal(r.sections[0].tubed,true);
});

test('a pump is one release of the board that put work in',()=>{
 const log=createRideLog();log.begin(start());
 let work=0;
 for(let i=0;i<3;i++){
  log.step({...at(i,'A'),drive:{releasing:true,work}},[]);work+=RIDE_PUMP_WORK+.1;
  log.step({...at(i,'A'),drive:{releasing:false,work}},[]);
 }
 log.step({...at(4,'A'),drive:{releasing:true,work}},[]);log.step({...at(4,'A'),drive:{releasing:false,work:work+.01}},[]);
 assert.equal(log.finish(0)!.pumps,3);
});

test('the pool has no sections of its own: one every RIDE_SECTION_METRES', ()=>{
 const log=createRideLog();log.begin(start({breakId:'wave-pool',x:100}));
 for(let x=100;x<100+RIDE_SECTION_METRES*3;x+=10)log.step(at(x),[]);
 log.ended('wall');
 const r=log.finish(0)!;
 assert.equal(r.sections.length,3);assert.equal(r.end,'wall');assert.equal(r.distance,RIDE_SECTION_METRES*3-10);
});

test('a skipped wave is dropped: begin starts clean and finish only answers once',()=>{
 const log=createRideLog();log.begin(start());log.step(at(0,'A'),[card()]);
 log.begin(start({id:'r2'}));const r=log.finish(0)!;
 assert.equal(r.id,'r2');assert.equal(r.moves.length,0);assert.equal(log.finish(0),undefined);
});

test('rideSectionAt names the break section under the rider',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('duranbah',1)};
 const first=rideSectionAt(s,25);assert.ok(first&&first.label.length>0);
 assert.equal(rideSectionAt({...ridingDefaults},25),undefined);
});
