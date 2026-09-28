import assert from 'node:assert/strict';
import test from 'node:test';
import {SNAPPER_CYCLE_SECONDS,snapperBakedPeople,snapperCyclePhase,snapperDepthAt,snapperSafeWashMask,snapperWaterMask} from './snapper-stage-math';

test('Snapper motion clock wraps without drifting',()=>{
 assert.equal(snapperCyclePhase(0),0);assert.equal(snapperCyclePhase(SNAPPER_CYCLE_SECONDS),0);assert.equal(snapperCyclePhase(-1),snapperCyclePhase(SNAPPER_CYCLE_SECONDS-1));
});
test('water mask preserves baked paddlers and foreground while leaving ocean animated',()=>{
 assert(snapperBakedPeople(.486,.612)>.8);assert.equal(snapperWaterMask(.486,.612),0);assert(snapperBakedPeople(.505,.855)>.8);assert.equal(snapperWaterMask(.505,.855),0);assert(snapperWaterMask(.45,.25)>.2);
});
test('depth mesh keeps foreground closer than offshore water',()=>{
 assert(snapperDepthAt(.45,.78)>snapperDepthAt(.45,.20));
});
test('left-bottom wash mask keeps the measured empty water channel available',()=>{
 assert(snapperSafeWashMask(.07,.82)>.8);
 assert.equal(snapperSafeWashMask(.20,.82),0);
});
