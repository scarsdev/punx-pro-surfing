import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { authoredBoardTilt, BOARD_SPIN_TRACK, createV4Animation, createV4ClipController, type V4AnimationInput } from './surf-v4-animation';

const base: V4AnimationInput = { dt: 1 / 60, age: 0, lean: 0, compression: .25, power: 0, grab: 0, u: .2, yawRate: 0, stanceSign: 1 };
function clock(controller: ReturnType<typeof createV4ClipController>) {
  let age = 0;
  return (seconds: number, values: Partial<V4AnimationInput> = {}) => {
    let remaining = seconds, result = controller.frame;
    while (remaining > 1e-9) {
      const dt = Math.min(1 / 60, remaining); age += dt;
      result = controller.update({ ...base, ...values, dt, age }); remaining -= dt;
    }
    return result;
  };
}

test('BottomTurn and PowerCarve sustain authored apexes without looping, then release once', () => {
  for (const [power, name, hold, end] of [[0, 'BottomTurn', 1.8, 2.6], [1, 'PowerCarve', 1.3, 2.2]] as const) {
    const controller = createV4ClipController(), advance = clock(controller);
    const held = advance(12, { lean: power ? .8 : -.8, power });
    assert.equal(held.clipName, name); assert.equal(held.status, 'Holding');
    assert.ok(Math.abs(held.clipTime - hold) < 1e-8);
    const released = advance(.03);
    assert.equal(released.status, 'Releasing');
    assert.ok(released.clipTime > hold && released.clipTime < end);
    assert.equal(advance(3).clipName, 'Trim');
    assert.equal(advance(3).clipName, 'Trim');
  }
});

test('early tap release fades back immediately; deep release and re-press preserve pose continuity', () => {
  const early = createV4ClipController(), advanceEarly = clock(early);
  advanceEarly(.2, { lean: -.8 });
  const after = advanceEarly(.03);
  assert.equal(after.clipName, 'Trim');
  assert.ok(after.layers.some(layer => layer.name === 'BottomTurn' && layer.weight > 0));
  assert.ok(advanceEarly(.2).layers.every(layer => layer.name === 'Trim'));
  const deep = createV4ClipController(), advanceDeep = clock(deep);
  advanceDeep(1.2, { lean: -.8 });
  let previous = deep.frame.clipTime;
  for (let i = 0; i < 11; i++) {
    const next = advanceDeep(1 / 60);
    assert.ok(next.clipTime >= previous && next.clipTime - previous < .1);
    previous = next.clipTime;
  }
  advanceDeep(.15);
  const exitTime = deep.frame.clipTime;
  assert.ok(exitTime > 1.8);
  const resume = advanceDeep(1 / 60, { lean: -.8 });
  assert.equal(resume.status, 'Reloading');
  assert.ok(resume.clipTime < exitTime && resume.clipTime > 1.8);
  assert.equal(advanceDeep(.3, { lean: -.8 }).status, 'Holding');
  assert.equal(deep.frame.clipTime, 1.8);
});

test('rail and power hysteresis preserve source-side direction; powered opposite rail uses loaded BottomTurn', () => {
  const c = createV4ClipController(), advance = clock(c);
  assert.equal(advance(.1, { lean: -.3 }).clipName, 'BottomTurn');
  assert.equal(advance(.1, { lean: -.2 }).clipName, 'BottomTurn');
  assert.equal(advance(.1, { lean: -.2, power: .46 }).clipName, 'BottomTurn');
  assert.equal(advance(4, { lean: -.2, power: .30 }).status, 'Power hold · opposite rail');
  assert.equal(advance(.1, { lean: .5, power: .3 }).clipName, 'PowerCarve');
  assert.equal(advance(.1, { lean: .5, power: .24, u: .46 }).clipName, 'TopCarve');
  assert.equal(advance(8, { lean: .5, u: .43 }).clipTime, 1.08);
  assert.equal(c.frame.status, 'Holding');
  assert.equal(advance(.1, { lean: -.5, u: .46 }).clipName, 'BottomTurn');
});

test('grounded grab keeps the turning clip and authored bank instead of selecting an aerial tuck', () => {
  const c = createV4ClipController(), advance = clock(c);
  assert.equal(advance(.3, { compression: .8 }).clipName, 'Pump');
  const grab = advance(10, { compression: .8, power: 1, lean: .9, grab: 1 });
  assert.equal(grab.clipName, 'PowerCarve');
  assert.equal(grab.clipTime, 1.3);
  assert.equal(grab.status, 'Grab rail carve · holding');
  assert.equal(advance(.3, { power: 1, lean: .9 }).clipName, 'PowerCarve');
});

