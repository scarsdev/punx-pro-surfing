import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ridingDefaults,defaults,breakDistance,localWaveSettings,peelPosition,sampleTravellingWave,sampleTravellingWaveAt,travellingWaveColumn,waveLineSections,waveLifecycle,type WaveSettings} from './wave';
import {POOL_WEDGE,poolCrossBreak,poolCrossDisplace,poolCrossFoamAt,poolCrossSwellAt,poolWedgeClaps,poolWedgeCrossing,poolWedgeRamp,wavePoolCrestX,wavePoolMetres} from './wave-pool-wedge';
import {createWavePoolStage,WAVE_POOL_DIMENSIONS} from './wave-pool-stage';
import {startDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial} from './surf-aerial';

// The wave pool's wedge (the user, Nov 7 2026: PerfectSwell's Riyue Bay pool): a cross wave sent in at 45° adds to the
// ridden wave's water. The ridden wave keeps its own shape; the rise at the crossing is the cross wave's crest stacked on
// it, the dip on the surfer's side its trough, and it breaks as a left coming back at the surfer.
const paces:WaveSettings[]=[{...ridingDefaults,pool:true},{...ridingDefaults,pool:true,height:2.4},{...ridingDefaults,pool:true,speed:9,waveSpeed:36,height:6},{...defaults,pool:true}];
const clock=(s:WaveSettings,peelTime:number)=>peelTime+40/(s.waveSpeed/3.6)+29/s.speed;
const clapOf=(s:WaveSettings)=>poolWedgeClaps(s)[0];
const top=(x:number,time:number,s:WaveSettings)=>{let y=-Infinity;for(let u=.2;u<=.75;u+=.01)y=Math.max(y,sampleTravellingWave(x,u,time,s)[1]);return y;};

test('the ridden wave keeps its own shape: the pool changes nothing away from the cross wave, and no section breaks on it', () => {
  for (const s of paces) {
    const lab = {...s, pool: false}, clap = clapOf(s);
    const shape = (o: ReturnType<typeof localWaveSettings>) => [o.height, o.steepness, o.incomingSteepness, o.throw, o.thickness, o.hollow, o.speed, o.waveSpeed];
    assert.equal(waveLineSections(s).length, 0);
    for (let x = clap.x - 60; x <= clap.x + 60; x += 7) {
      assert.deepEqual(shape(localWaveSettings(s, x)), shape(localWaveSettings(lab, x)), 'its own shape everywhere');
      assert.equal(breakDistance(x, clap.peelTime - 1, s), breakDistance(x, clap.peelTime - 1, lab), 'it breaks at the curl only');
      // Before the cross wave comes in and after it has gone, the water is the wave's own.
      for (const dt of [-14, 4]) for (const u of [0, .14, .3, .5, .9]) {
        const t = clock(s, clap.peelTime + dt);
        assert.deepEqual(sampleTravellingWave(x, u, t, s), sampleTravellingWave(x, u, t, lab));
      }
    }
  }
});

