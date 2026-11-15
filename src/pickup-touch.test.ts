import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {PICKUP_TOUCH,segmentDistance,standingBody,touchesPiece} from './pickup-touch';

test('a pickup touches the rider where its ball reaches his body\'s box or his board, not a couple of metres off',()=>{
 const board=new Vector3(0,0,0),tail=new Vector3(-.9,0,0),nose=new Vector3(.9,0,0),body=standingBody(board,new Box3()),r=.78;
 const at=(x:number,y:number,z:number,b:Box3|undefined=body)=>touchesPiece(new Vector3(x,y,z),r,b,tail,nose);
 // Beside him at his chest: just inside his side touches, 20 cm out doesn't.
 const side=PICKUP_TOUCH.stand.half+r;
 assert.ok(at(0,1.2,side-.05),'brushing his side');assert.ok(!at(0,1.2,side+.2),'20 cm off his side');
 // Over his head.
 const head=PICKUP_TOUCH.stand.height+r;
 assert.ok(at(0,head-.05,0),'just over his head');assert.ok(!at(0,head+.2,0),'20 cm over it');
 // Low off his nose: the board reaches it.
 const off=.9+r+PICKUP_TOUCH.boardHalfWidth;
 assert.ok(at(off-.05,0,0,undefined),'his board\'s nose');assert.ok(!at(off+.2,0,0,undefined),'20 cm off the nose');
 // Right next to him the way the user missed them: a couple of metres off is no touch.
 assert.ok(!at(0,1,2.5));assert.ok(!at(2.6,1.2,0));
});

test('the distance to a board, tail to nose',()=>{
 const tail=new Vector3(-.9,0,0),nose=new Vector3(.9,0,0);
 assert.equal(segmentDistance(new Vector3(0,3,0),tail,nose),3,'off its middle');
 assert.ok(Math.abs(segmentDistance(new Vector3(5,0,0),tail,nose)-4.1)<1e-9,'past its nose');
 assert.ok(Math.abs(segmentDistance(new Vector3(1,1,0),tail,tail)-Math.hypot(1.9,1))<1e-9,'a board with no length');
 const box=standingBody(new Vector3(2,1,3),new Box3());
 assert.deepEqual([box.min.toArray(),box.max.toArray()],[[2-PICKUP_TOUCH.stand.half,1,3-PICKUP_TOUCH.stand.half],[2+PICKUP_TOUCH.stand.half,1+PICKUP_TOUCH.stand.height,3+PICKUP_TOUCH.stand.half]]);
});