test('a supported lip extension keeps the committed Square pose until drive-out, then can load the next bottom turn',()=>{
 for(const hz of [60,120]){
  const c=createV4ClipController(),dt=1/hz;let age=0;
  const step=(values:Partial<V4AnimationInput>)=>{
   age+=dt;
   return c.update({...base,dt,age,...values});
  };
  for(let i=0;i<hz;i++)step({lean:.8,compression:.8,power:1,u:.233,flow:{bank:.5,releasing:false,extension:0,push:.5,recovery:'face'}});
  const before=c.frame.clipTime;
  for(let i=0;i<Math.ceil(hz*.18);i++){
   const lip=step({lean:0,compression:.25,power:0,u:.272,flow:{bank:0,releasing:false,extension:0,push:0,recovery:'face',lip:{active:true,exposure:.4,support:.58,ghostHeight:.08,edgeU:2/7,reentryU:.27,contact:'partial',overrun:false}}});
   assert.equal(lip.clipName,'PowerCarve',`${hz} Hz lip continuity`);
   assert.ok((lip.layers.find(layer=>layer.name==='PowerCarve')?.weight??0)>.65,`${hz} Hz committed layer weight`);
   assert.ok(lip.clipTime>=before-.001,`${hz} Hz authored pose rewound at lip`);
  }
  const exit=step({lean:0,compression:.25,power:0,u:.272,flow:{bank:0,releasing:true,extension:.7,push:0,recovery:'face',lip:{active:true,exposure:.4,support:.58,ghostHeight:.08,edgeU:2/7,reentryU:.27,contact:'partial',overrun:false}}});
  assert.equal(exit.clipName,'PowerCarveExit',`${hz} Hz lip drive-out uses authored exit`);
  for(let i=0;i<Math.ceil(hz*.7);i++)step({lean:0,compression:.25,power:0,u:.272,flow:{bank:0,releasing:true,extension:.7,push:0,recovery:'face'}});
  const next=step({lean:-.8,compression:.8,power:0,u:.18,flow:{bank:-.5,releasing:false,extension:0,push:0,recovery:'face'}});
  assert.equal(next.clipName,'BottomTurn',`${hz} Hz release should hand off to bottom turn`);
 }
});
test('a supported Circle rail-grab extension keeps its loaded turn pose without a Square handoff',()=>{
 for(const hz of [60,120]){
  const c=createV4ClipController(),dt=1/hz;let age=0;
  const step=(values:Partial<V4AnimationInput>)=>{age+=dt;return c.update({...base,dt,age,...values});};
  for(let i=0;i<hz;i++)step({lean:-.8,compression:.8,power:0,grab:.8,u:.233,flow:{bank:-.5,releasing:false,extension:0,push:0,recovery:'face'}});
  const before=c.frame.clipTime;
  for(let i=0;i<Math.ceil(hz*.18);i++){
   const lip=step({lean:0,compression:.25,power:0,grab:.8,u:.272,flow:{bank:0,releasing:false,extension:0,push:0,recovery:'face',lip:{active:true,exposure:.4,support:.58,ghostHeight:.08,edgeU:2/7,reentryU:.27,contact:'partial',overrun:false}}});
   assert.equal(lip.clipName,'BottomTurn',`${hz} Hz Circle lip continuity`);
   assert.ok((lip.layers.find(layer=>layer.name==='BottomTurn')?.weight??0)>.65,`${hz} Hz Circle committed layer weight`);
   assert.ok(lip.clipTime>=before-.001,`${hz} Hz Circle pose rewound at lip`);
  }
  const exit=step({lean:0,compression:.25,power:0,grab:.8,u:.272,flow:{bank:0,releasing:true,extension:.7,push:0,recovery:'face',lip:{active:true,exposure:.4,support:.58,ghostHeight:.08,edgeU:2/7,reentryU:.27,contact:'partial',overrun:false}}});
  assert.equal(exit.clipName,'BottomTurnExit',`${hz} Hz Circle release uses authored exit`);
 }
});

