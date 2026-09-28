import test from 'node:test';
import assert from 'node:assert/strict';
import {placeBalanceHud,placeSurfArcHud,SURF_ARC_HUD_HEIGHT,SURF_ARC_HUD_WIDTH} from './surf-arc-hud-layout';

const viewport={viewportWidth:1280,viewportHeight:720};
test('arc meter chooses a side beside the projected rider and stays above the board',()=>{
 const left=placeSurfArcHud({x:400,y:420,visible:true,...viewport});
 assert.equal(left.visible,true);assert.equal(left.left,418);assert.equal(left.top,420-SURF_ARC_HUD_HEIGHT-24);
 const right=placeSurfArcHud({x:1100,y:420,visible:true,...viewport});
 assert.equal(right.visible,true);assert.equal(right.left,1100-SURF_ARC_HUD_WIDTH-18);assert.equal(right.top,left.top);
});

test('near-edge riders clamp the card into the safe viewport without an edge arrow',()=>{
 const topLeft=placeSurfArcHud({x:3,y:3,visible:true,...viewport});
 // The card stays beside the rider when there is room, then clamps only its
 // overflowing edge into the safe margin.
 assert.deepEqual(topLeft,{visible:true,left:21,top:12});
 const phone=placeSurfArcHud({x:310,y:700,visible:true,viewportWidth:320,viewportHeight:740});
 assert.equal(phone.visible,true);assert.ok(phone.left>=12&&phone.left<=320-SURF_ARC_HUD_WIDTH-12);assert.ok(phone.top<=740-SURF_ARC_HUD_HEIGHT-12);
});

test('behind-camera and offscreen projections hide instead of clamping to clutter',()=>{
 for(const anchor of [
  {x:-1,y:300,visible:true,...viewport},
  {x:1281,y:300,visible:true,...viewport},
  {x:600,y:721,visible:true,...viewport},
  {x:600,y:300,visible:false,...viewport},
  {x:NaN,y:300,visible:true,...viewport},
 ])assert.equal(placeSurfArcHud(anchor).visible,false);
});


test('balance gauge follows beneath the board along its screen-space normal',()=>{
 for(const angle of [-.55,0,.55]){
  const anchor={x:640,y:360,visible:true,...viewport,boardAngle:angle};
  const p=placeBalanceHud(anchor);
  const dx=p.left+140-anchor.x,dy=p.top-anchor.y;
  assert.ok(Math.abs(dx*Math.cos(angle)+dy*Math.sin(angle))<1e-8,'centred beneath the board rather than drifting along it');
  assert.ok(Math.abs(-dx*Math.sin(angle)+dy*Math.cos(angle)-48)<1e-8,'fixed gap below the rail');
  assert.equal(p.angle,angle);
 }
});
