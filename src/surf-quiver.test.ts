import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_IDS,QUIVER,QUIVER_ORDER,getBoardHandling,boardVisualPoint,boardFlexAmount,boardFit,boardLength,gunLength,recommendedBoard,feetInches,type BoardId} from './surf-quiver';
import {defaults,ridingDefaults,peelPosition,waveLifecycle} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch} from './surf-aerial';
import {createSurfBoard} from './surf-board-visual';

test('default shortboard keeps the exact baseline solver result',()=>{
 const run=(equipment?:BoardId)=>{const s={...defaults,equipment},m=startDynamicRide(26,s);for(let n=0;n<60;n++)stepDynamicRide(m,.3,1/120,26+n/120,s);return m;};
 assert.deepEqual(run(),run('shortboard'));
});
test('fish drive and gun inertia make measurable differences in the shared solver',()=>{
 const run=(equipment:BoardId,rail:number)=>{const s={...defaults,equipment},m=startDynamicRide(26,s);m.heading=m.course=0;m.velocityAlong=8;m.velocityAcross=0;for(let n=0;n<45;n++)stepDynamicRide(m,rail,1/120,26+n/120,s);return m;};
 // (user, Oct 2026: the fish has "less drive"; bigger boards "gain drive".)
 const straight=BOARD_IDS.map(id=>run(id,0));assert.ok(straight[1].velocityAlong<straight[0].velocityAlong,'fish carries less drive down the line');
 const turns=BOARD_IDS.map(id=>run(id,.6));assert.ok(Math.abs(turns[2].heading)<Math.abs(turns[0].heading),'gun draws a longer turn');
 assert.ok(Math.abs(turns[1].x-turns[0].x)>.03,'fish carries a different line through the same carve');
 const torque=BOARD_IDS.map(equipment=>{const s={...defaults,equipment},m=startDynamicRide(26,s);m.bank=.4;m.lean=.57;m.pressure=.6;stepDynamicRide(m,.6,1/120,26,s);return Math.abs(m.yawRate);});
 assert.ok(torque[2]<torque[0]&&torque[1]>torque[0],'gun resists and fish releases yaw for an identical initial load');
 for(const m of [...straight,...turns]){assert.equal(m.reason,'');assert.ok(Number.isFinite(m.speed));}
});
test('gun holds its tube line and loses less speed to the same deep turbulence',()=>{
 const deltas=BOARD_IDS.map(equipment=>{
  const run=(inside:boolean)=>{const s={...defaults,equipment},m=startDynamicRide(26,s);
   m.x=peelPosition(waveLifecycle(26,s).peelTime,s)-5;m.u=.189;m.heading=m.course=0;m.velocityAlong=10;m.velocityAcross=.4;m.barrel.inside=inside;m.barrel.depth=.9;
   stepDynamicRide(m,0,1/120,26,s);assert.equal(m.reason,'');return m;
  };
  const tube=run(true),face=run(false);return {loss:face.velocityAlong-tube.velocityAlong,across:tube.velocityAcross};
 });
 assert.ok(deltas[2].loss<deltas[0].loss&&deltas[0].loss<deltas[1].loss);
 assert.ok(deltas[2].across<deltas[0].across);
});
test('fish and gun launch lower than shortboard after the same valid lip approach',()=>{
 const lifts=BOARD_IDS.map(equipment=>{
  const s={...ridingDefaults,height:2,equipment},time=16.8,m=startDynamicRide(time,s);
  Object.assign(m,{x:30,u:.24,heading:Math.atan2(12,8),course:Math.atan2(12,8),velocityAlong:8,velocityAcross:12,speed:Math.hypot(8,12)});
  m.aerial.charge=.4;m.aerial.wasHeld=true;m.aerial.carry.enabled=false;
  assert.ok(tryAerialLaunch(m,false,1/120,time,s),equipment);return m.aerial.launchVy;
 });
 assert.ok(lifts[0]>lifts[1]&&lifts[1]>lifts[2]);
});
test('quiver cannot authorize a flat-water air or bypass the pitching lip',()=>{
 for(const equipment of BOARD_IDS){
  const s={...defaults,height:2,equipment},m=startDynamicRide(26,s);m.u=.06;m.aerial.charge=.5;m.aerial.wasHeld=true;
  assert.equal(tryAerialLaunch(m,false,1/120,26,s),false);
  m.x=peelPosition(waveLifecycle(26,s).peelTime,s)-5;m.u=.206;m.compression=.4;
  for(let i=0;i<10&&!m.reason;i++)stepDynamicRide(m,0,1/120,26,s);
  assert.ok(m.reason,'the same body/lip contact remains mandatory');
 }
});
test('silhouettes and flex preserve the central stance and return exactly to rest',()=>{
 for(const id of BOARD_IDS){assert.deepEqual(boardVisualPoint(.2,.04,.1,id,.013),[.2,.04,.1]);}
 assert.ok(boardVisualPoint(.93,.1,0,'gun')[0]>.93);assert.ok(boardVisualPoint(.93,.1,0,'fish')[0]<.93);
 assert.ok(boardFlexAmount('shortboard',{speed:14,compression:.9,bank:.6,grounded:true,time:5})>0);
 assert.equal(boardFlexAmount('gun',{speed:14,compression:.9,bank:.6,grounded:false,time:5}),0);
 const visual=createSurfBoard();try{
  const hull=visual.root.getObjectByName('shaped-fiberglass-hull') as any,rest=Array.from(hull.geometry.attributes.position.array);
  visual.updateHandlingVisual('gun',{speed:15,compression:1,bank:.5,grounded:true,time:5});assert.notDeepEqual(Array.from(hull.geometry.attributes.position.array),rest);
  visual.updateHandlingVisual('shortboard');assert.ok(Array.from(hull.geometry.attributes.position.array).every((v,i)=>v===rest[i]),'rest vertices restored without accumulated deformation');
  visual.setFinish(0x113344);assert.equal(hull.material.color.getHex(),0x113344);
 }finally{visual.dispose();}
});

