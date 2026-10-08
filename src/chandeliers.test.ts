import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,type BreakId} from './break-profile';
import {RAGGED_LIP,barrelDimensions,peelPosition,ridingDefaults,sampleTravellingWave,sampleTravellingWaveAt,sampleWaveAt,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {CHANDELIER,chandelierDrop,chandelierStrength,createChandeliers} from './chandeliers';
import {wallFeatherEmission} from './crest-spray';
import {TRADE_WINDS,surfZoneChop,surfZoneWind} from './trade-winds';

const ride=(id:BreakId)=>{
 const s={...ridingDefaults,height:5,profile:createBreakProfile(id,1)} as WaveSettings;
 let t=0;while(waveLifecycle(t,s).breaking<.999)t+=.1;t+=3;
 return {s,t,p:peelPosition(waveLifecycle(t,s).peelTime,s)};
};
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

test('chandeliers tear off Beran\'s lip all along it, from where it pitches ahead of the curl to its landing; not off the broken water, the shoulder or other reefs',()=>{
 const w=ride('beran'),pipe=ride('pipeline'),contact=barrelDimensions(w.s,w.p).contact;
 let near=0,ahead=0;
 for(let d=-8;d<=2;d+=.5)near=Math.max(near,chandelierStrength(w.p-d,w.t,w.s));
 for(let d=-14;d<=-9;d+=.5)ahead=Math.max(ahead,chandelierStrength(w.p-d,w.t,w.s));
 assert.ok(near>.5,`at the curl: ${near.toFixed(2)}`);
 assert.ok(ahead>.1,`where the lip starts to pitch ahead of the curl: ${ahead.toFixed(2)}`);
 assert.equal(chandelierStrength(w.p-(contact+1),w.t,w.s),0,'not off the roof once the lip has landed (user: "from the lip not the roof")');
 assert.equal(chandelierStrength(w.p-40,w.t,w.s),0,'not off the broken water behind');
 assert.equal(chandelierStrength(w.p+60,w.t,w.s),0,'not off the unbroken shoulder');
 for(let d=-14;d<=4;d+=1)assert.equal(chandelierStrength(pipe.p-d,pipe.t,pipe.s),0);
});

test('a chandelier tears off the lip, from where the face turns over into it to its edge, and is flung out ahead of the face',()=>{
 const w=ride('beran'),contact=barrelDimensions(w.s,w.p).contact;let drops=0;
 for(let d=-14;d<=contact+6;d+=1)for(const share of [0,.5,1]){
  const drop=chandelierDrop(w.p-d,w.t,w.s,share);
  if(d>=contact){assert.equal(drop,undefined,`d ${d}: the lip has landed`);continue;}
  if(!drop)continue;drops++;
  assert.ok(drop.y-drop.floor>=1,`d ${d}: ${(drop.y-drop.floor).toFixed(2)} m above the water`);
  assert.ok(drop.vy<=0,'never thrown upward');
  // At least as fast shoreward as the lip's own edge: off ahead of the face, not back into it.
  const c=travellingWaveColumn(w.p-d,w.t,w.s),next=travellingWaveColumn(w.p-d,w.t+.04,w.s);
  assert.ok(drop.vz>=(sampleTravellingWaveAt(next,.5)[2]-sampleTravellingWaveAt(c,.5)[2])/.04,`d ${d}: flung ahead`);
 }
 assert.ok(drops>=30,`drop points: ${drops}`);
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

test('chandeliers fall: a chunk\'s top never rises, and its foot is always below its top',()=>{
 const w=ride('beran'),ch=createChandeliers(),attr=ch.mesh.geometry.attributes;
 const pos=attr.position.array as Float32Array,alpha=attr.chandelierAlpha.array as Float32Array,data=attr.chandelierData.array as Float32Array;
 let seen=0,last:{age:number;top:number}[]=[];
 for(let step=0;step<100;step++){
  ch.update(w.t+step*.02,w.s,surfZoneWind('beran',[0,0]));
  const now:{age:number;top:number}[]=[];
  for(let i=0;i<CHANDELIER.count;i++){
   const k=i*4,top=pos[k*3+1],age=data[k*3+1];now.push({age,top});
   if(alpha[k]<.01)continue;seen++;
   assert.ok(pos[(k+2)*3+1]<=top+1e-6,'foot below top');
   if(last[i]&&age>last[i].age)assert.ok(top<=last[i].top+1e-6,`chunk ${i} rose`);
  }
  last=now;
 }
 assert.ok(seen>300,`visible chunks over 2 s: ${seen}`);
});
