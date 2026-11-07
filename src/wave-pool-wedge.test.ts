import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ridingDefaults,defaults,breakDistance,localWaveSettings,peelPosition,sampleTravellingWave,waveLineSections,waveLifecycle,type WaveSettings} from './wave';
import {POOL_WEDGE,poolWedgeClaps,poolWedgeCrossing,poolWedgeRamp,poolWedgeWall,poolSideWaveSettings,wavePoolCrestX,wavePoolMetres} from './wave-pool-wedge';
import {poolSideWaveAt} from './pool-side-wave';
import {createWavePoolStage,WAVE_POOL_DIMENSIONS} from './wave-pool-stage';
import {startDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial} from './surf-aerial';

// The wave pool's wedge (the user, Nov 7 2026: PerfectSwell's Riyue Bay pool): a side wave sent in at 45° that arrives on
// the ridden wave's face as a launch ramp. Not a heaving barrel: the ridden wave keeps its own shape, its wall dropping
// into a speed ramp, standing up taller and soft over the crossing, the launch ramp, then the wave again.
const paces:WaveSettings[]=[{...ridingDefaults,pool:true},{...ridingDefaults,pool:true,height:6},{...ridingDefaults,pool:true,speed:9,waveSpeed:36,height:6},{...defaults,pool:true}];
const clock=(s:WaveSettings,peelTime:number)=>peelTime+40/(s.waveSpeed/3.6)+29/s.speed;
const poolWedgeClap=(s:WaveSettings)=>poolWedgeClaps(s)[0];
const poolWedgeAt=(s:WaveSettings,time:number)=>poolSideWaveAt(s,time)!;

test('the ridden wave keeps its own shape away from the wedge, and no section breaks on it', () => {
  for (const s of paces) {
    const lab = {...s, pool: false}, clap = poolWedgeClap(s);
    const shape = (o: ReturnType<typeof localWaveSettings>) => [o.height, o.steepness, o.incomingSteepness, o.throw, o.thickness, o.hollow, o.speed, o.waveSpeed];
    assert.equal(waveLineSections(s).length, 0);
    for (let x = clap.x - 60; x <= clap.x + 60; x += 7) {
      assert.deepEqual(shape(localWaveSettings(s, x)), shape(localWaveSettings(lab, x)));
      assert.equal(breakDistance(x, clap.peelTime - 1, s), breakDistance(x, clap.peelTime - 1, lab), 'it breaks at the curl only');
      // Before the wedge comes in, after it has gone, and far from it, the wall is the wave's own.
      for (const dt of [-14, 4]) assert.deepEqual(poolWedgeWall(x, clap.peelTime + dt, s), {height: 1, soft: 0});
    }
    assert.deepEqual(poolWedgeWall(clap.x + 80, clap.peelTime - 2, s), {height: 1, soft: 0});
  }
});

test('over the crossing the wall drops into a speed ramp, stands up taller and soft as the launch ramp, then is the wave again', () => {
  for (const s of paces) {
    const clap = poolWedgeClap(s), t = clap.peelTime - 2, w = poolWedgeCrossing(s, t)!;
    let low = Infinity, lowAt = 0, high = 0, highAt = 0, steepest = 0, prev = NaN;
    for (let x = w.x - 80; x <= w.x + 80; x += .5) {
      const h = poolWedgeWall(x, t, s).height * s.height;
      if (h < low) { low = h; lowAt = x; } if (h > high) { high = h; highAt = x; }
      if (Number.isFinite(prev)) steepest = Math.max(steepest, Math.abs(h - prev) / .5);
      prev = h;
    }
    assert.ok(high > s.height * 1.3, `raised above the wall (${(high / s.height).toFixed(2)})`);
    assert.ok(low < s.height * .8, `the wall drops first (${(low / s.height).toFixed(2)})`);
    assert.ok(lowAt < highAt && Math.abs(highAt - w.x) < 3, 'the drop up the line of it, toward the surfer, the ramp over the crossing');
    assert.ok(steepest <= .2, `no corners: its crest climbs ${steepest.toFixed(3)} m a metre`);
    assert.ok(poolWedgeWall(w.x, t, s).soft > .9, 'soft over the ramp: a launch pad, not a barrel');
    // The drawn wave and the board's water both carry it: the wave's own column there stands taller than the wall.
    const time = clock(s, t), top = (x: number) => { let y = -Infinity; for (let u = .2; u <= .7; u += .02) y = Math.max(y, sampleTravellingWave(x, u, time, s)[1]); return y; };
    assert.ok(top(highAt) > top(highAt - 60) + s.height * .25 && top(lowAt) < top(highAt - 60), 'and the water there is shaped by it');
  }
});

test('it comes in where the pool says, the same metres down the pool at every pace', () => {
  for (const s of paces) {
    const swell = s.waveSpeed / 3.6;
    assert.ok(Math.abs(wavePoolMetres(wavePoolCrestX(POOL_WEDGE.at[0], s.speed, swell), s.speed, swell) - POOL_WEDGE.at[0]) < 1e-9);
    // The stage lays the pool along the pocket's track: when the crossing runs into the curl, the pocket is `at` m down it.
    const stage = createWavePoolStage(new THREE.Scene());
    stage.update(s, -1); stage.root.updateMatrixWorld(true);
    const clap = poolWedgeClap(s), p = new THREE.Vector3(...sampleTravellingWave(clap.x, .2, clock(s, clap.peelTime), {...s, pool: false})); p.x *= -1;
    // (Within a few metres: the stage anchors the pool on the face as the wave builds, LEAD s before the peel.)
    const metres = stage.root.worldToLocal(p).x + WAVE_POOL_DIMENSIONS.length / 2;
    assert.ok(Math.abs(metres - POOL_WEDGE.at[0]) < 10, `${metres.toFixed(1)} m down the pool`);
    stage.dispose();
  }
});

