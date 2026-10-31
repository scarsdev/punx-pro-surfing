import test from 'node:test';
import assert from 'node:assert/strict';
import {CAS_SHARPEN,casAmount} from './cas-sharpen';

test('the upscale sharpening leaves a frame at the screen\'s own density alone and grows with the upscale',()=>{
 assert.equal(casAmount(1),0,'nothing to give back at native density');
 assert.ok(casAmount(2/1.5)>0&&casAmount(2/1.5)<casAmount(2/.75),'HIGH on a 2x screen gets less than LOW');
 assert.equal(casAmount(CAS_SHARPEN.full),CAS_SHARPEN.max);
 assert.equal(casAmount(8),CAS_SHARPEN.max,'capped');
 assert.equal(casAmount(2,{...CAS_SHARPEN,enabled:false}),0,'?sharpen=0');
});
