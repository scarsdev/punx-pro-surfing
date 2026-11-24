import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,type BreakId} from './break-profile';
import {RAGGED_LIP,barrelDimensions,peelPosition,ridingDefaults,sampleTravellingWave,sampleTravellingWaveAt,sampleWaveAt,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {CHANDELIER,chandelierDrop,chandelierHit,chandelierStrength,chandeliersAt} from './chandeliers';
import {wallFeatherEmission} from './crest-spray';
import {TRADE_WINDS,surfZoneChop,surfZoneWind} from './trade-winds';

const ride=(id:BreakId)=>{
 const s={...ridingDefaults,height:5,profile:createBreakProfile(id,1)} as WaveSettings;
 let t=0;while(waveLifecycle(t,s).breaking<.999)t+=.1;t+=3;
 return {s,t,p:peelPosition(waveLifecycle(t,s).peelTime,s)};
};
test('chandeliers are off: no clump hangs in Beran\'s tube and none knocks a rider off (user: "the stalegmites need to go")',()=>{
 assert.equal(CHANDELIER.enabled,false);
 const b=ride('beran');
 for(let dt=0;dt<8;dt+=.25){assert.deepEqual(chandeliersAt(b.t+dt,b.s),[]);assert.equal(chandelierHit(b.t+dt,b.s,sampleTravellingWave(b.p-4,.1,b.t+dt,b.s)),undefined);}
});
// The clumps' behaviour stays tested in case they come back; switched on from here on in this file.
test('(switch chandeliers on for the behaviour tests below)',()=>{CHANDELIER.enabled=true;});
/** Mean bend between neighbouring samples: a smoothly falling lip has almost none, a torn one a lot. */
const roughness=(v:number[])=>{let r=0;for(let i=1;i<v.length-1;i++)r+=Math.abs(v[i+1]-2*v[i]+v[i-1]);return r/(v.length-2);};

test('only Beran Island\'s lip tears (user: chandeliers "on almost all sections")',()=>{
 assert.deepEqual(Object.keys(RAGGED_LIP),['beran']);
});

test('Beran\'s throwing lip hangs torn fingers from its edge; the face below stays clean, and other reefs\' lips stay smooth',()=>{
 const edge=(id:BreakId,u:number)=>{const w=ride(id),v:number[]=[];for(let a=-3;a<=6;a+=.25)v.push(sampleTravellingWave(w.p+a,u,w.t,w.s)[1]);return v;};
 // Along the throw just ahead of the curl the edge rises and falls between fingers.
 const beran=roughness(edge('beran',.5)),teahupoo=roughness(edge('teahupoo',.5));
 assert.ok(beran>3*teahupoo,`Beran's lip edge: ${beran.toFixed(3)}, Teahupo'o's: ${teahupoo.toFixed(3)}`);
 // The face the rider rides, the roof and the back aren't touched: only the free edge.
 const w=ride('beran'),state=waveLifecycle(w.t,w.s);let torn=0;
 for(let a=-3;a<=6;a+=.5){
  const c=travellingWaveColumn(w.p+a,w.t,w.s,state).column;torn=Math.max(torn,c.tear);
  for(const u of [.15,.2,.25,.3,.36,.64,.7,.8])assert.deepEqual(sampleWaveAt(c,u),sampleWaveAt({...c,tear:0},u));
 }
 assert.ok(torn>.3,`fingers up to ${torn.toFixed(2)} m`);
});

test('chandeliers tear out of Beran\'s throwing lip, not off the broken water, the shoulder or other reefs',()=>{
 const w=ride('beran'),pipe=ride('pipeline'),contact=barrelDimensions(w.s,w.p).contact;
 let near=0;for(let d=-6;d<=3;d+=.5)near=Math.max(near,chandelierStrength(w.p-d,w.t,w.s));
 assert.ok(near>.5,`over the barrel: ${near.toFixed(2)}`);
 assert.equal(chandelierStrength(w.p-(contact+1),w.t,w.s),0,'not once the lip has landed (user: "from the lip not the roof")');
 assert.equal(chandelierStrength(w.p-40,w.t,w.s),0,'not off the broken water behind');
 assert.equal(chandelierStrength(w.p+60,w.t,w.s),0,'not off the unbroken shoulder');
 for(let d=-6;d<=4;d+=1)assert.equal(chandelierStrength(pipe.p-d,pipe.t,pipe.s),0);
});

test('one clump every 1-4 s (user), never more than two at once',()=>{
 const w=ride('beran'),born=new Map<number,number>();let most=0;
 for(let t=w.t;t<w.t+40;t+=.05){const now=chandeliersAt(t,w.s);most=Math.max(most,now.length);for(const c of now)if(!born.has(c.id))born.set(c.id,t-c.age);}
 const times=[...born.values()].sort((a,b)=>a-b);
 assert.ok(most<=2,`at once: ${most}`);
 assert.ok(times.length>=12&&times.length<=40,`clumps in 40 s: ${times.length}`);
 // Windows with no throwing lip at the drop point make none, so gaps are whole windows apart at most.
 for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>=CHANDELIER.every-CHANDELIER.jitter-1e-9,`gap ${(times[i]-times[i-1]).toFixed(2)} s`);
});