test('the side wave comes in at 45°, crossing the ridden wave ahead of the curl and sliding up the line into it', () => {
  for (const s of paces) {
    const c = s.waveSpeed / 3.6, clap = poolWedgeClap(s), tc = clock(s, clap.peelTime), side = poolSideWaveSettings(s);
    let last = Infinity;
    for (const dt of [-6, -4, -2, -1, 0]) {
      const w = poolWedgeAt(s, tc + dt), curl = peelPosition(clap.peelTime + dt, s);
      assert.ok(w.fade > .9, 'up and in');
      if (dt < 0) assert.ok(w.x > curl + 2, `ahead of the curl (${(w.x - curl).toFixed(1)} m)`);
      assert.ok(w.x < last, 'sliding up the line toward the curl'); last = w.x;
      // Where they cross the two crests are one: the side wave's crest there, turned into the ridden wave's frame, is on
      // the ridden wave's crest line.
      const q = sampleTravellingWave(w.along + 6, .4, tc + dt, side), mz = w.tz + w.k * q[0] + w.kc * q[2];
      const crossing = w.tz + w.k * (w.along + 6) + w.kc * (q[2]), main = sampleTravellingWave(w.x, .4, tc + dt, s)[2];
      assert.ok(Number.isFinite(mz) && Math.abs(crossing - (main + w.k * 6)) < 4, 'their crests meet there');
    }
    const w0 = poolWedgeAt(s, tc);
    assert.ok(Math.abs(w0.x - clap.x) < 1e-6, 'it runs into the curl at the clap');
    const speed = (poolWedgeAt(s, tc - 1).x - poolWedgeAt(s, tc - 2).x);
    assert.ok(Math.abs(speed + c * (1 - Math.cos(POOL_WEDGE.angle)) / Math.sin(POOL_WEDGE.angle)) < .01, `slides at ${speed.toFixed(2)} m/s`);
    assert.equal(poolSideWaveAt(s, tc - 15), undefined, 'not there earlier');
    assert.equal(poolSideWaveAt(s, tc + 3), undefined, 'gone into the ridden wave after');
    // Soft: a crumbling swell, no barrel.
    assert.ok(side.hollow <= .15 && side.throw < s.throw && side.height < s.height);
    // It crumbles only by the face, its break drawing out ahead of the crossing over the last few seconds.
    const sideCurl = (t: number) => peelPosition(waveLifecycle(t, side).peelTime, side);
    assert.ok(sideCurl(tc - POOL_WEDGE.crumble - .5) < poolWedgeAt(s, tc - POOL_WEDGE.crumble - .5).along, 'unbroken on its way in');
    const lead = sideCurl(tc) - w0.along;
    assert.ok(lead > 6 && lead < 16, `a stretch of white by the clap (${lead.toFixed(1)} m)`);
  }
});

test('the ramp: only on the pool wave, at the crossing, while the side wave is in', () => {
  const s = paces[0], clap = poolWedgeClap(s), w = poolWedgeAt(s, clock(s, clap.peelTime - 1));
  assert.ok(poolWedgeRamp(w.x, clap.peelTime - 1, s));
  assert.equal(poolWedgeRamp(w.x - 12, clap.peelTime - 1, s), undefined, 'not up the line of it');
  assert.equal(poolWedgeRamp(w.x + 12, clap.peelTime - 1, s), undefined, 'nor down the line');
  assert.equal(poolWedgeRamp(w.x, clap.peelTime - 1, {...s, pool: false}), undefined, 'nor off the pool');
  assert.equal(poolWedgeRamp(w.x, clap.peelTime - 14, s), undefined, 'nor before it comes in');
});

// The air: up the face at the ramp, it launches harder, carries on past the curl's throw and comes down on the open
// face, not ruled a miss for flying longer.
const DT = 1 / 120;
function airAt(s: WaveSettings, x: number, peelTime: number) {
  const time = clock(s, peelTime);
  const m = startDynamicRide(time, s); m.x = x; m.u = .24; m.heading = m.course = Math.atan2(12, 4); m.speed = Math.hypot(12, 4); m.velocityAlong = 4; m.velocityAcross = 12;
  m.aerial.charge = .4; m.aerial.wasHeld = true; m.aerial.carry.enabled = true;
  assert.ok(tryAerialLaunch(m, false, DT, time, s), 'launches');
  let top = 0;
  for (let i = 0; i < 6 / DT && (m.aerial.phase === 'launch' || m.aerial.phase === 'flight'); i++) { stepAerial(m, 0, DT, time + m.age, s); top = Math.max(top, m.aerial.height); }
  return {m, top, curl: peelPosition(waveLifecycle(time + m.age, s).peelTime, s)};
}
test('off the ramp: the biggest air in the pool, and it lands on the open face beyond', () => {
  for (const s of paces.slice(0, 3)) {
    const clap = poolWedgeClap(s), t = clap.peelTime - .9, w = poolWedgeAt(s, clock(s, t));
    const off = airAt(s, w.x, t), plain = airAt(s, peelPosition(t - 8, s) + 6, t - 8);
    assert.equal(plain.m.aerial.phase, 'landing', plain.m.aerial.failure);
    assert.ok(off.top > plain.top * 1.5, `boosted (${off.top.toFixed(1)} m against ${plain.top.toFixed(1)} m)`);
    assert.equal(off.m.aerial.phase, 'landing', off.m.aerial.failure);
    assert.ok(off.m.x - off.curl > POOL_WEDGE.landAhead - 6, `comes down ${(off.m.x - off.curl).toFixed(1)} m ahead of the curl`);
  }
});
