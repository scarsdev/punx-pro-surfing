import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWhitewater,WHITEWATER_LOOK} from './whitewater';
import {defaults} from './wave';

// The barrel's churning whitewater (whitewater.ts WHITEWATER_LOOK; user, Oct 2026: it looked "a little too much like
// cotton wool balls or cauliflower puffs").
test('billows are drawn as torn water streaming round the tube, not lit balls',()=>{
 const effect=createWhitewater({exterior:false}),g=effect.mesh.geometry,material=effect.mesh.material;
 assert.ok(!material.fragmentShader.includes('sqrt(max(.01,1.-r*r))'),'no sphere normal: a billow is not shaded as a ball');
 assert.ok(material.vertexShader.includes('foamAir'));
 for(const height of [2,4.2,6]){
  const s={...defaults,height};effect.update(32,s,900);
  const kind=g.attributes.foamKind.array,alpha=g.attributes.foamAlpha.array,d=g.attributes.foamDirection.array;
  let drawn=0;
  for(let i=0;i<kind.length;i++){
   if(kind[i]!==0||alpha[i]<=0)continue;drawn++;
   assert.ok(Math.hypot(d[i*3],d[i*3+1],d[i*3+2])>0,`${height} m: billow ${i} has a way to stream`);
  }
  assert.ok(drawn>1000);
 }
 g.dispose();material.dispose();
});

test('water thrown off the roll is drawn as spray, the rolling body as dense foam',()=>{
 const effect=createWhitewater({exterior:false}),g=effect.mesh.geometry,s={...defaults,height:6};
 effect.update(32,s,900);
 const kind=g.attributes.foamKind.array,alpha=g.attributes.foamAlpha.array,air=g.attributes.foamAir.array,p=g.attributes.position.array;
 const billows:{y:number;air:number}[]=[];
 for(let i=0;i<kind.length;i++){
  assert.ok(air[i]>=0&&air[i]<=1);
  if(kind[i]===0&&alpha[i]>0)billows.push({y:p[i*3+1],air:air[i]});
 }
 billows.sort((a,b)=>a.y-b.y);
 const tenth=Math.floor(billows.length/10),mean=(list:typeof billows)=>list.reduce((v,b)=>v+b.air,0)/list.length;
 assert.ok(mean(billows.slice(-tenth))>mean(billows.slice(0,tenth))+.3,'the highest billows are the airborne ones');
 assert.ok(billows.filter(b=>b.air===0).length>billows.length*.3,'most of the body still rolls as dense foam');
 assert.ok(WHITEWATER_LOOK.rise[0]<WHITEWATER_LOOK.rise[1]);
 g.dispose();effect.mesh.material.dispose();
});

test('a droplet keeps its heading when the clock stops',()=>{
 const effect=createWhitewater({exterior:false}),g=effect.mesh.geometry;
 effect.update(32,defaults,900);effect.update(32.03,defaults,900);
 const moving=Array.from(g.attributes.foamDirection.array);
 effect.update(32.03,defaults,900);
 assert.deepEqual(Array.from(g.attributes.foamDirection.array),moving);
 const kind=g.attributes.foamKind.array,alpha=g.attributes.foamAlpha.array;
 let streaked=0;for(let i=0;i<kind.length;i++)if(kind[i]===1&&alpha[i]>0&&Math.hypot(moving[i*3],moving[i*3+1],moving[i*3+2])>0)streaked++;
 assert.ok(streaked>500,'flying droplets are drawn out along their flight');
 g.dispose();effect.mesh.material.dispose();
});