// (user, Oct 2026: "add some boards that allow the surfer tad more drive and speed and power and the waves increase in
// size the user cant always ride their shortboard, bigger boards lose manouvreability but gain drive": a step-up 6'4" for
// 4-5 m, a gun 6'8"-7'2" for Waimea and 5-6 m, the fish 5'5" for 2-3 m, squirty, less drive, super manoeuvrable, rotating
// faster.)
test('the quiver by size: fish 5\'5", shortboard 6\'2", step-up 6\'4", gun 6\'8"-7\'2", longboard 9\'0", each for its waves',()=>{
 assert.deepEqual(QUIVER_ORDER.map(id=>feetInches(boardLength(id,5))),[`5'5"`,`6'2"`,`6'4"`,`6'8"`,`9'0"`]);
 assert.deepEqual([4,5,5.4,5.7,6,8].map(gunLength),[80,80,82,84,86,86],'the gun sized to the swell, 6\'8" to 7\'2"');
 assert.deepEqual([2,2.9,3,3.9,4,4.9,5,6].map(recommendedBoard),['fish','fish','shortboard','shortboard','stepup','stepup','gun','gun']);
 assert.deepEqual(QUIVER.fish.waves,[1.5,3]);assert.deepEqual(QUIVER.stepup.waves,[3.5,5]);assert.deepEqual(QUIVER.gun.waves,[5,7]);
});
test('bigger boards gain drive and lose manoeuvrability; the fish spins fastest and bursts hardest out of a pump',()=>{
 const order=['fish','shortboard','stepup','gun'] as const,h=(id:BoardId)=>getBoardHandling(id,5);
 for(let i=1;i<order.length;i++){
  const a=h(order[i-1]),b=h(order[i]);
  assert.ok(b.drive>a.drive,`${order[i]} drives harder than ${order[i-1]}`);
  assert.ok(b.rail/b.yawInertia<a.rail/a.yawInertia,`${order[i]} turns slower than ${order[i-1]}`);
  assert.ok(b.spin<a.spin&&b.burst<a.burst,`${order[i]} rotates and bursts less than ${order[i-1]}`);
 }
 assert.ok(QUIVER.fish.spin>1.2&&QUIVER.fish.burst>1.3,'the fish: fast rotations, squirty pumps');
 const g5=getBoardHandling('gun',5),g6=getBoardHandling('gun',6);
 assert.equal(g6.length,86);assert.ok(g6.drive>g5.drive&&g6.yawInertia>g5.yawInertia&&g6.tubeStability>g5.tubeStability,'a longer gun: more drive, steadier, slower to turn');
 // In the solver: straight down the line the step-up out-drives the shortboard and the gun the step-up; through the
 // same carve the step-up turns less than the shortboard.
 const run=(equipment:BoardId,rail:number,height=4.2)=>{const s={...defaults,height,equipment},m=startDynamicRide(26,s);m.heading=m.course=0;m.velocityAlong=8;m.velocityAcross=0;for(let n=0;n<45;n++)stepDynamicRide(m,rail,1/120,26+n/120,s);return m;};
 const v=(id:BoardId)=>run(id,0,5).velocityAlong;
 assert.ok(v('shortboard')<v('stepup')&&v('stepup')<v('gun'),'drive builds with size');
 assert.ok(Math.abs(run('stepup',.6).heading)<Math.abs(run('shortboard',.6).heading),'the step-up draws a longer turn');
});
test('a board ridden in waves bigger than it runs short of drive; a big board in small waves turns stiffly',()=>{
 assert.deepEqual(boardFit('shortboard',3.5),{drive:1,turn:1});assert.deepEqual(boardFit('fish',2.5),{drive:1,turn:1});
 assert.ok(boardFit('shortboard',6).drive<.9&&boardFit('shortboard',5).drive<1,'the shortboard at 5-6 m');
 assert.equal(boardFit('gun',6).drive,1);assert.equal(boardFit('stepup',5).drive,1);
 assert.ok(boardFit('gun',2).turn<.85&&boardFit('stepup',2).turn<1,'a gun at 2 m');
 for(const id of BOARD_IDS)for(const height of [.5,2,4,6,9]){const f=boardFit(id,height);assert.ok(f.drive>=.8&&f.turn>=.8,`${id} ${height}: never unrideable`);}
 // The same 6 m run: the shortboard falls behind the step-up by more than its drive alone would.
 const run=(equipment:BoardId,height:number)=>{const s={...defaults,height,equipment},m=startDynamicRide(26,s);m.heading=m.course=0;m.velocityAlong=8;m.velocityAcross=0;for(let n=0;n<90;n++)stepDynamicRide(m,0,1/120,26+n/120,s);return m.velocityAlong;};
 assert.ok(run('stepup',6)-run('shortboard',6)>run('stepup',4)-run('shortboard',4),'the gap opens in the bigger swell');
});
test('each board is drawn at its real length, the gun\'s growing with the swell',()=>{
 const tip=(id:BoardId,length?:number)=>boardVisualPoint(.94,0,0,id,0,length)[0];
 for(const [id,inches] of [['fish',65],['shortboard',74],['stepup',76]] as const)assert.ok(Math.abs(tip(id)*2/.0254-inches)<.6,`${id} ${inches}"`);
 assert.ok(Math.abs(tip('gun',80)*2/.0254-80)<.6&&Math.abs(tip('gun',86)*2/.0254-86)<.6,'the gun 6\'8" to 7\'2"');
 const board=createSurfBoard();board.updateHandlingVisual('gun',undefined,86);assert.equal(board.root.userData.length,86);assert.equal(board.root.name,'big-wave-gun');
 board.updateHandlingVisual('stepup');assert.equal(board.root.name,'step-up');board.dispose();
});
test('pumping: the fish squirts the most speed out of the same pumps, the gun the least, though the gun cruises fastest',()=>{
 const run=(equipment:BoardId,pump:boolean)=>{const s={...defaults,height:2.5,equipment},m=startDynamicRide(26,s);m.heading=m.course=.25;m.velocityAlong=6;m.velocityAcross=1;m.u=.17;
  for(let n=0;n<180;n++){const t=n/120;stepDynamicRide(m,0,1/120,26+t,s,pump&&Math.sin(t*Math.PI*2*1.6)>0?1:0);}assert.equal(m.reason,'');return m.speed;};
 const gain=(id:BoardId)=>run(id,true)-run(id,false);
 assert.ok(gain('fish')>gain('shortboard')*1.3&&gain('shortboard')>gain('gun'),`pump bursts fish ${gain('fish').toFixed(2)}, shortboard ${gain('shortboard').toFixed(2)}, gun ${gain('gun').toFixed(2)} m/s`);
 assert.ok(run('gun',false)>run('fish',false),'the gun still carries the most drive');
});