test('entry uses simulation age, skips the duplicate pop-up, does not repeat, and restarts explicitly', () => {
  const c = createV4ClipController(); c.reset(true);
  c.update({ ...base, age: .1, dt: .1, entry: true });
  assert.equal(c.frame.clipName, 'PaddleToStand');
  c.update({ ...base, age: 3.3, dt: 3.2, entry: true });
  assert.equal(c.frame.clipName, 'TakeOff');
  assert.ok(Math.abs(c.frame.clipTime - .9) < 1e-7);
  c.update({ ...base, age: 3.86, dt: .56, entry: true });
  assert.equal(c.frame.clipName, 'Trim');
  c.update({ ...base, age: 20, dt: 16.14, entry: true });
  assert.equal(c.frame.clipName, 'Trim');
  c.reset(true);
  c.update({ ...base, age: 100.1, dt: .1 });
  assert.equal(c.frame.clipName, 'PaddleToStand');
  assert.ok(Math.abs(c.frame.clipTime - .1) < 1e-7);
  c.reset(false); assert.equal(c.frame.clipName, 'Trim');
});

test('zero dt freezes clip selection, entry age, fade weights and times', () => {
  const c = createV4ClipController(); c.reset(true);
  c.update({ ...base, age: .2, dt: .2 });
  const before = c.frame;
  c.update({ ...base, age: 999, dt: 0, lean: 1, power: 1, grab: 1 });
  assert.deepEqual(c.frame, before);
});

const durations: Record<string, number> = {
  Trim: 2.4, Paddle: 1.2, PaddleToStand: 3.25, PopUp: .85, TakeOff: 1.45,
  BottomTurn: 2.6, PowerCarve: 2.2, TopCarve: 2, Pump: 1.5,
  AerialGrab: 2.3, Landing: 1.2, Roundhouse: 3, LinkedCarves: 4.8, Wipeout: 2,
};
function rig() {
  const model = new THREE.Group(), root = new THREE.Bone(), pelvis = new THREE.Bone();
  root.name = 'root'; pelvis.name = 'pelvis'; root.add(pelvis); model.add(root);
  root.position.set(4, 5, 6); root.scale.set(1.2, .9, 1.1);
  root.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.4);
  const rest = root.quaternion.clone();
  const clips = Object.entries(durations).map(([name, duration], index) => {
    const motion = name === 'Trim' ? new THREE.Quaternion()
      : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), .2 + index * .015)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (name === 'TopCarve' || name === 'PowerCarve' ? -1 : 1) * (.2 + index * .02)));
    const animatedRoot = motion.clone().multiply(rest);
    return new THREE.AnimationClip(name, duration, [
      new THREE.VectorKeyframeTrack('root.position', [0, duration], [40, 50, 60, 400, 500, 600]),
      new THREE.VectorKeyframeTrack('root.scale', [0, duration], [8, 9, 10, 80, 90, 100]),
      new THREE.QuaternionKeyframeTrack('root.quaternion', [0, duration], [...animatedRoot.toArray(), ...animatedRoot.toArray()]),
      new THREE.QuaternionKeyframeTrack('pelvis.quaternion', [0, duration], [...motion.toArray(), ...motion.toArray()]),
    ]);
  });
  return { model, root, pelvis, clips };
}

test('body mixer excludes every root transform channel while the shared proxy produces authored tilt', () => {
  const { model, root, pelvis, clips } = rig();
  const rest = { p: root.position.clone(), q: root.quaternion.clone(), s: root.scale.clone() };
  const animation = createV4Animation(model, clips);
  animation.update({ ...base, age: .06, dt: .06, lean: .8 });
  assert.ok(animation.boardTilt.angleTo(new THREE.Quaternion()) > .01);
  assert.ok(animation.boardTilt.angleTo(authoredBoardTilt(pelvis.quaternion, new THREE.Quaternion())) < 2e-6);
  assert.deepEqual(root.position, rest.p); assert.deepEqual(root.quaternion.toArray(), rest.q.toArray()); assert.deepEqual(root.scale, rest.s);
  assert.equal(clips.length, 14); assert.ok(clips.every(clip => clip.tracks.length === 4));
  root.position.set(11, 22, 33);
  animation.update({ ...base, age: .12, dt: .06, lean: .8, power: 1 });
  assert.deepEqual(root.position.toArray(), [11, 22, 33]);
  assert.ok(animation.boardTilt.angleTo(authoredBoardTilt(pelvis.quaternion, new THREE.Quaternion())) < 2e-6);
  animation.dispose();
  assert.deepEqual(root.position.toArray(), [11, 22, 33]);
  assert.deepEqual(root.quaternion.toArray(), rest.q.toArray()); assert.deepEqual(root.scale, rest.s);
});

