import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ridingDefaults,defaults,breakDistance,localWaveSettings,peelPosition,sampleTravellingWave,waveLineSections,waveLifecycle,type WaveSettings} from './wave';
import {WAVE_POOL_SECTIONS,wavePoolClaps,wavePoolCrestX,wavePoolMetres} from './wave-pool-sections';
import {createWavePoolStage,WAVE_POOL_DIMENSIONS} from './wave-pool-stage';
import {LINE_SECTIONS,shoalExtent} from './line-sections';
import {createBreakProfile} from './break-profile';
import {startDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial} from './surf-aerial';

// The wave pool's air section (the user, Nov 7 2026: PerfectSwell's Riyue Bay pool): a fixed peak down the pool that
// stands up ahead of the curl, throws back at it and claps, on every wave.
const paces:WaveSettings[]=[{...ridingDefaults,pool:true},{...ridingDefaults,pool:true,height:6},{...ridingDefaults,pool:true,speed:9,waveSpeed:36,height:6},{...defaults,pool:true}];

test('the pool wave breaks on its air section every wave; the lab wave and the breaks do not', () => {
  for (const s of paces) {
    const list = waveLineSections(s);
    assert.equal(list.length, WAVE_POOL_SECTIONS.list.length);
    assert.equal(list[0].kind, 'clap');
    const ahead = list[0].peakLead / s.speed;
    assert.ok(ahead > 1.5 && ahead < 4, `it pitches well ahead of the curl (${ahead.toFixed(2)} s)`);
  }
  assert.equal(waveLineSections({...ridingDefaults}).length, 0, 'the lab wave without the pool has none');
  const profile = createBreakProfile('jbay');
  assert.ok(waveLineSections({...ridingDefaults, profile, pool: true}).every(o => o.kind !== 'clap'), 'a break keeps its own shoals');
  // Off the pool the lab wave is exactly as it was.
  const lab = {...ridingDefaults};
  for (const x of [20, 100, 160]) assert.equal(breakDistance(x, 18, lab), peelPosition(18, lab) - x);
});

test('it stands where the pool says, the same metres down the pool at every pace', () => {
  for (const s of paces) {
    const swell = s.waveSpeed / 3.6, at = WAVE_POOL_SECTIONS.list[0].at;
    assert.ok(Math.abs(wavePoolMetres(wavePoolCrestX(at, s.speed, swell), s.speed, swell) - at) < 1e-9);
    // The stage lays the pool along the pocket's track: when the curl reaches the section, the pocket is `at` m down it.
    const stage = createWavePoolStage(new THREE.Scene());
    stage.update(s, -1); stage.root.updateMatrixWorld(true);
    const sec = waveLineSections(s)[0], start = 40 / swell + 29 / s.speed, t = (sec.peak - 4) / s.speed + start;
    // (On the pool's own wave, as the stage lays it out: the section's stack would move the face point it measures.)
    const p = new THREE.Vector3(...sampleTravellingWave(sec.peak, .2, t, {...s, pool: false})); p.x *= -1;
    const local = stage.root.worldToLocal(p), metres = local.x + WAVE_POOL_DIMENSIONS.length / 2;
    // (Within a few metres: the stage anchors the pool on the face as the wave builds, LEAD s before the peel, when its
    // shape still differs a little from the steady wave the section's position is worked out on.)
    assert.ok(Math.abs(metres - at) < 10, `${metres.toFixed(1)} m down the pool`);
    stage.dispose();
  }
});

