import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,BREAK_ORIGIN,POINT_END,upThePoint} from './break-profile';

test('Snapper\'s wave gives way to the sea up the point, behind the rocks; other breaks run their full length',()=>{
 for(const id of BREAK_IDS)if(POINT_END[id]===undefined)for(const x of [-700,-100,0,BREAK_ORIGIN,700])assert.equal(upThePoint(id,x),1,`${id} ${x}`);
 assert.equal(upThePoint(undefined,-500),1);
 // Whole from the rocks behind the takeoff on down the line; gone 100 m up the point, before Point Danger's
 // far side; easing between.
 for(const x of [BREAK_ORIGIN-40,BREAK_ORIGIN,300,900])assert.equal(upThePoint('snapper',x),1,String(x));
 for(const x of [BREAK_ORIGIN-100,-300,-700])assert.equal(upThePoint('snapper',x),0,String(x));
 let last=0;for(let x=BREAK_ORIGIN-110;x<=BREAK_ORIGIN-30;x+=2){const w=upThePoint('snapper',x);assert(w>=last&&w<=1,String(x));last=w;}
});