test('board tilt removes extrinsic heading, preserves roll/pitch, and mirrors with the existing stance reflection', () => {
  const rest = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.7);
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.1);
  const motion = yaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .8));
  const tilt = authoredBoardTilt(motion.clone().multiply(rest), rest);
  assert.ok(Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(tilt).z) < 1e-8);
  assert.ok(Math.abs(tilt.length() - 1) < 1e-8);
  assert.ok(Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(tilt).y - new THREE.Vector3(0, 1, 0).applyQuaternion(motion).y) < 1e-8);
  assert.ok(authoredBoardTilt(yaw.clone().multiply(rest), rest).angleTo(new THREE.Quaternion()) < 1e-7);
  const noYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(12))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(62)));
  const seventyYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(70));
  const recovered = authoredBoardTilt(seventyYaw.multiply(noYaw).multiply(rest), rest);
  assert.ok(recovered.angleTo(noYaw) < 1e-7, '70 degree source yaw must not redistribute the 62 degree bank and 12 degree pitch');
  const mirrored = authoredBoardTilt(motion.clone().multiply(rest), rest, -1);
  assert.ok(Math.abs(mirrored.x + tilt.x) < 1e-8 && Math.abs(mirrored.z - tilt.z) < 1e-8);
});

test('rapid controller changes keep normalized crossfades and finite mixers; adapter dt0 is a true pause', () => {
  const c = createV4ClipController(), { model, pelvis, clips } = rig();
  const a = createV4Animation(model, clips);
  for (let i = 0; i < 300; i++) {
    const input = { ...base, age: (i + 1) / 60, lean: i % 19 < 12 ? .8 : 0,
      power: i % 31 < 10 ? 1 : 0, grab: i % 43 < 7 ? 1 : 0, u: i % 37 < 15 ? .5 : .2 };
    const frame = c.update(input); a.update(input);
    assert.ok(Math.abs(frame.layers.reduce((sum, layer) => sum + layer.weight, 0) - 1) < 1e-8);
    assert.ok(frame.layers.every(layer => Number.isFinite(layer.time) && layer.weight >= 0));
    model.updateMatrixWorld(true);
    assert.ok(pelvis.matrixWorld.elements.every(Number.isFinite));
    assert.ok(a.boardTilt.toArray().every(Number.isFinite));
    assert.ok(Math.abs(a.boardTilt.length() - 1) < 1e-8);
  }
  const paused = { name: a.clipName, time: a.clipTime, q: pelvis.quaternion.clone(), tilt: a.boardTilt.clone() };
  a.update({ ...base, dt: 0, age: 999, grab: 1, power: 1, lean: 1 });
  assert.equal(a.clipName, paused.name); assert.equal(a.clipTime, paused.time);
  assert.deepEqual(pelvis.quaternion.toArray(), paused.q.toArray()); assert.deepEqual(a.boardTilt, paused.tilt);
  a.update({ ...base, dt: 0, age: 999, stanceSign: -1 });
  assert.equal(a.clipTime, paused.time);
  const mirrored = authoredBoardTilt(pelvis.quaternion, new THREE.Quaternion(), -1);
  assert.ok(a.boardTilt.angleTo(mirrored) < 2e-6);
  a.reset(true); assert.equal(a.clipName, 'PaddleToStand'); assert.equal(a.clipTime, 0);
  a.dispose(); a.dispose();
});


test('opposite rails bank with -lean in both stances without changing foot-order or model transforms', () => {
  for (const stanceSign of [1, -1] as const) for (const lean of [-.8, .8]) for (const power of [0, 1]) {
    const { model, root, clips } = rig();
    model.scale.z = stanceSign;
    const rest = root.quaternion.toArray();
    const a = createV4Animation(model, clips);
    for (let i = 0; i < 240; i++) a.update({ ...base, age: (i + 1) / 60, lean, power, stanceSign });
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(a.boardTilt);
    assert.ok(up.z * lean < 0, `bank must oppose lean for stance ${stanceSign}, lean ${lean}, clip ${a.clipName}`);
    assert.equal(model.scale.z, stanceSign);
    assert.deepEqual(root.quaternion.toArray(), rest);
    if (power && lean * stanceSign < 0) assert.equal(a.status, 'Power hold · opposite rail');
    a.dispose();
  }
});

