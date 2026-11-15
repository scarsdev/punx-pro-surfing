import {test} from 'node:test';
import assert from 'node:assert/strict';
import {labelBox,labelSpot,type Box} from './free-surf-world-map';

const overlaps=(a:Box,b:Box)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;

test('a crowded name moves beside its dot instead of vanishing: Snapper, Duranbah and Angourie (user, Oct 2026)',()=>{
 const bounds={w:800,h:400},snapper={x:400,y:200},duranbah={x:404,y:217},angourie={x:396,y:240};
 const taken:Box[]=[];
 for(const [p,name] of [[snapper,'SNAPPER ROCKS'],[duranbah,'DURANBAH'],[angourie,'ANGOURIE POINT']] as const){
  const others=[snapper,duranbah,angourie].filter(q=>q!==p).map(q=>({l:q.x-8,t:q.y-8,r:q.x+8,b:q.y+8}));
  const spot=labelSpot(p,name.length*10+12,[...taken,...others],bounds);
  assert.ok(spot,`${name} has a place`);
  for(const q of [...taken,...others])assert.ok(!overlaps(spot!.box,q),`${name} clear of the rest`);
  taken.push(spot!.box);
 }
});

test('the right of the dot when it is free; never off the map',()=>{
 assert.equal(labelSpot({x:100,y:100},80,[],{w:800,h:400})!.side,'r');
 assert.equal(labelSpot({x:790,y:100},80,[],{w:800,h:400})!.side,'l','at the right edge it goes left');
 const b=labelBox('ru',{x:100,y:100},50);assert.ok(b.b<100&&b.l>100,'above and to the right');
 assert.equal(labelSpot({x:400,y:200},80,[{l:0,t:0,r:800,b:400}],{w:800,h:400}),undefined,'nowhere free: hidden');
});
