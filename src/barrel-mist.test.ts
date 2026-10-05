import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector2,Vector3} from 'three';
import {createBarrelMist,mistEdgeFade,spitSpeed,MIST_AHEAD,MIST_BEHIND} from './barrel-mist';

function rng(seed:number){return ()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};}

test('deeper in the barrel the spit blows harder; the volume fades at its ends',()=>{
 assert.ok(spitSpeed(1)>spitSpeed(.5)&&spitSpeed(.5)>spitSpeed(0)&&spitSpeed(0)>0);
 assert.equal(mistEdgeFade(-MIST_BEHIND),0);assert.equal(mistEdgeFade(MIST_AHEAD),0);assert.equal(mistEdgeFade(4),1);
});

test('mist streams past the rider toward the mouth and stays in the tube around the camera',()=>{
 const mist=createBarrelMist({random:rng(5),drops:300,puffs:40}),cam=new PerspectiveCamera(70,16/9,.05,500);
 const axis=new Vector3(1,0,0),centre=new Vector3(0,2,0),viewport=new Vector2(1280,720),carry=new Vector3(0,0,4.6);
 const pos=mist.points.geometry.getAttribute('position'),rel=mist.points.geometry.getAttribute('aVel');
 for(let i=0;i<180;i++){
  // The rider (and lens) run down the tube at 9 m/s while the wave carries everything shoreward.
  cam.position.set(i/60*9,1.6,i/60*4.6);centre.set(cam.position.x,2.2,cam.position.z);cam.updateMatrixWorld();
  mist.update(1/60,cam,{intensity:1,axis,centre,radius:2.5,depth:.8,carry,viewport});
 }
 assert.ok(mist.points.visible);
 let along=0;
 for(let i=0;i<pos.count;i++){
  along+=rel.getX(i);
  const dx=pos.getX(i)-cam.position.x,dy=pos.getY(i)-centre.y,dz=pos.getZ(i)-centre.z;
  assert.ok(dx>-MIST_BEHIND-1&&dx<MIST_AHEAD+1,`particle ${i} stays near the camera (${dx})`);
  assert.ok(Math.hypot(dy,dz)<2.5*1.25,`particle ${i} stays inside the tube`);
 }
 assert.ok(along/pos.count>2,'on average it overtakes the lens, out toward the exit');
});

test('outside the barrel the mist fades away and stops drawing',()=>{
 const mist=createBarrelMist({random:rng(2),drops:50,puffs:5}),cam=new PerspectiveCamera(),input={axis:new Vector3(1,0,0),centre:new Vector3(),radius:2,depth:.5,carry:new Vector3(),viewport:new Vector2(800,600)};
 for(let i=0;i<30;i++)mist.update(1/60,cam,{...input,intensity:1});
 for(let i=0;i<240;i++)mist.update(1/60,cam,{...input,intensity:0});
 assert.equal(mist.points.visible,false);
});