test('only the cross wave raises it: its trough takes the wall down on the surfer\'s side, its crest stacks the wedge on it, then it is the wave again', () => {
  for (const s of paces) {
    const lab = {...s, pool: false}, clap = clapOf(s), p = clap.peelTime - 2, t = clock(s, p), w = poolWedgeCrossing(s, p)!;
    let low = Infinity, lowAt = 0, high = 0, highAt = 0;
    for (let x = w.x - 40; x <= w.x + 30; x += .5) {
      const r = top(x, t, s) / top(x, t, lab);
      if (r < low) { low = r; lowAt = x; } if (r > high) { high = r; highAt = x; }
    }
    assert.ok(high > 1.35, `the wedge stands above the wall (${high.toFixed(2)}x)`);
    assert.ok(low < .82 && low > .6, `the wall drops first (${low.toFixed(2)}x)`);
    assert.ok(lowAt < w.x - 6 && Math.abs(highAt - w.x) < 3, 'the drop up the line of it, toward the surfer, the peak at the crossing');
    for (const x of [w.x - 40, w.x + 15, w.x + 30]) assert.ok(Math.abs(top(x, t, s) / top(x, t, lab) - 1) < .01, 'and the wave again either side');
    // The difference is the cross wave's water, point for point, on the ridden wave's own surface: its height, and its
    // pitching top leaning on the way it runs.
    for (const x of [w.x - 12, w.x, w.x + 6]) for (const u of [.05, .14, .2, .3, .5, .8]) {
      const c = travellingWaveColumn(x, t, s), q = sampleTravellingWaveAt(c, u), o = sampleTravellingWave(x, u, t, lab), d = poolCrossDisplace(c.cross!, x, o[2], {y: 0, lean: 0});
      assert.ok(Math.abs(q[0] - (o[0] - c.cross!.k * d.lean)) < 1e-9 && Math.abs(q[2] - (o[2] + c.cross!.kc * d.lean)) < 1e-9 && Math.abs(q[1] - o[1] - d.y) < 1e-9);
      assert.ok(Math.abs(d.lean) < .5 * c.cross!.height + 1e-9, 'a pitch, not a fold');
    }
    // An energetic crest, steep at the surfer (where the two crests cross the top of them turns sharply: an X), but the
    // water itself smooth: along the face the rider rides, no corners, its slope never jumping.
    let steepest = 0; for (let x = w.x - 30; x <= w.x + 20; x += .5) steepest = Math.max(steepest, Math.abs(top(x + .5, t, s) - top(x, t, s)) / .5);
    assert.ok(steepest > .3 && steepest < 1.1, `its crest climbs ${steepest.toFixed(2)} m a metre`);
    // (A corner's slope jumps as much however close you look; a smooth crest's change halves with the step.)
    for (const u of [.18, .24, .3]) {
      const y = (x: number) => sampleTravellingWave(x, u, t, s)[1];
      const jumps = (step: number) => { let jump = 0, last = NaN; for (let x = w.x - 30; x <= w.x + 20; x += step) { const g = (y(x + step) - y(x)) / step; if (Number.isFinite(last)) jump = Math.max(jump, Math.abs(g - last)); last = g; } return jump; };
      const coarse = jumps(.5), fine = jumps(.25);
      assert.ok(fine < coarse * .65 + .02, `no corners on the face (u ${u}: its slope changes ${coarse.toFixed(2)} in 0.5 m, ${fine.toFixed(2)} in 0.25 m)`);
    }
    // By the ridden wave only: gone at the sheet's edges, where the wave's water feathers into the flat pool.
    for (const x of [w.x - 10, w.x, w.x + 10]) for (const u of [0, .03, .97, 1]) {
      const c = travellingWaveColumn(x, t, s);
      assert.equal(poolCrossSwellAt(c.cross!, x, sampleTravellingWaveAt(c, u)[2]), 0, `nothing at the sheet's edge (u ${u})`);
    }
  }
});

test('it comes in where the pool says, the same metres down the pool at every pace', () => {
  for (const s of paces) {
    const swell = s.waveSpeed / 3.6;
    assert.ok(Math.abs(wavePoolMetres(wavePoolCrestX(POOL_WEDGE.at[0], s.speed, swell), s.speed, swell) - POOL_WEDGE.at[0]) < 1e-9);
    const stage = createWavePoolStage(new THREE.Scene());
    stage.update(s, -1); stage.root.updateMatrixWorld(true);
    const clap = clapOf(s), p = new THREE.Vector3(...sampleTravellingWave(clap.x, .2, clock(s, clap.peelTime), {...s, pool: false})); p.x *= -1;
    // (Within a few metres: the stage anchors the pool on the face as the wave builds, LEAD s before the peel.)
    const metres = stage.root.worldToLocal(p).x + WAVE_POOL_DIMENSIONS.length / 2;
    assert.ok(Math.abs(metres - POOL_WEDGE.at[0]) < 10, `${metres.toFixed(1)} m down the pool`);
    stage.dispose();
  }
});

