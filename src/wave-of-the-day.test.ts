import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY_MS,forecastDay} from './daily-forecast';
import {WOTD_BREAKS,WOTD_KEEP_DAYS,WOTD_STORAGE,countdownText,nextWaveIn,readWotd,recordWotdWave,waveOfTheDay,wotdBreak,wotdFromQuery,wotdStreak} from './wave-of-the-day';
import {waveQuality} from './wave-quality';
import {BREAK_IDS,rideWaveVariant} from './break-profile';
import {hasForecast} from './daily-forecast';

const memory=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),m};};
const TODAY=forecastDay(Date.UTC(2026,10,10,5));

test('every break comes round once a cycle, never twice in a row',()=>{
 const n=WOTD_BREAKS.length;assert.equal(n,18);
 assert.deepEqual([...WOTD_BREAKS],BREAK_IDS.filter(id=>hasForecast(id)),'the calendar\'s breaks are the game\'s, in its order');
 for(let c=TODAY-n*3;c<TODAY+n*6;c+=n){
  const cycle:string[]=Array.from({length:n},(_,i)=>wotdBreak(c-(c%n)+i));
  assert.equal(new Set(cycle).size,n);
 }
 for(let d=TODAY-400;d<TODAY+400;d++)assert.notEqual(wotdBreak(d),wotdBreak(d+1),`day ${d}`);
});

test('the day\'s break has not moved (today, Nov 10 2026, is Macaronis)',()=>assert.equal(wotdBreak(20767),'macaronis'));
test('the day\'s wave is one fixed, clean wave on the day\'s forecast',()=>{
 const w=waveOfTheDay(TODAY);
 assert.deepEqual(waveOfTheDay(TODAY),w,'the same for everyone');
 assert.equal(w.breakId,wotdBreak(TODAY));
 assert.equal(w.variant,rideWaveVariant({shared:true,waveIndex:0,seed:w.seed}),'the shared wave the game takes off on');
 assert.equal(w.conditions.seed,w.seed);assert.equal(w.conditions.waveIndex,0);assert.equal(w.conditions.tide,w.tide);
 assert.equal(w.height,w.forecast.height);
 let clean=0;for(let d=TODAY;d<TODAY+200;d++)if(waveQuality(waveOfTheDay(d).variant)==='clean')clean++;
 assert.equal(clean,200,'never a mushy or closed-out wave of the day');
});

test('a link only plays its own day\'s break',()=>{
 const w=waveOfTheDay(TODAY),now=TODAY*DAY_MS+3600_000;
 assert.equal(wotdFromQuery(String(TODAY),w.breakId,now)?.variant,w.variant);
 assert.equal(wotdFromQuery(String(TODAY),wotdBreak(TODAY+1),now),undefined);
 assert.equal(wotdFromQuery('abc',w.breakId,now),undefined);assert.equal(wotdFromQuery(null,w.breakId,now),undefined);
 assert.equal(wotdFromQuery(String(TODAY+5),wotdBreak(TODAY+5),now),undefined,'no surfing tomorrow\'s wave');
});

test('tries count, the best judged wave stays, points break a tie',()=>{
 const s=memory(),w={day:TODAY,breakId:wotdBreak(TODAY)},now=TODAY*DAY_MS+1000;
 const wave=(score:number,points:number)=>({score,points,surferId:'rawlins',board:'shortboard'});
 const wiped=recordWotdWave(s,w,wave(0,0),now);assert.equal(wiped.newBest,false);assert.equal(wiped.day.best,undefined,'a nothing wave is a try, not a best');
 assert.equal(recordWotdWave(s,w,wave(5.2,4000),now).newBest,true);
 assert.equal(recordWotdWave(s,w,wave(4.1,9000),now).newBest,false);
 const tie=recordWotdWave(s,w,wave(5.2,4500),now);assert.equal(tie.newBest,true);assert.equal(tie.previous,5.2);
 const r=recordWotdWave(s,w,wave(7.05,100),now);
 assert.equal(r.day.attempts,5);assert.equal(r.day.best?.score,7.05);
 assert.equal(readWotd(s).days[TODAY].best?.score,7.05);
});

test('a damaged save reads empty, and old days are let go',()=>{
 const s=memory();s.setItem(WOTD_STORAGE,'{oops');assert.deepEqual(readWotd(s),{v:1,days:{}});
 s.setItem(WOTD_STORAGE,JSON.stringify({days:{x:{breakId:'a',attempts:1},[TODAY]:{breakId:7}}}));assert.deepEqual(readWotd(s).days,{});
 const old=TODAY-WOTD_KEEP_DAYS-3;recordWotdWave(s,{day:old,breakId:wotdBreak(old)},{score:3,points:1,surferId:'',board:''},old*DAY_MS);
 recordWotdWave(s,{day:TODAY,breakId:wotdBreak(TODAY)},{score:3,points:1,surferId:'',board:''},TODAY*DAY_MS);
 assert.deepEqual(Object.keys(readWotd(s).days),[String(TODAY)]);
});

test('the streak counts days in a row, today\'s still to surf',()=>{
 const days=(...d:number[])=>({v:1 as const,days:Object.fromEntries(d.map(x=>[x,{breakId:'pipeline',attempts:1}]))});
 assert.equal(wotdStreak(days(TODAY,TODAY-1,TODAY-2),TODAY),3);
 assert.equal(wotdStreak(days(TODAY-1,TODAY-2),TODAY),2,'yesterday\'s run is still alive');
 assert.equal(wotdStreak(days(TODAY,TODAY-2),TODAY),1);
 assert.equal(wotdStreak(days(TODAY-3),TODAY),0);
});

test('the next wave comes at midnight UTC',()=>{
 assert.equal(nextWaveIn(Date.UTC(2026,10,10,23,0)),3600_000);
 assert.equal(countdownText(3600_000*7+12*60_000),'7H 12M');
 assert.equal(countdownText(12*60_000),'12M');
});
