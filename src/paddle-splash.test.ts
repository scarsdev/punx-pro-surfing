import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {PADDLE_SPLASH,createPaddleSplash} from './paddle-splash';

const seeded=(seed=7)=>()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
const UP=new T.Vector3(0,1,0),BACK=new T.Vector3(-1,0,0),SIDE=new T.Vector3(0,0,1);

test('a kick throws drops up and back off the water that fall back into it and are gone',()=>{
 const s=createPaddleSplash(seeded()),at=new T.Vector3(2,0,5),P=PADDLE_SPLASH.kick;
 s.throw('kick',at,BACK,SIDE,1,10);s.update(10);
 assert.equal(s.live,P.drops+P.mist);
 const position=s.mesh.geometry.getAttribute('position'),strength=s.mesh.geometry.getAttribute('strength');
 s.update(10.15);let up=0,back=0;
 for(let i=0;i<P.drops;i++){up=Math.max(up,position.getY(i)-at.y);back+=position.getX(i)<at.x?1:0;}
 assert.ok(up>.15,`drops never thrown up: ${up.toFixed(3)}`);assert.ok(back>P.drops*.7,'drops not thrown back off the tail');
 assert.ok(s.mesh.visible);
 s.update(10+P.life[1]*1.4+.01);assert.equal(s.live,0);assert.ok(!s.mesh.visible);
 for(let i=0;i<strength.count;i++)assert.equal(strength.getX(i),0);
});

test('a splash thrown on any frame of the ride clock is there that frame (no float rounding drops it)',()=>{
 const s=createPaddleSplash(seeded()),P=PADDLE_SPLASH.kick;
 for(const t of [1.95,2.15,1/3,37.0333333]){s.reset();s.throw('kick',new T.Vector3(),BACK,SIDE,.5,t);s.update(t);assert.equal(s.live,P.drops+P.mist,`dropped at ${t}`);}
});

test('a stroke splashes smaller than a kick, nothing is thrown at no strength, and a new ride clears the water',()=>{
 const s=createPaddleSplash(seeded());
 s.throw('in',new T.Vector3(),BACK,SIDE,1,0);s.update(0);assert.equal(s.live,PADDLE_SPLASH.in.drops+PADDLE_SPLASH.in.mist);
 assert.ok(PADDLE_SPLASH.in.drops<PADDLE_SPLASH.kick.drops&&PADDLE_SPLASH.out.drops<PADDLE_SPLASH.kick.drops);
 s.throw('kick',new T.Vector3(),BACK,SIDE,0,.1);s.update(.1);assert.equal(s.live,PADDLE_SPLASH.in.drops+PADDLE_SPLASH.in.mist);
 s.update(0);assert.equal(s.live,0,'clock run back');
 // The pool wraps: the oldest go first.
 for(let i=0;i<40;i++)s.throw('kick',new T.Vector3(),BACK,SIDE,1,1);s.update(1);assert.equal(s.live,PADDLE_SPLASH.capacity);
 s.dispose();
});
