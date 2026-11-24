import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BREAK_FAUNA,FRIENDS,HAZARDS,OBSTACLES,RIDE_ALONG,WILDLIFE,WILDLIFE_PER_WAVE,rideAlong,rollEncounters,stepEncounters,isHazard,isObstacle,type Encounter,type Species,type WildlifeRider,HURDLE_SPRAY,HURDLE_AIR_BONUS,HURDLE_TOUCH,boardTouches,boxesTouch,pickWeighted} from './wildlife';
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
  const low=s==='turtle'||s==='shark'||s==='jellyfish',u=isObstacle(s)?WILDLIFE[s as 'jetski'].u:s==='shark'?WILDLIFE.shark.u:s==='jellyfish'?(WILDLIFE.jellyfish.u[0]+WILDLIFE.jellyfish.u[1])/2:low?.13:.2;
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

test('a shark: run over its back and it hits; just clear of it on the face, or in the air over it, it misses',()=>{
 const w=WILDLIFE.shark,B=HURDLE_TOUCH.board,m=HURDLE_TOUCH.metresPerU,edge=(w.hull.width/2+B.width/2)/m,hits=(u:number)=>ride(one('shark'),20,{u}).filter(e=>e.type==='hit').length;
 assert.equal(hits(w.u),1,'once');
 assert.equal(hits(w.u+edge-.05/m),1,'his rail over the edge of its back');
 assert.equal(hits(w.u+edge+.2/m),0,'20 cm clear of it, up the face');
 assert.equal(hits(w.u-edge-.2/m),0,'20 cm clear of it, down the face');
 assert.equal(hits(w.u+2/m),0,'2 m up the face from it (the old reach hit him there)');
 assert.equal(ride(one('shark'),20,{u:w.u,grounded:false}).filter(e=>e.type==='hit').length,0,'aired it');
 const [fin]=one('shark'),x=fin.x;stepEncounters([fin],rider({x:-500}),1);assert.ok(fin.x<x,'it comes up the line toward him');
});

test('bluebottles: a bottom turn through them stings (one a pass, each float once); up the face, none',()=>{
 const [bloom]=one('jellyfish');
 for(const m of bloom.members){m.dx=0;m.du=0;}
 const stings=ride([bloom],20,{u:bloom.u}).filter(e=>e.type==='hit');
 assert.equal(stings.length,1,'packed together: one sting a pass');
 assert.equal(ride(one('jellyfish'),20,{u:.22}).filter(e=>e.type==='hit').length,0);
});

