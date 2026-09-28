import test from 'node:test';
import assert from 'node:assert/strict';
import {ridingGesture} from './surf-ride-gestures';
const neutral={lean:0,compression:0,load:0,drive:0,follow:0,side:0};
test('trim hands open away from the waist with room for elbow flex',()=>{
 for(const p of ridingGesture(neutral).hands){
  assert.ok(Math.abs(p[0])>.2&&Math.abs(p[0])<.32,'Relaxed spacing, not a wings-out rest pose');
  assert.ok(Math.hypot(...p)<.465,'Avoid the actual rig reach clamp');
 }
});
test('load drops the inside hand while the outside arm counterbalances',()=>{
 const trim=ridingGesture(neutral).hands;
 for(const side of [-1,1]){
  const load=ridingGesture({...neutral,lean:side*.7,load:1}).hands;
  const drive=ridingGesture({...neutral,lean:side*.7,drive:1}).hands;
  const inside=side<0?0:1;
  assert.ok(load[inside][1]<trim[inside][1]);
  assert.ok(Math.abs(load[0][1]-load[1][1])>.1,'Turn arms must not remain mirrored');
  assert.ok(drive[0][1]+drive[1][1]>load[0][1]+load[1][1]);
 }
});
test('cross-rail reversal is continuous and sampling does not mutate poses',()=>{
 const original=ridingGesture(neutral);
 let previous=ridingGesture({...neutral,lean:-1,side:-1,load:.7,follow:.7}).hands;
 for(let i=1;i<=200;i++){
  const side=-1+i/100;
  const next=ridingGesture({...neutral,lean:side,side,load:.7,follow:.7}).hands;
  for(let h=0;h<2;h++)assert.ok(Math.hypot(...next[h].map((v,j)=>v-previous[h][j]))<.015);
  previous=next;
 }
 assert.deepEqual(ridingGesture(neutral),original);
});
