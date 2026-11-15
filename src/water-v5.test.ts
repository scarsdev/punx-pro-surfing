import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enhancedWhitewaterForStyle,sprayLayers,v5Curtain,v5VeilWind,visualWindGust,waterArtFromQuery} from './water-v5';
import {weatherWind} from './weather';
import {surfZoneWind} from './trade-winds';
import {CALM,TEN_KNOTS} from './wind';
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

test('V5 · Wind & light: the heavy-reef curtain and lip veil only at the breaks the user named, only in V5',()=>{
 // (The user, Oct 2026: "add this lip and barrel curtain look to pipeline, sunset, beran, cloudbreak, nias"; then
 // Teahupoʻo and Temae; then "angourie, snapper, HT's, Nias, desert point, g-land, macaronis".)
 for(const id of ['pipeline','sunset','beran','cloudbreak','nias','teahupoo','temae','g-land','desert-point','hts','macaronis','angourie','snapper'])
  assert.ok(v5Curtain(3,id)!.curtain>0&&v5Curtain(3,id)!.veil>0,id);
 for(const id of ['lowers','waimea','duranbah',undefined])assert.equal(v5Curtain(3,id),undefined);
 for(const style of [0,1,2])assert.equal(v5Curtain(style,'pipeline'),undefined,'not in the other water art directions');
});

test('V5 lip veil: offshore and cross-shore only, never in an onshore wind',()=>{
 // (The user, Oct 2026: "its an offshore and cross shore effect if the wind is onshore those spikes should be not shown".)
 for(const preset of ['calm','offshore','cross-left','cross-right'] as const)
  for(const preset2 of ['bluebird','windy','storm'] as const)
   assert.equal(v5VeilWind(weatherWind({preset:preset2,clouds:'preset',wind:preset})),1,`${preset} (${preset2})`);
 for(const preset of ['bluebird','windy','overcast','rain','storm','cyclonic'] as const)
  assert.equal(v5VeilWind(weatherWind({preset,clouds:'preset',wind:'onshore'})),0,`onshore (${preset})`);
 assert.equal(v5VeilWind(surfZoneWind('beran',CALM)),1,"Beran's ever-present trades are cross-shore, a little onshore");
 const quarter=v5VeilWind([TEN_KNOTS*Math.SQRT1_2,TEN_KNOTS*Math.SQRT1_2]);
 assert.ok(quarter>0&&quarter<1,'fading in a side-onshore wind');
});
