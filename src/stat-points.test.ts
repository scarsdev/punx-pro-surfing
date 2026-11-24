import test from 'node:test';
import assert from 'node:assert/strict';
import {STAT_POINTS,STAT_POINTS_KEY,STAT_VENUES,TOTAL_PICKUPS,findPickup,pickupHit,pickupId,placeStatPickups,readStatPoints,spendPoint,unspent,type StatPickup} from './stat-points';
import {STAT_KEYS,STAT_UPGRADES} from './rider-upgrades';

const memory=()=>{const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};};
const rider=(over={})=>({x:0,u:.2,grounded:true,airHeight:0,inBarrel:false,...over});

test('every pickup found maxes every rating: two at each venue, six pips in each of the six',()=>{
 assert.equal(TOTAL_PICKUPS,STAT_VENUES.length*STAT_POINTS.perVenue);
 assert.equal(TOTAL_PICKUPS,STAT_KEYS.length*STAT_UPGRADES.cap);
});

test('the first pickup is deep in the first barrel where the break barrels, else a big air; the second at the end\'s lip',()=>{
 const tube=placeStatPickups('teahupoo',{startX:100,endX:600,air:[300],barrel:[110,180],barrels:true});
 assert.deepEqual(tube.map(p=>[p.id,p.spot,p.x]),[['teahupoo:1','barrel',180],['teahupoo:2','lip',600-STAT_POINTS.endMargin]]);
 const air=placeStatPickups('lowers',{startX:0,endX:500,air:[10,90],barrel:[60],barrels:false});
 assert.equal(air[0].spot,'high');assert.equal(air[0].x,90,'the first air section ahead, not the barrel');
 assert.equal(placeStatPickups('lowers',{startX:0,endX:500,barrels:false})[0].x,STAT_POINTS.airFallback);
 const pool=placeStatPickups('wave-pool',{startX:20,barrels:false});assert.equal(pool[1].x,20+STAT_POINTS.poolEnd);
 assert.deepEqual(placeStatPickups('teahupoo',{startX:0,endX:600,barrels:true},new Set([pickupId('teahupoo',1)])).map(p=>p.id),['teahupoo:2'],'found ones stay found');
});

test('taking one: in the tube, a big air, or the lip at the end',()=>{
 const [barrel,end]=placeStatPickups('teahupoo',{startX:0,endX:600,barrel:[200],barrels:true}) as [StatPickup,StatPickup];
 const high:StatPickup={...barrel,spot:'high'};
 assert.ok(pickupHit(barrel,rider({x:205,inBarrel:true})));assert.ok(!pickupHit(barrel,rider({x:205})),'past it outside the tube');
 assert.ok(pickupHit(high,rider({x:203,grounded:false,airHeight:STAT_POINTS.airHeight+.1})));
 assert.ok(!pickupHit(high,rider({x:203,grounded:false,airHeight:1})),'a small air is not a big one');
 assert.ok(pickupHit(end,rider({x:end.x+1,u:.24})));assert.ok(!pickupHit(end,rider({x:end.x,u:.15})),'mid-face, short of the lip');
 assert.ok(!pickupHit(end,rider({x:NaN})));
});

test('each surfer finds his own; points are spent once each, never past the cap or what was found',()=>{
 const storage=memory();
 assert.equal(findPickup(storage,'cletus-rawlins','snapper:1'),true);assert.equal(findPickup(storage,'cletus-rawlins','snapper:1'),false,'once');
 assert.equal(findPickup(storage,'spike-dooley','snapper:1'),true,'his own');assert.equal(findPickup(storage,'cletus-rawlins','nowhere:9'),false);
 assert.equal(unspent(readStatPoints(storage,'cletus-rawlins')),1);
 assert.ok(spendPoint(storage,'cletus-rawlins','air'));assert.ok(!spendPoint(storage,'cletus-rawlins','air'),'none left');
 assert.equal(readStatPoints(storage,'cletus-rawlins').spent.air,1);assert.equal(readStatPoints(storage,'spike-dooley').spent.air,0);
 for(const v of STAT_VENUES)for(const slot of [1,2] as const)findPickup(storage,'tico-navalha',pickupId(v,slot));
 for(let i=0;i<STAT_UPGRADES.cap;i++)assert.ok(spendPoint(storage,'tico-navalha','barrel'));
 assert.ok(!spendPoint(storage,'tico-navalha','barrel'),'maxed');
 for(const k of STAT_KEYS)while(spendPoint(storage,'tico-navalha',k));
 const maxed=readStatPoints(storage,'tico-navalha');
 assert.ok(STAT_KEYS.every(k=>maxed.spent[k]===STAT_UPGRADES.cap));assert.equal(unspent(maxed),0,'every pickup spent: a maxed surfer');
});

test('a damaged or edited save can\'t buy pips',()=>{
 const storage=memory();
 storage.setItem(STAT_POINTS_KEY,JSON.stringify({'cletus-rawlins':{found:['snapper:1','snapper:1','fake:1',7],spent:{air:9,speed:4}},nobody:{found:['jbay:1']}}));
 const p=readStatPoints(storage,'cletus-rawlins');
 assert.deepEqual(p.found,['snapper:1']);assert.equal(p.spent.speed+p.spent.air,1,'no more spent than found');
 findPickup(storage,'spike-dooley','jbay:2');assert.ok(!('nobody' in JSON.parse(storage.getItem(STAT_POINTS_KEY)!)),'unknown surfers dropped on save');
 const broken=memory();broken.setItem(STAT_POINTS_KEY,'{nope');assert.deepEqual(readStatPoints(broken,'cletus-rawlins').found,[]);
 assert.equal(unspent(readStatPoints(undefined,'cletus-rawlins')),0);
});
