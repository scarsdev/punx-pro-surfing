import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lipFall } from './wave';

test('lip descent accelerates before smoothly settling at contact',()=>{
 assert.equal(lipFall(-1),0);
 assert.equal(lipFall(2),1);
 let previous=0;
 for(let i=0;i<=1000;i++){
  const value=lipFall(i/1000);
  assert.ok(value>=previous && value<=1);
  previous=value;
 }
 assert.ok(lipFall(.8)-lipFall(.7)>lipFall(.3)-lipFall(.2));
 const e=1e-5;
 const left=(lipFall(.92)-lipFall(.92-e))/e;
 const right=(lipFall(.92+e)-lipFall(.92))/e;
 assert.ok(Math.abs(left-right)<.002);
 assert.ok((lipFall(1)-lipFall(1-e))/e<.002);
});
