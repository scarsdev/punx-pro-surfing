import test from 'node:test';
import assert from 'node:assert/strict';
import {flightMs,flightPoint,inverseMercator,mapLayout,mercator,spreadScreen,wrapLon} from './free-surf-world-map';
import {moveFreeSurfMapSelection} from './free-surf-map-input';
import {INITIAL_BREAKS} from './initial-breaks';

test('the map is Mercator, its longitudes wrap the short way round',()=>{
 assert.ok(Math.abs(mercator(0))<1e-12);
 for(const lat of [-34,-8.7,21.6,33.4])assert.ok(Math.abs(inverseMercator(mercator(lat))-lat)<1e-9,String(lat));
 assert.ok(mercator(30)>30,'stretched toward the poles');
 assert.equal(wrapLon(20),20);assert.equal(wrapLon(-340),20);assert.equal(wrapLon(190),-170);
});

test('the flight starts and ends at its destinations, crosses the date line the short way and bows poleward',()=>{
 const fiji=[178,-18] as const,tahiti=[-149.3,-17.8] as const;
 const a=flightPoint(fiji,tahiti,0),b=flightPoint(fiji,tahiti,1),m=flightPoint(fiji,tahiti,.5);
 assert.ok(Math.abs(a.lon-178)<1e-9&&Math.abs(a.y-mercator(-18))<1e-9);
 assert.ok(Math.abs(wrapLon(b.lon-tahiti[0]))<1e-9&&Math.abs(b.y-mercator(tahiti[1]))<1e-9);
 assert.ok(b.lon>180,'eastward over the date line, not round the world');
 assert.ok(m.y<(a.y+b.y)/2,'bowed south in the southern hemisphere');
 const east=flightPoint([0,0],[40,0],.5);assert.ok(Math.abs(east.heading-90)<1e-9,'due east mid-flight');
 assert.ok(flightPoint([0,10],[40,10],.5).y>mercator(10),'bowed north in the northern hemisphere');
 assert.equal(flightMs(0),1300);assert.equal(flightMs(500),3200);assert.ok(flightMs(30)<flightMs(90));
});

test('the arrows move to what looks that way on the map, round the world both ways',()=>{
 // Free Surf's destinations: the tour's own seven (as in game-front-end.ts) and the initial breaks.
 const places:Record<string,readonly [number,number]>={'wave-pool':[240.2,36],cloudbreak:[177.18,-17.89],jbay:[24.93,-34.03],snapper:[153.55,-28.16],hts:[99.86,-2.39],'desert-point':[115.84,-8.74],teahupoo:[210.73,-17.85]};
 for(const [id,b] of Object.entries(INITIAL_BREAKS))places[id]=[b.lon,b.lat];
 const ids=Object.keys(places),points=ids.map(id=>places[id]);
 const from=(id:string)=>{const [lon,lat]=places[id];return mapLayout({lon,y:mercator(lat)},points,10).map(p=>[p.x,p.y] as [number,number]);};
 const step=(id:string,dx:number,dy:number)=>ids[moveFreeSurfMapSelection(ids.indexOf(id),{dx,dy},from(id))];
 assert.equal(ids.length,19); // (Angourie Point added Oct 22 2026)
 assert.equal(step('cloudbreak',1,0),'temae','east of Fiji: the Society Islands');
 assert.equal(step('g-land',-1,0),'macaronis');
 const layout=from('teahupoo');assert.ok(layout[ids.indexOf('cloudbreak')][0]<0,'Fiji lies west (left) of Tahiti across the date line');
 // Every destination can be reached with the arrows from every other.
 for(const start of ids){
  const seen=new Set([start]),queue=[start];
  while(queue.length){const at=queue.shift()!;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const next=step(at,dx,dy);if(!seen.has(next)){seen.add(next);queue.push(next);}}}
  assert.equal(seen.size,ids.length,`from ${start}`);
 }
});

test('overlapping markers part to a clear gap, deterministically',()=>{
 const pts=()=>[{x:100,y:100},{x:100.2,y:100.1},{x:100,y:100},{x:300,y:40}];
 const s=spreadScreen(pts(),18);
 for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++)assert.ok(Math.hypot(s[i].x-s[j].x,s[i].y-s[j].y)>=17.9,`${i}-${j}`);
 assert.deepEqual(s[3],{x:300,y:40});assert.deepEqual(spreadScreen(pts(),18),s);
});
