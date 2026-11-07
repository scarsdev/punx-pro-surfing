import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ridingDefaults,defaults,breakDistance,localWaveSettings,peelPosition,sampleTravellingWave,sampleTravellingWaveAt,travellingWaveColumn,waveLineSections,waveLifecycle,type WaveSettings} from './wave';
import {POOL_WEDGE,poolCrossBand,poolCrossBreak,poolCrossDisplace,poolCrossDisplaceAll,poolCrossFoamAt,poolCrossSwellAt,poolWedgeClaps,poolWedgeCrossing,poolWedgeCrossings,poolWedgeRamp,poolWedgeSize,wavePoolCrestX,wavePoolMetres} from './wave-pool-wedge';
import {createWavePoolStage,WAVE_POOL_DIMENSIONS,WAVE_POOL_END_MARGIN} from './wave-pool-stage';
import {startDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial} from './surf-aerial';
import {normalizeSessionConditions} from './surf-session-conditions';

// The wave pool's wedges (the user, Nov 7 2026: PerfectSwell's Riyue Bay pool): one every 75 m down the pool, each a
// cross wave sent in at 45° that adds to the ridden wave's water. The ridden wave keeps its own shape; the rise at the
// crossing is the cross wave's crest stacked on it, the dip on the surfer's side its trough, and it breaks as a left
// coming back at the surfer. Each wedge from 20% smaller to 20% larger.
const paces:WaveSettings[]=[{...ridingDefaults,pool:true},{...ridingDefaults,pool:true,height:2.4},{...ridingDefaults,pool:true,speed:9,waveSpeed:36,height:6},{...defaults,pool:true}];
const clock=(s:WaveSettings,peelTime:number)=>peelTime+40/(s.waveSpeed/3.6)+29/s.speed;
const clapOf=(s:WaveSettings,i=0)=>poolWedgeClaps(s)[i];
const top=(x:number,time:number,s:WaveSettings)=>{let y=-Infinity;for(let u=.2;u<=.75;u+=.01)y=Math.max(y,sampleTravellingWave(x,u,time,s)[1]);return y;};

test('a wedge every 75 m down the pool, all of them in the ride, each where the pool says at every pace', () => {
  const at = POOL_WEDGE.at;
  assert.ok(at.length >= 6, `${at.length} wedges`);
  for (let i = 1; i < at.length; i++) assert.equal(at[i] - at[i - 1], 75);
  // After the peel has started (and some room to get going), and room to come down off the last before the ride ends.
  for (const s of paces) assert.ok(wavePoolCrestX(at[0], s.speed, s.waveSpeed / 3.6) > peelPosition(0, s) + 20, 'the first after the ride is under way');
  assert.ok(at[at.length - 1] < WAVE_POOL_DIMENSIONS.length - WAVE_POOL_END_MARGIN - 60, 'the last with room to land before the ride ends');
  for (const s of paces) {
    const swell = s.waveSpeed / 3.6, stage = createWavePoolStage(new THREE.Scene());
    stage.update(s, -1); stage.root.updateMatrixWorld(true);
    for (const [i, metres] of at.entries()) {
      assert.ok(Math.abs(wavePoolMetres(wavePoolCrestX(metres, s.speed, swell), s.speed, swell) - metres) < 1e-9);
      // The stage lays the pool along the pocket's track: when a crossing runs into the curl, the pocket is `at` m down it.
      const clap = clapOf(s, i), p = new THREE.Vector3(...sampleTravellingWave(clap.x, .2, clock(s, clap.peelTime), {...s, pool: false})); p.x *= -1;
      const down = stage.root.worldToLocal(p).x + WAVE_POOL_DIMENSIONS.length / 2;
      assert.ok(Math.abs(down - metres) < 10, `wedge ${i}: ${down.toFixed(1)} m down the pool, not ${metres}`);
    }
    stage.dispose();
  }
});

