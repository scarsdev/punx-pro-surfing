import {test} from 'node:test';
import assert from 'node:assert/strict';
import {windVector,windDrift,TEN_KNOTS,type WindPreset} from './wind';
import {createCrestSpray} from './crest-spray';
import {defaults} from './wave';
test('10 knot presets maintain shore-relative direction under mirroring',()=>{
 for(const hand of [1,-1]){
  assert.deepEqual(windVector('onshore',hand),[0,TEN_KNOTS]);
  assert.deepEqual(windVector('offshore',hand),[0,-TEN_KNOTS]);
  assert.equal(windVector('cross-left',hand)[0]*hand,-TEN_KNOTS);
  assert.equal(windVector('cross-right',hand)[0]*hand,TEN_KNOTS);
 }
 assert.equal(windDrift(0),0);
 assert.ok(windDrift(.1)<windDrift(.5));
 assert.ok(windDrift(1)<1);
});
test('wind moves pooled spray in the selected direction and paused playback repeats',()=>{
 const fx=createCrestSpray();fx.update(20,defaults,900);
 const original=Array.from(fx.mesh.geometry.attributes.position.array);
 for(const preset of ['onshore','offshore','cross-left','cross-right'] as WindPreset[]){
  const wind=windVector(preset);fx.update(20,defaults,900,wind);
  const after=Array.from(fx.mesh.geometry.attributes.position.array);
  const axis=wind[0]===0?2:0,sign=Math.sign(wind[0]||wind[1]);
  let moved=0;
  for(let i=0;i<after.length;i+=3){
   assert.ok((after[i+axis]-original[i+axis])*sign>=-1e-5);
   if(Math.abs(after[i+axis]-original[i+axis])>.01)moved++;
  }
  assert.ok(moved>1000);
  fx.update(20,defaults,900,wind);
  assert.deepEqual(Array.from(fx.mesh.geometry.attributes.position.array),after);
 }
 fx.mesh.geometry.dispose();fx.mesh.material.dispose();
});
