import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enhancedWhitewaterForStyle,sprayLayers,visualWindGust,waterArtFromQuery} from './water-v5';
import {createCrestSpray} from './crest-spray';
import {defaults} from './wave';
test('V5 water is opt-in and independent of V4 animations',()=>{
 for(const [query,expected] of [['',1],['graphics=1',0],['graphics=2',1],['graphics=3',2],['graphics=4',2],['graphics=5',3],['graphics=4&water=5',3],['graphics=5&water=1',0]] as const)
  assert.equal(waterArtFromQuery(new URLSearchParams(query)),expected);
 assert.equal(enhancedWhitewaterForStyle(waterArtFromQuery(new URLSearchParams('water=3'))),true,'the selected water=3 preset receives the detailed foam profile');
 assert.equal(enhancedWhitewaterForStyle(waterArtFromQuery(new URLSearchParams('water=1'))),false);
});
test('visual gusts are bounded, reproducible and layered spray separates gravity from wind coupling',()=>{
 for(let t=0;t<100;t+=.1){const g=visualWindGust(t);assert.ok(g>=.8&&g<=1.2);assert.equal(g,visualWindGust(t));}
 assert.ok(sprayLayers[0].gravity>sprayLayers[1].gravity&&sprayLayers[1].gravity>sprayLayers[2].gravity);
 assert.ok(sprayLayers[0].coupling<sprayLayers[1].coupling&&sprayLayers[1].coupling<sprayLayers[2].coupling);
});
test('V5 spray reuses buffers, animates deterministically, and restores legacy output exactly',()=>{
 const spray=createCrestSpray(),g=spray.mesh.geometry;
 const buffers=Object.values(g.attributes);
 const snapshot=()=>Object.values(g.attributes).map(a=>Array.from(a.array));
 spray.update(8.2,defaults,900,[0,-5]);const legacy=snapshot();
 spray.update(8.2,defaults,900,[0,-5],true);const enhanced=snapshot();
 assert.notDeepEqual(enhanced,legacy);assert.ok(enhanced.flat().every(Number.isFinite));
 spray.update(8.2,defaults,900,[0,-5],true);assert.deepEqual(snapshot(),enhanced);
 spray.update(8.4,defaults,900,[0,-5],true);assert.notDeepEqual(snapshot(),enhanced);
 spray.update(8.2,defaults,900,[0,-5]);assert.deepEqual(snapshot(),legacy);
 Object.values(g.attributes).forEach((a,i)=>assert.equal(a,buffers[i]));
 spray.update(0,defaults,900,[0,-5],true);assert.ok(Array.from(g.attributes.sprayAlpha.array).every(a=>a===0));
 g.dispose();spray.mesh.material.dispose();
});

test('V5 breaking-lip mist remains visible and wind moves it shore-relative',()=>{
 const spray=createCrestSpray(),g=spray.mesh.geometry;
 spray.update(11.4,defaults,900,[0,0],true);
 const calm=Array.from(g.attributes.position.array),alpha=Array.from(g.attributes.sprayAlpha.array);
 const visible=alpha.filter((a,i)=>i%3===2&&a>.025).length;
 assert.ok(visible>30,'Fine mist remains visible at the breaking lip; crown fountains are intentionally removed');
 spray.update(11.4,defaults,900,[0,-5],true);
 const offshore=Array.from(g.attributes.position.array);
 spray.update(11.4,defaults,900,[0,5],true);
 const onshore=Array.from(g.attributes.position.array);
 for(let i=2;i<alpha.length;i+=3)if(alpha[i]>.025){
  assert.ok(offshore[i*3+2]<=calm[i*3+2]);assert.ok(onshore[i*3+2]>=calm[i*3+2]);
  assert.equal(offshore[i*3+1],onshore[i*3+1]);
 }
 g.dispose();spray.mesh.material.dispose();
});
