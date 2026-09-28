import test from 'node:test';
import assert from 'node:assert/strict';
import {SQUARE_ARC_GOOD_WINDOW,SQUARE_ARC_METER_MAX_DEG,SQUARE_ARC_PERFECT_WINDOW,SQUARE_ARC_TARGET_DEG,squareArcMeterState,squareArcMultiplier,squareArcTiming} from './surf-arc-meter';

test('Square arc timing is centred on a physical 90 degree release',()=>{
 assert.equal(squareArcTiming(SQUARE_ARC_TARGET_DEG),'perfect');
 assert.equal(squareArcTiming(SQUARE_ARC_PERFECT_WINDOW[0]),'perfect');
 assert.equal(squareArcTiming(SQUARE_ARC_PERFECT_WINDOW[1]),'perfect');
 assert.equal(squareArcTiming(SQUARE_ARC_GOOD_WINDOW[0]),'good');
 assert.equal(squareArcTiming(SQUARE_ARC_GOOD_WINDOW[1]),'good');
 assert.equal(squareArcTiming(25),'sloppy');
 assert.equal(squareArcTiming(24.99),null);
 assert.equal(squareArcTiming(140),'sloppy');
});

test('Square arc meter reports live travel and bounded overrun',()=>{
 const held=squareArcMeterState(Math.PI/2,true);
 assert.equal(Math.round(held.degrees),90);
 assert.equal(held.timing,'perfect');
 assert.equal(held.targetProgress,SQUARE_ARC_TARGET_DEG/SQUARE_ARC_METER_MAX_DEG);
 assert.equal(held.progress,90/SQUARE_ARC_METER_MAX_DEG);
 const over=squareArcMeterState(Math.PI,true);
 assert.equal(over.progress,1);
 assert.equal(over.timing,'sloppy');
 assert.equal(squareArcMeterState(Math.PI/2,false).timing,null);
});

test('Square release grades have bounded point multipliers',()=>{
 assert.equal(squareArcMultiplier('perfect'),1.35);
 assert.equal(squareArcMultiplier('good'),1.15);
 assert.equal(squareArcMultiplier('sloppy'),.85);
 assert.equal(squareArcMultiplier(undefined),1);
});
