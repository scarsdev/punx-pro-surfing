import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HOLD_GAUGES,HOLD_BULLSEYE_EVENT,bullseyeBand,gaugeBar,gaugeProgress,gradeHold,isBullseye,perfectBand,setPerfectWindowScale} from './surf-hold-gauge';
import {squareArcTiming} from './surf-arc-meter';
import {cutbackTimingAt} from './surf-cutback';
import {FLOW_ZONES} from './surf-flowmeter';
import {AUDIO_EVENTS} from './audio-allocations';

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

// (user, Oct 2026: "if the user times the perfect so it executes on the central bar of the gauge then make a perfect
// celebratory animation across the gauge area and give me a sfx event for that also".)
test('dead centre: the middle of the perfect zone, the same on the bar as in the move\'s own units, with its own sound',()=>{
 for(const [kind,z] of Object.entries(HOLD_GAUGES)){
  const mid=(z.perfect[0]+z.perfect[1])/2,w=z.perfect[1]-z.perfect[0];
  assert.ok(isBullseye(z,mid),`${kind}: the centre`);
  assert.ok(!isBullseye(z,z.perfect[0])&&!isBullseye(z,z.perfect[1]),`${kind}: not the edges of perfect`);
  assert.ok(!isBullseye(z,mid+w*.2)&&isBullseye(z,mid+w*.15),`${kind}: the middle third`);
  const [a,b]=bullseyeBand(gaugeBar(z)),inside=(v:number)=>{const at=gaugeProgress(z,v);return at>=a-1e-9&&at<=b+1e-9;};
  for(const f of [-.3,-.16,0,.16,.3])assert.equal(inside(mid+w*f),isBullseye(z,mid+w*f),`${kind}: bar band matches at ${f}`);
  assert.equal(gradeHold(z,mid+w*.16),'perfect');
 }
 const e=AUDIO_EVENTS.find(a=>a.id===HOLD_BULLSEYE_EVENT);
 assert.ok(e&&e.category==='Ride & effects'&&/Silent until/.test(e.note??''),'a sound slot you can assign');
});

test('the flow meter tightens every gauge\'s PERFECT band about its centre, on the bar and in each move\'s own grading',t=>{
 t.after(()=>setPerfectWindowScale(1));
 const hottest=FLOW_ZONES[FLOW_ZONES.length-1].perfectWindow;
 for(const z of Object.values(HOLD_GAUGES)){
  const [a,b]=z.perfect,mid=(a+b)/2,edge=a+(b-a)*.04;
  setPerfectWindowScale(1);assert.deepEqual(perfectBand(z),z.perfect);assert.equal(gradeHold(z,edge),'perfect');
  setPerfectWindowScale(hottest);
  const [p0,p1]=perfectBand(z);assert.ok(Math.abs((p0+p1)/2-mid)<1e-9);assert.ok(Math.abs((p1-p0)-(b-a)*hottest)<1e-9);
  assert.equal(gradeHold(z,mid),'perfect');assert.equal(gradeHold(z,edge),'good','the edge of the old band is only good when hot');
  const bar=gaugeBar(z);assert.ok(Math.abs(bar[1]-gaugeProgress(z,p0))<1e-9&&Math.abs(bar[2]-gaugeProgress(z,p1))<1e-9);
  assert.ok(isBullseye(z,mid));
 }
 const carve=HOLD_GAUGES.carve.perfect,cut=HOLD_GAUGES.cutback.perfect;
 setPerfectWindowScale(1);assert.equal(squareArcTiming(carve[0]+.5),'perfect');assert.equal(cutbackTimingAt(cut[0]+.5),'perfect');
 setPerfectWindowScale(hottest);assert.equal(squareArcTiming(carve[0]+.5),'good');assert.equal(cutbackTimingAt(cut[0]+.5),'good');
});
