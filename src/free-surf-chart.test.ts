import test from 'node:test';
import assert from 'node:assert/strict';
import {CHART_H,CHART_W,DESTINATION_KANA,chartLandSvg,chartPoint,flightPath,spreadChartPoints} from './free-surf-chart';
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

test('the plane flies an arc that starts and ends on the two destinations, lifted toward the top of the chart',()=>{
 const from:[number,number]=[560,150],to:[number,number]=[140,190],{points,d}=flightPath(from,to);
 assert.deepEqual([points[0].x,points[0].y],from);
 assert.ok(Math.abs(points.at(-1)!.x-to[0])<1e-9&&Math.abs(points.at(-1)!.y-to[1])<1e-9);
 const mid=points[Math.floor(points.length/2)];assert.ok(mid.y<(from[1]+to[1])/2-10,'arcs upward');
 // Heading west: pointing left (about -90°) along the way, turning smoothly (no wrap from -90° to 270°).
 assert.ok(mid.heading<-45&&mid.heading>-135,String(mid.heading));
 for(let i=1;i<points.length;i++)assert.ok(Math.abs(points[i].heading-points[i-1].heading)<30,`turn ${i}`);
 const east=flightPath(to,from).points;for(let i=1;i<east.length;i++)assert.ok(Math.abs(east[i].heading-east[i-1].heading)<30);
 assert.match(d,/^M[\d.]+ [\d.]+Q/);
});

test('the chart outlines only coastlines and fades the land at its edges',()=>{
 const svg=chartLandSvg([{name:'Testland',points:[[0,0],[10,0],[10,10],[0,10]]},{name:'Antarctica',points:[[0,-80],[10,-80],[10,-70]]}]);
 assert.match(svg,/feMorphology/);assert.match(svg,/mask="url\(#edges\)"/);
 assert.equal((svg.match(/Z"\/>/g)??[]).length,6,'one polygon, three wraps, twice (fill and coastline); Antarctica left out');
});
