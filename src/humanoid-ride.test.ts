import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup, POPUP_DURATION, popupTargets} from './humanoid-popup';
import {createHumanoidRide, type HumanoidRideInput} from './humanoid-ride';
import {BOARD,boardWidth,boardRocker} from './surf-board';

type Rig = ReturnType<typeof createHumanoidPopup>;
const neutral: HumanoidRideInput = {lean: 0, compression: 0, rearLoad: .5, power: 0, grab: 0, yawRate: 0};
const planted = popupTargets(POPUP_DURATION);

test('ordinary trim is flexed and hip-hinged, not a standing rest pose',async()=>{
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try{
  const result=ride.update({...neutral,compression:.25});
  assert.ok(boardPoint(rig,'pelvis').y<.63,'Trim pelvis must stay below standing height');
  for(const side of ['l','r']){
   const hip=boardPoint(rig,`thigh_${side}`),knee=boardPoint(rig,`calf_${side}`),ankle=boardPoint(rig,`foot_${side}`);
   const flex=Math.PI-hip.sub(knee).angleTo(ankle.sub(knee));
   assert.ok(flex>T.MathUtils.degToRad(35),`Both trim knees need visible flex; ${side}=${T.MathUtils.radToDeg(flex)}`);
  }
  const chest=boardPoint(rig,'spine_03').sub(boardPoint(rig,'pelvis'));
  assert.ok(chest.z>.045,'Chest must advance over the hips in trim');
  assert.ok(result.maxFootError<.008);
 }finally{rig.dispose();}
});

test('front shoulder does not inherit a half-turn of axial twist in trim or drive', async () => {
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try {
  for(const [name,input] of [
   ['trim',{...neutral,compression:.25}],
   ['drive',{...neutral,compression:.3,action:{load:.03,drive:.75,follow:.6,look:0,side:1}}],
  ] as const){
   const result=ride.update(input);
   const twists=['l','r'].map(side=>axialTwist(rig,`upperarm_${side}`,`lowerarm_${side}`));
   console.log(`${name} shoulder bind-relative axial twist (degrees)`,twists);
   // Pose-specific regression bounds, not general anatomical joint limits.
   for(const [i,twist] of twists.entries())assert.ok(Math.abs(twist)<60,`${name} ${i===0?'front':'rear'} shoulder twisted ${twist} degrees`);
   // Trim remains approximately mirrored. The newly authored drive deliberately
   // gives the leading and trailing arms different reaches/bend planes; matching
   // their rolls there would erase the intended asymmetry. Both still obey the
   // unchanged absolute twist safety bound above.
   if(name==='trim')assert.ok(Math.abs(Math.abs(twists[0])-Math.abs(twists[1]))<10,`${name} mirrored shoulders need comparable axial roll`);
   assert.ok(result.maxFootError<.008);
  }
 } finally {rig.dispose();}
});

test('shoulder roll correction carries through the front elbow without counter-twisting it', async () => {
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try {
  for(const grabRail of [-1,1])for(const grab of [0,.5,1]){
   ride.update({...neutral,lean:grabRail*.6,compression:.65,grab,grabRail});
   const twists=['l','r'].map(side=>axialTwist(rig,`lowerarm_${side}`,`hand_${side}`));
   console.log('Elbow axial twist (degrees)',{grabRail,grab,twists});
   for(const twist of twists)assert.ok(Math.abs(twist)<5,`Elbow must hinge without a counter-twist; got ${twist} degrees`);
  }
 } finally {rig.dispose();}
});

test('held grab places the rear palm at either rail and leaves the front hand free', async () => {
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try {for(const grabRail of [-1,1])for(const balanceRoll of [-.6,0,.6]){
  const result=ride.update({lean:-grabRail*.7,compression:.85,rearLoad:.72,grab:1,grabRail,balanceRoll});
  assert.ok(boardPoint(rig,'foot_r').x<boardPoint(rig,'foot_l').x,'r chain is the rear foot');
  const s='r';
  const palm=boardPoint(rig,`hand_${s}`).lerp(boardPoint(rig,`middle_01_${s}`),.55);
  const rail=new T.Vector3(-.45,boardRocker(-.45)+.012,grabRail*boardWidth((-.45-BOARD.tail)/BOARD.length));
  assert.ok(palm.distanceTo(rail)<.025,`Palm misses rail by ${palm.distanceTo(rail)}m (side ${grabRail}, balance ${balanceRoll})`);
  const frontPalm=boardPoint(rig,'hand_l').lerp(boardPoint(rig,'middle_01_l'),.55);
  assert.ok(frontPalm.distanceTo(rail)>.1,'Front hand must remain free of the grab contact');
  assert.ok(result.maxFootError<.008,'Grab must not lift feet');
 }} finally {rig.dispose();}
});