test('each wedge from 20% smaller to 20% larger, rolled per wedge and per wave', () => {
  const sizes: number[] = [];
  for (let wave = 0; wave < 30; wave++) {
    const s = {...ridingDefaults, pool: true, conditions: normalizeSessionConditions({seed: 4242, waveIndex: wave})};
    const each = poolWedgeClaps(s).map(c => c.size);
    for (const size of each) assert.ok(size >= .8 && size <= 1.2, `size ${size}`);
    assert.ok(Math.max(...each) - Math.min(...each) > .1, 'not all one size on a wave');
    sizes.push(...each);
  }
  assert.ok(sizes.some(v => v < .85) && sizes.some(v => v > 1.15) && sizes.some(v => Math.abs(v - 1) < .03), 'smaller, the same and larger');
  const a = {...ridingDefaults, pool: true, conditions: normalizeSessionConditions({seed: 4242, waveIndex: 3})};
  assert.notDeepEqual(poolWedgeClaps(a).map(c => c.size), poolWedgeClaps({...a, conditions: normalizeSessionConditions({seed: 4242, waveIndex: 4})}).map(c => c.size), 'each wave its own');
  assert.deepEqual(poolWedgeClaps(a).map(c => c.size), poolWedgeClaps({...a}).map(c => c.size), 'the same wave the same (a replay)');
  // A bigger wedge stacks taller, and launches harder.
  const claps = poolWedgeClaps(a), big = claps.reduce((m, c) => c.size > m.size ? c : m), small = claps.reduce((m, c) => c.size < m.size ? c : m);
  const rise = (c: typeof big) => { const p = c.peelTime - 2, t = clock(a, p), w = poolWedgeCrossing(a, p, c.index)!; return top(w.x, t, a) / top(w.x, t, {...a, pool: false}) - 1; };
  assert.ok(Math.abs(rise(big) / rise(small) - big.size / small.size) < .12, `rises ${rise(big).toFixed(2)} and ${rise(small).toFixed(2)} for sizes ${big.size.toFixed(2)} and ${small.size.toFixed(2)}`);
  const ramp = (c: typeof big) => { const w = poolWedgeCrossing(a, c.peelTime - 1, c.index)!; return poolWedgeRamp(w.x, c.peelTime - 1, a)!.launch; };
  assert.ok(ramp(big) > ramp(small) && Math.abs(ramp(big) - (1 + (POOL_WEDGE.launch - 1) * big.size)) < 1e-9);
  assert.equal(poolWedgeSize(a, 0), claps[0].size);
});

test('the ridden wave keeps its own shape: nothing before the wedges come in, after they have gone, or away from them, and no section breaks on it', () => {
  for (const s of paces) {
    const lab = {...s, pool: false}, claps = poolWedgeClaps(s), first = claps[0], last = claps[claps.length - 1];
    const shape = (o: ReturnType<typeof localWaveSettings>) => [o.height, o.steepness, o.incomingSteepness, o.throw, o.thickness, o.hollow, o.speed, o.waveSpeed];
    assert.equal(waveLineSections(s).length, 0);
    for (let x = first.x - 60; x <= last.x + 60; x += 13) {
      assert.deepEqual(shape(localWaveSettings(s, x)), shape(localWaveSettings(lab, x)), 'its own shape everywhere');
      assert.equal(breakDistance(x, first.peelTime - 1, s), breakDistance(x, first.peelTime - 1, lab), 'it breaks at the curl only');
      for (const p of [first.peelTime - 14, last.peelTime + 4]) for (const u of [0, .14, .3, .5, .9]) {
        const t = clock(s, p);
        assert.deepEqual(sampleTravellingWave(x, u, t, s), sampleTravellingWave(x, u, t, lab));
      }
    }
    // Between, away from every crossing in, the water is the wave's own.
    for (const p of [claps[1].peelTime - 3, claps[2].peelTime + .5]) {
      const t = clock(s, p), near = poolWedgeCrossings(s, p).map(w => w.x);
      for (let x = first.x - 60; x <= last.x + 60; x += 9) {
        if (near.some(c => Math.abs(x - c) < 35)) continue;
        for (const u of [.1, .2, .3, .6]) assert.deepEqual(sampleTravellingWave(x, u, t, s), sampleTravellingWave(x, u, t, lab));
      }
    }
  }
});

