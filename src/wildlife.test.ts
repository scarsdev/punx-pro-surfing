import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_FAUNA,FRIENDS,HAZARDS,OBSTACLES,WILDLIFE,WILDLIFE_PER_WAVE,rollEncounters,stepEncounters,isHazard,isObstacle,type Encounter,type Species,type WildlifeRider,HURDLE_SPRAY,HURDLE_AIR_BONUS} from './wildlife';
import {BREAK_IDS} from './break-profile';

const always=()=>0,rider=(over:Partial<WildlifeRider>={}):WildlifeRider=>({x:0,u:.2,grounded:true,riding:true,airHeight:0,...over});
/** Ride down the line at `speed` (m/s) on one line of the face, at 20 Hz; every event with its time. */
function ride(list:Encounter[],seconds:number,over:Partial<WildlifeRider>&{speed?:number}={}){
 const {speed=12,...r}=over,out:{type:string;species:Species;t:number}[]=[],me=rider(r);
 for(let t=0;t<seconds;t+=.05){me.x+=speed*.05;for(const e of stepEncounters(list,me,.05))out.push({type:e.type,species:e.encounter.species,t});}
 return out;
}
const one=(species:Species)=>{const list=rollEncounters('jbay',0,()=>.5,Infinity,species);assert.equal(list.length,1);return list;};

test('every break rolls only its own animals, at most one friend and one hazard; the pool none',()=>{
 for(const id of BREAK_IDS){
  const list=rollEncounters(id,0,always,1000);
  assert.ok(list.length<=WILDLIFE_PER_WAVE);
  for(const e of list)assert.ok((BREAK_FAUNA[id]?.[e.species]??0)>0,`${id}: ${e.species} lives there`);
  for(const group of [FRIENDS,HAZARDS,OBSTACLES])assert.ok(list.filter(e=>group.includes(e.species)).length<=1,'one of each kind at most');
 }
 assert.deepEqual(rollEncounters('wave-pool',0,always),[]);
 assert.deepEqual(rollEncounters('jbay',0,()=>.99),[],'a roll that misses brings none');
});

test('the rideable animals stay rare; everything is out ahead of the rider and short of the break\'s end',()=>{
 for(const fauna of Object.values(BREAK_FAUNA))for(const s of FRIENDS)assert.ok((fauna[s]??0)<=.25,'rare moments');
 for(const s of [...FRIENDS,...HAZARDS]){const [e]=rollEncounters('jbay',100,()=>.5,400,s);assert.ok(e.x>120&&e.x<=375,`${s} at ${e.x}`);}
 assert.equal(rollEncounters('jbay',100,()=>.5,130,'shark').length,0,'no room before the end: none');
});

test('every one warns before it can reward or hit',()=>{
 for(const s of [...FRIENDS,...HAZARDS,...OBSTACLES]){
  const low=s==='turtle'||s==='shark'||s==='jellyfish',u=isObstacle(s)?WILDLIFE[s as 'jetski'].u:s==='shark'?WILDLIFE.shark.u:s==='jellyfish'?WILDLIFE.jellyfish.u[0]+.02:low?.13:.2;
  const events=ride(one(s),20,{u}),warn=events.find(e=>e.type==='warn'),act=events.find(e=>e.type!=='warn');
  assert.ok(warn,`${s} warns`);assert.ok(act,`${s} rewards or hits on this line`);assert.ok(warn!.t<act!.t,`${s}: warned at ${warn!.t.toFixed(1)} s, then ${act!.type} at ${act!.t.toFixed(1)} s`);
  assert.equal(act!.type,FRIENDS.includes(s)?'bonus':'hit',`${s}: ridden into on its line`);
 }
});

test('dolphins: a moment riding alongside on the face; not from the air or over the lip',()=>{
 assert.equal(ride(one('dolphins'),20,{u:.2}).filter(e=>e.type==='bonus').length,1,'once');
 assert.equal(ride(one('dolphins'),20,{u:.2,grounded:false}).filter(e=>e.type==='bonus').length,0);
 assert.equal(ride(one('dolphins'),20,{u:.29}).filter(e=>e.type==='bonus').length,0);
 assert.equal(ride(one('dolphins'),20,{u:.2,speed:40}).filter(e=>e.type==='bonus').length,0,'flying past is not riding with them');
});

test('a turtle: off the bottom close by it, not up the face',()=>{
 assert.equal(ride(one('turtle'),20,{u:.13}).filter(e=>e.type==='bonus').length,1);
 assert.equal(ride(one('turtle'),20,{u:.22}).filter(e=>e.type==='bonus').length,0);
});

test('a whale: its breach counts if he is on the wave for it',()=>{
 assert.equal(ride(one('whale'),20).filter(e=>e.type==='bonus').length,1);
 assert.equal(ride(one('whale'),20,{riding:false}).filter(e=>e.type==='bonus').length,0,'off the wave');
 const [whale]=one('whale');ride([whale],20);assert.ok(whale.done&&whale.breach>=WILDLIFE.whale.seconds);
});