test('the section pitches ahead of the curl and its arm claps into the curl a couple of seconds later', () => {
  for (const s of paces) {
    const sec = waveLineSections(s)[0], [clap] = wavePoolClaps(s.speed, s.waveSpeed / 3.6), [a] = shoalExtent(sec.shoal);
    const wait = clap.peelTime - sec.onset;
    assert.ok(wait > .8 && wait < 3.5, `claps ${wait.toFixed(2)} s after it pitches`);
    assert.ok(clap.x >= a - .01 && clap.x < sec.peak, 'between the curl and its peak');
    // Before the clap the face between them is still unbroken; after it, all broken.
    const between = (clap.x + sec.peak) / 2;
    assert.ok(breakDistance(sec.peak, sec.onset + .3, s) > 0, 'its peak is breaking');
    assert.ok(breakDistance(clap.x - .5, clap.peelTime - .5, s) < 0 || breakDistance(between, clap.peelTime - .5, s) < 0, 'a gap still open');
    assert.ok(breakDistance(clap.x, clap.peelTime + .05, s) >= -.1, 'closed at the clap');
  }
});

test('its peak stacks taller and blends into the wave like water, no corners (break-pacing.ts NATURAL)', () => {
  for (const s of paces) {
    const sec = waveLineSections(s)[0];
    let base = Infinity, top = 0, steepest = 0, prev = NaN;
    for (let x = sec.peak - 80; x <= sec.peak + 80; x += 1) {
      const h = localWaveSettings(s, x).height;
      base = Math.min(base, h); top = Math.max(top, h);
      if (Number.isFinite(prev)) steepest = Math.max(steepest, Math.abs(h - prev));
      prev = h;
    }
    assert.ok(top > base * 1.3, `it stands up taller (${base.toFixed(2)} to ${top.toFixed(2)} m)`);
    assert.ok(steepest <= .16, `its crest climbs ${steepest.toFixed(3)} m a metre`);
    assert.equal(localWaveSettings(s, sec.peak - 120).height, s.height, 'and is the pool\'s own wave away from it');
  }
});

// The air: up the face at the clap, the section boosts the launch, carries it on over its whitewater, and it comes down
// on the open face past the curl's throw (line-sections.ts `landAhead`), not ruled a miss for flying longer.
const DT = 1 / 120;
function airAt(s: WaveSettings, x: number, peelTime: number) {
  const time = peelTime + 40 / (s.waveSpeed / 3.6) + 29 / s.speed;
  const m = startDynamicRide(time, s); m.x = x; m.u = .24; m.heading = m.course = Math.atan2(12, 4); m.speed = Math.hypot(12, 4); m.velocityAlong = 4; m.velocityAcross = 12;
  m.aerial.charge = .4; m.aerial.wasHeld = true; m.aerial.carry.enabled = true;
  assert.ok(tryAerialLaunch(m, false, DT, time, s), 'launches');
  let top = 0;
  for (let i = 0; i < 6 / DT && (m.aerial.phase === 'launch' || m.aerial.phase === 'flight'); i++) { stepAerial(m, 0, DT, time + m.age, s); top = Math.max(top, m.aerial.height); }
  return {m, top, curl: peelPosition(waveLifecycle(time + m.age, s).peelTime, s)};
}
test('off the clap: the biggest air in the pool, and it lands on the open face beyond', () => {
  for (const s of paces.slice(0, 3)) {
    const sec = waveLineSections(s)[0], [clap] = wavePoolClaps(s.speed, s.waveSpeed / 3.6);
    const curlAt = (pt: number) => peelPosition(pt, s);
    const off = airAt(s, curlAt(clap.peelTime - .3) + 1.5, clap.peelTime - .3);
    // The same launch away from it, earlier down the pool on the open wall.
    const plain = airAt(s, curlAt(sec.onset - 8) + 1.5, sec.onset - 8);
    assert.equal(plain.m.aerial.phase, 'landing', plain.m.aerial.failure);
    assert.ok(off.top > plain.top * 1.5, `boosted (${off.top.toFixed(1)} m against ${plain.top.toFixed(1)} m)`);
    assert.equal(off.m.aerial.phase, 'landing', off.m.aerial.failure);
    assert.ok(off.m.x - off.curl > LINE_SECTIONS.kinds.clap.landAhead! - 6, `comes down ${(off.m.x - off.curl).toFixed(1)} m ahead of the curl`);
  }
});
