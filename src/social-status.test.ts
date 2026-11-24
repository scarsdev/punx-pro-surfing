import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOOST_VALUES,FOLLOWER_GAINS,IG_BOOSTS,SOCIAL_KEY,addFollowers,boostAt,boostChar,findBoost,formatFollowers,placeBoost,readSocial,socialStatus,waveFollowers} from './social-status';
import {LADDER_TIERS,TIERS} from './career-ladder';
import {pickupHit} from './stat-points';

const memory=()=>{const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};};

test('ten IG boosts worth the user\'s ten amounts, one a stop, bigger as the career climbs to the CT',()=>{
 assert.deepEqual(IG_BOOSTS.map(d=>d.value),[...BOOST_VALUES]);
 assert.deepEqual(IG_BOOSTS.map(d=>d.followers),[1_000,2_500,5_000,10_000,25_000,50_000,100_000,250_000,500_000,1_000_000]);
 const order=IG_BOOSTS.map(d=>LADDER_TIERS.indexOf(d.tier));
 assert.deepEqual(order,[...order].sort((a,b)=>a-b),'in the ladder\'s order');
 for(const d of IG_BOOSTS)assert(TIERS[d.tier].venues.includes(d.venue),`${d.id} is a stop of its tier`);
 assert.equal(new Set(IG_BOOSTS.map(d=>d.id)).size,IG_BOOSTS.length);
 assert.equal(boostAt('ripper','snapper')?.value,'10K');assert.equal(boostAt('ct','snapper'),undefined,'one a stop, not every visit to a venue');
 assert.equal(boostChar('2.5K'),'phone:2.5K');
});

test('followers read the way IG writes them, and earn titles',()=>{
 assert.deepEqual([0,950,1_000,1_234,12_480,124_999,1_000_000,2_460_000].map(formatFollowers),['0','950','1K','1.2K','12.4K','124K','1M','2.4M']);
 assert.equal(socialStatus(0).title,'UNKNOWN');assert.equal(socialStatus(1_000).title,'LOCAL HERO');
 assert.equal(socialStatus(150_000).title,'INFLUENCER');assert.equal(socialStatus(2_000_000).title,'ICON');assert.equal(socialStatus(2_000_000).next,undefined);
 assert.equal(socialStatus(5_500).share,.5);
});

test('success builds the following: nothing for a 4, most for a 10, more the higher the tier',()=>{
 assert.equal(waveFollowers(4,'ct'),0);assert.equal(waveFollowers(2,'grom'),0);
 assert.equal(waveFollowers(10,'qs'),FOLLOWER_GAINS.wave.qs);
 assert(waveFollowers(8,'grom')<waveFollowers(9,'grom'));
 for(const score of [6,8,9.5])assert(waveFollowers(score,'grom')<waveFollowers(score,'ripper')&&waveFollowers(score,'ripper')<waveFollowers(score,'qs')&&waveFollowers(score,'qs')<waveFollowers(score,'ct'));
 for(const tier of LADDER_TIERS)assert(FOLLOWER_GAINS.tier[tier]>FOLLOWER_GAINS.goal[tier]);
});

test('each surfer his own following; a boost found once, its boost added, a new title called',()=>{
 const storage=memory(),snapper=boostAt('ripper','snapper')!;
 assert.deepEqual(readSocial(storage,'cletus-rawlins'),{followers:0,boosts:[]});
 assert.deepEqual(addFollowers(storage,'cletus-rawlins',600),{gained:600,before:0,after:600});
 const found=findBoost(storage,'cletus-rawlins',snapper)!;
 assert.equal(found.gained,10_000);assert.equal(found.after,10_600);assert.equal(found.promoted,'ON THE RISE');
 assert.equal(findBoost(storage,'cletus-rawlins',snapper),undefined,'only once');
 assert.equal(readSocial(storage,'spike-dooley').followers,0);assert.ok(findBoost(storage,'spike-dooley',snapper),'his own to find');
 assert.equal(addFollowers(storage,'cletus-rawlins',0).gained,0);
 storage.setItem(SOCIAL_KEY,'{"cletus-rawlins":{"followers":-5,"boosts":["nope","ct:waimea"]},"nobody":{}}');
 assert.deepEqual(readSocial(storage,'cletus-rawlins'),{followers:0,boosts:['ct:waimea']});
 storage.setItem(SOCIAL_KEY,'{"cletus-rawlins":{"followers":12,"dolls":["qs:beran"]}}');
 assert.deepEqual(readSocial(storage,'cletus-rawlins'),{followers:12,boosts:['qs:beran']},'a save from before the rename');
});

test('the boost hides off the stat points\' line: the last of two barrels, else the last air, else halfway; taken the same way',()=>{
 const d=boostAt('ct','teahupoo')!;
 const tube=placeBoost(d,{startX:0,endX:500,barrel:[60,240],air:[100],barrels:true});assert.deepEqual([tube.spot,tube.x],['barrel',240]);
 const air=placeBoost(d,{startX:0,endX:500,barrel:[60],air:[100,320],barrels:true});assert.deepEqual([air.spot,air.x],['high',320]);
 const middle=placeBoost(d,{startX:0,endX:500,barrels:false});assert.deepEqual([middle.spot,middle.x],['high',225]);
 assert.equal(placeBoost(d,{startX:0,endX:300,air:[290],barrels:false}).x,250,'never past the end');
 assert.equal(tube.char,'phone:500K');
 assert(pickupHit(tube,{x:236,u:.2,grounded:true,airHeight:0,inBarrel:true}));assert(!pickupHit(tube,{x:236,u:.2,grounded:true,airHeight:0,inBarrel:false}));
});

test('the collectibles file has every piece the game asks for',()=>{
 const b=readFileSync(new URL('../public/assets/collectibles/collectibles.glb',import.meta.url)),json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 const names=new Set<string>(json.nodes.map((n:{name?:string})=>n.name));
 for(const name of ['letter-C','letter-O','letter-M','letter-B','stat-coin','vhs-tape','ig-phone','phone-screen'])assert(names.has(name),'missing '+name);
 assert(b.length<4_000_000,`collectibles.glb is ${b.length} bytes`);
});
