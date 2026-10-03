import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlowout,stepBlowout,blowoutEnvelope,BLOWOUT} from './surf-blowout';

test('blowouts only come in long barrels, at random, then cool down',()=>{
 const b=createBlowout(3);
 for(let i=0;i<120*10;i++)assert.equal(stepBlowout(b,1/120,true,1.5),false,'not before two seconds of cover');
 for(let i=0;i<120*10;i++)assert.equal(stepBlowout(b,1/120,false,9),false,'never outside the tube');
 let started=-1;for(let i=0;i<120*20&&started<0;i++)if(stepBlowout(b,1/120,true,3))started=i/120;
 assert.ok(started>=0,'a long barrel eventually blows out');
 let peak=0;for(let i=0;i<120*(BLOWOUT.duration+BLOWOUT.warning)+2;i++){peak=Math.max(peak,blowoutEnvelope(b));stepBlowout(b,1/120,true,6);}
 assert.ok(peak>.75,'a strong blast');
assert.equal(b.active,false);assert.ok(b.cooldown>0);
 assert.equal(stepBlowout(b,1/120,true,8),false,'no instant repeat');
 const a=createBlowout(9),c=createBlowout(9);for(let i=0;i<2400;i++)assert.equal(stepBlowout(a,1/120,true,3),stepBlowout(c,1/120,true,3),'deterministic per seed');
});
import {blowoutWarning} from './surf-blowout';
import {AUDIO_EVENTS} from './audio-allocations';
test('a blowout warns first (no push, alert SFX), then blasts',()=>{
 const b=createBlowout(5);let i=0;while(!stepBlowout(b,1/120,true,3)&&i++<120*30);
 assert.ok(blowoutWarning(b),'starts in the warning wind-up');assert.equal(blowoutEnvelope(b),0,'no push while it warns');
 for(let k=0;k<120*(BLOWOUT.warning+.15);k++)stepBlowout(b,1/120,true,4);
 assert.equal(blowoutWarning(b),false);assert.ok(blowoutEnvelope(b)>.3,'then the blast');
 assert.ok(AUDIO_EVENTS.some(e=>e.id==='sfx:barrel-blowout'&&/warning/i.test(e.name)),'assignable on the audio page');
});
