import test from 'node:test';
import assert from 'node:assert/strict';
import {tavaruaCoastalBed} from './tavarua-coastal-profile';
import {tavaruaBeachHeight} from './tavarua-island';
test('coastal bathymetry preserves every dry beach height and crowd contact',()=>{
 for(let x=-90;x<=90;x+=2)for(let z=-12;z<=165;z+=2){const h=tavaruaBeachHeight(x,z);if(h>=-.12)assert.equal(tavaruaCoastalBed(x,z),h);}
});
test('reef shelf follows the Restaurants angle, with deeper lagoon and ocean either side',()=>{
 for(const x of [-100,-50,0,50]){const z=-180+x*.12;assert.ok(tavaruaCoastalBed(x,z)>tavaruaCoastalBed(x,z+55));assert.ok(tavaruaCoastalBed(x,z)>tavaruaCoastalBed(x,z-110));}
 assert.ok(tavaruaCoastalBed(0,-450)<-50);
});
test('ocean terrain is finite and shore transition has no height discontinuity',()=>{
 for(let x=-550;x<=550;x+=11)for(let z=-550;z<=550;z+=11)assert.ok(Number.isFinite(tavaruaCoastalBed(x,z)));
 for(let x=-60;x<=60;x+=5){const shore=72-96*Math.sqrt(.75-x*x/10000);for(let z=shore-15;z<=shore+3;z+=.1)assert.ok(Math.abs(tavaruaCoastalBed(x,z+.001)-tavaruaCoastalBed(x,z))<.01);}
});