test('tail flair holds its crouched balance pose through the slide and uses an authored reentry',()=>{
 for(const stanceSign of [1,-1] as const){
  const c=createV4ClipController();
  const pivot=c.update({...base,stanceSign,tailFlair:{phase:'pivot',time:.32,balance:0}});
  const slide=c.update({...base,stanceSign,tailFlair:{phase:'slide',time:0,balance:.2}});
  assert.equal(pivot.clipName,'TopCarve');assert.equal(slide.clipName,'TopCarve');assert.equal(slide.clipTime,pivot.clipTime,'phase change cannot rewind the crouch');
  const paused=c.update({...base,dt:0,stanceSign,tailFlair:{phase:'slide',time:3,balance:.9}});assert.deepEqual(paused,slide);
  const exit=c.update({...base,stanceSign,tailFlair:{phase:'reentry',time:.2,balance:.2}});assert.equal(exit.clipName,'TopCarveExit');
 }
});

test('a heel-rail turn low on the wave plays the crouched heel-side bottom turn, held deep; higher up it stays a top carve',()=>{
 const durations={Trim:2.4,Pump:1.5,BottomTurn:2.6,BottomTurnExit:.55,BottomTurnHeel:2.6,BottomTurnHeelExit:.55,TopCarve:2,TopCarveExit:.55,PowerCarve:2.2,PowerCarveExit:.58};
 const heel={lean:-.5,flow:{bank:.4,releasing:false,extension:0,push:0,recovery:'face' as const}};
 const low=clock(createV4ClipController(durations));
 let f=low(1,{...heel,u:.12});
 assert.equal(f.clipName,'BottomTurnHeel');
 assert(f.clipTime>.8,`drives deep from the bank alone, not only with compression (${f.clipTime.toFixed(2)} s)`);
 // Rising up the face mid-turn keeps the same committed move.
 assert.equal(low(.3,{...heel,u:.26}).clipName,'BottomTurnHeel');
 assert.equal(clock(createV4ClipController(durations))(1,{...heel,u:.26}).clipName,'TopCarve');
 // Without the heel clip loaded (authored set), nothing changes.
 assert.equal(clock(createV4ClipController())(1,{...heel,u:.12}).clipName,'TopCarve');
});

test('a toe-rail turn started high on the face plays the backside top turn; started low it stays the bottom turn',()=>{
 const durations={Trim:2.4,Pump:1.5,BottomTurn:2.6,BottomTurnExit:.55,TopTurnToe:2,TopTurnToeExit:.55,TopCarve:2,TopCarveExit:.55,PowerCarve:2.2,PowerCarveExit:.58};
 const toe={lean:.5,flow:{bank:-.4,releasing:false,extension:0,push:0,recovery:'face' as const}};
 const high=clock(createV4ClipController(durations))(1,{...toe,u:.24});
 assert.equal(high.clipName,'TopTurnToe');assert(high.clipTime>.55,`committed from the bank (${high.clipTime.toFixed(2)} s)`);
 assert.equal(clock(createV4ClipController(durations))(1,{...toe,u:.12}).clipName,'BottomTurn');
 assert.equal(clock(createV4ClipController())(1,{...toe,u:.24}).clipName,'BottomTurn','authored set unchanged');
});

test('the arsenal: top-turn variants come from the input at the turn start; barrel stances and the plain backside air only when their clips are loaded',()=>{
 const durations={Trim:2.4,Pump:1.5,BottomTurn:2.6,BottomTurnExit:.55,TopTurnToe:2,TopTurnToeExit:.55,TopTurnToeHack:2,TopTurnToeHackExit:.55,TopTurnToeCarve:2,TopTurnToeCarveExit:.55,TopTurnToeVert:2,TopTurnToeVertExit:.55,
  TopCarve:2,TopCarveExit:.55,PowerCarve:2.2,PowerCarveExit:.58,BarrelDrag:2.4,BarrelTall:2.4,BarrelWide:2.4,AirFlight:1,AirSpread:1,AirLaunch:.28,AirLand:.75};
 const toe={u:.24,flow:{bank:-.4,releasing:false,extension:0,push:0,recovery:'face' as const}};
 const top=(values:Partial<V4AnimationInput>)=>clock(createV4ClipController(durations))(.6,{...toe,lean:.5,...values}).clipName;
 assert.equal(top({}),'TopTurnToe');
 assert.equal(top({lean:.9}),'TopTurnToeVert');
 assert.equal(top({compression:.7}),'TopTurnToeCarve');
 assert.equal(top({grab:.6}),'TopTurnToeHack');
 const tube=(barrel:{inside:boolean;drag:number;tall:boolean},stanceSign:1|-1=1)=>clock(createV4ClipController(durations))(.5,{stanceSign,barrel,flow:{bank:0,releasing:false,extension:0,push:0,recovery:'face'}}).clipName;
 assert.equal(tube({inside:true,drag:.6,tall:false}),'BarrelDrag');
 assert.equal(tube({inside:true,drag:0,tall:true}),'BarrelTall');
 assert.equal(tube({inside:true,drag:0,tall:false}),'BarrelWide');
 assert.equal(tube({inside:true,drag:0,tall:false},-1),'Trim','frontside keeps its existing barrel');
 assert.equal(tube({inside:false,drag:0,tall:false}),'Trim');
 const air=(plain:boolean)=>clock(createV4ClipController(durations))(.1,{aerial:{phase:'flight',time:.1,progress:.4,impact:0,spin:0,plain}}).clipName;
 assert.equal(air(true),'AirSpread');assert.equal(air(false),'AirFlight');
});

