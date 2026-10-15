import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_IDS,QUIVER,QUIVER_ORDER,getBoardHandling,boardVisualPoint,boardFlexAmount,boardFit,boardLength,recommendedBoard,feetInches,BOARD_PLANS,MESH_HALF_WIDTH,boardPlanShare,type BoardId} from './surf-quiver';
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
 // The stance stays put along the board (each board's width follows its own plan outline, a little either way).
 for(const id of BOARD_IDS){const p=boardVisualPoint(.2,.04,.1,id,.013);assert.deepEqual(p.slice(0,2),[.2,.04]);assert.ok(Math.abs(p[2]-.1)<=.035,`${id}: ${p[2]}`);}
 assert.ok(boardVisualPoint(.93,.1,0,'gun')[0]>.93);assert.ok(boardVisualPoint(.93,.1,0,'fish')[0]<.93);
 assert.ok(boardFlexAmount('shortboard',{speed:14,compression:.9,bank:.6,grounded:true,time:5})>0);
 assert.equal(boardFlexAmount('gun',{speed:14,compression:.9,bank:.6,grounded:false,time:5}),0);
 const visual=createSurfBoard();try{
  const hull=visual.root.getObjectByName('shaped-fiberglass-hull') as any,rest=Array.from(hull.geometry.attributes.position.array);
  visual.updateHandlingVisual('gun',{speed:15,compression:1,bank:.5,grounded:true,time:5});assert.notDeepEqual(Array.from(hull.geometry.attributes.position.array),rest);
  // Back to the shortboard: the same vertices as a board shaped straight to it (no deformation carried over).
  visual.updateHandlingVisual('shortboard');
  const fresh=createSurfBoard();try{fresh.updateHandlingVisual('shortboard');const want=(fresh.root.getObjectByName('shaped-fiberglass-hull') as any).geometry.attributes.position.array;
   assert.ok(Array.from(hull.geometry.attributes.position.array).every((v,i)=>v===want[i]),'rest vertices restored without accumulated deformation');}finally{fresh.dispose();}
  // And the mesh itself is the 6'2" it was built as, shaped only when shown.

  visual.setFinish(0x113344);assert.equal(hull.material.color.getHex(),0x113344);
 }finally{visual.dispose();}
});

// (user, Oct 2026: "add some boards that allow the surfer tad more drive and speed and power and the waves increase in
// size the user cant always ride their shortboard, bigger boards lose manouvreability but gain drive": a step-up for 4-5 m,
// a gun for Waimea and 5-6 m, the fish for 2-3 m, squirty, less drive, super manoeuvrable, rotating faster; sizes then "fish -
// around 5'5", Shortboard - around 5'11", Step-Up - around 6'5", Gun - around 7'0", Longboard - around 9'0"".)
test('the quiver by size: fish 5\'5", shortboard 5\'11", step-up 6\'5", gun 7\'0", longboard 9\'0", each for its waves',()=>{
 assert.deepEqual(QUIVER_ORDER.map(id=>feetInches(boardLength(id))),[`5'5"`,`5'11"`,`6'5"`,`7'0"`,`9'0"`]);
 assert.equal(boardLength('gun',2),boardLength('gun',6),'the gun the same in any swell');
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
 for(const [id,inches] of [['fish',65],['shortboard',71],['stepup',77],['gun',84],['longboard',108]] as const)assert.ok(Math.abs(tip(id)*2/.0254-inches)<.6,`${id} ${inches}"`);
 const board=createSurfBoard();board.updateHandlingVisual('gun');assert.equal(board.root.userData.length,84);assert.equal(board.root.name,'big-wave-gun');
 board.updateHandlingVisual('stepup');assert.equal(board.root.name,'step-up');board.dispose();
});
test('pumping: the fish squirts the most speed out of the same pumps, the gun the least, though the gun cruises fastest',()=>{
 const run=(equipment:BoardId,pump:boolean)=>{const s={...defaults,height:2.5,equipment},m=startDynamicRide(26,s);m.heading=m.course=.25;m.velocityAlong=6;m.velocityAcross=1;m.u=.17;
  for(let n=0;n<180;n++){const t=n/120;stepDynamicRide(m,0,1/120,26+t,s,pump&&Math.sin(t*Math.PI*2*1.6)>0?1:0);}assert.equal(m.reason,'');return m.speed;};
 const gain=(id:BoardId)=>run(id,true)-run(id,false);
 assert.ok(gain('fish')>gain('shortboard')*1.3&&gain('shortboard')>gain('gun'),`pump bursts fish ${gain('fish').toFixed(2)}, shortboard ${gain('shortboard').toFixed(2)}, gun ${gain('gun').toFixed(2)} m/s`);
 assert.ok(run('gun',false)>run('fish',false),'the gun still carries the most drive');
});

// (user, Oct 2026: "your fish is wrong shape heres a proper fish outline", then a step-up, gun, shortboard and longboard
// outline "here".) The 3D board is reshaped to the same plan outline the board select draws.
test('the drawn boards follow their plan outlines, from the mesh\'s measured width',()=>{
 // The table is the mesh's own hull width.
 const board=createSurfBoard();board.root.updateMatrixWorld(true);const bins=new Map<number,number>();
 board.root.traverse(o=>{const m=o as import('three').Mesh;if(!m.isMesh||/fin|pad|logo|leash|plug|decal|stringer/i.test(m.name))return;const pos=m.geometry.attributes.position;
  const v=new (board.root.position.constructor as typeof import('three').Vector3)();
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);const k=Math.round(v.x*50);bins.set(k,Math.max(bins.get(k)??0,Math.abs(v.z)));}});
 // (As it was measured: the widest within a centimetre of each station.)
 for(let k=1;k<MESH_HALF_WIDTH.length-1;k++){const x=k*.04-.94,got=bins.get(Math.round(x*50))??0;assert.ok(Math.abs(got-MESH_HALF_WIDTH[k])<.004,`mesh width at ${x.toFixed(2)} m: ${got.toFixed(4)} vs ${MESH_HALF_WIDTH[k]}`);}
 // Each board's rim lands on its outline (away from the tips, where both run to nothing).
 for(const id of QUIVER_ORDER){
  const half=boardLength(id)*.0254/2,P=BOARD_PLANS[id];
  for(let k=6;k<MESH_HALF_WIDTH.length-6;k+=3){
   const x=k*.04-.94,p=boardVisualPoint(x,0,MESH_HALF_WIDTH[k],id),t=(p[0]+half)/(2*half);
   if(P.swallow&&t<.2)continue;
   const want=P.width*.0254/2*boardPlanShare(id,t);assert.ok(Math.abs(p[2]-want)<.012,`${id} at t ${t.toFixed(2)}: ${p[2].toFixed(3)} vs ${want.toFixed(3)} m`);
  }
 }
 board.dispose();
});
