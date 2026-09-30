import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SWELL_PERIOD_RANGE,swellPeriod,swellTrain,swellTrainFrame,swellHeight} from './ocean-swell-train';
import {BREAK_IDS,createBreakProfile} from './break-profile';
import {ridingDefaults,type WaveSettings} from './wave';

const s:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile('lowers',1)};
// Range raised from 12-18 s: at the game's wave speed 12 s lines looked crowded.
test('every break gets an 18-27 s set period, and the lines arrive that often',()=>{
 for(const id of BREAK_IDS)for(const seed of [1,2,7])for(const height of [.8,2,4,7,12]){const T=swellPeriod({...s,height,profile:createBreakProfile(id,seed)});assert(T>=SWELL_PERIOD_RANGE[0]&&T<=SWELL_PERIOD_RANGE[1],`${id} ${T}`);}
 // A fixed point seaward sees successive crests one period apart.
 const T=swellPeriod(s),crests:number[]=[];let prev=0,rising=false;
 for(let t=0;t<130;t+=.05){const f=swellTrainFrame(t,s,-100),y=swellTrain(0,-400,f);if(rising&&y<prev&&t>1)crests.push(t);rising=y>prev;prev=y;}
 const gaps=crests.slice(1).map((c,i)=>c-crests[i]);
 assert(gaps.length>=3);// Lines bend a little along their length, so arrivals wander by under a second.
 for(const g of gaps)assert(Math.abs(g-T)<1,`${g} vs ${T}`);
 assert(Math.abs(gaps.reduce((a,b)=>a+b,0)/gaps.length-T)<.4);
});
test('bigger swell has a longer period and wider spacing between lines',()=>{
 const at=(height:number)=>{const w={...s,height};return {T:swellPeriod(w),L:swellTrainFrame(0,w,-100).spacing};};
 const small=at(1.5),mid=at(4),big=at(6);
 assert(small.T<19&&big.T>26,`${small.T} ${big.T}`);
 assert(small.T<mid.T&&mid.T<big.T);assert(small.L<mid.L&&mid.L<big.L);
});
test('a 4 m wave has clearly visible lines behind it: over a metre crest to trough',()=>{
 const f=swellTrainFrame(30,s,-100);let lo=Infinity,hi=-Infinity;
 for(let z=-450;z<-200;z+=1){const y=swellTrain(0,z,f);lo=Math.min(lo,y);hi=Math.max(hi,y);}
 assert(hi-lo>.8&&hi-lo<=swellHeight(s)+1e-9,String(hi-lo));
});
test('nothing near the ridden wave mesh, around the rider, or at the horizon',()=>{
 const f=swellTrainFrame(30,s,-100,{x:0,z:-300});
 for(let z=-115;z<=200;z+=5)assert.equal(swellTrain(20,z,f),0,'seam-free next to the wave mesh and shoreward of it');
 for(const [x,z] of [[0,-300],[10,-310],[-12,-295]])assert.equal(swellTrain(x,z,f),0,'rider floats on calm water');
 assert.equal(swellTrain(0,-850,f),0,'faded before the stretched horizon rows');
 assert.equal(swellTrain(0,-400,swellTrainFrame(30,s,-Infinity)),0,'no swell before the wave mesh is known');
});
test('the sea surface is continuous: no kinks at troughs or crests',()=>{
 const f=swellTrainFrame(30,s,-100);let worst=0;
 for(let z=-650;z<-120;z+=.25)worst=Math.max(worst,Math.abs(swellTrain(37,z,f)-swellTrain(37,z+.25,f)));
 assert(worst<.05,String(worst));
});
