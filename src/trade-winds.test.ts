import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TRADE_WINDS,seaWind} from './trade-winds';
import {BREAK_IDS} from './break-profile';
import {nagiParametersForWind,nagiWhitecapGain} from './nagi-ocean-spectrum';

test('Temae, Cloudbreak, Sunset, G-Land and Macaronis run a trade-wind sea whatever the wind at the wave; other breaks keep their own',()=>{
 const knots=(w:readonly [number,number])=>Math.hypot(w[0],w[1])*3600/1852;
 assert.deepEqual(Object.keys(TRADE_WINDS).sort(),['cloudbreak','g-land','macaronis','sunset','temae']);
 for(const id of ['temae','cloudbreak','sunset','g-land','macaronis'] as const)for(const local of [[0,0],[1.5,0],[0,-1.5],[0,5.14]] as const){
  const sea=seaWind(id,local);
  assert.equal(sea.trade,1);
  assert.ok(Math.abs(knots(sea.wind)-TRADE_WINDS[id]!.knots)<1e-9,`${id}: the trades raise the sea behind the reef`);
  assert.ok(sea.inside>=.35&&sea.inside<=1,'the surf zone keeps the local wind\'s share of the chop');
  // Enough wind to cap the sea white, as it does out there nearly every day.
  assert.ok(nagiWhitecapGain(sea.wind[0],sea.wind[1])>.9);
  assert.ok(nagiParametersForWind(sea.wind[0],sea.wind[1]).amplitude>.85);
 }
 // A local wind stronger than the trades raises the sea itself.
 const storm=seaWind('temae',[16.5,0]);assert.deepEqual(storm.wind,[16.5,0]);assert.equal(storm.inside,1);
 for(const id of BREAK_IDS)if(!TRADE_WINDS[id]){const local=[3,-2] as const,sea=seaWind(id,local);assert.equal(sea.wind,local);assert.equal(sea.trade,0);assert.equal(sea.inside,1);}
 assert.deepEqual(seaWind(undefined,[1,2]),{wind:[1,2],trade:0,inside:1});
});
