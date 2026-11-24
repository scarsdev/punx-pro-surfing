import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandWake,HAND_WAKE} from './surf-hand-wake';
import {ridingDefaults} from './wave';

const s={...ridingDefaults},time=40/(s.waveSpeed/3.6)+29/s.speed+4;

test('the trailing hand lays its own foam line while it is on the water, then it fades away behind it',()=>{
 const w=createHandWake();
 for(let i=0;i<30;i++)w.update({x:-2+i*.15,u:.2},i/60,time+i/60,s);
 assert.ok(w.stations>=10,`stations laid (${w.stations})`);
 assert.ok(w.mesh.geometry.drawRange.count>0,'drawn');
 // Lifted: nothing new is laid, and what was laid is gone once it has had its life.
 const laid=w.stations;w.update(undefined,1,time+1,s);assert.equal(w.stations,laid);
 w.update(undefined,1+HAND_WAKE.life+.1,time+1+HAND_WAKE.life+.1,s);
 assert.equal(w.stations,0);assert.equal(w.mesh.geometry.drawRange.count,0);
});

test('a hand lifted and put back down leaves a break in its wake, not a bridge across',()=>{
 const w=createHandWake();
 for(let i=0;i<10;i++)w.update({x:i*.15,u:.2},i/30,time,s);
 w.update(undefined,10/30,time,s);
 for(let i=11;i<20;i++)w.update({x:i*.15,u:.2},i/30,time,s);
 const strength=w.mesh.geometry.getAttribute('strength');
 // The station where it touched down again (and the one before it) carry no foam.
 let zeros=0;for(let i=0;i<w.stations;i++)if(strength.getX(i*2)===0)zeros++;
 assert.ok(zeros>=3,`breaks at the ends and the touch-down (${zeros})`);
});
