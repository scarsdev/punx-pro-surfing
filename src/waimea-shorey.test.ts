import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,closeoutStartX,breakPosition,setBreakLandEnd} from './break-profile';
import {SHOREY,newShorey,shoreyStartX,shoreyVerdict,stepShorey} from './waimea-shorey';

test('Waimea\'s shorey is judged as the shorebreak closes out: out of its barrel in time, the bonus', () => {
  const p = createBreakProfile('waimea', 1);
  setBreakLandEnd(p, .755);
  const start = shoreyStartX(p), shut = closeoutStartX(p);
  assert.ok(start > breakPosition(p, .4) && start < shut, 'the shorebreak barrel begins after the foam, before the closeout');
  assert.ok(shut < breakPosition(p, .755), 'it closes out before the sand');
  assert.equal(shoreyVerdict(p, shut - 1, true, false), 'riding', 'nothing until it closes out');
  assert.equal(shoreyVerdict(p, shut + .5, true, false), 'made-it', 'barrelled, then out before it shut: the shorey');
  assert.equal(shoreyVerdict(p, shut + .5, true, true), 'swallowed', 'still inside: swallowed');
  assert.equal(shoreyVerdict(p, shut + .5, false, false), 'closed-out', 'never pulled in: an ordinary closeout');
  assert.ok(SHOREY.bonus >= 20000, 'a huge bonus');
  const s = newShorey(); stepShorey(s, p, start - 30, true); assert.ok(!s.tubed, 'a barrel before the shorebreak does not count');
  stepShorey(s, p, start + 5, true); assert.ok(s.tubed);
  setBreakLandEnd(p, undefined);
});

test('the shorey is Waimea\'s only', () => {
  const p = createBreakProfile('pipeline', 1);
  assert.equal(shoreyStartX(p), Infinity);
  assert.equal(shoreyVerdict(p, 1e6, true, false), 'riding');
});