test('loaded hold and drive have distinct full-body poses with feet planted', async () => {
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try {
  const input={lean:.45,compression:.6,rearLoad:.68};
  const held=ride.update({...input,action:{load:1,drive:0,follow:0,look:.6,side:1}});
  const head=boardPoint(rig,'Head'),hand=boardPoint(rig,'hand_l');
  const driven=ride.update({...input,action:{load:0,drive:1,follow:1,look:.6,side:1}});
  assert.ok(boardPoint(rig,'Head').y-head.y>.08,'Release must extend the torso, not just change arm height');
  assert.ok(boardPoint(rig,'hand_l').distanceTo(hand)>.12,'Front arm must lead out of the held turn');
  assert.ok(Math.max(held.maxFootError,driven.maxFootError)<.008);
 } finally {rig.dispose();}
});

test('lateral support tilts the actual rider into the turn with planted feet',async()=>{
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try{
  const input={lean:.6,compression:.65,rearLoad:.7};
  ride.update({...input,gravityUp:[0,1,0]});
  const upright=boardPoint(rig,'Head');
  const report=ride.update({...input,gravityUp:[0,1,-.6]});
  assert.ok(boardPoint(rig,'Head').z<upright.z-.05,'support must change torso lean, not only HUD');
  assert.ok(report.maxFootError<.008);
 }finally{rig.dispose();}
});
test('steep face carve balances the torso above its feet in world gravity', async () => {
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try {
  // Actual 3-second momentum replay contact frame, formerly head-down.
  const gravityUp:[number,number,number]=[.3478357,-.1781158,-.9204809];
  const r=ride.update({lean:-.9405,compression:.927,rearLoad:.7,gravityUp,
   action:{load:.54,drive:0,follow:.65,look:-.8,side:-1}});
  const up=new T.Vector3(...gravityUp).normalize();
  const feet=boardPoint(rig,'foot_l').add(boardPoint(rig,'foot_r')).multiplyScalar(.5);
  const height=boardPoint(rig,'Head').sub(feet).dot(up);
  assert.ok(height>.20,`Carve head must remain above stance in world up, got ${height}m`);
  assert.ok(r.maxFootError<.008);
 } finally {rig.dispose();}
});

// Same actual glTF/weights fixture as humanoid-popup.test.ts; only GPU textures
// are omitted. Skeleton tests deliberately make no mesh-collision claims.
async function fixture() {
  const path = new URL('../public/assets/surfer-prototype/', import.meta.url);
  const json = JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf', path), 'utf8'));
  json.buffers.forEach((b: {uri: string}) => {
    b.uri = `data:application/octet-stream;base64,${readFileSync(new URL(b.uri, path)).toString('base64')}`;
  });
  json.materials = json.materials.map(() => ({pbrMetallicRoughness: {baseColorFactor: [.7, .5, .3, 1]}}));
  delete json.images;
  delete json.textures;
  if (typeof ProgressEvent === 'undefined') {
    Object.assign(globalThis, {ProgressEvent: class {constructor(public type: string) {}}});
  }
  const gltf = await new GLTFLoader().parseAsync(JSON.stringify(json), '');
  return createHumanoidPopup(gltf.scene);
}

function bone(rig: Rig, name: string) {
  const rest = rig.rests.get(name);
  assert.ok(rest, `Fixture lacks ${name}`);
  return rest.bone;
}

function boardPoint(rig: Rig, name: string) {
  return rig.root.worldToLocal(bone(rig, name).getWorldPosition(new T.Vector3()));
}

function axialTwist(rig: Rig, name: string, child: string) {
 // Swing/twist decomposition around the bind-local bone axis. Endpoint and
 // hinge-angle tests alone cannot catch a skin-destroying roll about this axis.
 const rest=rig.rests.get(name)!,axis=rig.rests.get(child)!.localP.clone().normalize();
 const delta=rest.localQ.clone().normalize().invert().multiply(rest.bone.quaternion).normalize();
 const twist=2*Math.atan2(new T.Vector3(delta.x,delta.y,delta.z).dot(axis),delta.w);
 return T.MathUtils.radToDeg(T.MathUtils.euclideanModulo(twist+Math.PI,2*Math.PI)-Math.PI);
}