test('only the cross wave raises it: its trough takes the wall down on the surfer\'s side, its crest stacks the wedge on it, then it is the wave again', () => {
  for (const s of paces) for (const i of [0, 3]) {
    const lab = {...s, pool: false}, clap = clapOf(s, i), p = clap.peelTime - 2, t = clock(s, p), w = poolWedgeCrossing(s, p, i)!;
    let low = Infinity, lowAt = 0, high = 0, highAt = 0;
    for (let x = w.x - 40; x <= w.x + 30; x += .5) {
      const r = top(x, t, s) / top(x, t, lab);
      if (r < low) { low = r; lowAt = x; } if (r > high) { high = r; highAt = x; }
    }
    assert.ok(high > 1 + .7 * POOL_WEDGE.share * clap.size, `the wedge stands above the wall (${high.toFixed(2)}x, size ${clap.size.toFixed(2)})`);
    assert.ok(low < 1 - .5 * POOL_WEDGE.trough.depth * POOL_WEDGE.share * clap.size && low > .6, `the wall drops first (${low.toFixed(2)}x)`);
    assert.ok(lowAt < w.x - 6 && Math.abs(highAt - w.x) < 3, 'the drop up the line of it, toward the surfer, the peak at the crossing');
    for (const x of [w.x - 40, w.x + 15, w.x + 30]) assert.ok(Math.abs(top(x, t, s) / top(x, t, lab) - 1) < .01, 'and the wave again either side');
    // The difference is the cross waves' water, point for point, on the ridden wave's own surface: its height, and its
    // pitching top leaning on the way it runs.
    for (const x of [w.x - 12, w.x, w.x + 6]) for (const u of [.05, .14, .2, .3, .5, .8]) {
      const c = travellingWaveColumn(x, t, s), q = sampleTravellingWaveAt(c, u), o = sampleTravellingWave(x, u, t, lab), d = poolCrossDisplaceAll(c.cross!, x, o[2], {y: 0, lean: 0}), f = c.cross![0];
      assert.ok(Math.abs(q[0] - (o[0] - f.k * d.lean)) < 1e-9 && Math.abs(q[2] - (o[2] + f.kc * d.lean)) < 1e-9 && Math.abs(q[1] - o[1] - d.y) < 1e-9);
      assert.ok(Math.abs(d.lean) < .5 * Math.max(...c.cross!.map(g => g.height)) + 1e-9, 'a pitch, not a fold');
    }
    // An energetic crest, steep at the surfer (where the two crests cross the top of them turns sharply: an X), but the
    // water itself smooth: along the face the rider rides, no corners. (A corner's slope jumps as much however close
    // you look; a smooth crest's change halves with the step.)
    let steepest = 0; for (let x = w.x - 30; x <= w.x + 20; x += .5) steepest = Math.max(steepest, Math.abs(top(x + .5, t, s) - top(x, t, s)) / .5);
    assert.ok(steepest > .25 && steepest < 1.1, `its crest climbs ${steepest.toFixed(2)} m a metre`);
    for (const u of [.18, .24, .3]) {
      const y = (x: number) => sampleTravellingWave(x, u, t, s)[1];
      const jumps = (step: number) => { let jump = 0, last = NaN; for (let x = w.x - 30; x <= w.x + 20; x += step) { const g = (y(x + step) - y(x)) / step; if (Number.isFinite(last)) jump = Math.max(jump, Math.abs(g - last)); last = g; } return jump; };
      const coarse = jumps(.5), fine = jumps(.25);
      assert.ok(fine < coarse * .65 + .02, `no corners on the face (u ${u}: its slope changes ${coarse.toFixed(2)} in 0.5 m, ${fine.toFixed(2)} in 0.25 m)`);
    }
    // By the ridden wave only: gone at the sheet's edges, where the wave's water feathers into the flat pool.
    for (const x of [w.x - 10, w.x, w.x + 10]) for (const u of [0, .03, .97, 1]) {
      const c = travellingWaveColumn(x, t, s), z = sampleTravellingWaveAt(c, u)[2];
      for (const f of c.cross!) assert.equal(poolCrossSwellAt(f, x, z), 0, `nothing at the sheet's edge (u ${u})`);
    }
  }
});

