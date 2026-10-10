import test from 'node:test';
import assert from 'node:assert/strict';
import {CHART_H,CHART_W,DESTINATION_KANA,chartPoint,spreadChartPoints} from './free-surf-chart';
import {BREAK_IDS} from './break-profile';
import {INITIAL_BREAKS} from './initial-breaks';

test('every Free Surf destination lands on the chart and has its katakana name',()=>{
 for(const id of [...BREAK_IDS,'wave-pool'])assert.ok(DESTINATION_KANA[id],id);
 for(const d of Object.values(INITIAL_BREAKS)){const [x,y]=chartPoint(d.lon,d.lat);assert.ok(x>=0&&x<=CHART_W&&y>=0&&y<=CHART_H,`${d.name} ${x},${y}`);}
 // Longitudes past 180 (Teahupoʻo at 210.73) and negative ones (Waimea at -158) wrap to the same place.
 const [ax,ay]=chartPoint(210.73,-17.85),[bx,by]=chartPoint(210.73-360,-17.85);assert.ok(Math.abs(ax-bx)<1e-9&&ay===by);
});

test('destinations sharing a spot are nudged apart to a clear gap, and lonely ones stay put',()=>{
 const raw:[number,number][]=[[600,100],[600.4,100.2],[600.1,99.8],[200,150]];
 const spread=spreadChartPoints(raw,15);
 for(let i=0;i<spread.length;i++)for(let j=i+1;j<spread.length;j++)assert.ok(Math.hypot(spread[i][0]-spread[j][0],spread[i][1]-spread[j][1])>=14.9,`${i}-${j}`);
 assert.deepEqual(spread[3],[200,150]);
 assert.deepEqual(spreadChartPoints(raw,15),spread,'deterministic');
});