test('in the tube the switched stance (R3 / N) holds: a frontside crouch, a backside no-hands pigdog, in both control plans',()=>{
 // (user, Oct 2026: "he cant stand tall and stiff through such turbulence"; "no-hands pigdog" at Teahupo'o.)
 const durations={Trim:2.4,Pump:1.5,BottomTurn:2.6,BottomTurnExit:.55,TopCarve:2,TopCarveExit:.55,PowerCarve:2.2,PowerCarveExit:.58,BarrelWide:2.4,BarrelCrouch:2.4,BarrelNoHands:2.4};
 const flow={bank:0,releasing:false,extension:0,push:0,recovery:'face' as const};
 const tube=(stance:'crouch'|'noHands'|undefined,stanceSign:1|-1,classic=false)=>{
  const c=createV4ClipController(durations);let f=c.update({...base});
  for(let i=0;i<45;i++)f=c.update({...base,age:i/60,stanceSign,barrel:{inside:true,drag:0,tall:false,stance},...(classic?{}:{flow})});
  return f;
 };
 for(const classic of [false,true]){
  assert.equal(tube('crouch',-1,classic).clipName,'BarrelCrouch',`frontside crouch${classic?' (classic)':''}`);
  assert.equal(tube(undefined,-1,classic).clipName,'Trim','frontside without the switch rides as before');
  assert.equal(tube('noHands',1,classic).clipName,'BarrelNoHands',`backside no-hands${classic?' (classic)':''}`);
  assert.equal(tube(undefined,1,classic).clipName,classic?'BarrelWide':'BarrelWide','backside without the switch keeps its authored hold');
  assert.ok((tube('crouch',-1,classic).layers.find(l=>l.name==='BarrelCrouch')?.weight??0)>.9,'held at full weight');
 }
 // Without the clips (an older asset set) nothing changes.
 const bare=createV4ClipController({Trim:2.4,Pump:1.5});let f=bare.update({...base});
 for(let i=0;i<30;i++)f=bare.update({...base,stanceSign:-1,barrel:{inside:true,drag:0,tall:false,stance:'crouch'},flow});
 assert.equal(f.clipName,'Trim');
});