test('the next comes in before the last has gone: two at once (three at the fastest pace), their water adding, each its own ramp', () => {
  for (const s of paces) {
    const claps = poolWedgeClaps(s);
    let both = 0;
    for (let p = claps[0].peelTime - 12; p < claps[claps.length - 1].peelTime + 2; p += .25) {
      const list = poolWedgeCrossings(s, p);
      assert.ok(list.length <= (s.speed > 6 ? 3 : 2), `${list.length} in at once`);
      if (list.length < 2) continue;
      both++;
      // Far apart along the line, so each one's water is its own; where they cross, the sum of the two.
      for (let j = 1; j < list.length; j++) assert.ok(Math.abs(list[j - 1].x - list[j].x) > 40, `${Math.abs(list[j - 1].x - list[j].x).toFixed(1)} m apart`);
      const t = clock(s, p), c = travellingWaveColumn(list[1].x, t, s), q = sampleTravellingWave(list[1].x, .3, t, {...s, pool: false});
      const one = poolCrossDisplace(c.cross![0], list[1].x, q[2], {y: 0, lean: 0}).y + poolCrossDisplace(c.cross![1], list[1].x, q[2], {y: 0, lean: 0}).y;
      assert.ok(Math.abs(poolCrossDisplaceAll(c.cross!, list[1].x, q[2], {y: 0, lean: 0}).y - one) < 1e-12);
      for (const w of list) if (w.fade >= .6) assert.equal(poolWedgeRamp(w.x, p, s)?.crossing, w.x, 'the ramp at each');
    }
    // (At the riding pace about 9 s apart, so they overlap; the lab's slow peel spaces them 14 s apart, and they don't.)
    if (s.speed >= 5) assert.ok(both > 0, 'they overlap');
  }
});

test('the cross wave runs in at 45° at the waves\' speed, its crossing sliding up the line at the surfer ahead of the curl', () => {
  for (const s of paces) {
    const c = s.waveSpeed / 3.6, clap = clapOf(s);
    let last = Infinity;
    for (const dt of [-6, -4, -2, -1]) {
      const w = poolWedgeCrossing(s, clap.peelTime + dt, 0)!, curl = peelPosition(clap.peelTime + dt, s);
      assert.ok(w.fade > .99 && w.x > curl + 2, `ahead of the curl (${(w.x - curl).toFixed(1)} m)`);
      assert.ok(w.x < last, 'sliding up the line toward the curl'); last = w.x;
    }
    assert.ok(Math.abs(poolWedgeCrossing(s, clap.peelTime, 0)!.x - clap.x) < 1e-6, 'it runs into the curl at the clap');
    const slide = poolWedgeCrossing(s, clap.peelTime - 1, 0)!.x - poolWedgeCrossing(s, clap.peelTime - 2, 0)!.x;
    assert.ok(Math.abs(slide + c * (1 - Math.cos(POOL_WEDGE.angle)) / Math.sin(POOL_WEDGE.angle)) < .01, `slides at ${slide.toFixed(2)} m/s`);
    // A plane wave: its crest a second later is c metres on, the way it runs (up the line and shoreward, 45° to the
    // ridden wave's own way), wherever along it.
    const t = clock(s, clap.peelTime - 3), f0 = travellingWaveColumn(clap.x, t, s).cross![0], f1 = travellingWaveColumn(clap.x, t + 1, s).cross![0];
    const k = Math.sin(POOL_WEDGE.angle), kc = Math.cos(POOL_WEDGE.angle);
    for (const along of [-4, 0, 6]) {
      const x0 = f0.x + kc * along, z0 = f0.z + k * along, x1 = x0 - k * c, z1 = z0 + kc * c;
      assert.ok(Math.abs(-k * (x1 - f1.x) + kc * (z1 - f1.z)) < 1e-6, 'its crest a second on');
    }
    assert.equal(poolWedgeCrossing(s, clap.peelTime - 15, 0), undefined, 'not there earlier');
    assert.equal(poolWedgeCrossing(s, clap.peelTime + 3, 0), undefined, 'gone into the ridden wave after');
  }
});