// glTF float32 rest quaternions can differ slightly from unit length. angleTo
// assumes unit inputs, so normalize copies; norm validity is asserted separately.
function angle(a: T.Quaternion, b: T.Quaternion) {
  return a.clone().normalize().angleTo(b.clone().normalize());
}

function snapshot(rig: Rig) {
  return [...rig.rests.values()].map(({bone: b}) => ({
    name: b.name, p: b.position.clone(), q: b.quaternion.clone(),
    boardP: rig.root.worldToLocal(b.getWorldPosition(new T.Vector3())),
  }));
}

type Maximum = {value: number; at: string};
function record(max: Maximum, value: number, at: string) {
  if (!Number.isFinite(value)) {
    max.value = Infinity;
    max.at = at;
  } else if (value > max.value) {
    max.value = value;
    max.at = at;
  }
}
const maximum = (): Maximum => ({value: 0, at: ''});
function below(max: Maximum, threshold: number, label: string) {
  assert.ok(max.value < threshold, `${label}: ${max.value}, limit ${threshold}; ${max.at}`);
}

function* sweep(): Generator<HumanoidRideInput> {
  for (const lean of [-1, -.5, 0, .5, 1])
    for (const compression of [0, .5, 1])
      for (const rearLoad of [.25, .5, .8, 1])
        for (const power of [0, 1])
          for (const grab of [0, 1])
            for (const yawRate of [-2, 0, 2])
              yield {lean, compression, rearLoad, power, grab, yawRate};
}

test('real imported rider visibly lowers both head and pelvis when crouching', async () => {
  const rig = await fixture();
  try {
    assert.ok(rig.stats.bones > 50);
    const ride = createHumanoidRide(rig);
    ride.update(neutral);
    const head = boardPoint(rig, 'Head'), pelvis = boardPoint(rig, 'pelvis');
    ride.update({...neutral, compression: 1});
    const headDrop = head.y - boardPoint(rig, 'Head').y;
    const pelvisDrop = pelvis.y - boardPoint(rig, 'pelvis').y;
    console.log('Ride crouch displacement (m)', {headDrop, pelvisDrop});
    assert.ok(headDrop > .18, `Full compression must visibly lower head >18cm; got ${headDrop}m`);
    assert.ok(pelvisDrop > .20, `Full compression must lower pelvis >20cm; got ${pelvisDrop}m`);
  } finally {rig.dispose();}
});

test('gameplay trim .25 to rail load .65 visibly lowers the pelvis by at least 20cm', async () => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig);
    const heights = [.25, .65, .95].map(compression => {
      ride.update({...neutral, compression, balanceRoll: 0});
      return {compression, pelvis: boardPoint(rig, 'pelvis').y, head: boardPoint(rig, 'Head').y};
    });
    const loadedDrop = heights[0].pelvis - heights[1].pelvis;
    const buttonExtraDrop = heights[1].pelvis - heights[2].pelvis;
    console.log('Ride actual gameplay compression heights (m)', {heights, loadedDrop, buttonExtraDrop});
    assert.ok(loadedDrop >= .20, `Gameplay compression .25 -> .65 needs >=.20m pelvis drop at balanceRoll=0; got ${loadedDrop}m`);
    assert.ok(buttonExtraDrop >= .03, `Button compression .65 -> .95 needs visible extra pelvis travel >=.03m; got ${buttonExtraDrop}m`);
  } finally {rig.dispose();}
});