test('a bluebottle stings only where his board touches its float, turned as it lies',()=>{
 const H=WILDLIFE.jellyfish.hull,B=HURDLE_TOUCH.board,m=HURDLE_TOUCH.metresPerU;
 // One float on the bloom's line, lying `phase` from down the line; a pass `across` m up the face from it.
 const stings=(across:number,phase=0)=>{const [b]=one('jellyfish');b.members.splice(1);Object.assign(b.members[0],{dx:0,du:0,phase});
  return ride([b],20,{u:b.u+across/m}).filter(e=>e.type==='hit').length;};
 assert.equal(stings(0),1,'over it');
 assert.equal(stings(H.width/2+B.width/2-.05),1,'his rail just over its edge');
 assert.equal(stings(H.width/2+B.width/2+.2),0,'20 cm beside it');
 assert.equal(stings(1.5),0,'1.5 m beside it (the old reach stung him out to 2.5 m)');
 // Lying across the line, it reaches its half length up the face.
 const across=H.length/2+B.width/2-.03;
 assert.equal(stings(across,Math.PI/2),1,'lying across: touched');assert.equal(stings(across),0,'lying along: clear');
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
  // Half a metre clear of its hull up the face: past it untouched.
  const clear=(w.hull.width/2+HURDLE_TOUCH.board.width/2+.5)/HURDLE_TOUCH.metresPerU;
  assert.equal(ride(one(s),20,{u:w.u+clear}).filter(e=>e.type!=='warn').length,0,`${s}: around it`);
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

test('the loose jet ski sits along the lip like the kayakers, at every break, and is aired or sprayed like the other hurdles',()=>{
 assert.ok(isObstacle('loneski'));assert.ok(WILDLIFE.loneski.u>=WILDLIFE.kayak.u-.01,'on the lip, not down the face');assert.equal(WILDLIFE.loneski.speed,0,'it sits there');
 for(const id of Object.keys(BREAK_FAUNA))assert.ok((BREAK_FAUNA[id]?.loneski??0)>0,`${id}: a loose jet ski now and then`);
 const [e]=rollEncounters('jbay',0,()=>.01,Infinity,'loneski');assert.equal(e.species,'loneski');
 // An air a metre over it clears it.
 const events=stepEncounters([e],{x:e.x,u:e.u,grounded:false,riding:true,airHeight:1.2},1/60);
 assert.deepEqual(events.map(v=>v.type),['warn','bonus'],'called, then cleared');assert.equal(e.how,'air');
});
test('the girls on the loose jet ski ride along with him while she talks, then let him go (user, Nov 2026)',()=>{
 const [e]=rollEncounters('jbay',0,()=>.01,Infinity,'loneski'),start=e.x,me=rider({x:e.x-40,u:.2}),gaps:number[]=[];
 let talking=false,said=-1,events:string[]=[];
 for(let t=0;t<14;t+=.05){
  me.x+=12*.05;
  if(!e.along&&said<0&&Math.abs(e.x-me.x)<=10){rideAlong(e);said=t;talking=true;}
  if(e.along)e.along.talking=talking&&t-said<4;
  events.push(...stepEncounters([e],me,.05).map(v=>v.type));
  if(me.x<start-1)assert.equal(e.x,start,'sits put till he is past');
  if(said>=0&&t-said>1.6&&t-said<4)gaps.push(me.x-e.x);
 }
 assert.ok(!events.includes('hit'),'never runs into him');
 assert.ok(gaps.length>10&&Math.max(...gaps)<=RIDE_ALONG.behind+5,`close behind him while she talks (at most ${Math.max(...gaps).toFixed(1)} m)`);
 assert.ok(e.x>start+30,'she gave chase down the line');
 assert.ok(me.x-e.x>15&&!e.along,'then she let him ride away');
 assert.ok(e.done,'no longer a hurdle');
 // Run down or soaked, she's going nowhere.
 const [hit]=rollEncounters('jbay',0,()=>.01,Infinity,'loneski');rideAlong(hit);hit.hit=true;hit.done=true;
 stepEncounters([hit],rider({x:hit.x+20}),.05);assert.equal(hit.along,undefined);
 const [kayak]=one('kayak');rideAlong(kayak);assert.equal(kayak.along,undefined,'only the loose ski');
});

test('the dinghy sits high on the face for an air over it (user, Oct 2026)',()=>{
 assert.ok(WILDLIFE.dinghy.u>.2&&WILDLIFE.dinghy.u<WILDLIFE.kayak.u,'high on the face, just under the kayakers\' lip');
});

// (User, Oct 30 2026: "a surfer whos surfing on the wave on the shoulder kind of in like a forever takeoff mode so that the
// user cn air over him. If the kook is at bottom of the wave the user cnt really air him"; "the kook needs to look like
// he's surfing along the wave and pushing a wake".)
test('a kook rides slowly down the line high on the shoulder, where he can be aired like the kayakers; hit one and you bail',()=>{
 assert.ok(isObstacle('kook'));assert.ok(WILDLIFE.kook.speed>0&&WILDLIFE.kook.speed<5,'slower than him, the same way');
 assert.ok(WILDLIFE.kook.u>WILDLIFE.dinghy.u&&WILDLIFE.kook.u<WILDLIFE.kayak.u,'just under the lip, not down the face');
 for(const id of Object.keys(BREAK_FAUNA))assert.ok((BREAK_FAUNA[id]?.kook??0)>0,`${id}: kooks now and then`);
 const [e]=rollEncounters('snapper',0,()=>.01,Infinity,'kook'),x0=e.x;
 for(let i=0;i<600;i++)stepEncounters([e],{x:-500,u:.2,grounded:true,riding:true},1/60);
 assert.equal(e.u,WILDLIFE.kook.u,'he never drops to the bottom');assert.ok(e.x>x0,'riding on down the line');
 const events=stepEncounters([e],{x:e.x+1,u:e.u+.01,grounded:false,riding:true,airHeight:1.2},1/60);
 assert.deepEqual(events.map(v=>v.type),['warn','bonus'],'an air off the lip a metre over him clears him');assert.equal(e.how,'air');
 const k=rollEncounters('snapper',0,()=>.01,Infinity,'kook')[0];
 assert.deepEqual(stepEncounters([k],{x:k.x,u:k.u,grounded:true,riding:true},1/60).map(v=>v.type),['warn','hit'],'run into one and you bail');
});

test('every hurdle and the shark is placed far enough ahead to be called a full 100 m out',()=>{
 for(const s of ['shark','jetski','kayak','dinghy','loneski','kook'] as const){
  const w=WILDLIFE[s];assert.equal(w.warnAt,100,s);assert.ok(w.ahead[0]>w.warnAt,`${s}: placed ${w.ahead[0]} m+ ahead`);
 }
});

// (User, Oct 30 2026: "it says it hit the obstacle when i was a couple meters away ... it requires actual touching or
// impact to the obstacle".)
test('a hurdle or the shark is hit only where his board touches its hull, not anywhere within a couple of metres',()=>{
 const B=HURDLE_TOUCH.board,m=HURDLE_TOUCH.metresPerU;
 for(const s of ['jetski','kayak','dinghy','loneski','kook','shark'] as const){
  const [e]=one(s),h=WILDLIFE[s].hull;e.members[0].phase=0;
  const at=(along:number,across:number,heading=0)=>boardTouches(e,rider({x:e.x-along,u:e.u-across/m,heading}));
  assert.ok(at(0,0),`${s}: right on it`);
  // Nose to its stern down the line: touching at a hair's overlap, clear 20 cm short.
  assert.ok(at(h.length/2+B.length/2-.05,0),`${s}: nose just touching its end`);
  assert.ok(!at(h.length/2+B.length/2+.2,0),`${s}: 20 cm short of it`);
  // Rail to its side, beside it on the face.
  assert.ok(at(0,h.width/2+B.width/2-.05),`${s}: rail just touching its side`);
  assert.ok(!at(0,h.width/2+B.width/2+.2),`${s}: 20 cm beside it`);
  // The old reach (2.2-2.6 m down the line) was a hit with no touch at all for the short ones.
  assert.ok(!at(h.length/2+B.length/2+.6,0),`${s}: a couple of metres off, nowhere near touching`);
  // Pointed straight up the face, the board is long across and short along.
  assert.ok(!at(h.length/2+B.width/2+.2,0,Math.PI/2),`${s}: turned up the face, 20 cm short`);
  assert.ok(at(0,h.width/2+B.length/2-.05,Math.PI/2),`${s}: turned up the face, its nose just under it`);
 }
 // A grounded ride past half a metre beside the kook: no hit; through him: a hit.
 const k=one('kook')[0],side=(WILDLIFE.kook.hull.width/2+B.width/2+.5)/m;
 assert.equal(ride([k],20,{u:k.u+side}).filter(e=>e.type==='hit').length,0,'half a metre beside him');
 assert.equal(ride(one('kook'),20,{u:k.u}).filter(e=>e.type==='hit').length,1,'straight through him');
 // The dinghy lies at its own angle: across the line, it's 3.8 m up the face and 1.8 m along it.
 const [d]=one('dinghy');d.members[0].phase=Math.PI/2;
 assert.ok(!boardTouches(d,rider({x:d.x-(.9+B.length/2+.2),u:d.u})),'turned across: shorter along the line');
 assert.ok(boardTouches(d,rider({x:d.x,u:d.u+(1.9+B.width/2-.05)/m})),'and longer up the face');
 // Boxes: turned 45 degrees, corner to corner.
 const unit={half:.5,halfWidth:.5,angle:0},turned={...unit,angle:Math.PI/4};
 assert.ok(boxesTouch(.5+Math.SQRT1_2-.02,0,unit,turned));assert.ok(!boxesTouch(.5+Math.SQRT1_2+.02,0,unit,turned));
});

test('the girls turn up far more often (the user, Nov 15 2026): about 1 wave in 3 at Snapper, 1 in 6 elsewhere, nearly always the girls aboard',()=>{
 let seed=7;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const share=(id:string)=>{let n=0;for(let i=0;i<4000;i++)if(rollEncounters(id,0,random).some(e=>e.species==='loneski'))n++;return n/4000;};
 const snapper=share('snapper'),jbay=share('jbay');
 assert.ok(snapper>.33&&snapper<.5,`Snapper: ${snapper.toFixed(2)} of waves`);
 assert.ok(jbay>.14&&jbay<.25,`J-Bay: ${jbay.toFixed(2)} of waves`);
 // models.json: the girls' two looks and the lifeguard's: the lifeguard's under a tenth of the time.
 const listed:{calls?:string;weight?:number}[]=JSON.parse(readFileSync(new URL('../public/assets/wildlife/models.json',import.meta.url),'utf8')).loneski;
 const looks=listed.map(l=>l.weight??1);assert.deepEqual(listed.map(l=>!!l.calls),[true,true,false],'the girls first, then the lifeguard');let rescue=0;for(let i=0;i<1000;i++)if(pickWeighted(looks,i/1000)===2)rescue++;
 assert.ok(rescue>60&&rescue<110,`the lifeguard look ${rescue} in 1000`);
 assert.equal(pickWeighted([1,1,1],0),0);assert.equal(pickWeighted([1,1,1],.5),1);assert.equal(pickWeighted([1,1,1],1),2);assert.equal(pickWeighted([1],.3),0);
});