test('it breaks as a left coming back at the surfer: out along its crest first, then back to the peak as he gets there', () => {
  const s = paces[0], clap = clapOf(s);
  let last = Infinity;
  for (const dt of [-6, -5, -4, -3, -2.5]) { const b = poolCrossBreak(dt); assert.ok(b <= last); last = b; }
  const {start} = POOL_WEDGE.crumble;
  assert.ok(poolCrossBreak(start) >= 2 && poolCrossBreak(start + 1) < poolCrossBreak(start) - 2, 'its break front runs back along it');
  // (From the ridden wave's face, where the cross wave stands full: not out over the flat pool, where its white floated
  // apart from the wave.)
  assert.ok(poolCrossBand(Math.sin(POOL_WEDGE.angle) * poolCrossBreak(start)) > .95, 'it starts breaking by the ridden wave');
  assert.ok(poolCrossBreak(-1.5) <= 0, 'the peak crumbling as he meets it');
  // White on its crumbling top where it is breaking now; none ahead of the front.
  const t = clock(s, clap.peelTime - 3), f = travellingWaveColumn(clap.x, t, s).cross![0], k = f.k, kc = f.kc;
  const at = (sigma: number, xi: number) => poolCrossFoamAt(f, f.x + kc * sigma - k * xi, f.z + k * sigma + kc * xi);
  assert.ok(at(f.broken + .5, 0) > .25, 'white on its crumbling top at the front');
  assert.ok(at(f.broken + 9, 0) < .05, 'blue again a few metres back along it');
  assert.equal(at(f.broken + .5, f.width * .7), 0, 'none painted down its face: that white is the billows\' (pool-wedge-crumble.ts)');
  assert.equal(at(f.broken - 3, 0), 0, 'none on it ahead of the front');
  assert.equal(at(f.broken + 2, -f.width), 0, 'none behind its crest');
  // Unbroken before its break starts.
  const early = travellingWaveColumn(clap.x, clock(s, clap.peelTime + POOL_WEDGE.crumble.start - 1), s).cross![0];
  assert.equal(poolCrossFoamAt(early, early.x + early.kc * early.broken, early.z + early.k * early.broken), 0, 'no white before it breaks');
});

test('the ramp: only on the pool wave, at a crossing, while its cross wave is in', () => {
  const s = paces[0], clap = clapOf(s), w = poolWedgeCrossing(s, clap.peelTime - 1, 0)!;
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
test('off a ramp: the biggest air in the pool, and it lands on the open face beyond', () => {
  for (const s of paces.slice(0, 3)) for (const i of [0, 4]) {
    const clap = clapOf(s, i), t = clap.peelTime - .9, w = poolWedgeCrossing(s, t, i)!;
    const off = airAt(s, w.x, t), plain = airAt(s, peelPosition(t - 6, s) + 6, t - 6);
    assert.equal(plain.m.aerial.phase, 'landing', plain.m.aerial.failure);
    assert.ok(off.top > plain.top * 1.45, `boosted off wedge ${i} (size ${clap.size.toFixed(2)}: ${off.top.toFixed(1)} m against ${plain.top.toFixed(1)} m)`);
    assert.equal(off.m.aerial.phase, 'landing', off.m.aerial.failure);
    assert.ok(off.m.x - off.curl > POOL_WEDGE.landAhead - 6, `comes down ${(off.m.x - off.curl).toFixed(1)} m ahead of the curl`);
  }
});