test('hands and elbows reverse their height asymmetry at ordinary signed .6 lean', async () => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig);
    const cases: {lean: number; compression: number; handDifference: number; elbowDifference: number}[] = [];
    for (const compression of [.65, .95]) {
      for (const lean of [-.6, .6]) {
        ride.update({...neutral, lean, compression, balanceRoll: 0});
        // Remove torso rotation and each shoulder's height: rolling a rigid
        // torso alone must not satisfy the requirement for opposing arm poses.
        const torsoDelta = bone(rig, 'spine_03').getWorldQuaternion(new T.Quaternion()).normalize()
          .multiply(rig.rests.get('spine_03')!.q.clone().normalize().invert());
        const inverseTorso = torsoDelta.invert();
        const armHeight = (joint: string, side: string) => boardPoint(rig, `${joint}_${side}`)
          .sub(boardPoint(rig, `upperarm_${side}`)).applyQuaternion(inverseTorso).y;
        cases.push({lean, compression,
          handDifference: armHeight('hand', 'l') - armHeight('hand', 'r'),
          elbowDifference: armHeight('lowerarm', 'l') - armHeight('lowerarm', 'r'),
        });
      }
    }
    console.log('Ride gameplay arm asymmetry, torso-relative (m)', cases);
    for (const pose of cases) {
      assert.ok(Math.sign(pose.lean) * pose.handDifference >= .05,
        `Hand height asymmetry must reverse with >=5cm separation: ${JSON.stringify(pose)}`);
      assert.ok(Math.sign(pose.lean) * pose.elbowDifference >= .02,
        `Elbow height asymmetry must reverse with >=2cm separation: ${JSON.stringify(pose)}`);
    }
  } finally {rig.dispose();}
});

test('releasing ordinary .6 lean and gameplay compression restores the complete trim pose', async () => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig), trim = {...neutral, compression: .25, balanceRoll: 0};
    ride.update(trim);
    const expected = snapshot(rig);
    for (const lean of [-.6, .6]) {
      for (const compression of [.65, .95]) {
        ride.update({...trim, lean, compression});
        ride.update(trim);
        snapshot(rig).forEach((pose, i) => {
          const at = `${pose.name} after lean=${lean}, compression=${compression}`;
          assert.ok(pose.p.distanceTo(expected[i].p) < 1e-9, `Release retained local displacement: ${at}`);
          assert.ok(pose.boardP.distanceTo(expected[i].boardP) < 1e-9, `Release retained board-local displacement: ${at}`);
          assert.ok(angle(pose.q, expected[i].q) < 1e-6, `Release retained joint rotation: ${at}`);
        });
      }
    }
  } finally {rig.dispose();}
});

test('lean produces clear, opposite signed head and pelvis motion', async () => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig);
    ride.update({...neutral, compression: .4});
    const baseline = new Map(['Head', 'pelvis'].map(name => [name, boardPoint(rig, name)]));
    for (const lean of [-1, 1]) {
      ride.update({...neutral, compression: .4, lean});
      for (const name of ['Head', 'pelvis']) {
        const dz = boardPoint(rig, name).z - baseline.get(name)!.z;
        assert.ok(-lean * dz > .10, `${name} needs >10cm signed lateral motion for lean=${lean}; dz=${dz}m`);
      }
    }
  } finally {rig.dispose();}
});

test('low compression with full signed lean and rear load .8 remains reachable', async () => {
  const rig = await fixture(), board = new T.Group();
  board.add(rig.root);
  try {
    const ride = createHumanoidRide(rig), footError = maximum(), reportedError = maximum();
    let samples = 0;
    board.position.set(.3, .18, -.4);
    board.rotation.set(.22, -.37, .16);
    for (const mirror of [1, -1]) {
      board.scale.set(mirror, 1, 1);
      for (const compression of [0, .01, .05, .1, .2])
        for (const lean of [-1, -.95, .95, 1])
          for (const power of [0, 1])
            for (const grab of [0, 1])
              for (const yawRate of [-2, 0, 2]) {
                const input = {lean, compression, rearLoad: .8, power, grab, yawRate};
                const at = `mirror=${mirror} ${JSON.stringify(input)}`;
                const diagnostics = ride.update(input);
                record(reportedError, diagnostics.maxFootError, at);
                for (const [i, name] of ['foot_l', 'foot_r'].entries()) {
                  record(footError, boardPoint(rig, name).distanceTo(planted.feet[i]), `${at} ${name}`);
                }
                samples++;
              }
    }
    console.log('Ride low-compression/full-lean/rear-load-.8 reach', {samples, footError, reportedError});
    below(footError, .003, 'Actual ankle reach error (m)');
    below(reportedError, .003, 'Reported ankle reach error (m)');
  } finally {rig.dispose();}
});

