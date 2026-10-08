import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,type BreakId} from './break-profile';
import {RAGGED_LIP,peelPosition,ridingDefaults,sampleTravellingWave,sampleWaveAt,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {chandelierStrength} from './chandeliers';
import {crestFeatherEmission} from './crest-spray';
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

test('chandeliers pour off Beran\'s throwing lip around the curl, nowhere else and not on other reefs',()=>{
 const w=ride('beran'),pipe=ride('pipeline');
 let near=0;for(let d=-8;d<=2;d+=.5)near=Math.max(near,chandelierStrength(w.p-d,w.t,w.s));
 assert.ok(near>.5,`at the curl: ${near.toFixed(2)}`);
 assert.equal(chandelierStrength(w.p-40,w.t,w.s),0,'not off the broken water behind');
 assert.equal(chandelierStrength(w.p+60,w.t,w.s),0,'not off the unbroken shoulder');
 for(let d=-8;d<=2;d+=1)assert.equal(chandelierStrength(pipe.p-d,pipe.t,pipe.s),0);
});

test('Beran\'s trades blow at the wave: chop, and spray feathered off its crest ahead of the curl and off its lip',()=>{
 const calm=[0,0] as const,wind=surfZoneWind('beran',calm),knots=Math.hypot(...wind)*3600/1852;
 assert.ok(Math.abs(knots-TRADE_WINDS.beran!.knots)<1e-9,`Beran's wind at the wave: ${knots} kn`);
 assert.equal(surfZoneChop('beran',wind),1);
 // A stronger local wind (a storm) takes over; elsewhere the wave keeps the local wind and no chop.
 assert.deepEqual(surfZoneWind('beran',[0,-16]),[0,-16]);
 assert.deepEqual(surfZoneWind('temae',[1,0]),[1,0]);assert.equal(surfZoneChop('temae',[12,0]),0);
 const w=ride('beran'),pipe=ride('pipeline');
 let feather=0;
 for(let a=10;a<=80;a+=2){feather+=crestFeatherEmission(w.p+a,w.t,w.s);assert.equal(crestFeatherEmission(pipe.p+a,pipe.t,pipe.s),0);}
 assert.ok(feather>3,`spray off Beran's crest: ${feather.toFixed(2)}`);
 assert.ok(crestFeatherEmission(w.p-2,w.t,w.s)>0,'and off the throwing lip');
 assert.equal(crestFeatherEmission(w.p-12,w.t,w.s),0,'not behind it (the lip spray is there)');
});
