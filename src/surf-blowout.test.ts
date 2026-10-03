import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlowout,stepBlowout,blowoutEnvelope,BLOWOUT} from './surf-blowout';

test('blowouts only come in long barrels, at random, then cool down',()=>{
 const b=createBlowout(3);
 for(let i=0;i<120*10;i++)assert.equal(stepBlowout(b,1/120,true,1.5),false,'not before two seconds of cover');
 for(let i=0;i<120*10;i++)assert.equal(stepBlowout(b,1/120,false,9),false,'never outside the tube');
 let started=-1;for(let i=0;i<120*20&&started<0;i++)if(stepBlowout(b,1/120,true,3))started=i/120;
 assert.ok(started>=0,'a long barrel eventually blows out');
 let peak=0;for(let i=0;i<120*BLOWOUT.duration+2;i++){peak=Math.max(peak,blowoutEnvelope(b));stepBlowout(b,1/120,true,6);}
 assert.ok(peak>.75,'a strong blast');assert.equal(b.active,false);assert.ok(b.cooldown>0);
 assert.equal(stepBlowout(b,1/120,true,8),false,'no instant repeat');
 const a=createBlowout(9),c=createBlowout(9);for(let i=0;i<2400;i++)assert.equal(stepBlowout(a,1/120,true,3),stepBlowout(c,1/120,true,3),'deterministic per seed');
});
