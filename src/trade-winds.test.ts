import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TRADE_DEEP,TRADE_WINDS,seaWind} from './trade-winds';
import {BREAK_CONFIG,BREAK_IDS,type BreakId} from './break-profile';
import {nagiParametersForWind,nagiWhitecapGain} from './nagi-ocean-spectrum';

test('Temae, Cloudbreak, Sunset, G-Land, Macaronis, Waimea, Nias and J-Bay run a trade-wind sea whatever the wind at the wave; other breaks keep their own',()=>{
 const knots=(w:readonly [number,number])=>Math.hypot(w[0],w[1])*3600/1852;
 const ids=['cloudbreak','g-land','jbay','macaronis','nias','sunset','temae','waimea'] as const;
 assert.deepEqual(Object.keys(TRADE_WINDS).sort(),ids);
 for(const id of ids)for(const local of [[0,0],[1.5,0],[0,-1.5],[0,5.14]] as const){
  const sea=seaWind(id,local);
  assert.equal(sea.trade,1);
  assert.ok(Math.abs(knots(sea.wind)-TRADE_WINDS[id]!.knots)<1e-9,`${id}: the trades raise the sea behind the reef`);
  assert.ok(sea.inside>=.35&&sea.inside<=1,'the surf zone keeps the local wind\'s share of the chop');
  // Enough wind to cap the sea white, as it does out there nearly every day.
  assert.ok(nagiWhitecapGain(sea.wind[0],sea.wind[1])>.9);
  assert.ok(nagiParametersForWind(sea.wind[0],sea.wind[1]).amplitude>.85);
 }
 // A local wind stronger than the trades raises the sea itself.
 const storm=seaWind('temae',[16.5,0]);assert.deepEqual(storm.wind,[16.5,0]);assert.equal(storm.inside,1);assert.equal(storm.deep,TRADE_DEEP);
 for(const id of BREAK_IDS)if(!TRADE_WINDS[id]){const local=[3,-2] as const,sea=seaWind(id,local);assert.equal(sea.wind,local);assert.equal(sea.trade,0);assert.equal(sea.inside,1);}
 assert.deepEqual(seaWind(undefined,[1,2]),{wind:[1,2],trade:0,inside:1,deep:TRADE_DEEP});
 // J-Bay's trade sea begins past its patchy rock shelf; everywhere else from the reef's 5-9 m edge.
 assert.equal(seaWind('jbay',[0,0]).deep,12);assert.equal(seaWind('g-land',[0,0]).deep,7);
});

test('the trades cross the shore-side view, down the line and leaning offshore: G-Land\'s south-east trades blow from screen left to right',()=>{
 // The camera looks out to sea (-z), so screen right is world +x: wave-local x times the hand (a left peels right).
 for(const [id,trade] of Object.entries(TRADE_WINDS) as [BreakId,{along:number;onshore:number}][]){
  if(id==='temae')continue; // Moorea's trades blow onto Temae's reef.
  const right=trade.along*BREAK_CONFIG[id].hand,away=-trade.onshore;
  assert.ok(away>0&&Math.abs(right)>away,`${id}: across the screen, not mostly away from it`);
  assert.equal(Math.sign(right),BREAK_CONFIG[id].hand,`${id}: down the line`);
 }
 for(const id of ['g-land','macaronis'] as const)assert.ok(TRADE_WINDS[id]!.along*BREAK_CONFIG[id].hand>.9,`${id}: left to right`);
});