test('balance-roll extremes preserve planted ankles and finite chains on banked boards', async t => {
  const rig = await fixture(), board = new T.Group();
  board.add(rig.root);
  try {
    const ride = createHumanoidRide(rig), footError = maximum(), reportedError = maximum();
    const quaternionError = maximum(), localOffsetError = maximum(), scaleError = maximum();
    const scales = new Map([...rig.rests.values()].map(r => [r.bone.name, r.bone.scale.clone()]));
    const frames = [
      {name: 'identity', rotated: false, mirror: 1},
      {name: 'banked', rotated: true, mirror: 1},
      {name: 'banked and mirrored', rotated: true, mirror: -1},
    ];
    let samples = 0;
    for (const frame of frames) {
      board.scale.set(frame.mirror, 1, 1);
      board.position.set(.3, .18, -.4);
      // A steep wave-aligned parent plus bank exercises the world transforms;
      // this is a synthetic stress frame, not a reconstruction of demo age 3.3.
      board.rotation.set(frame.rotated ? Math.acos(.377) : 0, frame.rotated ? .31 : 0, frame.rotated ? -.494 : 0);
      for (const balanceRoll of [-1.2, 0, 1.2])
        for (const lean of [-.95, .95])
          for (const compression of [0, .5, 1])
            for (const rearLoad of [.25, .8]) {
              const input = {...neutral, balanceRoll, lean, compression, rearLoad};
              const at = `${frame.name} ${JSON.stringify(input)}`;
              const diagnostics = ride.update(input);
              assert.ok(Number.isFinite(diagnostics.maxFootError) && diagnostics.maxFootError >= 0, `Invalid foot diagnostic: ${at}`);
              assert.ok(Number.isFinite(diagnostics.maxArmClamp) && diagnostics.maxArmClamp >= 0, `Invalid arm diagnostic: ${at}`);
              record(reportedError, diagnostics.maxFootError, at);
              for (const [i, name] of ['foot_l', 'foot_r'].entries()) {
                const b = bone(rig, name);
                record(footError, boardPoint(rig, name).distanceTo(planted.feet[i]), `${at} board-local ${name}`);
                const target = planted.feet[i].clone().applyMatrix4(rig.root.matrixWorld);
                record(footError, b.getWorldPosition(new T.Vector3()).distanceTo(target), `${at} world ${name}`);
              }
              for (const r of rig.rests.values()) {
                const b = r.bone, where = `${at} ${b.name}`;
                assert.ok(b.matrixWorld.elements.every(Number.isFinite), `Nonfinite chain matrix: ${where}`);
                assert.ok(b.quaternion.toArray().every(Number.isFinite), `Nonfinite chain quaternion: ${where}`);
                record(quaternionError, Math.abs(b.quaternion.length() - 1), where);
                record(scaleError, b.scale.distanceTo(scales.get(b.name)!), where);
                if (b.name !== 'pelvis') record(localOffsetError, b.position.distanceTo(r.localP), where);
              }
              samples++;
            }
    }
    console.log('Ride balance-roll sweep maxima', {samples, footError, reportedError, quaternionError, localOffsetError, scaleError});
    await t.test('actual ankles remain planted within 3mm', () => below(footError, .003, 'Balance-roll ankle drift (m)'));
    await t.test('reported ankle error remains below 3mm', () => below(reportedError, .003, 'Balance-roll reported ankle error (m)'));
    await t.test('chain quaternions remain unit length', () => below(quaternionError, 1e-6, 'Balance-roll quaternion norm error'));
    await t.test('non-pelvis offsets stay fixed', () => below(localOffsetError, 1e-7, 'Balance-roll local offset drift'));
    await t.test('bone scales stay fixed', () => below(scaleError, 1e-9, 'Balance-roll scale drift'));
  } finally {rig.dispose();}
});