test('a backside reo plays its key-pose clip on the move clock, the hung pose blending in by the push; without the clip it keeps the old lip move',()=>{
 const durations={Trim:2.4,Pump:1.5,BottomTurn:2.6,BottomTurnExit:.55,TopCarve:2,TopCarveExit:.55,PowerCarve:2.2,PowerCarveExit:.58,BacksideReo:.87,BacksideReoSlide:.1};
 const reo=(time:number,slide:number):Partial<V4AnimationInput>=>({tailFlair:{phase:'pivot',time,balance:0,move:{clip:'BacksideReo',hold:'BacksideReoSlide',time,slide}}});
 const hit=clock(createV4ClipController(durations))(.3,reo(.2,0));
 assert.equal(hit.clipName,'BacksideReo');assert.equal(hit.clipTime,.2,'physics is the clock');
 assert.ok(!hit.layers.some(l=>l.name==='BacksideReoSlide'),'no hung pose before the hang');
 const hung=clock(createV4ClipController(durations))(.3,reo(.4,.6)),slide=hung.layers.find(l=>l.name==='BacksideReoSlide');
 assert.ok(slide&&Math.abs(slide.weight-.6)<.01,`hung pose at the push weight (${slide?.weight.toFixed(2)})`);
 assert.ok(Math.abs(hung.layers.reduce((a,l)=>a+l.weight,0)-1)<1e-6,'weights still sum to one');
 assert.equal(clock(createV4ClipController())(.3,reo(.2,0)).clipName,'TopCarve','authored set unchanged');
});
test('a move the rider is handed over to (his whole pose blended into it) comes in at once; other shaped moves snap in over REO_FADE',()=>{
 const durations={Trim:2.4,TopCarve:2,FrontsideReo:1};
 const move=(handoff?:number):Partial<V4AnimationInput>=>({tailFlair:{phase:'pivot',time:.2,balance:0,move:{clip:'FrontsideReo',hold:'FrontsideSnapReleaseSlide',time:.2,slide:0,handoff}}});
 for(const [handoff,low,high] of [[.12,1,1],[undefined,.55,.7]] as const){
  const c=createV4ClipController(durations);clock(c)(.5);
  const w=c.update({...base,age:.6,...move(handoff)}).layers.find(l=>l.name==='FrontsideReo')?.weight??0;
  assert.ok(w>=low-1e-9&&w<=high+1e-9,`${handoff?'handed over':'snapped in'}: the clip at ${w.toFixed(2)} on its first frame`);
 }
});
test('a trick or grab with its own body clip plays it in flight: spins by the point of the turn, holds by time held',()=>{
  const durations={Trim:2.4,AirLaunch:.28,AirFlight:1,AirLand:.75,AirTrick_backflip:1,AirTrick_judo:1,AirGrab_indy:1};
  const flight=(aerial:Partial<NonNullable<V4AnimationInput['aerial']>>):V4AnimationInput=>({dt:1/60,age:1,lean:0,compression:0,power:0,grab:0,u:.3,yawRate:0,stanceSign:1,
    aerial:{phase:'flight',time:.4,progress:.4,impact:0,spin:0,...aerial}});
  const c=createV4ClipController(durations);
  let f=c.update(flight({trick:{id:'backflip',turn:.25,held:.1}}));
  assert.equal(f.clipName,'AirTrick_backflip');assert.ok(Math.abs(f.clipTime-.25)<1e-9,'the tuck follows the spin');
  f=c.update(flight({trick:{id:'judo',held:.3}}));assert.equal(f.clipName,'AirTrick_judo');assert.ok(Math.abs(f.clipTime-.3)<1e-9);
  f=c.update(flight({grab:{id:'indy',held:2}}));assert.equal(f.clipName,'AirGrab_indy');assert.equal(f.clipTime,1,'held past its end, the grab holds its last pose');
  f=c.update(flight({trick:{id:'backflip',turn:.5,held:0},grab:{id:'indy',held:0}}));assert.equal(f.clipName,'AirTrick_backflip','a trick outranks a grab');
  // Without those clips (the default game), tricks and grabs keep the plain flight clip and their procedural poses.
  const plain=createV4ClipController({Trim:2.4,AirLaunch:.28,AirFlight:1,AirLand:.75});
  assert.equal(plain.update(flight({trick:{id:'backflip',turn:.25,held:.1},grab:{id:'indy',held:.2}})).clipName,'AirFlight');
});
test('a board-flip clip turns the board on its own channel (board flips): weighted, mirrored for the other stance, kept off the body',()=>{
  const { model, pelvis, clips } = rig();
  const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1.2);
  clips.push(new THREE.AnimationClip('AirTrick_kickflip-indy', 1, [
    new THREE.QuaternionKeyframeTrack('pelvis.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
    new THREE.QuaternionKeyframeTrack(BOARD_SPIN_TRACK, [0, 1], [...flip.toArray(), ...flip.toArray()]),
  ]));
  const a = createV4Animation(model, clips);
  a.sample('Trim', 0); assert.equal(a.boardSpinWeight, 0); assert.ok(a.boardSpin.angleTo(new THREE.Quaternion()) < 1e-6, 'no flip without the track');
  a.sample('AirTrick_kickflip-indy', .5); assert.equal(a.boardSpinWeight, 1); assert.ok(a.boardSpin.angleTo(flip) < 1e-5);
  a.sample('AirTrick_kickflip-indy', .5, -1);
  assert.ok(a.boardSpin.angleTo(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.2)) < 1e-5, 'goofy flips the other way');
  assert.ok(pelvis.quaternion.angleTo(new THREE.Quaternion()) < 1e-6, 'the board track never reaches a bone');
});

