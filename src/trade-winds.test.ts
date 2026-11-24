import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TRADE_DEEP,TRADE_WINDS,seaWind} from './trade-winds';
import {BREAK_CONFIG,BREAK_IDS,type BreakId} from './break-profile';
import {nagiParametersForWind,nagiWhitecapGain} from './nagi-ocean-spectrum';

test('Temae, Cloudbreak, Sunset, G-Land, Macaronis, Waimea, Nias, J-Bay, Pipeline, Teahupo\'o, Desert Point, HT\'s, Snapper, Beran Island and Angourie run a trade-wind sea whatever the wind at the wave; other breaks keep their own',()=>{
 const knots=(w:readonly [number,number])=>Math.hypot(w[0],w[1])*3600/1852;
 const ids=['angourie','beran','cloudbreak','desert-point','g-land','hts','jbay','macaronis','nias','pipeline','snapper','sunset','teahupoo','temae','waimea'] as const;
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
 // J-Bay's trade sea begins past its patchy rock shelf, Snapper's out the back beyond its sandy lineup;
 // everywhere else from the reef's 5-9 m edge.
 assert.equal(seaWind('jbay',[0,0]).deep,12);assert.equal(seaWind('snapper',[0,0]).deep,20);assert.equal(seaWind('g-land',[0,0]).deep,7);
});

test('the trades cross the shore-side view, leaning offshore: south-east trades from screen left to right (G-Land), north-east from the right',()=>{
 // The camera looks out to sea (-z), so screen right is world +x: wave-local x times the hand (a left peels right).
 const screen:Partial<Record<BreakId,1|-1>>={cloudbreak:1,'g-land':1,macaronis:1,teahupoo:1,'desert-point':1,hts:1,sunset:-1,snapper:-1,waimea:-1,pipeline:-1,nias:-1,jbay:-1,angourie:-1};
 for(const [id,trade] of Object.entries(TRADE_WINDS) as [BreakId,{along:number;onshore:number}][]){
  if(id==='temae'||id==='beran')continue; // Moorea's trades blow onto Temae's reef; the Marshalls' across Beran's north rim, a little onshore.
  const right=trade.along*BREAK_CONFIG[id].hand,away=-trade.onshore;
  assert.ok(away>0&&Math.abs(right)>away,`${id}: across the screen, not mostly away from it`);
  assert.equal(Math.sign(right),screen[id],`${id}: ${screen[id]===1?'left to right':'right to left'}`);
 }
 assert.ok(TRADE_WINDS['g-land']!.along*BREAK_CONFIG['g-land'].hand>.9,'G-Land: left to right');
});