test('parameter sweep preserves planted ankles, hierarchy and unit quaternions under board transforms', async t => {
  const rig = await fixture(), board = new T.Group(), outer = new T.Group();
  outer.add(board); board.add(rig.root);
  try {
    const ride = createHumanoidRide(rig);
    ride.update(neutral);
    // Compare live lengths across poses. Raw glTF rest matrices contain float32
    // quaternion normalization error and are not the live solver's baseline.
    const lengths = new Map<string, number>(), lengthTolerances = new Map<string, number>();
    for (const {bone: b} of rig.rests.values()) {
      if (b.name !== 'pelvis' && b.parent instanceof T.Bone) {
        lengths.set(b.name, b.getWorldPosition(new T.Vector3()).distanceTo(b.parent.getWorldPosition(new T.Vector3())));
        // The authored thighs scale Z by 1.0000019073486328 (16 float32
        // ULPs above 1). Rotating descendants inside that nonuniform scale
        // necessarily changes their board-space lengths despite fixed offsets.
        // For unit rotations, singular-value bounds give every possible length
        // in [|offset| * product(min |scale|), |offset| * product(max |scale|)].
        // Their difference bounds two poses, with 1nm for matrix roundoff.
        // This derives a per-bone allowance from the fixture, not observed error.
        let minimumScale = 1, maximumScale = 1;
        for (let ancestor: T.Object3D | null = b.parent; ancestor && ancestor !== rig.root; ancestor = ancestor.parent) {
          const components = ancestor.scale.toArray().map(Math.abs);
          minimumScale *= Math.min(...components);
          maximumScale *= Math.max(...components);
        }
        lengthTolerances.set(b.name, b.position.length() * (maximumScale - minimumScale) + 1e-9);
      }
    }
    const scales = new Map([...rig.rests.values()].map(r => [r.bone.name, r.bone.scale.clone()]));
    const footError = maximum(), orientationError = maximum(), localOffsetError = maximum();
    const lengthError = maximum(), lengthBoundRatio = maximum(), quaternionError = maximum(), scaleError = maximum();
    const diagnosticError = maximum(), armClamp = maximum();
    let samples = 0;
    const frames = [
      {name: 'identity', mirror: 1, rotated: false},
      {name: 'rotated', mirror: 1, rotated: true},
      {name: 'mirrored', mirror: -1, rotated: false},
      {name: 'rotated and mirrored nested parents', mirror: -1, rotated: true},
    ];
    for (const frame of frames) {
      board.scale.set(frame.mirror, 1, 1);
      board.position.set(.3, .18, -.4);
      board.rotation.set(...(frame.rotated ? [.22, -.37, .16] : [0, 0, 0]) as [number, number, number]);
      outer.position.set(-1.2, .8, 2.4);
      outer.rotation.set(...(frame.rotated ? [-.31, .62, -.14] : [0, 0, 0]) as [number, number, number]);
      for (const input of sweep()) {
        const at = `${frame.name} ${JSON.stringify(input)}`;
        const diagnostics = ride.update(input);
        const inverse = rig.root.matrixWorld.clone().invert();
        let measuredFootError = 0;
        for (const [i, name] of ['foot_l', 'foot_r'].entries()) {
          const b = bone(rig, name);
          const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
          // Remove the complete parent transform before decomposing: reflected
          // world quaternions alone cannot represent a mirrored coordinate frame.
          new T.Matrix4().multiplyMatrices(inverse, b.matrixWorld).decompose(p, q, s);
          const expectedQ = planted.footRotations[i].clone().multiply(rig.rests.get(name)!.q);
          const error = p.distanceTo(planted.feet[i]);
          measuredFootError = Math.max(measuredFootError, error);
          record(footError, error, `${at} ${name}`);
          record(orientationError, angle(q, expectedQ), `${at} ${name}`);
          const worldTarget = planted.feet[i].clone().applyMatrix4(rig.root.matrixWorld);
          record(footError, b.getWorldPosition(new T.Vector3()).distanceTo(worldTarget), `${at} world ${name}`);
        }
        record(diagnosticError, Math.abs(diagnostics.maxFootError - measuredFootError), at);
        assert.ok(Number.isFinite(diagnostics.maxFootError) && diagnostics.maxFootError >= 0, `Invalid foot diagnostic: ${at}`);
        assert.ok(Number.isFinite(diagnostics.maxArmClamp) && diagnostics.maxArmClamp >= 0, `Invalid arm clamp: ${at}`);
        record(armClamp, diagnostics.maxArmClamp, at);
        for (const r of rig.rests.values()) {
          const b = r.bone, where = `${at} ${b.name}`;
          assert.ok(b.matrixWorld.elements.every(Number.isFinite), `Nonfinite world matrix: ${where}`);
          assert.ok(b.quaternion.toArray().every(Number.isFinite), `Nonfinite quaternion: ${where}`);
          record(quaternionError, Math.abs(b.quaternion.length() - 1), where);
          record(scaleError, b.scale.distanceTo(scales.get(b.name)!), where);
          if (b.name !== 'pelvis') record(localOffsetError, b.position.distanceTo(r.localP), where);
          // Pelvis translation is the pose's root motion, not a limb length.
          if (b.name !== 'pelvis' && b.parent instanceof T.Bone) {
            const parentP = new T.Vector3().setFromMatrixPosition(b.parent.matrixWorld).applyMatrix4(inverse);
            const currentP = new T.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inverse);
            const error = Math.abs(currentP.distanceTo(parentP) - lengths.get(b.name)!);
            const tolerance = lengthTolerances.get(b.name)!;
            record(lengthError, error, where);
            record(lengthBoundRatio, error / tolerance, `${where} error=${error}m authored-scale-bound=${tolerance}m`);
          }
        }
        samples++;
      }
    }
    console.log('Ride sweep maxima', {samples, footError, orientationError, localOffsetError, lengthError, lengthBoundRatio, quaternionError, scaleError, diagnosticError, armClamp});
    await t.test('ankles stay within 3mm of their independent standing targets', () => below(footError, .003, 'Ankle drift (m)'));
    await t.test('ankle orientations remain planted', () => below(orientationError, 1e-5, 'Ankle orientation drift (rad)'));
    await t.test('all non-pelvis local offsets remain fixed', () => below(localOffsetError, 1e-7, 'Local bone offset drift'));
    await t.test('joint lengths remain within the authored scale precision bound', () => below(lengthBoundRatio, 1, 'Joint length drift / authored scale bound'));
    await t.test('all quaternions remain unit length', () => below(quaternionError, 1e-6, 'Quaternion norm error'));
    await t.test('bone scales remain fixed', () => below(scaleError, 1e-9, 'Bone scale drift'));
    await t.test('reported foot error matches actual skeleton', () => below(diagnosticError, 1e-7, 'Foot diagnostic mismatch (m)'));
  } finally {rig.dispose();}
});

