import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createCarveSpray} from './surf-carve-spray';

const emit=(x:number,load:number)=>({point:new Vector3(x,0,0),tangent:new Vector3(1,0,0),normal:new Vector3(0,1,0),side:1,speed:12,load});
test('a loaded carve streams spray continuously along its path, no gaps between frames',()=>{
 const spray=createCarveSpray();
 for(let f=0;f<30;f++)spray.update(1/60,emit(f*.2,.8));
 assert(spray.live>500,String(spray.live));
 const p=spray.mesh.geometry.attributes.position,s=spray.mesh.geometry.attributes.strength;
 const xs:number[]=[];for(let i=0;i<p.count;i++)if(s.getX(i)>0)xs.push(p.getX(i)-p.getZ(i)*0);xs.sort((a,b)=>a-b);
 let gap=0;for(let i=1;i<xs.length;i++)gap=Math.max(gap,xs[i]-xs[i-1]);
 assert(gap<.35,`largest gap along the path ${gap.toFixed(2)} m`);
});
test('light steering throws little, a hard carve throws much more; stopping lets it fall and clear',()=>{
 const a=createCarveSpray(),b=createCarveSpray();
 for(let f=0;f<20;f++){a.update(1/60,emit(f*.2,.15));b.update(1/60,emit(f*.2,1));}
 assert(b.live>a.live*3);
 for(let f=0;f<240;f++)b.update(1/60,undefined);
 assert.equal(b.live,0);assert.equal(b.mesh.visible,false);
 b.update(0,emit(0,1));assert.equal(b.live,0,'paused: nothing moves or spawns');
});