test('the cross wave runs in at 45° at the waves\' speed, its crossing sliding up the line at the surfer ahead of the curl', () => {
  for (const s of paces) {
    const c = s.waveSpeed / 3.6, clap = clapOf(s);
    let last = Infinity;
    for (const dt of [-6, -4, -2, -1]) {
      const w = poolWedgeCrossing(s, clap.peelTime + dt)!, curl = peelPosition(clap.peelTime + dt, s);
      assert.ok(w.fade > .99 && w.x > curl + 2, `ahead of the curl (${(w.x - curl).toFixed(1)} m)`);
      assert.ok(w.x < last, 'sliding up the line toward the curl'); last = w.x;
    }
    assert.ok(Math.abs(poolWedgeCrossing(s, clap.peelTime)!.x - clap.x) < 1e-6, 'it runs into the curl at the clap');
    const slide = poolWedgeCrossing(s, clap.peelTime - 1)!.x - poolWedgeCrossing(s, clap.peelTime - 2)!.x;
    assert.ok(Math.abs(slide + c * (1 - Math.cos(POOL_WEDGE.angle)) / Math.sin(POOL_WEDGE.angle)) < .01, `slides at ${slide.toFixed(2)} m/s`);
    // A plane wave: its crest a second later is c metres on, the way it runs (up the line and shoreward, 45° to the
    // ridden wave's own way), wherever along it.
    const t = clock(s, clap.peelTime - 3), f0 = travellingWaveColumn(clap.x, t, s).cross!, f1 = travellingWaveColumn(clap.x, t + 1, s).cross!;
    const k = Math.sin(POOL_WEDGE.angle), kc = Math.cos(POOL_WEDGE.angle);
    for (const along of [-4, 0, 6]) {
      const x0 = f0.x + kc * along, z0 = f0.z + k * along, x1 = x0 - k * c, z1 = z0 + kc * c;
      const xi1 = -k * (x1 - f1.x) + kc * (z1 - f1.z);
      assert.ok(Math.abs(xi1) < 1e-6, 'its crest a second on');
    }
    assert.equal(poolWedgeCrossing(s, clap.peelTime - 15), undefined, 'not there earlier');
    assert.equal(poolWedgeCrossing(s, clap.peelTime + 3), undefined, 'gone into the ridden wave after');
  }
});

test('it breaks as a left coming back at the surfer: out along its crest first, then back to the peak as he gets there', () => {
  const s = paces[0], clap = clapOf(s);
  let last = Infinity;
  for (const dt of [-6, -5, -4, -3, -2.5]) { const b = poolCrossBreak(dt); assert.ok(b <= last); last = b; }
  assert.ok(poolCrossBreak(-5.5) > 15 && poolCrossBreak(-4) < poolCrossBreak(-5) - 4, 'its break front runs back along it');
  assert.ok(poolCrossBreak(-1.5) <= 0, 'the peak crumbling as he meets it');
  // White on its crumbling top where it is breaking now; none ahead of the front.
  const t = clock(s, clap.peelTime - 4), c = travellingWaveColumn(clap.x, t, s), f = c.cross!, k = f.k, kc = f.kc;
  const at = (sigma: number, xi: number) => poolCrossFoamAt(f, f.x + kc * sigma - k * xi, f.z + k * sigma + kc * xi);
  assert.ok(at(f.broken + .5, 0) > .25, 'white on its crumbling top at the front');
  assert.ok(at(f.broken + 9, 0) < .05, 'blue again a few metres back along it');
  assert.equal(at(f.broken + .5, f.width * .7), 0, 'none painted down its face: that white is the billows\' (pool-wedge-crumble.ts)');
  assert.equal(at(f.broken - 3, 0), 0, 'none on it ahead of the front');
  assert.equal(at(f.broken + 2, -f.width), 0, 'none behind its crest');
});

test('the ramp: only on the pool wave, at the crossing, while the cross wave is in', () => {
  const s = paces[0], clap = clapOf(s), w = poolWedgeCrossing(s, clap.peelTime - 1)!;
  assert.ok(poolWedgeRamp(w.x, clap.peelTime - 1, s));
  assert.equal(poolWedgeRamp(w.x - 12, clap.peelTime - 1, s), undefined, 'not up the line of it');
  assert.equal(poolWedgeRamp(w.x + 12, clap.peelTime - 1, s), undefined, 'nor down the line');
  assert.equal(poolWedgeRamp(w.x, clap.peelTime - 1, {...s, pool: false}), undefined, 'nor off the pool');
  assert.equal(poolWedgeRamp(w.x, clap.peelTime - 14, s), undefined, 'nor before it comes in');
});

// The air: up the peak's face at the ramp, it launches harder, carries on past the curl's throw and comes down on the
// open face, not ruled a miss for flying longer.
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
    const clap = clapOf(s), t = clap.peelTime - .9, w = poolWedgeCrossing(s, t)!;
    const off = airAt(s, w.x, t), plain = airAt(s, peelPosition(t - 8, s) + 6, t - 8);
    assert.equal(plain.m.aerial.phase, 'landing', plain.m.aerial.failure);
    assert.ok(off.top > plain.top * 1.5, `boosted (${off.top.toFixed(1)} m against ${plain.top.toFixed(1)} m)`);
    assert.equal(off.m.aerial.phase, 'landing', off.m.aerial.failure);
    assert.ok(off.m.x - off.curl > POOL_WEDGE.landAhead - 6, `comes down ${(off.m.x - off.curl).toFixed(1)} m ahead of the curl`);
  }
});