test('repeated inputs reproduce the entire pose after intervening ride and popup poses', async () => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig);
    const input = {...neutral, lean: -.63, compression: .71, rearLoad: .8, grab: .4, power: 1, yawRate: -1.2};
    const expectedDiagnostics = ride.update(input), expected = snapshot(rig);
    for (const intervening of [neutral, {...neutral, lean: 1, compression: 1, grab: 1}, {...neutral, lean: -1, rearLoad: 1}]) {
      ride.update(intervening);
      rig.sample(.64);
      const diagnostics = ride.update(input), actual = snapshot(rig);
      assert.deepEqual(diagnostics, expectedDiagnostics);
      actual.forEach((pose, i) => {
        assert.ok(pose.p.distanceTo(expected[i].p) < 1e-9, `History-dependent local position: ${pose.name}`);
        assert.ok(pose.boardP.distanceTo(expected[i].boardP) < 1e-9, `History-dependent world position: ${pose.name}`);
        assert.ok(angle(pose.q, expected[i].q) < 1e-6, `History-dependent rotation: ${pose.name}`);
      });
    }
  } finally {rig.dispose();}
});

for (const grab of [0, 1]) {
  test(`smooth small input transitions across full lean, compression and rear load (grab=${grab})`, async () => {
    const rig = await fixture();
    try {
      const ride = createHumanoidRide(rig), angleStep = maximum(), positionStep = maximum();
      let previous: ReturnType<typeof snapshot> | undefined;
      for (let i = 0; i <= 360; i++) {
        const phase = i / 360, input = {
          lean: -1 + 2 * phase, compression: .5 - .5 * Math.cos(phase * Math.PI * 2),
          rearLoad: .25 + .75 * phase, power: phase, grab, yawRate: -2 + 4 * phase,
        };
        ride.update(input);
        const current = snapshot(rig), at = `step=${i} ${JSON.stringify(input)}`;
        if (previous) current.forEach((pose, j) => {
          record(angleStep, angle(pose.q, previous![j].q), `${at} ${pose.name}`);
          record(positionStep, pose.boardP.distanceTo(previous![j].boardP), `${at} ${pose.name}`);
        });
        previous = current;
      }
      console.log('Ride transition maxima', {grab, angleStep, positionStep});
      below(angleStep, .12, 'Adjacent joint rotation (rad)');
      below(positionStep, .02, 'Adjacent joint displacement (m)');
    } finally {rig.dispose();}
  });
}