// (user, Oct 2026: "some times when the user bottom turns the game doesnt recognise it as a bottom turn and the surfer
// stands tall and stiff like a robot": in the move recordings ~1 in 40 hard turns low on the face showed Trim, most
// of them begun while the last turn's exit clip played, or banked by a gentle push under the stick's threshold.)
test('a bottom turn begun while the last turn\'s exit plays shows at once, whether by the stick or the board carving',()=>{
 for(const hz of [60,120])for(const how of ['stick','board'] as const){
  const c=createV4ClipController(),dt=1/hz;let age=0;
  const step=(values:Partial<V4AnimationInput>)=>{age+=dt;return c.update({...base,dt,age,...values});};
  // A loaded top carve on the heel rail, released: its follow-through plays.
  for(let i=0;i<hz;i++)step({lean:.8,compression:.8,u:.233,yawRate:1.4,flow:{bank:.5,releasing:false,extension:0,push:0,recovery:'face'}});
  const exit=step({lean:0,compression:.25,u:.22,yawRate:.5,flow:{bank:.1,releasing:true,extension:.7,push:0,recovery:'face'}});
  assert.equal(exit.clipName,'TopCarveExit',`${hz} Hz: the top carve's follow-through`);
  for(let i=0;i<Math.ceil(hz*.1);i++)step({lean:0,compression:.25,u:.2,yawRate:0,flow:{bank:0,releasing:false,extension:0,push:0,recovery:'face'}});
  // Down at the bottom, into the bottom turn on the toe rail before that exit is over.
  const turn=how==='stick'?{lean:-.8,yawRate:-1.2,flow:{bank:-.5,releasing:false,extension:0,push:0,recovery:'face' as const}}
   :{lean:-.1,yawRate:-1.1,flow:{bank:-.4,releasing:false,extension:0,push:0,recovery:'face' as const}};
  let frame=step({compression:.3,u:.17,...turn});
  for(let i=0;i<Math.ceil(hz*.15);i++)frame=step({compression:.3,u:.17,...turn});
  assert.equal(frame.clipName,'BottomTurn',`${hz} Hz ${how}: the bottom turn, not the rest of the exit`);
  assert.ok((frame.layers.find(l=>l.name==='BottomTurn')?.weight??0)>.5,`${hz} Hz ${how}: crouched into it, not standing tall`);
 }
});
test('a gentle push that banks the board into a turn low on the face, or a hard swing round there, is a bottom turn',()=>{
 const run=(values:Partial<V4AnimationInput>,seconds=.4)=>{const c=createV4ClipController(),dt=1/60;let age=0,f=c.update({...base});for(let i=0;i<seconds*60;i++){age+=dt;f=c.update({...base,dt,age,...values});}return f;};
 const banked=run({lean:-.1,compression:.3,u:.17,yawRate:-.9,flow:{bank:-.35,releasing:false,extension:0,push:0,recovery:'face'}});
 assert.equal(banked.clipName,'BottomTurn','banked onto the toe rail and turning, under the stick\'s threshold');
 assert.ok((banked.layers.find(l=>l.name==='BottomTurn')?.weight??0)>.5);
 const swung=run({lean:0,compression:.3,u:.15,yawRate:-1.8,flow:{bank:.02,releasing:false,extension:0,push:0,recovery:'face'}});
 assert.equal(swung.clipName,'BottomTurn','swinging round hard low on the face with hardly any bank');
 assert.ok((swung.layers.find(l=>l.name==='BottomTurn')?.weight??0)>.6);
 // Straight trim, a banked line held without turning, and a hard swing high on the face stay as they were.
 assert.equal(run({lean:.05,compression:.25,u:.2,yawRate:.2,flow:{bank:.12,releasing:false,extension:0,push:0,recovery:'face'}}).clipName,'Trim');
 assert.equal(run({lean:.05,compression:.25,u:.2,yawRate:.2,flow:{bank:.3,releasing:false,extension:0,push:0,recovery:'face'}}).clipName,'Trim','a banked line, not turning');
 assert.equal(run({lean:0,compression:.25,u:.26,yawRate:-1.8,flow:{bank:.02,releasing:false,extension:0,push:0,recovery:'face'}}).clipName,'Trim','a swing high on the face is not read as a bottom turn');
 // Inside the tube the barrel stance holds.
 assert.notEqual(run({lean:0,compression:.3,u:.18,yawRate:-1.8,barrel:{inside:true,drag:0,tall:true},flow:{bank:.02,releasing:false,extension:0,push:0,recovery:'face'}} as Partial<V4AnimationInput>).clipName,'BottomTurn');
});
