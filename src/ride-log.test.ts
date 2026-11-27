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

test('zones: made by riding out past their end, wiped if the fall is inside, with the moves banked in them',()=>{
 const log=createRideLog();
 log.begin({...start(),zones:[{kind:'stretch',label:'Open wall',start:0,end:100},{kind:'race',label:'Racing wall',start:60,end:90},{kind:'mush',label:'Mushy section',start:150,end:170}]});
 log.step(at(10,'A'),[card({maneuver:'cutback'})]);
 log.step(at(70,'B'),[card({maneuver:'re-entry'})]);
 log.step(at(95,'B'),[]);log.step(at(120,'C'),[]);
 const r=log.finish(2,'Lost the rail',.2,0)!;
 assert.deepEqual(r.zones.map(z=>[z.label,z.made,z.wiped]),[['Open wall',true,false],['Racing wall',true,false]]);
 assert.deepEqual(r.zones[0].moves,['cutback','re-entry']);assert.deepEqual(r.zones[1].moves,['re-entry']);
 log.begin({...start({id:'r2'}),zones:[{kind:'stretch',label:'Impossibles',start:100,end:200}]});
 log.step(at(120,'I'),[]);const made=log.finish(3)!;
 assert.equal(made.zones[0].made,true,'ridden to the end of the wave inside it');
});

test('rideZones lays out J-Bay\'s stretches, the Impossibles among them, in order down the line',async()=>{
 const {rideZones}=await import('./ride-log');const {setBreakVariant}=await import('./break-profile');
 const p=createBreakProfile('jbay',1);setBreakVariant(p,3);
 const zones=rideZones({...ridingDefaults,profile:p});
 const stretches=zones.filter(z=>z.kind==='stretch');
 assert.deepEqual(stretches.map(z=>z.label),['Open wall','Growing walls','Impossibles']);
 assert.ok(stretches.every((z,i)=>z.end>z.start&&(!i||z.start>=stretches[i-1].start)));
 assert.deepEqual(rideZones({...ridingDefaults}),[]);
});

test('peek reads the wave so far without ending it', () => {
 const log=createRideLog();assert.equal(log.peek(),undefined);
 log.begin(start());log.step({x:10,speed:8,riding:true},[]);
 const so=log.peek()!;assert.equal(so.end,'wipeout','read as a fall now: only what is certain');assert.equal(so.distance,10);
 assert.ok(log.active,'still under way');assert.equal(log.finish(5)!.end,'made');
});

test('a ride switched to the other shoulder on the drop is logged the way it went',()=>{
 const log=createRideLog();log.begin({id:'w1',breakId:'duranbah',side:'left',board:'shortboard',height:2,x:0});
 log.side('right');
 log.step({x:40,speed:8,riding:true},[]);
 assert.equal(log.finish(3)?.side,'right');
 log.side('left');assert.equal(log.active,false,'nothing to change with no wave under way');
});