test('a clump hangs from where the face turns over into the lip and drops onto the face where riders ride through the tube',()=>{
 const w=ride('beran');let drops=0;
 for(let d=-6;d<=3;d+=1)for(const share of [0,.5,1]){
  const x=w.p-d,drop=chandelierDrop(x,w.t,w.s,share);if(!drop)continue;drops++;
  const c=travellingWaveColumn(x,w.t,w.s),low=sampleTravellingWaveAt(c,.15)[1],high=sampleTravellingWaveAt(c,.25)[1];
  assert.ok(drop.floor>=low-.3&&drop.floor<=high,`d ${d}: lands at ${drop.floor.toFixed(2)} m, the riders' band is ${low.toFixed(2)}-${high.toFixed(2)} m`);
  assert.ok(drop.y-drop.floor>=1.5,`d ${d}: a ${(drop.y-drop.floor).toFixed(2)} m drop`);
 }
 assert.ok(drops>=15,`drop points: ${drops} of 30`);
});

test('a clump square on the rider knocks them off; a glancing one does not; one well along the line misses',()=>{
 const w=ride('beran');let tested=0;
 for(let t=w.t;t<w.t+20&&tested<3;t+=.05)for(const c of chandeliersAt(t,w.s)){
  if(c.falling<.15||c.alpha<.5||c.top-c.foot<1.6)continue;
  const y=(c.top+c.foot)/2-.75;
  assert.deepEqual(chandelierHit(t,w.s,[c.x,y,c.z]),{id:c.id,full:true});
  assert.equal(chandelierHit(t,w.s,[c.x+c.width*.45,y,c.z])?.full,false);
  assert.equal(chandelierHit(t,w.s,[c.x+c.width+3,y,c.z]),undefined);
  tested++;break;
 }
 assert.ok(tested>=3,`falling clumps tested: ${tested}`);
});

test('Beran\'s trades blow at the wave as chop; no spray floats up off its crest (user: "chandeliers floating up")',()=>{
 const calm=[0,0] as const,wind=surfZoneWind('beran',calm),knots=Math.hypot(...wind)*3600/1852;
 assert.ok(Math.abs(knots-TRADE_WINDS.beran!.knots)<1e-9,`Beran's wind at the wave: ${knots} kn`);
 assert.equal(surfZoneChop('beran',wind),1);
 // A stronger local wind (a storm) takes over; elsewhere the wave keeps the local wind and no chop.
 assert.deepEqual(surfZoneWind('beran',[0,-16]),[0,-16]);
 assert.deepEqual(surfZoneWind('temae',[1,0]),[1,0]);assert.equal(surfZoneChop('temae',[12,0]),0);
 const w=ride('beran');
 for(let a=-4;a<=110;a+=2)assert.equal(wallFeatherEmission(w.p+a,w.t,w.s),0);
});

test('chandeliers fall: a clump\'s top never rises, and its foot is always below its top',()=>{
 const w=ride('beran'),last=new Map<number,number>();let seen=0;
 for(let t=w.t;t<w.t+20;t+=.02)for(const c of chandeliersAt(t,w.s)){
  seen++;assert.ok(c.foot<=c.top,'foot below top');
  const before=last.get(c.id);if(before!==undefined)assert.ok(c.top<=before+1e-9,`clump ${c.id} rose`);
  last.set(c.id,c.top);
 }
 assert.ok(seen>100,`clump moments over 20 s: ${seen}`);
});
