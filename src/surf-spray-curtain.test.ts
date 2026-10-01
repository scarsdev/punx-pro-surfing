import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createSprayCurtain} from './surf-spray-curtain';

const emit=(x:number,load:number)=>({point:new Vector3(x,0,0),tangent:new Vector3(1,0,0),normal:new Vector3(0,1,0),side:1,speed:12,load});
test('a loaded carve throws one connected curtain that rises, then falls and clears',()=>{
 const c=createSprayCurtain();
 for(let f=0;f<40;f++)c.update(1/60,emit(f*.2,.9));
 assert(c.triangles>300,'a joined sheet, not separate pieces');assert.equal(c.mesh.visible,true);
 const p=c.mesh.geometry.attributes.position;let top=0;for(let i=0;i<p.count;i++)top=Math.max(top,p.getY(i));
 assert(top>1,'thrown up into a visible curtain');
 for(let f=0;f<150;f++)c.update(1/60,undefined);
 assert.equal(c.mesh.visible,false,'falls and clears');
});
test('trim throws no curtain; a break in the carve starts a new sheet',()=>{
 const c=createSprayCurtain();for(let f=0;f<30;f++)c.update(1/60,emit(f*.2,.05));assert.equal(c.triangles,0);
 for(let f=0;f<10;f++)c.update(1/60,emit(f*.2,.9));const a=c.triangles;
 c.update(1/60,undefined);for(let f=0;f<10;f++)c.update(1/60,emit(10+f*.2,.9));
 assert(c.triangles<a*2.2,'not bridged across the gap');
});
