import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HOLD_GAUGES,gaugeBar,gaugeProgress,gradeHold} from './surf-hold-gauge';

test('every gauged move runs one bar: sloppy, good, perfect, good, sloppy, then Lame',()=>{
 for(const [kind,z] of Object.entries(HOLD_GAUGES)){
  const order=[z.good,z.perfect[0],z.perfect[1],z.late,z.lame,z.max];
  for(let i=1;i<order.length;i++)assert.ok(order[i]>order[i-1],`${kind}: zones in order`);
  assert.equal(gradeHold(z,z.good/2),'sloppy');assert.equal(gradeHold(z,(z.good+z.perfect[0])/2),'good');
  assert.equal(gradeHold(z,(z.perfect[0]+z.perfect[1])/2),'perfect');assert.equal(gradeHold(z,(z.perfect[1]+z.late)/2),'good');
  assert.equal(gradeHold(z,(z.late+z.lame)/2),'sloppy');assert.equal(gradeHold(z,z.lame),'lame');assert.equal(gradeHold(z,z.max*2),'lame');
  const bar=gaugeBar(z);for(let i=1;i<bar.length;i++)assert.ok(bar[i]>bar[i-1]);assert.equal(bar.at(-1),1);
  // Easy to hit: the perfect window is at least a tenth of the bar.
  assert.ok(bar[2]-bar[1]>=.1,`${kind}: a perfect zone you can see (${Math.round((bar[2]-bar[1])*100)}% of the bar)`);
  assert.equal(gaugeProgress(z,-1),0);assert.equal(gaugeProgress(z,z.max*3),1);
 }
});
