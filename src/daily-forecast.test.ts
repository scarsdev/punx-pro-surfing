import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS} from './break-profile';
import {BREAK_CLIMATE,DAY_MS,TIDE_HOURS,compassPoint,dailyForecast,forecastConditions,forecastDay,forecastLines,forecastRating,hasForecast,nextTides,tideAt} from './daily-forecast';
import {isNeutralSession} from './surf-session-conditions';

const NOV_10=Date.UTC(2026,10,10,3);
const days=(n:number)=>Array.from({length:n},(_,i)=>NOV_10+i*DAY_MS);

test('every break has a climate, inside the Free Surf heights',()=>{
 for(const id of BREAK_IDS){
  assert.ok(hasForecast(id),id);const c=BREAK_CLIMATE[id];
  assert.ok(c.heights[0]>=2&&c.heights[1]<=6&&c.heights[0]<=c.heights[1],id);
  assert.ok(c.period[0]>=6&&c.period[1]<=22,id);
 }
 assert.equal(hasForecast('wave-pool'),false,'the pool is a machine: no forecast');
});

test('one forecast a UTC day, the same for everyone, and it changes from day to day',()=>{
 const a=dailyForecast('pipeline',Date.UTC(2026,10,10,0,1)),b=dailyForecast('pipeline',Date.UTC(2026,10,10,23,59));
 assert.deepEqual(a,b);
 const seen=new Set(days(30).map(t=>JSON.stringify({...dailyForecast('pipeline',t),day:0,seed:0})));
 assert.ok(seen.size>20,`${seen.size} different days in 30`);
});

test('the swell stays in the break\'s range; it never blows out',()=>{
 for(const id of BREAK_IDS)for(const t of days(200)){
  const f=dailyForecast(id,t),c=BREAK_CLIMATE[id];
  assert.ok(Number.isInteger(f.height)&&f.height>=c.heights[0]&&f.height<=c.heights[1],`${id} ${f.height}`);
  assert.ok(f.period>=c.period[0]&&f.period<=c.period[1]);
  assert.ok(Math.abs(f.swellOffset)<=25);
  if(f.wind==='onshore')assert.ok(f.windStrength<=.55,'onshores stay light to moderate');
  if(f.wind==='calm')assert.equal(f.windStrength,0);
 }
});

test('each break gets its mix of winds, mostly offshore or glassy',()=>{
 const count={offshore:0,calm:0,cross:0,onshore:0};
 for(const id of BREAK_IDS)for(const t of days(120))count[dailyForecast(id,t).wind]++;
 const n=BREAK_IDS.length*120;
 assert.ok((count.offshore+count.calm)/n>.55,JSON.stringify(count));
 assert.ok(count.onshore/n>.06&&count.onshore/n<.25,JSON.stringify(count));
});

test('an offshore comes off the land: the wind from the shore side, an onshore from the sea',()=>{
 // Snapper's offshore is a southerly (its point faces north); Pipeline's a south-easterly trade.
 const find=(id:'snapper'|'pipeline',wind:string)=>days(400).map(t=>dailyForecast(id,t)).find(f=>f.wind===wind)!;
 assert.match(compassPoint(find('snapper','offshore').windFrom),/^(S|SSW|SW|SSE)$/);
 assert.match(compassPoint(find('pipeline','offshore').windFrom),/^(SE|ESE|SSE|E)$/);
 assert.match(compassPoint(find('snapper','onshore').windFrom),/^(N|NNE|NE|NNW)$/);
});

test('the tide runs on the real clock: a high and a low every 12.42 hours, 50-odd minutes later each day',()=>{
 const [first,second]=nextTides('teahupoo',NOV_10,2);
 assert.ok(first.at>=NOV_10&&second.at>first.at&&first.kind!==second.kind);
 assert.ok(Math.abs(second.at-first.at-TIDE_HOURS*1800_000)<1000);
 const h1=first.kind==='high'?first:second,l1=first.kind==='low'?first:second;
 const at=(kind:'high'|'low',t:number)=>nextTides('teahupoo',t,2).find(x=>x.kind===kind)!.at;
 const shift=(at('high',NOV_10+DAY_MS)-at('high',NOV_10)-DAY_MS)/60_000;
 assert.ok(shift>40&&shift<60,`${shift.toFixed(1)} min later the next day`);
 const high=tideAt('teahupoo',h1.at),low=tideAt('teahupoo',l1.at);
 assert.ok(high.level>0&&low.level<0&&high.level<=BREAK_CLIMATE.teahupoo.tide);
 assert.equal(tideAt('teahupoo',h1.at+3600_000).rising,false,'draining after the high');
 assert.equal(tideAt('teahupoo',l1.at+3600_000).rising,true,'pushing after the low');
});

test('the forecast drives the conditions engine, with the tide at takeoff',()=>{
 const f=dailyForecast('g-land',NOV_10),c=forecastConditions(f,-.6,3);
 assert.equal(c.tide,-.6);assert.equal(c.waveIndex,3);assert.equal(c.swellPeriod,f.period);assert.equal(c.wind,f.wind);
 assert.equal(c.swellSize,1,'the size is the Free Surf height, not a multiplier on it');
 assert.equal(isNeutralSession(c),false);
});

test('the report reads like one, and EPIC days are rare',()=>{
 const l=forecastLines(dailyForecast('jbay',NOV_10),NOV_10);
 assert.match(l.swell,/^\d M · .+ · \d+ S [NESW]{1,3} (GROUNDSWELL|SWELL)$/);
 assert.match(l.wind,/^(GLASSY · NO WIND|(LIGHT|MODERATE|STRONG) [NESW]{1,3} (OFFSHORE|ONSHORE|CROSS-SHORE) · \d+ KN)$/);
 assert.match(l.tide,/^(LOW|MID|HIGH) TIDE · (PUSHING|DRAINING) · (HIGH|LOW) \d/);
 let epic=0,n=0;
 for(const id of BREAK_IDS)for(const t of days(120))for(const h of [0,6,12,18]){n++;if(forecastRating(dailyForecast(id,t),tideAt(id,t+h*3600_000).level)==='EPIC')epic++;}
 assert.ok(epic/n>.02&&epic/n<.14,`${(epic/n*100).toFixed(1)}% EPIC`);
 assert.equal(forecastDay(Date.UTC(1970,0,2)),1);
});
