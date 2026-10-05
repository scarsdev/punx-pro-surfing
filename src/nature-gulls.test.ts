import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createNatureGulls,gullFlyoverGap,gullWingPose} from './nature-gulls';

function rng(seed:number){return ()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};}
function camera(pitch:number){
 const c=new PerspectiveCamera(56,16/9,.1,2000);c.position.set(0,4,0);c.lookAt(new Vector3(0,4+Math.tan(pitch)*20,-20));
 c.updateMatrixWorld();c.updateProjectionMatrix();return c;
}

test('flyovers are occasional: long quiet stretches between them',()=>{
 const random=rng(7);const gaps=Array.from({length:300},()=>gullFlyoverGap(random));
 assert.ok(Math.min(...gaps)>=12);assert.ok(Math.max(...gaps)<=90);
});

test('wings beat in bursts and hold a gull\'s shallow M when gliding',()=>{
 const strokes=Array.from({length:64},(_,i)=>gullWingPose(i/64*Math.PI*2,1,0)[0]);
 assert.ok(Math.max(...strokes)-Math.min(...strokes)>.8,'a full wingbeat');
 const [shoulder,wrist]=gullWingPose(0,0,0);
 assert.ok(shoulder>0&&wrist<0,'glide: inner wing raised, hand drooping');
});

for(const [name,pitch] of [['the surfer\'s eyes',-.1],['a chase camera looking down',-.45]] as const)test(`a flyover crosses the view from ${name}`,()=>{
 for(let seed=1;seed<=12;seed++){
  const gulls=createNatureGulls({random:rng(seed)}),cam=camera(pitch);gulls.enabled=true;gulls.flyover(cam);
  let seen=false;const p=new Vector3();
  for(let t=0;t<12&&!seen;t+=1/30){
   gulls.update(1/30,cam);
   gulls.root.traverse(o=>{if(o.name==='Gull'&&o.visible){p.copy(o.position).project(cam);if(Math.abs(p.x)<.95&&Math.abs(p.y)<.95&&p.z<1)seen=true;}});
  }
  assert.ok(seen,`seed ${seed}: the gull was never on screen`);
  gulls.dispose();
 }
});

test('gulls call at most once each per pass and leave; nothing flies while disabled',()=>{
 const gulls=createNatureGulls({random:rng(3)}),cam=camera(-.1);gulls.enabled=true;gulls.flyover(cam);
 // (13 s: the pass is over, and the next automatic flyover is still at least 14 s away.)
 let calls=0;for(let t=0;t<13;t+=1/30){gulls.update(1/30,cam);calls+=gulls.calls.length;}
 assert.ok(calls<=3);assert.equal(gulls.status.active,0,'the flock has flown on');
 gulls.enabled=false;for(let t=0;t<200;t+=1/10)gulls.update(1/10,cam);
 assert.equal(gulls.status.active,0);assert.equal(gulls.root.visible,false);
});