test('a shark: low on its line it hits; high on the face, or in the air over it, it misses',()=>{
 assert.equal(ride(one('shark'),20,{u:WILDLIFE.shark.u}).filter(e=>e.type==='hit').length,1,'once');
 assert.equal(ride(one('shark'),20,{u:WILDLIFE.shark.u+WILDLIFE.shark.reach.u*2}).filter(e=>e.type==='hit').length,0,'over it');
 assert.equal(ride(one('shark'),20,{u:WILDLIFE.shark.u,grounded:false}).filter(e=>e.type==='hit').length,0,'aired it');
 const [fin]=one('shark'),x=fin.x;stepEncounters([fin],rider({x:-500}),1);assert.ok(fin.x<x,'it comes up the line toward him');
});

test('bluebottles: a bottom turn through them stings (one a pass, each float once); up the face, none',()=>{
 const [bloom]=one('jellyfish');
 for(const m of bloom.members){m.dx=0;m.du=0;}
 const stings=ride([bloom],20,{u:bloom.u}).filter(e=>e.type==='hit');
 assert.equal(stings.length,1,'packed together: one sting a pass');
 assert.equal(ride(one('jellyfish'),20,{u:.22}).filter(e=>e.type==='hit').length,0);
});

test('hurdles: air over one for the bonus, ride into one and he bails, round it nothing; jet skis at Snapper',()=>{
 assert.ok((BREAK_FAUNA.snapper?.jetski??0)>=.3,'jet ski hurdles at Snapper (the user)');
 for(const id of Object.keys(BREAK_FAUNA))assert.ok((BREAK_FAUNA[id]?.kayak??0)>0&&(BREAK_FAUNA[id]?.dinghy??0)>0,`${id}: kayakers and dinghies anywhere`);
 assert.deepEqual(rollEncounters('wave-pool',0,always).filter(e=>isObstacle(e.species)),[],'not in the pool');
 for(const s of OBSTACLES){
  const w=WILDLIFE[s as 'jetski'|'kayak'|'dinghy'];
  const over=ride(one(s),20,{u:w.u,grounded:false,airHeight:w.clear.height+.2});
  assert.deepEqual(over.filter(e=>e.type!=='warn').map(e=>e.type),['bonus'],`${s}: aired over`);
  assert.deepEqual(ride(one(s),20,{u:w.u,grounded:false,airHeight:.3}).filter(e=>e.type!=='warn').length,0,`${s}: a hop over it is not clearing it (and not a hit)`);
  assert.equal(ride(one(s),20,{u:w.u+w.reach.u*2}).filter(e=>e.type!=='warn').length,0,`${s}: around it`);
 }
 const [ski]=one('jetski'),x=ski.x;stepEncounters([ski],rider({x:-500}),1);assert.ok(ski.x<x,'the jet ski comes up the line at him');
});

test('the kayakers hold the lip: air them or spray them (it sinks them), run along the lip into them and he bails',()=>{
 const w=WILDLIFE.kayak;
 assert.ok(w.u>=.228,'up on the lip (the letters\' lip line)');
 const [k]=one('kayak'),x=k.x;stepEncounters([k],rider({x:-500}),1);assert.equal(k.x,x,'holding their line');
 assert.deepEqual(ride(one('kayak'),20,{u:w.u,grounded:false,airHeight:w.clear.height+.2}).filter(e=>e.type!=='warn').map(e=>e.type),['bonus'],'aired');
 assert.deepEqual(ride(one('kayak'),20,{u:w.u,lipMove:true}).filter(e=>e.type!=='warn').map(e=>e.type),['spray'],'sprayed from short of them');
 const soaked=one('kayak'),aired=one('kayak');ride(soaked,20,{u:w.u,lipMove:true});ride(aired,20,{u:w.u,grounded:false,airHeight:2});
 assert.equal(soaked[0].how,'spray');assert.equal(aired[0].how,'air','the view knows how they were beaten (sprayed: it sinks them)');
 assert.deepEqual(ride(one('kayak'),20,{u:w.u}).filter(e=>e.type!=='warn').map(e=>e.type),['hit'],'ran into them along the lip');
 assert.equal(ride(one('kayak'),20,{u:.15,lipMove:true}).filter(e=>e.type!=='warn').length,0,'a turn low on the face: the spray goes nowhere near them');
 const [far]=one('kayak'),me=rider({x:far.x-HURDLE_SPRAY.ahead[1]-4,lipMove:true});assert.deepEqual(stepEncounters([far],me,.05).filter(e=>e.type==='spray'),[],'well short: out of reach');
});
// (The user, Oct 19 2026: "it should sink them ... same with the guy on jetski and inflatable"; "airing [a] hurdle is h[a]rd it
// should be 10000 and spray ... 5000".)
test('spray thrown down the face onto the jet ski or the dinghy sinks it too, for the same flat bonus; airing one pays double',()=>{
 assert.equal(HURDLE_SPRAY.bonus,5000);assert.equal(HURDLE_AIR_BONUS,10000);
 for(const s of ['jetski','dinghy','kayak'] as const){
  const [e]=one(s),me=rider({x:e.x-6,u:Math.min(.25,e.u+HURDLE_SPRAY.above-.01),lipMove:true});
  assert.deepEqual(stepEncounters([e],me,.05).filter(v=>v.type!=='warn').map(v=>v.type),['spray'],`${s}: sprayed from the lip above`);
  assert.equal(e.how,'spray');
  const [low]=one(s),under=rider({x:low.x-6,u:low.u-HURDLE_SPRAY.below-.03,lipMove:true});
  assert.deepEqual(stepEncounters([low],under,.05).filter(v=>v.type==='spray'),[],`${s}: thrown from below it, the spray misses`);
 }
});
