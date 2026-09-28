import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadSurferAsset} from './surfer-asset-load';
const failure=(status:number)=>Object.assign(new Error('Asset request failed'),{response:{status}});
test('body and animation requests recover independently from tunnel 502s',async()=>{
 const tries=[0,0],delays:number[]=[];
 const result=await Promise.all(tries.map((_,i)=>loadSurferAsset(async()=>{if(tries[i]++<i+1)throw failure(502);return i===0?'body':'animations';},undefined,async ms=>{delays.push(ms);}))); 
 assert.deepEqual(result,['body','animations']);assert.deepEqual(tries,[2,3]);assert.deepEqual(delays.sort((a,b)=>a-b),[500,500,1500]);
});
test('permanent missing assets fail immediately and repeated network errors stop after four attempts',async()=>{
 let attempts=0;await assert.rejects(loadSurferAsset(async()=>{attempts++;throw failure(404);},undefined,async()=>{}));assert.equal(attempts,1);
 attempts=0;await assert.rejects(loadSurferAsset(async()=>{attempts++;throw failure(502);},undefined,async()=>{}));assert.equal(attempts,4);
});
test('disposing the scene during retry backoff prevents another asset request',async()=>{
 let disposed=false,attempts=0;
 await assert.rejects(loadSurferAsset(async()=>{attempts++;throw failure(502);},()=>disposed,async()=>{disposed=true;}));assert.equal(attempts,1);
});