test('grab remains continuous as signed lean crosses zero', async () => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig), input = {...neutral, compression: .65, grab: 1};
    ride.update({...input, lean: -.0001});
    const before = snapshot(rig);
    ride.update({...input, lean: .0001});
    const after = snapshot(rig), positionJump = maximum(), rotationJump = maximum();
    after.forEach((pose, i) => {
      record(positionJump, pose.boardP.distanceTo(before[i].boardP), pose.name);
      record(rotationJump, angle(pose.q, before[i].q), pose.name);
    });
    console.log('Ride zero-crossing grab', {input, lean: [-.0001, .0001], positionJump, rotationJump});
    below(positionJump, .003, 'Grab zero-crossing joint displacement (m)');
    below(rotationJump, .02, 'Grab zero-crossing joint rotation (rad)');
  } finally {rig.dispose();}
});

test('finale stand rises from trim with both feet supported and no overextended limbs',async()=>{
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try{ride.update(neutral);const initial=boardPoint(rig,'Head').y;
  for(let i=0;i<=20;i++){const report=ride.update({...neutral,finishStand:i/20});assert(report.maxFootError<.008);}
  assert(boardPoint(rig,'Head').y>initial+.14,'finale must stand visibly taller than riding trim');
  assert(Math.abs(boardPoint(rig,'foot_l').x-boardPoint(rig,'foot_r').x)<.6,'relaxed stance narrows smoothly');
  ride.update(neutral);assert(Math.abs(boardPoint(rig,'Head').y-initial)<1e-6,'restarting restores unchanged riding pose');
 }finally{rig.dispose();}
});

test('results reactions preserve planted feet and bounded arms across the full loop',async()=>{
 const {sampleStageReaction}=await import('./beach-stage-reaction');
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try{
  const rest=ride.update({...neutral,finishStand:1});
  const feet=['l','r'].map(s=>boardPoint(rig,`foot_${s}`).clone());
  for(const reaction of ['win','lose'] as const)for(let t=0;t<=12;t+=.15){
   const result=ride.update({...neutral,finishStand:1,finishReaction:sampleStageReaction(reaction,t)});
   assert.ok(result.maxFootError<.008,`${reaction} feet at ${t}`);
   assert.ok(result.maxArmClamp<=rest.maxArmClamp+.002,`${reaction} arm reach at ${t}: ${result.maxArmClamp} vs neutral ${rest.maxArmClamp}`);
   for(const [i,s] of ['l','r'].entries()){
    assert.ok(boardPoint(rig,`foot_${s}`).distanceTo(feet[i])<.002,'Gesture must not move feet');
    const upper=boardPoint(rig,`upperarm_${s}`),elbow=boardPoint(rig,`lowerarm_${s}`),wrist=boardPoint(rig,`hand_${s}`);
    const flex=Math.PI-upper.sub(elbow).angleTo(wrist.sub(elbow));
    assert.ok(flex<Math.PI*151/180,`Elbow hyperflexion at ${t}`);
   }
  }
  ride.update({...neutral,finishStand:1,finishReaction:sampleStageReaction('win',2.3)});
  for(const s of ['l','r'])assert.ok(boardPoint(rig,`hand_${s}`).y>boardPoint(rig,`upperarm_${s}`).y+.12,'Win hands should visibly rise above shoulders');
 }finally{rig.dispose();}
});


test('judges standing pose accepts a replacement skin attached after the riding solver was created',async()=>{
 const rig=await fixture(),ride=createHumanoidRide(rig);
 try{
  ride.update({...neutral,finishStand:1});
  const feet=[boardPoint(rig,'foot_l'),boardPoint(rig,'foot_r')];
  // Replacement character skins are loaded asynchronously beneath this rig.
  const appearance=new T.Group();appearance.add(new T.Group());rig.root.add(appearance);
  for(let frame=0;frame<60;frame++){
   const result=ride.update({...neutral,finishStand:1,finishReaction:{win:1,lose:0,pulse:Math.sin(frame/10),shake:0}});
   assert(Number.isFinite(result.maxFootError));
   for(const [i,side] of ['l','r'].entries())assert(boardPoint(rig,`foot_${side}`).distanceTo(feet[i])<.008);
  }
  appearance.removeFromParent();
  assert.doesNotThrow(()=>ride.update(neutral));
 }finally{rig.dispose();}
});
